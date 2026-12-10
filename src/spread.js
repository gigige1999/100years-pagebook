// 机关页：每个立体件 = 一个铰接在页面上的纸结构（pieces.js），折平时向后躺平在页面上。
// 折平堆栈求解器：按占位矩形（fp）给互相重叠的纸片分层——靠后的先占低层，靠前的叠在上面，
// 这样合上书时不会穿插；展开顺序 = 由近到远（近处先起，远处还躺着），折叠顺序相反。
import * as THREE from 'three';
import { makeCard, hinge } from 'papercraft/paperkit-3d.js';
import { windSway } from 'papercraft/paper-motion.js';
import { C } from './prints.js';
import { makeBuilders } from './pieces.js';
import { LAYOUTS } from './layouts.js';

const BASE = 0.02;     // 铰接点离页面的高度
const LAYER = 0.03;    // 折平后每层的间隔
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------------------------------------------------------------------------------------------------------------
// 黄蝴蝶：一根细纸茎顶着一只蝴蝶，两片翅膀绕身体折线扇动；折平时翅膀收平
// ---------------------------------------------------------------------------------------------------------------
function makeButterfly({ paper }, { s = 1.05, stalk = 4.3 } = {}) {
  const bez = (p0, p1, p2, p3, n) => {
    const out = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n, m = 1 - t;
      out.push([m * m * m * p0[0] + 3 * m * m * t * p1[0] + 3 * m * t * t * p2[0] + t * t * t * p3[0], m * m * m * p0[1] + 3 * m * m * t * p1[1] + 3 * m * t * t * p2[1] + t * t * t * p3[1]]);
    }
    return out;
  };
  const wingPts = (sd) => {
    const a = bez([0, -0.1 * s], [sd * 0.5 * s, 0.8 * s], [sd * 1.2 * s, 0.6 * s], [sd * 0.82 * s, 0.02 * s], 10);
    const b = bez([sd * 0.82 * s, 0.02 * s], [sd * 1.05 * s, -0.38 * s], [sd * 0.45 * s, -0.8 * s], [0, -0.16 * s], 10);
    return [...a, ...b.slice(1)];
  };
  const wingPath = (g, sd, k) => {
    g.beginPath(); g.moveTo(0, -0.1 * s * k);
    g.bezierCurveTo(sd * 0.5 * s * k, 0.8 * s * k, sd * 1.2 * s * k, 0.6 * s * k, sd * 0.82 * s * k, 0.02 * s * k);
    g.bezierCurveTo(sd * 1.05 * s * k, -0.38 * s * k, sd * 0.45 * s * k, -0.8 * s * k, 0, -0.16 * s * k);
    g.closePath(); g.fill();
  };
  const cardOpts = { paper, thickness: 0.05, contact: null, pxPerUnit: 60 };
  const stem = makeCard([[-0.06, 0], [0.06, 0], [0.06, stalk], [-0.06, stalk]], {
    ...cardOpts, edgeWidth: 0.02, folds: ['bottom', 'top'], back: 'mirror', seed: 70,
    paint: (P) => { P.fill('#6f5a3c'); P.felt(0.4); },
  });
  const body = makeCard([[-0.05 * s, -0.5 * s], [0.05 * s, -0.5 * s], [0.05 * s, 0.45 * s], [-0.05 * s, 0.45 * s]], {
    ...cardOpts, edgeWidth: 0.02, folds: ['left', 'right'], back: false, seed: 71,
    paint: (P) => { P.fill('#3a2416'); P.felt(0.4); P.innerShade('#1a0d06', { alpha: 0.3, blurPx: 6 }); },
  });
  const wings = [1, -1].map((sd) => {
    const m = makeCard(wingPts(sd), {
      ...cardOpts, edgeWidth: 0.035, folds: ['left'], back: 'mirror', seed: 72 + sd,
      paint: (P) => {
        P.gradient(C.butterfly, C.butterflyDeep, 0.25);
        P.felt(0.5);
        P.layer((g) => wingPath(g, sd, 0.6), C.butterflyDeep, { lip: 0.4, shadow: 0.6, depth: 0.6 });
        P.layer((g) => { g.beginPath(); g.arc(sd * 0.62 * s, 0.32 * s, 0.09 * s, 0, 6.3); g.fill(); g.beginPath(); g.arc(sd * 0.5 * s, -0.38 * s, 0.07 * s, 0, 6.3); g.fill(); }, C.cream, { lip: 0.5, shadow: 0.7, depth: 0.6 });
        P.innerShade('#7a4a10', { alpha: 0.28, blurPx: 8 });
      },
    });
    const pv = new THREE.Group();
    pv.add(m);
    return { pv, sd };
  });
  const fly = new THREE.Group();
  fly.position.set(0, stalk, 0.05);
  fly.add(body, ...wings.map((w) => w.pv));
  stem.add(fly);
  const flap = (t, p) => {
    const a = (0.12 + 0.8 * (0.5 + 0.5 * Math.sin(t * 8.6))) * p;
    for (const w of wings) w.pv.rotation.y = w.sd * a;
    fly.rotation.y = 0.3 * Math.sin(t * 0.7) * p;
    fly.rotation.z = 0.08 * Math.sin(t * 1.3 + 1) * p;
  };
  return { node: stem, fp: { x0: -1.3 * s, x1: 1.3 * s, depth: stalk + 0.85 * s }, height: stalk + 0.5 * s, sway: 2.4, flap };
}

// ---------------------------------------------------------------------------------------------------------------
// 搭建一章的机关页（同步：封面之后每一章在后台逐章搭好；翻到之前一定会搭完）
// ---------------------------------------------------------------------------------------------------------------
/** 页面坐标：X ∈ [0, 20]（订口 → 书口），Y ∈ [0, 27]（页脚 → 页眉，Y 越大越远）。 */
export async function buildSpread({ chapter, paper, frame, pageDepth = 27, onFlap = () => {}, tick = async () => {} }) {
  const B = makeBuilders({ paper });
  const makers = { ...B, butterfly: (o) => makeButterfly({ paper }, o) };
  const items = [];
  const byPlay = {}, byKey = {};
  const FLAT = -Math.PI / 2 + 0.004;

  for (const [i, L] of LAYOUTS[chapter].entries()) {
    const piece = makers[L.kind](L.args);
    const h = hinge(piece.node, {
      at: new THREE.Vector3(L.x, BASE, -L.y), size: clamp(piece.height / 10, 0.22, 0.9), open: 0,
      flat: FLAT, rest: L.flat ? FLAT : (L.lean ?? 0), yaw: 0,       // flat：平铺在页面上的纸件（轨道块），不参与折叠
    });
    if (!L.quiet) {
      h.onStart = (hh) => onFlap({ key: L.key, size: clamp(piece.height / 9, 0.2, 1), up: hh.open > 0.5, pan: clamp((L.x - 10) / 12, -1, 1), distance: 0 });
    }
    frame.add(h.group);
    piece.node.userData.caption = L.cap || L.key;
    if (L.play) piece.node.userData.play = L.play;
    const it = { key: L.key, cap: L.cap || L.key, play: L.play || null, piece, x: L.x, y: L.y, h, layer: 0, child: false, height: piece.height, lift0: 0, fx: { dx: 0, dz: 0, rise: 0, tilt: 0 } };
    items.push(it);
    byKey[L.key] = it;
    if (L.play) byPlay[L.play] = it;
    if (piece.child) {   // 冰块立在箱盖上，随箱盖一起折平
      const ch = piece.child;
      ch.h.group.traverse((o) => { o.userData.caption = ch.caption; });
      ch.h.onStart = (hh) => onFlap({ key: 'ice', size: 0.45, up: hh.open > 0.5, pan: clamp((L.x - 10) / 12, -1, 1), distance: 0 });
      items.push({ key: 'ice', cap: ch.caption, play: null, piece: { height: ch.height }, x: L.x, y: L.y, h: ch.h, layer: 0, child: true, lift: 1.05, height: ch.height, lift0: 0, fx: { dx: 0, dz: 0, rise: 0, tilt: 0 } });
    }
    if (i % 3 === 2) await tick();   // 每折几件就让出一次主线程，界面不至于卡住
  }
  await tick();

  // ---- 实测：折平 / 展开两种状态下每件纸件在机关框里的真实占位 ----
  // （手写的 fp 靠不住：盒子 / 棱柱折平后是一张展开图，比正面宽得多；量出来的才准）
  const parent = frame.parent, holder = new THREE.Group(), fy = frame.position.y;
  const measure = () => {
    holder.add(frame);
    frame.updateMatrixWorld(true);          // 换了父级：先刷新，否则量到的是书页坐标系里的旧值
    const boxes = items.map((it) => { const b = new THREE.Box3().setFromObject(it.h.group); return { x0: b.min.x, x1: b.max.x, z0: b.min.z, z1: b.max.z, y0: b.min.y - fy, y1: b.max.y - fy }; });
    if (parent) parent.add(frame);
    return boxes;
  };
  for (const it of items) it.h.reset(0);
  const folded = measure();
  await tick();
  for (const it of items) it.h.reset(1);
  const opened = measure();
  await tick();
  items.forEach((it, i) => {
    it.height = Math.max(0.2, opened[i].y1);                       // 展开后的高度：镜头对焦与音效大小
    it.lift0 = it.child ? 0 : Math.max(0, -0.09 - folded[i].y0);   // 折平后往页面里戳的（盒子背板、垫条）：折平时垫高一点
    it.rect = { x0: folded[i].x0, x1: folded[i].x1, y0: -folded[i].z1, y1: -folded[i].z0 };   // 页面坐标里的折平占位
  });

  // ---- 折平堆栈求解器 ----
  const overlap = (a, b) => a.x0 < b.x1 - 0.02 && b.x0 < a.x1 - 0.02 && a.y0 < b.y1 - 0.02 && b.y0 < a.y1 - 0.02;
  const placed = [];
  let maxLayer = 0;
  for (const it of [...items].filter((i) => !i.child).sort((a, b) => b.y - a.y)) {   // 远的先放，占低层
    const r = it.rect;
    const used = new Set(placed.filter((p) => overlap(p.r, r)).map((p) => p.layer));
    let layer = 0;
    while (used.has(layer)) layer++;
    it.layer = layer; placed.push({ r, layer });
    maxLayer = Math.max(maxLayer, layer);
    if (r.y1 > pageDepth + 0.05 || r.x0 < 0.15 || r.x1 > 19.9) console.warn(`第${chapter}章：「${it.key}」折平后超出页面`, { x0: +r.x0.toFixed(2), x1: +r.x1.toFixed(2), y0: +r.y0.toFixed(2), y1: +r.y1.toFixed(2) });
  }

  // 展开顺序：近的先起；同一排里层高的先起。折叠顺序相反。
  const order = items.filter((i) => !i.child).sort((a, b) => a.y - b.y || b.layer - a.layer);
  const children = items.filter((i) => i.child);
  let state = 0;

  const hook = {
    chapter, items, order, byPlay, byKey,
    popHeight: BASE + maxLayer * LAYER + 0.1,
    maxLayer,
    maxHeight: items.reduce((m, it) => Math.max(m, it.height || 0), 0),
    open(delay = 0) {
      state = 1;
      order.forEach((it, i) => it.h.set(1, delay + i * 0.075));
      children.forEach((it) => it.h.set(1, delay + 1.15));
    },
    close(delay = 0) {
      state = 0;
      children.forEach((it) => it.h.set(0, delay));
      [...order].reverse().forEach((it, i) => it.h.set(0, delay + 0.1 + i * 0.055));
    },
    reset(up) {
      state = up ? 1 : 0;
      for (const it of items) it.h.reset(up ? 1 : 0);
      hook.update(0, 0);
    },
    update(dt, t) {
      for (const it of items) {
        const p = it.h.update(dt);
        if (it.child) continue;
        const e = p * p * (3 - 2 * p), f = it.fx;
        // 玩法给的偏移（rise / tilt / dx / dz）随展开进度缩放：折平时一律归零，合上书不会戳出去
        it.h.pivot.rotation.x += f.tilt * e;
        it.h.group.position.set(it.x + f.dx * e, BASE + (it.layer * LAYER + it.lift0) * (1 - e) + f.rise * e, -it.y + f.dz * e);
        if (it.piece.sway) it.h.sway = windSway(t, it.x, pageDepth / 2 - it.y, { amp: it.piece.sway, heroHeight: 3, phase: it.x * 0.7 });
        if (it.piece.flap) it.piece.flap(t, clamp(p, 0, 1));
      }
    },
    /** key -> { x, y, height, cap }，供镜头对焦与图注。 */
    pieces: Object.fromEntries(items.map((it) => [it.cap, { x: it.x, y: it.y, height: it.height, lift: it.lift || 0, cap: it.cap, key: it.key }])),
    roots: items.filter((i) => !i.child).map((i) => i.piece.node),
    /** 有纸片正在展开 / 折叠（或正等着轮到它）。 */
    get busy() { return items.some((it) => it.h.pending || Math.abs(it.h.p - it.h.open) > 0.004); },
    get state() { return state; },
  };
  hook.reset(false);
  // 折平后的实际堆叠高度（实测，而不是按层数估算）：书页翻过去时要在下面给它留出这么多空间
  holder.add(frame);
  frame.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(frame);
  let low = null, lowY = Infinity;
  for (const it of items) { const b = new THREE.Box3().setFromObject(it.h.group); if (b.min.y - fy < lowY) { lowY = b.min.y - fy; low = it; } }
  if (parent) parent.add(frame);
  const top = bb.max.y - fy, bottom = bb.min.y - fy;
  hook.foldedTop = +top.toFixed(3);
  hook.foldedBottom = +bottom.toFixed(3);
  hook.popHeight = Math.max(BASE + maxLayer * LAYER + 0.1, top + 0.02);
  if (bottom < -0.1) console.warn(`第${chapter}章：「${low?.key}」折平后往页面里戳 ${(-bottom).toFixed(2)}`);
  return hook;
}
