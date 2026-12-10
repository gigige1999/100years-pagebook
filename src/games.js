// 每章一个核心玩法（第二章起；第一章只有风景，点纸片读图注）。
//
// 一局 = { title, brief, solvedText, done, progress() -> [n, total], line() -> 提示, hit(id) -> 是否吃掉这次点击, reset(), tick(dt, t) }
// 纸件通过 hook.byPlay[id] / hook.byKey[key] 拿到；玩法只写 it.fx（rise / tilt / dx / dz），
// 折平时 spread.js 会把它们按展开进度归零，所以合上书不会戳出去。
//
//   第二章 贴标签   先点一张空白标签，再点它该贴上的那样东西
//   第三章 弹钢琴   纸卷上的孔从左到右是一段旋律，孔在哪一行就按哪个颜色的琴键
//   第四章 排序     五条小金鱼按个头从小到大依次点
//   第五章 迷宫     点轨道块转 90°，让铁轨从左边一路通到右边
//   第六章 闸门     点一个闸门会连带旁边的闸门一起开合，把三个都打开水才退
//   第七章 看顺序   三只黄蝴蝶轮流飞起，看清顺序后照着点一遍
//   第八章 拼句子   按顺序点词块，拼出羊皮卷的最后一行
import { C } from './prints.js';

const clamp01 = (v) => Math.max(0, Math.min(1, v));

// ---------------------------------------------------------------------------------------------------------------
// 小动画器：把「目标值」缓动成「当前值」写进 it.fx；pulse = 先动一下再弹回去；shake = 左右抖一抖
// ---------------------------------------------------------------------------------------------------------------
function anim(hook) {
  const st = new Map(), pulses = [], queue = [];
  let rate = 9, clock = 0, slowRate = null;
  const get = (id) => {
    let s = st.get(id);
    if (!s) {
      const it = hook.byPlay[id] || hook.byKey[id];
      s = { it, t: 0, rise: 0, tilt: 0, dx: 0, dz: 0, shake: 0, tRise: 0, tTilt: 0, tDx: 0, tDz: 0 };
      st.set(id, s);
    }
    return s;
  };
  const api = {
    get,
    to(id, o) { const s = get(id); if (o.rise != null) s.tRise = o.rise; if (o.tilt != null) s.tTilt = o.tilt; if (o.dx != null) s.tDx = o.dx; if (o.dz != null) s.tDz = o.dz; return api; },
    snap(id) { const s = get(id); s.rise = s.tRise; s.tilt = s.tTilt; s.dx = s.tDx; s.dz = s.tDz; },
    pulse(id, o, dur = 0.25) {
      const s = get(id), back = { rise: s.tRise, tilt: s.tTilt, dx: s.tDx, dz: s.tDz };
      api.to(id, o);
      pulses.push({ s, back, t: dur });
    },
    shake(id, amp = 1) { get(id).shake = amp; },
    /** 缓动快慢（升天那种慢动作调小）。 */
    speed(k) { rate = k; slowRate = null; },
    /**
     * 通关：整页纸件从近到远依次弹一下。只借 pulse（弹完回到各自原来的目标），
     * 已经有自己动作的纸件（升空的床单、转着的飓风）不参与，免得打架。
     */
    wave({ stagger = 0.045, amp = 0.4, dur = 0.3 } = {}) {
      const list = hook.items.filter((i) => !i.child).sort((a, b) => a.y - b.y);
      list.forEach((it, i) => {
        const s = get(it.key);
        if (Math.abs(s.tRise) > 0.01 || Math.abs(s.tTilt) > 0.01) return;
        queue.push({ t: clock + i * stagger, id: it.key, amp, dur });
      });
      if (rate < 6 && slowRate === null) { slowRate = rate; rate = 9; }   // 升天那种慢动作里，弹跳仍用正常速度
      return api;
    },
    tick(dt, t) {
      clock += dt;
      while (queue.length && clock >= queue[0].t) { const q = queue.shift(); api.pulse(q.id, { rise: q.amp, tilt: -0.05 }, q.dur); }
      if (slowRate !== null && !queue.length && !pulses.length) { rate = slowRate; slowRate = null; }
      const k = 1 - Math.exp(-dt * rate);
      for (let i = pulses.length - 1; i >= 0; i--) {
        const p = pulses[i];
        p.t -= dt;
        if (p.t > 0) continue;
        p.s.tRise = p.back.rise; p.s.tTilt = p.back.tilt; p.s.tDx = p.back.dx; p.s.tDz = p.back.dz;
        pulses.splice(i, 1);
      }
      for (const s of st.values()) {
        s.rise += (s.tRise - s.rise) * k; s.tilt += (s.tTilt - s.tilt) * k; s.dx += (s.tDx - s.dx) * k; s.dz += (s.tDz - s.dz) * k;
        s.shake = Math.max(0, s.shake - dt * 2.4);
        s.t = t;
        const f = s.it?.fx;
        if (!f) continue;
        f.rise = s.rise; f.tilt = s.tilt; f.dz = s.dz;
        f.dx = s.dx + Math.sin(t * 46) * 0.16 * s.shake;
      }
    },
  };
  hook._anim = api;      // 通关时由 makeGame 统一调用 wave()
  return api;
}

// ---------------------------------------------------------------------------------------------------------------
// 第二章 · 贴标签
// ---------------------------------------------------------------------------------------------------------------
function labelGame(hook, ctx) {
  const A = anim(hook);
  const pairs = [['tag1', 'cow'], ['tag2', 'door'], ['tag3', 'desk'], ['tag4', 'clock'], ['tag5', 'chair'], ['tag6', 'wall']];
  const NAME = { tag1: '牛', tag2: '门', tag3: '桌子', tag4: '钟', tag5: '椅子', tag6: '墙' };
  const mate = Object.fromEntries(pairs.flatMap(([a, b]) => [[a, b], [b, a]]));
  const isTag = (id) => id.startsWith('tag');
  const done = new Set();
  let sel = null, n = 0, note = '';
  const g = {
    title: '贴标签',
    brief: '失眠症让人忘了万物的名字。先点一张空白的标签，再点它该贴上的那样东西——左页写着那六个名字。',
    solvedText: '名字都回来了：桌子、椅子、钟、门、牛、墙。贴上之后，才敢确定它是什么。',
    done: false,
    progress: () => [n, pairs.length],
    line: () => note || (sel ? (isTag(sel) ? '再点那样东西' : '再点一张标签') : ''),
    hit(id) {
      if (g.done || !mate[id]) return false;
      note = '';
      if (done.has(id)) {                                   // 已经贴好的一对：轻轻弹一下，说明它已经完成
        if (sel) { A.to(sel, { rise: 0, tilt: 0 }); sel = null; }   // 手上还捏着另一张标签：先放回去
        A.pulse(id, { rise: 0.28 }, 0.22);
        note = '这一对已经贴好了，换一张';
        return true;
      }
      if (!sel) { sel = id; A.to(id, { rise: 0.8, tilt: -0.18 }); ctx.sfx.flap({ key: id, size: 0.25, up: true, pan: 0, distance: 0 }); return true; }
      if (sel === id) { A.to(id, { rise: 0, tilt: 0 }); sel = null; return true; }
      if (mate[sel] === id) {
        const tag = isTag(sel) ? sel : id, obj = isTag(sel) ? id : sel;
        A.to(sel, { rise: 0, tilt: 0 }); A.to(id, { rise: 0, tilt: 0 });
        A.pulse(obj, { rise: 0.35 }, 0.3);
        hook.byPlay[tag].piece.node.userData.show(true);
        done.add(tag); done.add(obj); sel = null; n++;
        note = n < pairs.length ? `贴好了：${NAME[tag]}` : '';
        ctx.sfx.flap({ key: tag, size: 0.5, up: true, pan: 0, distance: 0 });
        ctx.chime([60 + n * 2, 64 + n * 2]);
        if (n === pairs.length) { g.done = true; ctx.solved(g); }
        return true;
      }
      A.shake(sel); A.shake(id); A.to(sel, { rise: 0, tilt: 0 }); sel = null;
      note = '这两个不是一对，再试试';
      ctx.sfx.flap({ key: 'wrong', size: 0.2, up: false, pan: 0, distance: 0 });
      ctx.wrong?.();
      return true;
    },
    reset() {
      sel = null; n = 0; note = ''; done.clear(); g.done = false;
      for (const [t, o] of pairs) {
        hook.byPlay[t].piece.node.userData.show(false);
        for (const id of [t, o]) { A.to(id, { rise: 0, tilt: 0 }); A.snap(id); }
      }
      A.tick(0, 0);
    },
    tick: (dt, t) => A.tick(dt, t),
  };
  return g;
}

// ---------------------------------------------------------------------------------------------------------------
// 第三章 · 弹钢琴
// ---------------------------------------------------------------------------------------------------------------
function pianoGame(hook, ctx) {
  const A = anim(hook);
  const roll = hook.byPlay.roll.piece.node, seq = roll.userData.seq;
  const NOTE = [60, 62, 64, 67, 69];
  const queue = [];            // 解开之后自动弹一遍
  let step = 0, clock = 0;
  const strike = (i) => { A.pulse(`key${i}`, { tilt: 0.5 }, 0.22); ctx.chime([NOTE[i]], { vel: 0.22, step: 0 }); };
  const g = {
    title: '弹钢琴',
    brief: '纸卷上的孔从左到右排成一段旋律：孔在哪一行，就按哪个颜色的琴键。',
    solvedText: '纸卷转起来，琴键自己落下——丽贝卡听着它，学会了跳舞。',
    done: false,
    progress: () => [step, seq.length],
    line: () => (g.done ? '' : `第 ${step + 1} 个孔`),
    hit(id) {
      if (g.done) return false;
      const i = Number(id.slice(3));
      if (!Number.isInteger(i) || i < 0 || i > 4) return false;
      strike(i);
      if (i === seq[step]) {
        step++;
        roll.userData.point(Math.min(step, seq.length - 1));
        if (step === seq.length) {
          g.done = true;
          queue.length = 0; clock = 0;
          seq.forEach((k, j) => queue.push({ t: 0.5 + j * 0.3, i: k }));
          ctx.solved(g);
        }
      } else {
        step = 0;
        roll.userData.point(0);
        A.shake('roll', 0.6);
        ctx.sfx.flap({ key: 'wrong', size: 0.2, up: false, pan: 0, distance: 0 });
        ctx.wrong?.();
      }
      return true;
    },
    reset() {
      step = 0; queue.length = 0; g.done = false;
      roll.userData.point(0);
      for (let i = 0; i < 5; i++) { A.to(`key${i}`, { tilt: 0 }); A.snap(`key${i}`); }
      A.tick(0, 0);
    },
    tick(dt, t) {
      if (queue.length) {
        clock += dt;
        while (queue.length && clock >= queue[0].t) strike(queue.shift().i);
        if (!queue.length) { roll.userData.sweep(1); ctx.chime([72, 76, 79, 84], { vel: 0.14, step: 0.1 }); }
      }
      A.tick(dt, t);
    },
  };
  return g;
}

// ---------------------------------------------------------------------------------------------------------------
// 第四章 · 排序（比个头）
// ---------------------------------------------------------------------------------------------------------------
function fishGame(hook, ctx) {
  const A = anim(hook);
  const order = Object.keys(hook.byPlay).filter((k) => k.startsWith('fish')).sort((a, b) => hook.byPlay[a].piece.size - hook.byPlay[b].piece.size);
  const queue = [];
  let n = 0, clock = 0;
  const g = {
    title: '小金鱼排序',
    brief: '上校做的小金鱼，大小不一。按个头从小到大，依次把它们点一遍。',
    solvedText: '五条小金鱼排好了队——做完一批就熔掉，再做一批，他不肯让任何一件东西留下来。',
    done: false,
    progress: () => [n, order.length],
    line: () => (g.done ? '' : n === 0 ? '从最小的那条开始' : `下一条：第 ${n + 1} 小`),
    hit(id) {
      if (g.done || !order.includes(id)) return false;
      if (id === order[n]) {
        n++;
        A.pulse(id, { rise: 0.55 }, 0.3);
        ctx.chime([64 + n * 2, 67 + n * 2]);
        if (n === order.length) {
          g.done = true;
          queue.length = 0; clock = 0;
          order.forEach((k, j) => queue.push({ t: 0.35 + j * 0.16, id: k }));
          ctx.solved(g);
        }
      } else {
        A.shake(id);
        ctx.sfx.flap({ key: 'wrong', size: 0.2, up: false, pan: 0, distance: 0 });
        ctx.wrong?.();
      }
      return true;
    },
    reset() {
      n = 0; queue.length = 0; g.done = false;
      for (const id of order) { A.to(id, { rise: 0, tilt: 0 }); A.snap(id); }
      A.tick(0, 0);
    },
    tick(dt, t) {
      if (queue.length) {   // 解开之后：从左到右依次点一下头
        clock += dt;
        while (queue.length && clock >= queue[0].t) { const q = queue.shift(); A.pulse(q.id, { rise: 0.6, tilt: 0.3 }, 0.3); ctx.chime([72 + order.indexOf(q.id) * 2], { vel: 0.16 }); }
      }
      A.tick(dt, t);
    },
  };
  return g;
}

// ---------------------------------------------------------------------------------------------------------------
// 第五章 · 迷宫（旋转轨道块）
// ---------------------------------------------------------------------------------------------------------------
function mazeGame(hook, ctx) {
  const A = anim(hook);
  // 方向编号：0 = 上（页眉方向）、1 = 左、2 = 下、3 = 右；纸件每转 90°，它的每个接口 i 变成 (i + r) % 4
  const tiles = Object.keys(hook.byPlay).filter((k) => k.startsWith('rail')).map((k) => {
    const it = hook.byPlay[k], u = it.piece.node.userData;
    return { id: k, c: Number(k[4]), r: Number(k[5]), it, u, init: u.rot, angle: u.turns * (Math.PI / 2) };
  });
  const at = (c, r) => tiles.find((t) => t.c === c && t.r === r);
  const conn = (t) => { const s = t.it.piece.kind === 'straight' ? [0, 2] : [0, 3], rot = t.it.piece.node.userData.rot; return s.map((i) => (i + rot) % 4); };
  const linked = () => {
    const start = at(0, 1);
    if (!start || !conn(start).includes(1)) return false;
    const seen = new Set([start]), q = [start];
    while (q.length) {
      const t = q.pop();
      for (const s of conn(t)) {
        const n = at(t.c + (s === 3 ? 1 : s === 1 ? -1 : 0), t.r + (s === 0 ? -1 : s === 2 ? 1 : 0));
        if (!n || seen.has(n) || !conn(n).includes((s + 2) % 4)) continue;
        seen.add(n); q.push(n);
      }
    }
    const end = at(2, 1);
    return !!end && seen.has(end) && conn(end).includes(3);
  };
  let clock = 0;
  const queue = [];
  const g = {
    title: '铁轨迷宫',
    brief: '点一块轨道，它就转 90°。让铁轨从左边的短轨出发，一路接到右边。',
    solvedText: '铁轨接通了。黄色火车带来过外国人、香蕉公司，和广场上那三千多人。',
    done: false,
    progress: () => [g.done ? 1 : 0, 1],
    line: () => '',
    hit(id) {
      if (g.done) return false;
      const t = tiles.find((x) => x.id === id);
      if (!t) return false;
      t.it.piece.node.userData.turn();
      ctx.sfx.flap({ key: id, size: 0.35, up: true, pan: (t.c - 1) * 0.4, distance: 0 });
      if (linked()) {
        g.done = true;
        queue.length = 0; clock = 0;
        tiles.forEach((x, j) => queue.push({ t: 0.3 + (x.c + x.r * 0.5) * 0.16, id: x.id }));
        A.pulse('train', { rise: 0.5, tilt: -0.1 }, 0.5);
        ctx.solved(g);
      }
      return true;
    },
    reset() {
      g.done = false; queue.length = 0;
      for (const t of tiles) { t.u.turns = t.init; t.u.rot = t.init % 4; t.angle = t.init * (Math.PI / 2); t.it.piece.node.rotation.z = t.angle; }
      A.to('train', { rise: 0, tilt: 0 }); A.snap('train');
      A.tick(0, 0);
    },
    tick(dt, t) {
      if (queue.length) {   // 接通之后：轨道从左到右依次弹一下
        clock += dt;
        while (queue.length && clock >= queue[0].t) { const q = queue.shift(); A.pulse(q.id, { rise: 0.3 }, 0.25); }
      }
      const k = 1 - Math.exp(-dt * 14);   // 轨道块转到新的朝向（按累计格数缓动，不会倒着转回去）
      for (const tl of tiles) { tl.angle += (tl.u.turns * (Math.PI / 2) - tl.angle) * k; tl.it.piece.node.rotation.z = tl.angle; }
      A.tick(dt, t);
    },
  };
  return g;
}

// ---------------------------------------------------------------------------------------------------------------
// 第六章 · 闸门（连带开合）
// ---------------------------------------------------------------------------------------------------------------
function gateGame(hook, ctx) {
  const A = anim(hook);
  const ids = ['gate0', 'gate1', 'gate2'];
  const near = { gate0: [0, 1], gate1: [0, 1, 2], gate2: [1, 2] };
  const START = [false, true, false];
  let open = [...START];
  const show = () => {
    ids.forEach((id, i) => { hook.byPlay[id].piece.node.userData.show(open[i]); A.to(id, { rise: open[i] ? 0.4 : 0 }); });
    hook.byPlay.level.piece.node.userData.setLevel(1 - open.filter(Boolean).length / ids.length);
  };
  const g = {
    title: '开闸放水',
    brief: '点一个闸门，它和它旁边的闸门会一起开合。把三个闸门都打开，水才退得下去。',
    solvedText: '闸门全开了。四年十一个月零两天的雨，终于停在了马孔多的地上。',
    done: false,
    progress: () => [open.filter(Boolean).length, ids.length],
    line: () => `已打开 ${open.filter(Boolean).length} / ${ids.length}`,
    hit(id) {
      if (g.done || !near[id]) return false;
      for (const j of near[id]) open[j] = !open[j];
      show();
      ctx.sfx.flap({ key: id, size: 0.45, up: true, pan: (ids.indexOf(id) - 1) * 0.4, distance: 0 });
      ctx.chime([57 + ids.indexOf(id) * 3]);
      if (open.every(Boolean)) { g.done = true; ctx.solved(g); }
      return true;
    },
    reset() {
      open = [...START]; g.done = false;
      show();
      for (const id of [...ids, 'level']) { A.to(id, { rise: 0 }); A.snap(id); }
      A.tick(0, 0);
    },
    tick: (dt, t) => A.tick(dt, t),
  };
  show();
  return g;
}

// ---------------------------------------------------------------------------------------------------------------
// 第七章 · 看顺序（三只黄蝴蝶）
// ---------------------------------------------------------------------------------------------------------------
function flyGame(hook, ctx) {
  const A = anim(hook);
  const ids = ['fly0', 'fly1', 'fly2'];
  const NOTE = [72, 76, 79];
  const ROUNDS = 4;
  let seed = 7, seq = [], input = [], rounds = 0, shown = 0, phase = 'pause', wait = 0.6, clock = 0;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const flash = (i) => { A.pulse(ids[i], { rise: 0.9, tilt: -0.1 }, 0.42); ctx.chime([NOTE[i]], { vel: 0.2 }); };
  const next = () => { seq.push(Math.floor(rnd() * 3)); input = []; shown = 0; phase = 'demo'; clock = 0; };
  const g = {
    title: '黄蝴蝶的顺序',
    brief: '三只黄蝴蝶会轮流飞起来。看清它们的顺序，再照着点一遍——一共四轮。',
    solvedText: '一阵光芒把她托起，床单载着她向天空升去。黄蝴蝶跟着她飞走了。',
    done: false,
    progress: () => [rounds, ROUNDS],
    line: () => (g.done ? '' : phase === 'demo' ? '看：哪只先飞' : `轮到你：第 ${input.length + 1} 只`),
    hit(id) {
      if (g.done) return false;
      const i = ids.indexOf(id);
      if (i < 0) return false;
      if (phase !== 'play') return true;                      // 演示时点不算数
      flash(i);
      if (i !== seq[input.length]) {
        A.shake(id);
        ctx.sfx.flap({ key: 'wrong', size: 0.2, up: false, pan: 0, distance: 0 });
        ctx.wrong?.();
        seq = []; rounds = 0; phase = 'pause'; wait = 1.1;
        return true;
      }
      input.push(i);
      if (input.length < seq.length) return true;
      rounds = seq.length;
      if (rounds >= ROUNDS) {
        g.done = true;
        A.speed(1.5);
        A.to('sheet', { rise: 3.4 }); A.to('remedios', { rise: 3.8 });
        ids.forEach((k, j) => A.to(k, { rise: 4.2 + j * 0.6 }));
        ctx.solved(g);
      } else { phase = 'pause'; wait = 0.8; }
      return true;
    },
    reset() {
      seed = 7; seq = []; input = []; rounds = 0; shown = 0; g.done = false; phase = 'pause'; wait = 0.5; A.speed(9);
      for (const k of [...ids, 'sheet', 'remedios']) { A.to(k, { rise: 0, tilt: 0 }); A.snap(k); }
      A.tick(0, 0);
    },
    tick(dt, t) {
      if (phase === 'demo') {
        clock += dt;
        while (shown < seq.length && clock >= 0.7 + shown * 0.62) flash(seq[shown++]);
        if (shown >= seq.length && clock > 0.7 + seq.length * 0.62 + 0.25) phase = 'play';
      } else if (phase === 'pause') {
        wait -= dt;
        if (wait <= 0) next();
      }
      A.tick(dt, t);
    },
  };
  g.reset();
  return g;
}

// ---------------------------------------------------------------------------------------------------------------
// 第八章 · 拼句子
// ---------------------------------------------------------------------------------------------------------------
function wordGame(hook, ctx) {
  const A = anim(hook);
  const LINE = ['家族', '的第一个人', '被绑在树上', '最后一个人', '正被蚂蚁吃掉'];
  const words = Object.keys(hook.byPlay).filter((k) => hook.byPlay[k].piece.text).map((k) => ({ id: k, text: hook.byPlay[k].piece.text }));
  const spiral = hook.byKey.spiral.piece.node;
  let n = 0, spin = 0;
  const g = {
    title: '拼出最后一行',
    brief: '按顺序点词块，把羊皮卷的最后一行拼出来——那一行就印在左页上。',
    solvedText: '最后一行拼好了：家族的第一个人被绑在树上，最后一个人正被蚂蚁吃掉。一阵飓风把马孔多从大地上抹去。',
    done: false,
    progress: () => [n, LINE.length],
    line: () => LINE.map((t, i) => (i < n ? t : '＿'.repeat([...t].length))).join(''),
    hit(id) {
      if (g.done) return false;
      const w = words.find((x) => x.id === id);
      if (!w) return false;
      if (w.text === LINE[n]) {
        n++;
        A.to(id, { rise: 0.45, tilt: -0.12 });
        ctx.chime([60 + n * 3, 63 + n * 3]);
        if (n === LINE.length) {
          g.done = true; spin = 7;
          for (const it of hook.items) if (!it.child) A.to(it.key, { rise: 0.3 });
          ctx.solved(g);
        }
      } else {
        A.shake(id);
        ctx.sfx.flap({ key: 'wrong', size: 0.2, up: false, pan: 0, distance: 0 });
        ctx.wrong?.();
      }
      return true;
    },
    reset() {
      n = 0; spin = 0; g.done = false; spiral.rotation.z = 0;
      for (const it of hook.items) if (!it.child) { A.to(it.key, { rise: 0, tilt: 0 }); A.snap(it.key); }
      A.tick(0, 0);
    },
    tick(dt, t) {
      if (spin) spiral.rotation.z -= spin * dt;                  // 飓风转起来
      A.tick(dt, t);
    },
  };
  return g;
}

const GAMES = { 2: labelGame, 3: pianoGame, 4: fishGame, 5: mazeGame, 6: gateGame, 7: flyGame, 8: wordGame };

/** 第 ch 章的玩法（第二章起）。ctx = { sfx, chime(notes, opts), solved(game), wrong?() }。 */
export function makeGame(ch, hook, ctx) {
  const make = GAMES[ch];
  if (!make || !hook) return null;
  // 通关时先让整页纸件依次弹一下，再交给外面（音效 / 镜头 / 任务卡）
  const ctx2 = { ...ctx, solved: (g) => { hook._anim?.wave(); ctx.solved(g); } };
  const g = make(hook, ctx2);
  g.chapter = ch;
  return g;
}

export const GAME_CHAPTERS = Object.keys(GAMES).map(Number);
export { C };
