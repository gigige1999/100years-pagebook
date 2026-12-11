// 主程序：渲染器、灯光与微距镜头、镜头状态机（封面 / 跨页 / 特写）、输入、声音与配乐、截图钩子。
import * as THREE from 'three';
import { paperTextures, paperLights, enableSoftShadows, PaperPost, PAPER_LIGHT } from 'papercraft/paperkit-3d.js';
import { PaperSound } from 'papercraft/paper-sound.js';
import { FeltPianoPlayer } from 'papercraft/paper-music.js';
import { Book, DIM, LEAVES, LAST_SPREAD } from './book.js';
import { buildSpread } from './spread.js';
import { createUI } from './ui.js';
import { initPlatform, loadProgress, saveProgress, log } from './platform.js';
import { ACCOUNT, gateEnabled, inContainer, isFollowed, loadFollow, markFollowed, openFollowLink } from './follow.js';
import { makeGame } from './games.js';
import { HINTS, SCORE, CAPTIONS, CHAPTERS } from './story.js';

const Q = new URLSearchParams(location.search);
const ui = createUI();
const rad = THREE.MathUtils.degToRad;
const clamp = THREE.MathUtils.clamp;
const CN = '一二三四五六七八';
const SHOT = Q.get('shot');                 // ?shot=cover|spread|scene[&n=跨页][&piece=图注键][&ui=0]
const paint = () => new Promise((r) => { let done = false; const f = () => { if (!done) { done = true; r(); } }; requestAnimationFrame(f); setTimeout(f, 60); });

window.addEventListener('error', (e) => ui.fail(`出错了：${e.message}`));
window.addEventListener('unhandledrejection', (e) => ui.fail(`出错了：${e.reason?.message || e.reason}`));

// ---- 渲染器、纸、灯光、镜头 --------------------------------------------------------------------------------------
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!SHOT });   // 截图钩子要留住最后一帧
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.BasicShadowMap;      // PCSS 补丁读原始深度
document.getElementById('stage').appendChild(renderer.domElement);
const canvas = renderer.domElement;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#1c110b');
const camera = new THREE.PerspectiveCamera(26, 16 / 9, 5, 400);
const paper = paperTextures(renderer, { color: '#f6efe2', seed: 4, unitsPerTile: 5, fibres: 1.5, mottle: 0.08, normalStrength: 3 });

const lights = paperLights(scene, {
  target: new THREE.Vector3(0, 0, 0), keyDir: [-0.78, 0.95, 0.58], key: '#ffdcb2', keyIntensity: 3.0,
  fill: '#f2dcc2', fillIntensity: 0.8, fillDir: [0.45, 0.5, 1.0], sky: '#fff0da', ground: '#b39a78', skyIntensity: 0.42,
  shadowExtent: 34, distance: 70, mapSize: 2048,
});
PAPER_LIGHT.leak.value.set('#a0602c');               // 阴影里透出的暖色：马孔多的土
enableSoftShadows(lights.key, { softness: 0.26, maxPenumbra: 1.4, blockerSamples: 8, filterSamples: 12 });
renderer.shadowMap.autoUpdate = false;              // 阴影贴图按需重画（见 frame()）
renderer.info.autoReset = false;                     // 统计一整帧的绘制调用（调试用）

const post = new PaperPost(renderer, scene, camera, {
  haze: '#d8bf8e', hazeStart: 44, hazeEnd: 130, hazeAmount: 0.22, focusBand: 0.3, ramp: 0.3, maxBlur: 16,
  tint: [1.03, 0.985, 0.98], saturation: 0.96, greenDesat: 0.3, exposure: 0.84, contrast: 1.16, vignette: 0.05,
  taps: 22,                                          // 景深采样：40 → 22，肉眼看不出差别，逐像素开销减半
});

// ---- 镜头：三个取景（封面 / 跨页 / 特写），目标值阻尼逼近；拖动与滚轮只改偏移 ------------------------------------
const rig = { target: new THREE.Vector3(10.2, 0.8, 0.6), yaw: -13, pitch: 52, dist: 60, goal: null, u: { yaw: 0, pitch: 0, zoom: 1 }, punch: null, punchK: 0 };
const _cam = new THREE.PerspectiveCamera(), _v = new THREE.Vector3();

/** 镜头轻轻推近一下再回来（通关时用）。 */
function punch(dur = 1.0, amp = 0.065) { rig.punch = { t: 0, dur, amp }; }

/** 让一个包围盒在给定取景里刚好落进画面（margin = 占画面半幅的比例）的最近距离。 */
function fitDist(box, target, yawDeg, pitchDeg, margin) {
  const pts = [];
  for (const x of [box[0][0], box[1][0]]) for (const y of [box[0][1], box[1][1]]) for (const z of [box[0][2], box[1][2]]) pts.push(new THREE.Vector3(x, y, z));
  _cam.fov = camera.fov; _cam.aspect = camera.aspect; _cam.near = camera.near; _cam.far = camera.far; _cam.updateProjectionMatrix();
  const yaw = rad(yawDeg), pitch = rad(pitchDeg), t = new THREE.Vector3(...target);
  const place = (d) => { _cam.position.set(t.x + Math.sin(yaw) * Math.cos(pitch) * d, t.y + Math.sin(pitch) * d, t.z + Math.cos(yaw) * Math.cos(pitch) * d); _cam.lookAt(t); _cam.updateMatrixWorld(); };
  let lo = 4, hi = 320;
  for (let i = 0; i < 26; i++) {
    const d = (lo + hi) / 2;
    place(d);
    let ok = true;
    for (const p of pts) { _v.copy(p).project(_cam); if (Math.abs(_v.x) > margin || Math.abs(_v.y) > margin) { ok = false; break; } }
    if (ok) hi = d; else lo = d;
  }
  return hi;
}

const VIEWS = {
  cover: () => ({ target: [10.2, 0.9, 0.5], yaw: -9, pitch: 50, box: [[-0.5, 0, -13.95], [20.45, 1.9, 13.95]], margin: 0.9, lens: { focusBand: 0.62, ramp: 0.5, maxBlur: 6 } }),
  spread: (s) => {
    const hk = hookOf(), top = hk ? Math.max(1.6, hk.maxHeight + 0.8) : 1.6;
    return { target: [0, 0.8, 0.5], yaw: 0, pitch: 50, box: [[-20.45, 0, -13.95], [20.45, top, 13.95]], margin: 0.9, lens: { focusBand: 0.48, ramp: 0.38, maxBlur: 11 } };
  },
  scene: (p) => {
    const y0 = p.top, y1 = p.top + p.h + (p.lift || 0) + 0.4;
    return { target: [p.x, y0 + (y1 - y0) * 0.42, p.z], yaw: -10, pitch: 36, box: [[p.x - p.r, y0, p.z - p.r], [p.x + p.r, y1, p.z + p.r]], margin: 0.6, lens: { focusBand: 0.28, ramp: 0.3, maxBlur: 16 } };
  },
};

function makeView(spec) {
  const target = new THREE.Vector3(...spec.target);
  return { target, yaw: spec.yaw, pitch: spec.pitch, dist: spec.dist ?? fitDist(spec.box, spec.target, spec.yaw, spec.pitch, spec.margin) };
}

function setView(spec, snap = false) {
  rig.goal = makeView(spec);
  rig.view = spec;
  if (spec.lens) Object.assign(post.o, spec.lens);   // 每个取景有自己的景深：跨页要整幅清楚，特写要浅景深
  if (snap) applyRig(1);
}

function applyRig(k) {
  const g = rig.goal;
  if (!g) return;
  rig.target.lerp(g.target, k);
  rig.yaw += (g.yaw - rig.yaw) * k;
  rig.pitch += (g.pitch - rig.pitch) * k;
  rig.dist += (g.dist - rig.dist) * k;
  const yaw = rad(rig.yaw + rig.u.yaw), pitch = rad(clamp(rig.pitch + rig.u.pitch, 20, 80)), d = rig.dist * rig.u.zoom * (1 - rig.punchK);
  camera.position.set(rig.target.x + Math.sin(yaw) * Math.cos(pitch) * d, rig.target.y + Math.sin(pitch) * d, rig.target.z + Math.cos(yaw) * Math.cos(pitch) * d);
  camera.lookAt(rig.target);
  camera.updateMatrixWorld();
  post.focus.copy(rig.target);
}

// ---- 声音 --------------------------------------------------------------------------------------------------------
const sfx = new PaperSound();
const music = new FeltPianoPlayer(SCORE);
let audio = false, muted = false;
function unlockAudio() {
  if (audio) return;
  audio = true;
  sfx.unlock();
  music.start();
}
function setMuted(m) { muted = m; sfx.setMuted(m); music.setMuted(m); ui.sound(!m); }

// ---- 状态 --------------------------------------------------------------------------------------------------------
const app = { mode: 'cover', focus: null };
let book = null;
let lastSavedSpread = null;

/** 当前跨页右页（第 book.spread + 1 张 leaf 的正面）上的机关页控制器。 */
const hookOf = () => (book && book.spread >= 0 ? book.hooks[book.spread + 1] : null);
/** 当前机关页表面的世界高度。 */
const pageTop = () => { const k = book.spread + 1; return book.pivotR(k) + book.leaves[k].t; };

function updateChrome() {
  const s = book.spread;
  let label = '封面';
  if (s < 0) { ui.chapter('', ''); ui.hint(HINTS.closed); }
  else {
    const ch = s <= 7 ? CHAPTERS[s] : null;
    label = ch ? `第${CN[s]}章 · ${ch.title}` : '尾声 · 羊皮卷';
    ui.chapter(ch ? `第${CN[s]}章 · ${ch.title}` : '完', ch ? ch.sub : '羊皮卷的最后一行');
    ui.hint(app.mode === 'scene' ? HINTS.scene : (s >= LAST_SPREAD ? HINTS.end : (gameOf() && !gameOf().done ? HINTS.game : HINTS.spread)));
  }
  ui.nav(s > -1, true);      // 最后一页的 › 是「合上书」，封面上的 › 是「翻开书」
  refreshTask();
  if (s !== lastSavedSpread) {      // 阅读进度记到云端，下次打开接着读
    lastSavedSpread = s;
    saveProgress(s, label);
    if (s >= 0) log('book:page', { spread: s, chapter: label });
  }
}

// ---- 每章的小机关（第二章起） ------------------------------------------------------------------------------
const games = {};
const gameCtx = {
  sfx,
  chime: (notes, o) => music.chime(notes, o),
  /** 通关：整页纸件依次弹跳（games.js 里统一触发）+ 一串上行琶音 + 一声纸响 + 镜头轻推 + 任务卡盖印。 */
  solved: () => {
    music.chime([48, 60, 64, 67, 72, 76, 79, 84], { vel: 0.15, step: 0.085 });
    sfx.flap({ key: 'solved', size: 0.9, up: true, pan: 0, distance: 0 });
    punch();
    refreshTask();
    const chapter = book ? book.spread + 1 : 0;
    if (chapter >= 2 && chapter <= 8) log('chapter:solved', { chapter });
  },
  /** 点错：任务卡抖一下。 */
  wrong: () => ui.taskShake(),
};
/** 当前跨页右页那一章的玩法（第一章与封底没有）。 */
function gameOf() {
  if (!book) return null;
  const ch = book.spread + 1, hook = book.hooks[ch];
  if (ch < 2 || ch > 8 || !hook) return null;
  return (games[ch] ??= makeGame(ch, hook, gameCtx));
}
let taskSig = '', taskDone = false;
/** 刷新任务卡。内容没变就不碰 DOM（主循环每帧都会调一次，第七章的提示行是在 tick 里变的）。 */
function refreshTask() {
  const g = gameOf();
  if (!g) { if (taskSig) { taskSig = ''; taskDone = false; ui.task(null); } return; }
  const [n, total] = g.progress();
  const brief = g.done ? g.solvedText : g.brief;
  const line = g.done ? '' : (g.line ? g.line() : '');
  const sig = `${g.title}|${brief}|${n}/${total}|${line}|${g.done}`;
  if (sig === taskSig) return;
  const wasDone = taskDone;
  taskSig = sig; taskDone = !!g.done;
  ui.task({ title: g.title, brief, n, total, line, done: g.done });
  if (taskDone && !wasDone && app.mode !== 'scene') ui.hint(HINTS.spread);   // 通关了：底部提示换成「可以翻页了」
}

// ---- 关注解锁：翻开第二章之前，先关注作者的小红书账号 -------------------------------------------------------
let gateOpen = false;
let gateResolve = null;

/** 弹一次关注解锁。已关注直接过；弹层里点了「已关注」返回 true，关掉返回 false。 */
function askFollow() {
  if (isFollowed()) return Promise.resolve(true);
  if (gateOpen) return Promise.resolve(false);
  gateOpen = true;
  ui.gateCanOpen(!inContainer());
  ui.gate(true);
  ui.hint('');
  return new Promise((resolve) => { gateResolve = resolve; });
}

function closeGate(ok) {
  if (!gateOpen) return;
  gateOpen = false;
  ui.gate(false);
  const resolve = gateResolve;
  gateResolve = null;
  if (resolve) resolve(ok);
}

ui.onGateGo(() => {
  if (!openFollowLink()) ui.hint('请在小红书里搜索并关注');
});
ui.onGateDone(async () => {
  await markFollowed();
  log('follow:unlocked');
  closeGate(true);
});
ui.onGateClose(() => closeGate(false));

let paging = false;   // 正在为翻页补搭机关页（搭建期间不让第二次翻页插进来）
let stitchTimer = 0;
/**
 * 翻页前把目标页印好、机关搭好。要现搭时给玩家一个「正在装订」的提示——
 * 让他知道是在等装订，而不是界面卡死了；装订很快时提示不会闪出来。
 */
async function ensurePages(...ks) {
  clearTimeout(stitchTimer);
  stitchTimer = setTimeout(() => ui.hint(HINTS.stitch), 140);
  try { await book.ensure(...ks); }
  finally { clearTimeout(stitchTimer); }
}
async function goNext() {
  if (!book || book.busy || paging || gateOpen) return;
  if (book.spread >= LAST_SPREAD) { await closeBook(); return; }
  // 第二章（跨页 1）要先关注：只在小红书包里生效（window.__SL_FOLLOW_GATE__）
  if (book.spread === 0 && gateEnabled() && !isFollowed()) {
    const ok = await askFollow();
    if (!ok) return;
  }
  if (app.mode === 'scene') leaveScene(true);
  paging = true;
  try { await ensurePages(book.spread + 2); } finally { paging = false; }
  book.next();
  if (book.spread === 0) { app.mode = 'spread'; setView(VIEWS.spread(0)); }
  ui.hint('');
}

/** 最后一页再往后：把整本书合上（左边所有书页一次翻回右边），回到封面。 */
async function closeBook() {
  if (!book || book.busy || paging || book.spread < 0) return;
  if (app.mode === 'scene') leaveScene(true);
  paging = true;
  try { await ensurePages(0); } finally { paging = false; }
  if (!book.close()) return;
  app.mode = 'cover'; app.focus = null;
  ui.caption(null);
  setView(VIEWS.cover());
  ui.hint('');
  sfx.flap({ key: 'close', size: 1, up: false, pan: 0, distance: 0 });
}

async function goPrev() {
  if (!book || book.busy || paging || gateOpen || book.spread <= -1) return;
  if (app.mode === 'scene') leaveScene(true);
  paging = true;
  try { await ensurePages(book.spread); } finally { paging = false; }
  book.prev();
  if (book.spread === -1) { app.mode = 'cover'; setView(VIEWS.cover()); }
  ui.hint('');
}

function focusPiece(cap, snap = false) {
  const p = hookOf()?.pieces[cap];
  if (!p) return;
  app.mode = 'scene'; app.focus = cap;
  setView(VIEWS.scene({ x: p.x, z: DIM.PD / 2 - p.y, h: p.height, lift: p.lift, r: Math.max(4.2, p.height * 0.95), top: pageTop() }), snap);
  ui.caption(CAPTIONS[cap]);
  if (!snap) music.chime([60, 64, 67, 72]);
  ui.hint(HINTS.scene);
}

function leaveScene(silent = false) {
  app.mode = 'spread'; app.focus = null;
  ui.caption(null);
  setView(VIEWS.spread(book.spread));
  if (!silent) ui.hint(HINTS.spread);
}

// ---- 拾取 --------------------------------------------------------------------------------------------------------
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), pagePlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1), _hit = new THREE.Vector3();
/** 画面逻辑尺寸：打包版竖屏时整页旋转 90°，逻辑宽高与屏幕宽高互换。 */
function viewSize() {
  const v = window.__slView;
  if (v && v.rot) return { w: Math.max(2, v.lw), h: Math.max(2, v.lh) };
  return { w: Math.max(2, innerWidth), h: Math.max(2, innerHeight) };
}
/** 屏幕坐标 → 画布内部坐标（旋转时由 orient.js 换算，两个轴互换）。 */
function localPoint(e) {
  const v = window.__slView;
  if (v && v.rot) return v.point(e.clientX, e.clientY);
  const r = canvas.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}
function aim(e) {
  const p = localPoint(e), w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
  ndc.set((p.x / w) * 2 - 1, -(p.y / h) * 2 + 1);
  ray.setFromCamera(ndc, camera);
}
function pickPiece(e) {
  const hook = hookOf();
  if (!hook || hook.state !== 1 || book.busy) return null;
  aim(e);
  for (const h of ray.intersectObjects(hook.roots, true)) {
    let o = h.object;
    while (o && !o.userData.caption && !o.userData.play) o = o.parent;
    if (o) return { cap: o.userData.caption || null, play: o.userData.play || null };
  }
  // 没打中任何纸件：玩法纸件就近吸附（细腿的椅子、蝴蝶的细茎、矮矮的标签都很难点中）
  const p = localPoint(e), w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
  let best = null, bd = 34;
  for (const it of hook.items) {
    if (it.child || !it.play) continue;
    _v.set(it.x, pageTop() + it.height * 0.5, DIM.PD / 2 - it.y).project(camera);
    const d = Math.hypot((_v.x * 0.5 + 0.5) * w - p.x, (-_v.y * 0.5 + 0.5) * h - p.y);
    if (d < bd) { bd = d; best = it; }
  }
  return best ? { cap: best.cap, play: best.play } : null;
}
function pickPage(e) {
  aim(e);
  const p = ray.ray.intersectPlane(pagePlane, _hit);
  if (!p || Math.abs(p.x) > 20.8 || Math.abs(p.z) > 14.2) return null;
  return p;
}

function click(e) {
  if (!book || book.busy) return;
  if (app.mode === 'cover') { goNext(); return; }
  const hit = pickPiece(e);
  if (hit?.play) {                                  // 玩法纸件：这一章的小机关没做完之前，这一下只归玩法
    const g = gameOf();
    if (g && !g.done) { if (g.hit(hit.play)) refreshTask(); return; }
  }
  if (hit?.cap) { focusPiece(hit.cap); return; }
  if (app.mode === 'scene') { leaveScene(); return; }
  const p = pickPage(e);
  if (!p) return;
  if (p.x > 0) goNext(); else goPrev();
}

// ---- 输入 --------------------------------------------------------------------------------------------------------
const ptr = { down: false, x: 0, y: 0, moved: 0 };
canvas.addEventListener('pointerdown', (e) => {
  unlockAudio(); markInput();
  const p = localPoint(e);
  ptr.down = true; ptr.x = p.x; ptr.y = p.y; ptr.moved = 0;
  canvas.setPointerCapture?.(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (!ptr.down) return;
  markInput();
  const p = localPoint(e);
  const dx = p.x - ptr.x, dy = p.y - ptr.y;
  ptr.x = p.x; ptr.y = p.y; ptr.moved += Math.abs(dx) + Math.abs(dy);
  rig.u.yaw = clamp(rig.u.yaw - dx * 0.16, -42, 42);
  rig.u.pitch = clamp(rig.u.pitch + dy * 0.12, -20, 24);
});
canvas.addEventListener('pointerup', (e) => { ptr.down = false; if (ptr.moved < 6) click(e); });
canvas.addEventListener('pointercancel', () => { ptr.down = false; });
canvas.addEventListener('wheel', (e) => { e.preventDefault(); markInput(); rig.u.zoom = clamp(rig.u.zoom * Math.exp(e.deltaY * 0.0012), 0.4, 1.25); }, { passive: false });
window.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  unlockAudio(); markInput();
  if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') { e.preventDefault(); goNext(); }
  else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); goPrev(); }
  else if (e.key === 'Escape') { if (gateOpen) closeGate(false); else if (app.mode === 'scene') leaveScene(); else ui.caption(null); }
  else if (e.key === 'm' || e.key === 'M') setMuted(!muted);
});
ui.onPrev(() => { unlockAudio(); goPrev(); });
ui.onNext(() => { unlockAudio(); goNext(); });
ui.onClose(() => { if (app.mode === 'scene') leaveScene(); else ui.caption(null); });
ui.onReset(() => { const g = gameOf(); if (g) { g.reset(); refreshTask(); } });
ui.onSound(() => { unlockAudio(); setMuted(!muted); });

// 渲染分辨率：先按屏幕像素比起步（上限 1.5），再按实测帧时间升降档（见 frame()）。
const QUALITY = { ratio: Math.min(devicePixelRatio || 1, 1.5), max: Math.min(devicePixelRatio || 1, 1.5), min: 0.75, ema: 16, n: 0, cool: 0 };

function resize() {
  const { w, h } = viewSize();
  renderer.setPixelRatio(QUALITY.ratio);
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  post.setSize(w, h);
  post.bandScale = Math.min(1, camera.aspect / (16 / 9));
  if (rig.view) setView(rig.view);
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', resize);
window.addEventListener('slview', resize);   // 打包版横屏适配转屏后重排

// ---- 预装订（空闲时铺后面的页） -------------------------------------------------------------------------------------
/** 让出一帧：优先用浏览器空闲时段，没有 requestIdleCallback 就等一小会儿。 */
const idleSlot = () => new Promise((r) => {
  if (window.requestIdleCallback) window.requestIdleCallback(() => r(), { timeout: 400 });
  else setTimeout(r, 32);
});

let prefetching = false;
let prefetchTimer = 0;
let lastInputAt = performance.now();
/** 玩家还在动（拖动 / 滚轮 / 按键 / 翻页）就别在后台折纸，免得把他正在看的画面抖掉。 */
const markInput = () => { lastInputAt = performance.now(); };
/**
 * 把 leaf 铺到 upto 为止，铺好就停。每次铺一页就让出主线程——玩家在看图注的时候顺手折下一页，
 * 而不是一打开就把整本书压在帧上。玩家开始翻页 / 切后台时立刻让路。
 */
async function prefetch(b, upto) {
  if (prefetching || Q.get('rest') === '0' || !b) return;
  prefetching = true;
  try {
    const last = Math.min(LEAVES - 1, upto);
    for (let k = 2; k <= last; k++) {
      if (!(await quiet(b))) return;
      if (!b.built.has(k)) await b.buildLeaf(k, paint);
      if (k <= LEAVES - 2 && !b.hooks[k] && b.hookBuilder) {
        if (!(await quiet(b))) return;
        b.attach(k, await b.hookBuilder(k));
      }
    }
  } finally {
    prefetching = false;
  }
}

/** 等玩家安静下来（没在翻页、没拖动、没按键，且标签页在前台）再继续折纸。 */
async function quiet(b) {
  while (performance.now() - lastInputAt < 1800 || b.busy || document.hidden) {
    if (Q.get('rest') === '0') return false;
    await new Promise((r) => setTimeout(r, 250));
  }
  return true;
}

// ---- 搭建 --------------------------------------------------------------------------------------------------------
async function build() {
  const t0 = performance.now();
  const mark = (label) => { if (Q.has('dbg')) console.log(`[dbg] t ${label} ${Math.round(performance.now() - t0)}ms`); };
  const book0 = new Book({ paper });
  scene.add(book0.root);
  ui.progress(0.05, '正在铺书桌……');
  scene.add(book0.buildDesk());
  book0.buildSpine();
  await paint();
  mark('desk');

  ui.progress(0.15, '正在烫金封面……');
  await book0.buildLeaf(0, paint);
  mark('cover');

  ui.progress(0.4, '正在印第一章的地面……');
  await book0.buildLeaf(1, paint);
  mark('ground');

  // 八章的机关页共用一个搭建器；翻到哪一章之前一定已经搭好（没搭好就当场搭）
  const makeHook = (k) => buildSpread({ chapter: k, paper, frame: book0.leaves[k].popFrame, pageDepth: DIM.PD, onFlap: (ev) => sfx.flap(ev), tick: paint });
  book0.setHookBuilder(makeHook);
  book0.attach(1, await makeHook(1));
  mark('pieces');

  // 载入阶段就多铺两张，前两次翻页不必现搭（这几秒玩家本来就在看进度条）
  ui.progress(0.62, '正在折第二章的纸件……');
  await book0.buildLeaf(2, paint);
  book0.attach(2, await makeHook(2));
  mark('chapter2');

  book0.layout();
  book0.onTurn = (L, dir) => sfx.flap({ key: `turn${L.index}`, size: L.board ? 0.95 : 0.62, up: dir > 0, pan: dir > 0 ? 0.15 : -0.15, distance: 0 });
  book0.onSettled = () => {
    updateChrome();
    // 落定 0.9s 后再铺下一页：刚翻过来的那一下不抢帧，玩家开始读的时候才在后面折
    clearTimeout(prefetchTimer);
    prefetchTimer = setTimeout(() => prefetch(book0, book0.spread + 2), 900);
  };
  book = book0;
  ready = true;
  ui.progress(1, '好了');

  // 预装订：只在浏览器空闲时、一页一页往后铺，而且只铺到「再翻两三页」为止。
  // 之前是一上来自后台把整本书（leaf 2..9）折完，打开后的三四秒帧率被压到 20fps、单帧卡 300ms。
}

// ---- 主循环 ------------------------------------------------------------------------------------------------------
let last = performance.now(), time = 0, frames = 0, pending = false, gen = 0, ready = false, shadowTick = 0;
function frame(now) {
  pending = false;
  const raw = now - last;
  const dt = Math.min(0.05, Math.max(0, raw / 1000));
  last = now; time += dt; frames++;
  if (ready) {            // 搭建期间不渲染（载入界面盖着画布），把 CPU 留给印刷与折纸
    if (book) book.update(dt, time);
    const g = gameOf();
    if (g && !book.busy && hookOf()?.state === 1) g.tick(dt, time);
    refreshTask();           // 提示行 / 进度可能刚在 tick 里变了
    if (rig.punch) {         // 通关时镜头轻推一下再回来
      const p = rig.punch;
      p.t += dt;
      const u = p.t / p.dur;
      if (u >= 1) { rig.punch = null; rig.punchK = 0; } else rig.punchK = Math.sin(Math.PI * u) ** 2 * p.amp;
    }
    applyRig(1 - Math.exp(-dt * 3.2));
    // 阴影贴图：翻页 / 纸片弹起时每帧重画；只有风吹的微微摆动时每 3 帧重画一次
    if (book?.moving || (shadowTick++ % 3) === 0) renderer.shadowMap.needsUpdate = true;
    renderer.info.reset();
    post.render(time);
    adaptQuality(raw);
    if (Q.has('dbg') && (frames % 60) === 0) console.log(`[dbg] fps ${(1000 / QUALITY.ema).toFixed(1)} ratio ${QUALITY.ratio.toFixed(2)} live ${[...book.live].join(',')} moving ${book.moving} calls ${renderer.info.render.calls} tris ${renderer.info.render.triangles}`);
  }
  schedule();
}

/**
 * 自适应分辨率：帧时间滑动平均 > 24ms 就降一档，< 12ms 且还没到上限就升一档。
 * 降档有冷却时间，避免在两档之间来回跳。
 */
function adaptQuality(ms) {
  if (SHOT || !document.hasFocus() || ms > 250) return;      // 截图 / 后台标签页的帧时间没有参考价值
  QUALITY.ema += (ms - QUALITY.ema) * 0.08;
  if (++QUALITY.n < 30) return;
  QUALITY.n = 0;
  if (QUALITY.cool > 0) { QUALITY.cool--; return; }
  const q = QUALITY;
  if (q.ema > 24 && q.ratio > q.min + 0.01) { q.ratio = Math.max(q.min, q.ratio - 0.25); q.cool = 2; }
  else if (q.ema < 12 && q.ratio < q.max - 0.01) { q.ratio = Math.min(q.max, q.ratio + 0.25); q.cool = 4; }
  else return;
  if (Q.has('dbg')) console.log(`[dbg] quality ratio ${q.ratio.toFixed(2)} ema ${q.ema.toFixed(1)}ms`);
  resize();
}
/**
 * rAF 在后台 / 不可见的标签页里会停摆：加一个定时器兜底，保证书总能画出来。
 * 两个触发器共用一个代数（gen）：谁先到谁跑，另一个到达时代数已变，直接作废——否则每次 frame 都会
 * 留下一对悬空触发器，帧数指数爆炸。
 */
function schedule() {
  if (pending) return;
  pending = true;
  const g = ++gen;
  const run = () => { if (g === gen) frame(performance.now()); };
  requestAnimationFrame(run);
  setTimeout(run, 100);
}

async function main() {
  document.title = '百年孤独 · 立体书（载入中）';
  const platformReady = initPlatform();      // 与搭建并行：握手失败也不影响游戏
  resize();
  schedule();
  await build();
  await platformReady;
  await loadFollow();                       // 已关注过就不再拦
  ui.gateAcct(ACCOUNT);
  ui.gateCanOpen(!inContainer());           // 容器里开不了外链：一开始就把「去关注」收起来

  // 接着上次读到的地方；截图钩子与首次打开从封面开始
  const saved = SHOT ? null : await loadProgress();
  const n = Number(Q.get('n') || 0);
  if (saved !== null && saved >= 0 && saved <= LAST_SPREAD) {
    await book.jump(saved);
    app.mode = 'spread';
    setView(VIEWS.spread(saved), true);
    log('book:resume', { spread: saved });
  }
  else if (SHOT === 'free') {   // 自由取景：?shot=free&tx=&ty=&tz=&dist=&yaw=&pitch=&n=跨页
    const f = (k, d) => (Q.has(k) ? Number(Q.get(k)) : d);
    await book.jump(f('n', -1));
    setView({ target: [f('tx', 0), f('ty', 0), f('tz', 0)], yaw: f('yaw', 0), pitch: f('pitch', 50), dist: f('dist', 40) }, true);
  }
  else if (SHOT === 'spread') { await book.jump(n); app.mode = 'spread'; setView(VIEWS.spread(book.spread), true); }
  else if (SHOT === 'scene') {
    await book.jump(n); app.mode = 'spread'; setView(VIEWS.spread(book.spread), true);
    const caps = Object.keys(hookOf()?.pieces || {});
    focusPiece(Q.get('piece') || caps[0], true);
  }
  else { await book.jump(-1); app.mode = 'cover'; setView(VIEWS.cover(), true); }
  if (Q.get('flat') === '1') hookOf()?.reset(false);   // 预览立体件折平后的样子
  updateChrome();
  ui.ready();
  document.title = '百年孤独 · 立体书（就绪）';
  window.__book = { book, app, rig, VIEWS, setView, focusPiece, leaveScene, goNext, goPrev, renderer, post, lights, QUALITY, get hook() { return hookOf(); }, get game() { return gameOf(); }, get pageTop() { return pageTop(); } };
  if (Q.has('dbg')) {
    const bb = (o) => { const b = new THREE.Box3().setFromObject(o); return [b.min.toArray().map((v) => +v.toFixed(2)), b.max.toArray().map((v) => +v.toFixed(2))]; };
    const hk = hookOf();
    console.log('[dbg] cam', JSON.stringify({ pos: camera.position.toArray().map((v) => +v.toFixed(2)), fov: camera.fov, aspect: +camera.aspect.toFixed(3), rig: { yaw: rig.yaw, pitch: rig.pitch, dist: +rig.dist.toFixed(2), target: rig.target.toArray().map((v) => +v.toFixed(2)) } }));
    console.log('[dbg] leaves', JSON.stringify(book.leaves.map((L) => ({ i: L.index, y: +L.group.position.y.toFixed(3), th: +L.theta.toFixed(2), box: bb(L.group) }))));
    console.log('[dbg] pop', JSON.stringify({ hooks: Object.keys(book.hooks), maxLayer: hk?.maxLayer, n: hk?.items.length, maxHeight: hk?.maxHeight, folded: hk && [hk.foldedBottom, hk.foldedTop, hk.popHeight], pageTop: pageTop() }));
    console.log('[dbg] canvas', canvas.width, canvas.height, canvas.clientWidth, canvas.clientHeight, 'frames', frames, 'glerr', renderer.getContext().getError());
    // 每个可玩纸件在屏幕上的位置（自动化验证用：照着这些坐标点）
    // 页面内部坐标 → 屏幕坐标（打包版竖屏旋转时两轴互换，调试坐标才能在屏幕上报准）
    const toScreen = (x, y) => {
      const v = window.__slView;
      if (v && v.rot) return { x: v.pw - y, y: x };
      const r = canvas.getBoundingClientRect();
      return { x: x + r.left, y: y + r.top };
    };
    const proj = (it) => { const v = new THREE.Vector3(it.x, pageTop() + (it.piece.height || 0) * 0.5, DIM.PD / 2 - it.y).project(camera); const p = toScreen((v.x * 0.5 + 0.5) * canvas.clientWidth, (-v.y * 0.5 + 0.5) * canvas.clientHeight); return [Math.round(p.x), Math.round(p.y)]; };
    console.log('[dbg] screen', JSON.stringify(Object.fromEntries(Object.keys(hk?.byPlay || {}).map((k) => [k, proj(hk.byPlay[k])]))));
    for (const k of Object.keys(book.hooks)) {   // 每个机关页的纸件在世界里的上下范围（查穿模）
      const L = book.leaves[k];
      const rows = book.hooks[k].items.filter((i) => !i.child).map((it) => { const b = new THREE.Box3().setFromObject(it.h.group); return `${it.key}:${b.min.y.toFixed(2)}~${b.max.y.toFixed(2)}`; });
      console.log(`[dbg] hook${k} leafY=${L.group.position.y.toFixed(2)} t=${L.t} th=${L.theta.toFixed(2)} | ${rows.join(' ')}`);
    }
  }
  let k = 0;
  const settle = () => { if (++k > 5) { window.__ready = true; return; } setTimeout(settle, 120); };
  settle();
}

if (Q.get('ui') === '0') ui.hide();
main().catch((err) => { console.error(err); ui.fail(`出错了：${err.message}`); });
