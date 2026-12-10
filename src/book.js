// 书本机械：两块书板 + 八张书页（leaf），每张 leaf 有正面（recto）与背面（verso）两张印刷卡，
// 绕订口（x = 0）刚性翻转；柔性书脊是一条随书板边缘弯曲的布带；书桌是一块深色台面加一张皮垫。
//
// 坐标：单位 cm。订口在 x = 0，书口朝 +x（合上时）/ -x（翻过去之后）。leaf 的局部原点在订口、底面（recto 朝上时
// 的下表面），绕 Z 轴转 theta：0 = 躺在右侧，PI = 躺在左侧。页面印刷坐标 (X, Y) → 世界 (X, ·, PD/2 - Y)。
import * as THREE from 'three';
import { makeCard, paperMaterial } from 'papercraft/paperkit-3d.js';
import { smootherstep } from 'papercraft/paper-motion.js';
import {
  C, pageRect, ellipsePts, printPage,
  paintCover, paintLabel, paintMedallion, paintTextPage, paintColophon,
  paintEndpaper, paintBlotter, paintSpine,
} from './prints.js';
import { paintGroundOf } from './grounds.js';
import { CHAPTERS } from './story.js';

export const DIM = {
  PW: 20, PD: 27,          // 页面 20 x 27
  bC: 0.24,                // 书板厚
  bP: 0.12,                // 书页厚
  bleed: 0.45,             // 书板比书芯多出的出血
  gut: 0.35,               // 翻页时订口向外让出的距离
  arc: 0.22,               // 翻页时铰接点抬起的弧高
  paste: 0.04,             // 裱在书板内侧的环衬纸厚
  inlay: 0.1,              // 封面书名签 / 徽章嵌进书板的深度
  // 每世界单位的印刷像素。这张表直接决定 Canvas2D 的合成面积（代价随面积平方涨）：
  // 正文页（text）保持清晰，其余按「看不见差别」的下限收了一档。
  ppu: { cover: 54, ground: 48, text: 44, plate: 32, cloth: 32, blotter: 22, spine: 34 },
};

export const LEAVES = 10;        // 0 = 封面板，1..8 = 章节页，9 = 封底板
export const LAST_SPREAD = 8;    // 跨页 0..8：跨页 s 的左页 = leaf s 的 verso，右页 = leaf s+1 的 recto

/** 布面（书板内侧、封底）。 */
const paintCloth = (P) => {
  P.gradient(C.cloth, C.clothDeep, 0.3);
  P.marks('hatch', { color: '#0d1c1a', alpha: 0.16, size: 0.045, units: true, angle: 0.6, width: 1.1 });
  P.marks('hatch', { color: '#7fa8a2', alpha: 0.07, size: 0.045, units: true, angle: -0.6, width: 1.1 });
  P.felt(0.8);
  P.innerShade('#0a1614', { dx: 0.02, dy: -0.02, alpha: 0.45, blurPx: 14 });
};

const insetRect = (r, d) => [[r[0][0] + d, r[0][1] + d], [r[1][0] - d, r[1][1] + d], [r[2][0] - d, r[2][1] - d], [r[3][0] + d, r[3][1] - d]];

/** 每张 leaf 的内容计划：leaf k（1..8）的正面是第 k 章的机关页，背面是第 k+1 章的文字页。 */
function planOf(k) {
  if (k === 0) return { board: true, recto: 'cover', verso: 'text', ch: 1 };
  if (k === LEAVES - 1) return { board: true, recto: 'endpaper', verso: 'cloth' };
  return { board: false, recto: 'ground', ch: k, verso: k === LEAVES - 2 ? 'colophon' : 'text', chV: k + 1 };
}

// ---------------------------------------------------------------------------------------------------------------
// 一张 leaf：两块背靠背的印刷卡 + 各自的“面框”（面框的局部 z 朝外，原点在外表面）
// ---------------------------------------------------------------------------------------------------------------
class Leaf {
  constructor(book, index) {
    this.book = book; this.index = index;
    this.board = index === 0 || index === LEAVES - 1;
    this.t = this.board ? DIM.bC : DIM.bP;
    this.pop = 0;                       // 立在它正面上的立体件折平后的堆叠高度
    this.theta = 0; this.turn = null;
    this.W = this.board ? DIM.PW + DIM.bleed : DIM.PW;
    this.Y0 = this.board ? -DIM.bleed : 0;
    this.Y1 = this.board ? DIM.PD + DIM.bleed : DIM.PD;
    this.rect = [[0, this.Y0], [this.W, this.Y0], [this.W, this.Y1], [0, this.Y1]];

    this.group = new THREE.Group();
    this.group.name = `leaf${index}`;
    this.group.position.z = DIM.PD / 2;                 // 局部 z ∈ [-PD, 0] → 世界 z ∈ [-PD/2, PD/2]
    // 正面框：局部 (x, y, z) → leaf (x, z, -y) + (0, t, 0)
    this.recto = new THREE.Group();
    this.recto.rotation.x = -Math.PI / 2;
    this.recto.position.y = this.t;
    // 背面框：局部 (x, y, z) → leaf (W - x, -z, -y)
    const outer = new THREE.Group();
    outer.rotation.y = Math.PI;
    outer.position.x = this.W;
    this.verso = new THREE.Group();
    this.verso.rotation.x = Math.PI / 2;
    outer.add(this.verso);
    // 机关框：局部 y 朝上、z 朝镜头，原点在正面外表面；立体件按页面坐标 (X, Y) 放在 (X, 层高, -Y)
    this.popFrame = new THREE.Group();
    this.popFrame.position.y = this.t;
    this.group.add(this.recto, outer, this.popFrame);
  }

  /** 在某个面框里贴一张印刷卡（z 默认贴在面内，负值向里）。 */
  card(frame, pts, paint, { thickness, ppu, seed = 1, holes = null, effects = 1, z = -thickness / 2, edgeWidth = 0.05 }) {
    const m = makeCard(pts, { paper: this.book.paper, thickness, edgeWidth, paint, folds: [], back: false, contact: null, pxPerUnit: ppu, seed, holes, effects });
    m.position.z = z;
    frame.add(m);
    return m;
  }

  /** 翻页：dir > 0 从右翻到左，dir < 0 从左翻回右。 */
  startTurn(dir, yFrom, yTo, dur) { this.turn = { dir, u: 0, dur, yFrom, yTo }; }

  step(dt) {
    const T = this.turn;
    if (!T) return true;                 // 动画被外部重排清掉了：当作已经落定
    T.u = Math.min(1, T.u + dt / T.dur);
    const e = smootherstep(0, 1, T.u), k = Math.sin(Math.PI * T.u);
    this.theta = Math.PI * (T.dir > 0 ? e : 1 - e);
    this.group.position.x = -DIM.gut * k;
    this.group.position.y = T.yFrom + (T.yTo - T.yFrom) * smootherstep(0.45, 1, T.u) + DIM.arc * k;
    this.group.rotation.z = this.theta;
    if (T.u >= 1) { this.turn = null; return true; }
    return false;
  }

  rest(left, y) {
    this.turn = null;
    this.theta = left ? Math.PI : 0;
    this.group.position.x = 0;
    this.group.position.y = y;
    this.group.rotation.z = this.theta;
  }
}

// ---------------------------------------------------------------------------------------------------------------
// 柔性书脊：连接封底板与封面板订口边缘的一条布带（截面为二次贝塞尔）
// ---------------------------------------------------------------------------------------------------------------
class Spine {
  constructor(book, len) {
    const print = printPage(book.paper, pageRect(1.9, len), paintSpine, { pxPerUnit: DIM.ppu.spine, seed: 3 });
    const tex = new THREE.CanvasTexture(print.canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = book.paper.map.anisotropy;
    this.N = 14; this.len = len;
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1, this.N, 1),
      paperMaterial({ map: tex, normalMap: book.paper.normalMap, normalScale: 0.5, side: THREE.DoubleSide }),
    );
    this.mesh.castShadow = true; this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
    this._a = new THREE.Vector3(); this._b = new THREE.Vector3(); this._c = new THREE.Vector3();
  }

  update(front, back) {
    const A = this._a.set(0, back.group.position.y + back.t / 2, 0);
    const B = this._b.set(front.group.position.x - Math.sin(front.theta) * front.t / 2, front.group.position.y + Math.cos(front.theta) * front.t / 2, 0);
    const C = this._c.copy(A).add(B).multiplyScalar(0.5);
    C.x -= 0.3 + 0.32 * A.distanceTo(B);
    const pos = this.mesh.geometry.attributes.position, z0 = this.len / 2, N = this.N;
    for (let i = 0; i <= N; i++) {
      const s = i / N, m = 1 - s;
      const x = m * m * A.x + 2 * m * s * C.x + s * s * B.x, y = m * m * A.y + 2 * m * s * C.y + s * s * B.y;
      pos.setXYZ(i, x, y, -z0);            // 第一排：v = 1（书脊远端）
      pos.setXYZ(N + 1 + i, x, y, z0);     // 第二排：v = 0（书脊近端）
    }
    pos.needsUpdate = true;
    this.mesh.geometry.computeVertexNormals();
  }
}

// ---------------------------------------------------------------------------------------------------------------
// 书
// ---------------------------------------------------------------------------------------------------------------
export class Book {
  constructor({ paper }) {
    this.paper = paper;
    this.root = new THREE.Group();
    this.leaves = [];
    for (let i = 0; i < LEAVES; i++) { const L = new Leaf(this, i); this.leaves.push(L); this.root.add(L.group); }
    this.spread = -1;                  // -1 = 合上
    this.turning = null;
    this.closing = null;               // 正在合书：一串依次翻回右边的 leaf
    this.cues = [];
    this.hooks = {};                   // leaf index -> 立体件控制器 { open, close, reset, update }
    this.live = new Set();             // 正在渲染 / 更新的机关页（其余的折平后被书页盖住，看不见）
    this.moving = false;               // 这一帧有没有东西在动（决定要不要重画阴影贴图）
    this.spineDirty = true;
    this.onTurn = null;                // (leaf, dir) => void
    this.onSettled = null;             // (spread) => void
    this.hookBuilder = null;           // (leafIndex) => 立体件控制器
    this.built = new Set();
    this.spine = null;
    this.desk = null;
  }

  // ---- 堆叠高度 -------------------------------------------------------------------------------------------------
  /** leaf k 躺在右侧时铰接点的高度：它下面所有 leaf 的厚度 + 各自正面上的立体件。 */
  pivotR(k) { let y = 0; for (let j = k + 1; j < LEAVES; j++) y += this.leaves[j].t + this.leaves[j].pop; return y; }
  /** leaf k 躺在左侧时铰接点的高度：它下面（更早翻过来）的 leaf 顶面 + 自己的厚度与立体件。 */
  pivotL(k) { let y = this.leaves[0].t; for (let j = 1; j <= k; j++) y += this.leaves[j].t + this.leaves[j].pop; return y; }

  layout() {
    for (let k = 0; k < LEAVES; k++) { const L = this.leaves[k], left = k <= this.spread; L.rest(left, left ? this.pivotL(k) : this.pivotR(k)); }
    this.spineDirty = true;
    this.cull();
  }

  /**
   * 只让看得见的机关页参与渲染与更新：右堆顶上那一页（展开的），以及正在翻的那一页和它的邻页。
   * 其余章节的纸件折平后压在书页之间，画了也看不见——八章一共一百多件，这是最大的一笔开销。
   */
  cull() {
    const s = this.spread, t = this.turning ? this.turning.index : -1, dir = this.turning ? this.turning.turn.dir : 0;
    this.live.clear();
    for (const k in this.hooks) {
      const i = Number(k), on = i === s + 1 || i === t || i === t + dir;
      this.leaves[i].popFrame.visible = on;
      if (on) this.live.add(i);
    }
  }

  // ---- 书桌 -----------------------------------------------------------------------------------------------------
  buildDesk() {
    const g = new THREE.Group();
    const map = this.paper.map.clone(); map.repeat.set(90, 90); map.needsUpdate = true;
    const nrm = this.paper.normalMap.clone(); nrm.repeat.set(90, 90); nrm.needsUpdate = true;
    const desk = new THREE.Mesh(new THREE.PlaneGeometry(540, 540), paperMaterial({ color: '#4a3022', map, normalMap: nrm, normalScale: 0.5 }));
    desk.rotation.x = -Math.PI / 2; desk.position.set(4, -0.075, 0); desk.receiveShadow = true;
    const blotter = makeCard([[-28, -22], [38, -22], [38, 22], [-28, 22]], {
      paper: this.paper, thickness: 0.06, edgeWidth: 0.07, paint: paintBlotter, folds: [], back: false, contact: null, pxPerUnit: DIM.ppu.blotter, seed: 5,
    });
    blotter.rotation.x = -Math.PI / 2; blotter.position.set(0, -0.03, 0);
    g.add(desk, blotter);
    this.desk = g;
    return g;
  }

  buildSpine() {
    this.spine = new Spine(this, DIM.PD + 2 * DIM.bleed);
    this.root.add(this.spine.mesh);
    this.spine.update(this.leaves[0], this.leaves[LEAVES - 1]);
    return this.spine;
  }

  // ---- 印刷一张 leaf ---------------------------------------------------------------------------------------------
  async buildLeaf(k, tick = async () => {}) {
    if (this.built.has(k)) return this.leaves[k];
    this.built.add(k);
    const L = this.leaves[k], plan = planOf(k), P = DIM.ppu;
    if (k === 0) {
      // 封面：布面卡上开两个孔，书名签与徽章嵌进去（压凹），翻开后不会顶到桌面
      const label = [[4.825, 17.6], [15.625, 17.6], [15.625, 23.0], [4.825, 23.0]];
      const med = ellipsePts(10.225, 11.6, 4.2, 4.8, 80);
      const clothT = L.t - DIM.inlay;
      L.card(L.recto, L.rect, paintCover, { thickness: clothT, ppu: P.cover, seed: 11, holes: [label, med] });
      await tick();
      L.card(L.recto, insetRect(label, 0.03), paintLabel, { thickness: DIM.inlay, ppu: P.cover, seed: 12, z: -clothT + DIM.inlay / 2 });
      await tick();
      L.card(L.recto, ellipsePts(10.225, 11.6, 4.17, 4.77, 80), paintMedallion, { thickness: 0.08, ppu: P.cover, seed: 13, z: -clothT + 0.04 });
      await tick();
      // 封二：布面 + 裱上去的第一章文字页
      const a = L.t / 2 - DIM.paste;
      L.card(L.verso, L.rect, paintCloth, { thickness: a, ppu: P.cloth, seed: 14, z: -DIM.paste - a / 2 });
      await tick();
      L.card(L.verso, pageRect(DIM.PW, DIM.PD), paintTextPage(CHAPTERS[0], { pageNo: 1 }), { thickness: DIM.paste, ppu: P.text, seed: 15, z: -DIM.paste / 2 });
    } else if (k === LEAVES - 1) {
      const a = L.t / 2 - DIM.paste;
      L.card(L.recto, L.rect, paintCloth, { thickness: a, ppu: P.cloth, seed: 91, z: -DIM.paste - a / 2 });
      await tick();
      L.card(L.recto, pageRect(DIM.PW, DIM.PD), paintEndpaper, { thickness: DIM.paste, ppu: P.plate, seed: 92, z: -DIM.paste / 2 });
      await tick();
      L.card(L.verso, L.rect, paintCloth, { thickness: L.t / 2, ppu: 20, seed: 93 });
    } else {
      L.card(L.recto, L.rect, paintGroundOf(plan.ch), { thickness: L.t / 2, ppu: P.ground, seed: 20 + k });
      await tick();
      const versoPaint = plan.verso === 'colophon' ? paintColophon : paintTextPage(CHAPTERS[plan.chV - 1], { pageNo: plan.chV * 2 - 1 });
      L.card(L.verso, L.rect, versoPaint, { thickness: L.t / 2, ppu: P.text, seed: 40 + k });
    }
    await tick();
    return L;
  }

  /** 机关页的搭建器：(leafIndex) => Promise<hook>。翻页 / 跳转时按需搭建。 */
  setHookBuilder(fn) { this.hookBuilder = fn; }

  /**
   * 确保这些 leaf 已经印好、它们的机关页已经搭好（正好搭到 top，不多铺一页——多铺的那一页
   * 是每次翻页凭空多出来的一个立体件，代价最大）。异步：搭建过程会让出主线程，界面不会卡住。
   */
  async ensure(...ks) {
    const top = Math.max(0, ...ks);
    for (let k = 0; k <= Math.min(LEAVES - 1, top); k++) if (!this.built.has(k)) await this.buildLeaf(k);
    for (let k = 1; k <= Math.min(LEAVES - 2, top); k++) if (!this.hooks[k] && this.hookBuilder) this.attach(k, await this.hookBuilder(k));
  }

  /** 把立体件控制器挂到某张 leaf 上（它的正面就是机关页）。 */
  attach(leafIndex, hook) {
    this.hooks[leafIndex] = hook;
    this.leaves[leafIndex].pop = hook.popHeight || 0;
    // 合书途中不能重排：layout() 会把正在翻的纸页按停（turn 清空）。只更新一下可见性。
    if (this.closing) { this.cull(); return; }
    if (!this.turning) { this.layout(); } else this.cull();   // 堆叠高度变了：重新排一遍
  }

  // ---- 翻页 -----------------------------------------------------------------------------------------------------
  get busy() { return this.turning !== null || this.closing !== null; }

  /**
   * 合上书：左边所有 leaf 一次翻回右边（最上面那张先动，依次错落），全部落定后 spread = -1。
   * 机关页此刻都已经折平（翻过来的时候折的），所以只需要翻纸页。
   */
  close() {
    if (this.turning || this.closing || this.spread < 0) return false;
    this.closing = [];
    for (let k = this.spread, i = 0; k >= 0; k--, i++) {
      const L = this.leaves[k];
      L.startTurn(-1, this.pivotL(k), this.pivotR(k), L.board ? 1.7 : 1.25);
      this.closing.push({ L, wait: i * 0.11 });
    }
    this.spread = -1;
    this.cues.length = 0;
    for (const k in this.hooks) this.hooks[k].close();
    this.cull();
    return true;
  }

  next() {
    if (this.turning || this.spread >= LAST_SPREAD) return false;
    this._turn(this.spread + 1, +1);
    return true;
  }

  prev() {
    if (this.turning || this.spread <= -1) return false;
    this._turn(this.spread, -1);
    return true;
  }

  _turn(k, dir) {
    const L = this.leaves[k];
    const from = dir > 0 ? this.pivotR(k) : this.pivotL(k);
    const to = dir > 0 ? this.pivotL(k) : this.pivotR(k);
    this.spread += dir;
    L.startTurn(dir, from, to, L.board ? 2.2 : 1.6);
    this.turning = L;
    this.cues.length = 0;
    this.cull();
    // 机关页上的立体件：封面掀开时升起，翻过机关页之前折平
    const hook = this.hooks[k], nextHook = this.hooks[k + 1], prevHook = this.hooks[k - 1];
    if (dir > 0) {
      if (hook) this.cue(0.0, () => hook.close());
      if (nextHook) this.cue(k === 0 ? 0.62 : 0.9, () => nextHook.open());
    } else {
      if (hook) this.cue(k === 0 ? 0.3 : 0.86, () => hook.open());
      if (prevHook) this.cue(0.0, () => prevHook.close());
    }
    if (this.onTurn) this.onTurn(L, dir);
  }

  cue(u, fn) { this.cues.push({ u, fn, done: false }); }

  /** 立刻跳到某个跨页（截图 / 调试用）：-1 = 合上。 */
  async jump(spread) {
    this.turning = null; this.closing = null; this.cues.length = 0;
    this.spread = Math.max(-1, Math.min(LAST_SPREAD, spread));
    await this.ensure(this.spread, this.spread + 1);
    this.layout();
    for (const k in this.hooks) this.hooks[k].reset(Number(k) === this.spread + 1);
    this.cull();
    this.spine?.update(this.leaves[0], this.leaves[LEAVES - 1]);
    this.spineDirty = false;
  }

  update(dt, t) {
    const L = this.turning;
    let moving = false;
    if (L) {
      const u = L.turn.u;
      for (const c of this.cues) if (!c.done && u >= c.u) { c.done = true; c.fn(); }
      if (L.step(dt)) {
        this.turning = null;
        this.layout();
        if (this.onSettled) this.onSettled(this.spread);
      } else moving = true;
    }
    if (this.closing) {
      let pending = false;
      for (const c of this.closing) {
        if (c.wait > 0) { c.wait -= dt; pending = true; continue; }
        if (!c.L.step(dt)) pending = true;
      }
      moving = true;
      if (!pending) {
        this.closing = null;
        this.layout();
        if (this.onSettled) this.onSettled(this.spread);
      }
    }
    for (const k of this.live) {
      const h = this.hooks[k];
      if (!h) continue;
      h.update(dt, t);
      if (h.busy) moving = true;
    }
    this.moving = moving;
    if (moving || this.spineDirty) { this.spine?.update(this.leaves[0], this.leaves[LEAVES - 1]); this.spineDirty = false; }
  }
}
