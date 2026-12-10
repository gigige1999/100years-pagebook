// 第二至八章机关页的地面印刷（第一章的地面在 prints.js 的 paintGround 里）。
// 页面坐标：X ∈ [0, 20]，Y ∈ [0, 27]，Y = 13.5 − z（Y 大的一端远离镜头）。
import * as P2 from 'papercraft/paperkit-2d.js';
import { C, FONT_LATIN, txt, ellipsePts, torn, tornPath, washes, paintGround } from './prints.js';
import { CHAPTERS } from './story.js';

const { rgba, shade, tracePath } = P2;

const G = { x0: 0.85, y0: 1.6, x1: 19.25, y1: 26.25 };

/** 撕纸地台 + 水彩斑 + 苔点；返回撕边路径（调用方负责描一圈浅色纤维边）。 */
function groundBase(P, { base = C.ground, cols = [C.groundWarm, C.groundGreen, C.sand, C.ground], tick = C.moss, tickAlpha = 0.34, dot = shade(C.groundWarm, -0.3), dotAlpha = 0.24 } = {}) {
  const { g, r } = P;
  P.fill(C.page);
  P.felt(0.4);
  const gp = tornPath([[G.x0, G.y0], [G.x1, G.y0], [G.x1, G.y1], [G.x0, G.y1]], r, { jitter: 0.14, sine: 0.05, step: 0.4 });
  g.save(); tracePath(g, gp); g.clip();
  g.fillStyle = base; g.fillRect(G.x0 - 1, G.y0 - 1, G.x1 - G.x0 + 2, G.y1 - G.y0 + 2);
  washes(g, r, cols, G);
  P.marks('tick', { color: tick, alpha: tickAlpha, size: 0.28, units: true, density: 0.8, region: G });
  P.marks('dot', { color: dot, alpha: dotAlpha, size: 0.1, units: true, density: 0.6, region: G });
  return gp;
}

/** 印在地上的小标签（失眠症留下的那些）。 */
const tag = (P, x, y, text, rot = 0) => P.layer((c) => {
  c.save(); c.translate(x, y); c.rotate(rot);
  c.fillStyle = C.cream; c.beginPath(); c.roundRect(-0.95, -0.42, 1.9, 0.84, 0.1); c.fill();
  c.fillStyle = rgba(C.ink, 0.5); c.beginPath(); c.arc(-0.74, 0, 0.07, 0, 6.3); c.fill();
  txt(c, text, 0.12, -0.17, { size: 0.44, weight: 600, spacing: 0.08, align: 'center', color: C.ink });
  c.restore();
}, C.cream, { lip: 0.5, shadow: 1, depth: 0.8 });

/** 一章的地面 = 地台 + 章节母题 + 标签 + 图注 + 页码。 */
function ground(ch, opts, features) {
  return (P) => {
    const { g } = P;
    const gp = groundBase(P, opts);
    features(P, g);
    g.restore();
    g.save(); tracePath(g, gp); g.strokeStyle = 'rgba(255,248,230,0.75)'; g.lineWidth = 0.06; g.lineJoin = 'round'; g.stroke(); g.restore();
    for (const [text, x, y, rot] of opts.tags || []) tag(P, x, y, text, rot);
    txt(g, `图${'一二三四五六七八'[ch - 1]}　${CHAPTERS[ch - 1].plate}`, 10, 0.78, { size: 0.42, spacing: 0.1, align: 'center', color: C.inkSoft });
    txt(g, String(ch * 2), 18.7, 0.78, { size: 0.42, font: FONT_LATIN, align: 'right', color: C.inkSoft });
    P.innerShade(C.ink, { alpha: 0.1, blurPx: 12 });
  };
}

const ripples = (P, g, n, y0, y1) => {
  const r = P.r;
  P.draw((c) => {
    c.strokeStyle = 'rgba(238,246,240,0.72)'; c.lineWidth = 0.035; c.lineCap = 'round';
    for (let i = 0; i < n; i++) { const x = G.x0 + r() * (G.x1 - G.x0), y = y0 + r() * (y1 - y0), l = 0.16 + r() * 0.3; c.beginPath(); c.moveTo(x - l, y); c.quadraticCurveTo(x, y + 0.07, x + l, y); c.stroke(); }
  });
};

const GROUNDS = {
  // 第二章：远山脊、踩出来的路、二十户人家的地基、沼泽
  2: ground(2, {}, (P, g) => {
    const r = P.r;
    torn(g, [[G.x0 - 1, 26.3], [G.x1 + 1, 26.3], [G.x1 + 1, 22.6], [15, 23.4], [11, 22.2], [6, 23.2], [G.x0 - 1, 22.4]], '#b9c09a', r, { fringeW: 0.05 });
    torn(g, [[G.x0 - 1, 26.3], [G.x1 + 1, 26.3], [G.x1 + 1, 24.2], [13, 24.9], [8, 24.0], [G.x0 - 1, 24.6]], '#9aa878', r, { fringeW: 0.04 });
    const px = (y) => 10.2 + (y - 6) * 0.06 + 0.4 * Math.sin(y * 0.5 + 0.4);
    const road = (k) => { const L = [], R = []; for (let y = 21.5; y >= G.y0 - 0.6; y -= 0.4) { L.push([px(y) - 0.62 * k, y]); R.push([px(y) + 0.62 * k, y]); } return [...L, ...R.reverse()]; };
    torn(g, road(1.3), '#eadab4', r, { fringeW: 0.05 });
    torn(g, road(0.6), rgba(C.groundWarm, 0.5), r, { fringe: null });
    for (const [x, y] of [[3.6, 18.4], [7.4, 18.0], [15.4, 17.6]]) torn(g, ellipsePts(x, y, 2.0, 1.1, 30), '#eadab4', r, { fringeW: 0.04 });
    torn(g, [[G.x0 - 1, G.y0 - 1], [G.x1 + 1, G.y0 - 1], [G.x1 + 1, 6.4], [14, 7.2], [8, 6.2], [G.x0 - 1, 7.4]], C.water, r, { fringe: 'rgba(244,248,240,0.5)', fringeW: 0.04 });
    ripples(P, g, 40, G.y0, 6.2);
  }),

  // 第三章：堂屋的砖地、墙脚线、墙与窗外的光
  3: ground(3, { base: '#dccba6', cols: ['#d6c39a', '#e2d3ae', '#cdb88e', '#dccba6'], tags: [['骨殖袋', 4.2, 12.8, 0.1], ['自动钢琴', 9.8, 13.6, -0.06], ['丽贝卡', 6.6, 9.0, 0.14]] }, (P, g) => {
    const r = P.r;
    P.marks('brick', { color: shade(C.adobe, -0.2), alpha: 0.22, size: 0.34, units: true, density: 1, region: { x0: G.x0, y0: G.y0, x1: G.x1, y1: 17.4 } });
    torn(g, [[G.x0 - 1, 17.6], [G.x1 + 1, 17.6], [G.x1 + 1, 19.2], [G.x0 - 1, 19.2]], '#d9c7a2', r, { fringeW: 0.05 });
    torn(g, [[G.x0 - 1, 19.2], [G.x1 + 1, 19.2], [G.x1 + 1, 26.3], [G.x0 - 1, 26.3]], shade(C.adobe, 0.1), r, { fringeW: 0.05 });
    torn(g, ellipsePts(6.2, 21.6, 2.6, 1.6, 30), '#f0e1bd', r, { fringeW: 0.05 });
    torn(g, ellipsePts(9.8, 12.2, 3.2, 1.4, 30), '#c9b48c', r, { fringe: null });
  }),

  // 第四章：远处战旗线、作坊的泥地、熔炉、满地的小金鱼
  4: ground(4, { base: '#d6c39c', cols: ['#cfb88a', '#c9b48c', '#dccba6', '#d6c39c'], tags: [['小金鱼', 4.4, 10.4, 0.1], ['作坊', 9.4, 12.8, -0.08], ['停战协定', 5.6, 7.0, 0.12]] }, (P, g) => {
    const r = P.r;
    torn(g, [[G.x0 - 1, 21.4], [G.x1 + 1, 21.4], [G.x1 + 1, 26.3], [G.x0 - 1, 26.3]], '#cdbb94', r, { fringeW: 0.05 });
    P.marks('tick', { color: C.oxblood, alpha: 0.3, size: 0.2, units: true, density: 0.6, region: { x0: G.x0, y0: 21.6, x1: G.x1, y1: 26 } });
    torn(g, ellipsePts(9.4, 11.4, 5.2, 2.6, 40), '#c9b48c', r, { fringeW: 0.05 });
    torn(g, ellipsePts(16.6, 9.6, 1.6, 1.1, 24), '#8a5a3c', r, { fringe: 'rgba(255,220,170,0.6)', fringeW: 0.05 });
    P.draw((c) => { const rr = P.r; for (let i = 0; i < 26; i++) { const x = 4 + rr() * 12, y = 4 + rr() * 12, s = 0.16 + rr() * 0.1; c.fillStyle = C.foil; c.beginPath(); c.ellipse(x, y, s * 1.5, s * 0.8, rr() * 3, 0, 6.3); c.fill(); } });
  }),

  // 第五章：香蕉园、站台、铁轨、空无一人的广场
  5: ground(5, { tags: [['黄色火车', 6.4, 16.4, 0.06], ['广场', 10.6, 8.8, -0.1], ['香蕉园', 3.6, 11.8, 0.14]] }, (P, g) => {
    const r = P.r;
    torn(g, [[G.x0 - 1, 19.6], [G.x1 + 1, 19.6], [G.x1 + 1, 26.3], [G.x0 - 1, 26.3]], '#b7c08f', r, { fringeW: 0.05 });
    P.marks('scale', { color: C.leaf, alpha: 0.35, size: 0.5, units: true, density: 0.8, region: { x0: G.x0, y0: 20, x1: G.x1, y1: 26 } });
    torn(g, [[G.x0 - 1, 13.2], [G.x1 + 1, 13.2], [G.x1 + 1, 19.6], [G.x0 - 1, 19.6]], '#d8c8a4', r, { fringeW: 0.05 });
    P.draw((c) => { c.fillStyle = '#5a4636'; for (let x = G.x0; x < G.x1; x += 0.9) c.fillRect(x, 14.2, 0.36, 1.9); c.fillStyle = '#8f8a80'; c.fillRect(G.x0 - 1, 14.5, 22, 0.16); c.fillRect(G.x0 - 1, 15.7, 22, 0.16); });
    torn(g, ellipsePts(10.6, 7.4, 5.4, 3.0, 40), '#eadab4', r, { fringeW: 0.05 });
  }),

  // 第六章：水渍、漫上来的沼泽、雨点
  6: ground(6, { base: '#d2c6a4', cols: ['#c9bf9c', '#bcc4a4', '#d8cba8', '#d2c6a4'], tags: [['雨', 5.2, 13.0, 0.1], ['栗树', 16.2, 19.0, -0.12], ['黄花', 4.4, 7.6, 0.08]] }, (P, g) => {
    const r = P.r;
    for (let i = 0; i < 9; i++) { const x = 2 + r() * 16, y = 3 + r() * 20, rx = 1.2 + r() * 2.2, ry = 0.6 + r() * 1.0; torn(g, ellipsePts(x, y, rx, ry, 28), rgba(C.water, 0.55), r, { fringe: 'rgba(240,248,244,0.5)', fringeW: 0.04 }); }
    torn(g, [[G.x0 - 1, G.y0 - 1], [G.x1 + 1, G.y0 - 1], [G.x1 + 1, 8.2], [13, 9.0], [7, 7.8], [G.x0 - 1, 9.2]], C.water, r, { fringe: 'rgba(244,248,240,0.5)', fringeW: 0.04 });
    ripples(P, g, 60, G.y0, 8.0);
    P.marks('stripe', { color: C.iceDeep, alpha: 0.22, size: 0.5, units: true, density: 0.5, angle: 1.2 });
  }),

  // 第七章：院子、晾衣绳的影子、落满的黄蝴蝶
  7: ground(7, { tags: [['床单', 10.2, 19.6, 0.06], ['黄蝴蝶', 5.6, 13.8, -0.1], ['羊皮卷', 14.2, 8.2, 0.12]] }, (P, g) => {
    const r = P.r;
    torn(g, ellipsePts(10.2, 14.0, 7.4, 6.4, 48), '#eadab4', r, { fringeW: 0.05 });
    P.draw((c) => { c.strokeStyle = rgba(C.ink, 0.25); c.lineWidth = 0.05; c.beginPath(); c.moveTo(3, 20.4); c.quadraticCurveTo(10, 19.6, 17.4, 20.4); c.stroke(); });
    P.draw((c) => { const rr = P.r; for (let i = 0; i < 22; i++) { const x = 2 + rr() * 16, y = 3 + rr() * 18, s = 0.16 + rr() * 0.12; c.fillStyle = C.butterfly; c.beginPath(); c.ellipse(x - s, y, s, s * 0.7, 0.5, 0, 6.3); c.fill(); c.beginPath(); c.ellipse(x + s, y, s, s * 0.7, -0.5, 0, 6.3); c.fill(); } });
    torn(g, ellipsePts(14.2, 6.8, 3.4, 1.3, 30), '#d9c79e', r, { fringe: null });
  }),

  // 第八章：灰尘、蛛网、桌案的影子、蚂蚁的队伍
  8: ground(8, { base: '#d3c4a0', cols: ['#cbb894', '#b9a680', '#d8c9a6', '#d3c4a0'], tags: [['羊皮卷', 10.2, 21.6, 0.06], ['蚂蚁', 5.2, 12.0, -0.1], ['飓风', 16.2, 10.8, 0.1]] }, (P, g) => {
    const r = P.r;
    washes(g, r, ['#cbb894', '#b9a680', '#d8c9a6'], G, { scales: [[40, 1.6, 4.5, 0.28], [90, 0.6, 1.8, 0.2]] });
    P.draw((c) => {
      c.strokeStyle = rgba(C.ink, 0.22); c.lineWidth = 0.025;
      for (let i = 0; i < 14; i++) { const x0 = G.x0 + r() * (G.x1 - G.x0), y0 = G.y0 + r() * (G.y1 - G.y0); c.beginPath(); c.moveTo(x0, y0); c.lineTo(x0 + (r() - 0.5) * 9, y0 + (r() - 0.5) * 9); c.stroke(); }
      for (const [cx, cy] of [[4.5, 22], [15.5, 18]]) for (let k = 1; k <= 3; k++) { c.beginPath(); c.arc(cx, cy, k * 0.9, 0, 6.3); c.stroke(); }
    });
    torn(g, ellipsePts(11.8, 14.6, 3.6, 1.5, 30), '#c4b08a', r, { fringe: null });
    P.draw((c) => { c.fillStyle = '#2a1a12'; for (let i = 0; i < 40; i++) { const t = i / 39, x = 2 + t * 16, y = 6.2 + 1.6 * Math.sin(t * 5.2 + 0.6); c.beginPath(); c.ellipse(x, y, 0.1, 0.06, 0.4, 0, 6.3); c.fill(); } });
  }),
};

/** 第 ch 章机关页（右页）的地面印刷。 */
export function paintGroundOf(ch) {
  return ch === 1 ? paintGround : GROUNDS[ch];
}
