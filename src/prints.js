// 纸面印刷：封面布面与烫金、书名签、椭圆徽章、环衬（章节文字页）、立体页地面、图版页、封底、书桌皮垫、书脊。
// 所有印刷都用 paperkit-2d 的 printCard：先结构后母题，每层带迎光 lip 与短软影，剪影切边由 makeCard 的 P.rim 负责。
import * as P2 from 'papercraft/paperkit-2d.js';

const { rgba, shade, mix, rng, bbox, tracePath } = P2;

/** 全书调色板：从马孔多的材料推导——沼泽的苔绿、土坯的赭、香蕉与黄蝴蝶的黄、冰的冷蓝、河的灰青、封面的布面深青。 */
export const C = {
  page: '#f2e7cf', pageShade: '#e4d5b3', cream: '#f4ead4',
  ink: '#3b2416', inkSoft: '#6f4f38',
  ground: '#ddcca6', groundWarm: '#d3ba8c', groundGreen: '#bfc094', sand: '#e6d6ae',
  moss: '#8b9a5e', leaf: '#5f7242', leafDeep: '#3e5130', leafLight: '#93a45e',
  trunk: '#7b5b3b', trunkDark: '#553a25',
  adobe: '#c98b5c', adobeDeep: '#a5673f', thatch: '#bd9e60', thatchDeep: '#8f7441',
  cloth: '#234540', clothDeep: '#172e2b', foil: '#d8a545',
  butterfly: '#e7b031', butterflyDeep: '#c8881d',
  ice: '#bcd8dc', iceDeep: '#7ea9b5', iceLight: '#e6f2f1',
  water: '#8fb1ab', waterDeep: '#5d8886',
  oxblood: '#9b3c2b', violet: '#5c4b6c', ochre: '#cf9a3e', straw: '#dcbf74',
  leather: '#4b2b21', leatherDeep: '#351d16', desk: '#2a1a11',
};

export const FONT_CJK = '"Songti SC","STSong","Noto Serif CJK SC","Source Han Serif SC","SimSun",serif';
export const FONT_LATIN = 'Baskerville,"Hoefler Text","Palatino Linotype",Palatino,Georgia,serif';
const FS = 40;   // 字号按 40px 排版再缩放，避免浏览器对小于 1px 的字号做下限处理
const CN = '一二三四五六七八';

// ---------------------------------------------------------------------------------------------------------------
// 通用小工具（形状单位，y 向上）
// ---------------------------------------------------------------------------------------------------------------

/** 在任意 2D 上下文里按形状单位写字（y 向上 → 局部翻转）。 */
export function txt(g, str, x, y, { size = 0.6, font = FONT_CJK, weight = 400, italic = false, color = C.ink, align = 'left', spacing = 0, alpha = 1 } = {}) {
  g.save();
  g.translate(x, y);
  g.scale(size / FS, -size / FS);
  g.font = `${italic ? 'italic ' : ''}${weight} ${FS}px ${font}`;
  g.fillStyle = color;
  g.globalAlpha *= alpha;
  g.textBaseline = 'alphabetic';
  if (spacing > 0) {
    const chars = [...str], sp = (spacing * FS) / size;
    const ws = chars.map((ch) => g.measureText(ch).width);
    const total = ws.reduce((a, b) => a + b, 0) + sp * (chars.length - 1);
    let cx = align === 'center' ? -total / 2 : align === 'right' ? -total : 0;
    g.textAlign = 'left';
    chars.forEach((ch, i) => { g.fillText(ch, cx, 0); cx += ws[i] + sp; });
  } else { g.textAlign = align; g.fillText(str, 0, 0); }
  g.restore();
}

/** 中日韩折行：按字断行，标点不落行首，开引号不落行尾。 */
export function wrap(g, text, maxW, { size, font = FONT_CJK, weight = 400 }) {
  g.save();
  g.font = `${weight} ${FS}px ${font}`;
  const k = size / FS, lines = [];
  const noStart = '，。、；：！？）」』》〉·…—', noEnd = '（「『《〈';
  for (const para of String(text).split('\n')) {
    let line = '', w = 0;
    for (const ch of para) {
      const cw = g.measureText(ch).width * k;
      if (w + cw > maxW && line && !noStart.includes(ch)) {
        let carry = '';
        while (line.length > 1 && noEnd.includes(line[line.length - 1])) { carry = line[line.length - 1] + carry; line = line.slice(0, -1); }
        lines.push(line);
        line = carry + ch;
        w = [...line].reduce((s, c) => s + g.measureText(c).width * k, 0);
      } else { line += ch; w += cw; }
    }
    lines.push(line);
  }
  g.restore();
  return lines;
}

export function ellipsePts(cx, cy, rx, ry, n = 64) {
  const out = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; out.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]); }
  return out;
}

/** 手撕边：细分并沿法线抖动。 */
export function tornPath(pts, r, { jitter = 0.12, sine = 0.05, step = 0.35 } = {}) {
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.max(1, Math.ceil(len / step)), nx = (b[1] - a[1]) / (len || 1), ny = -(b[0] - a[0]) / (len || 1), ph = r() * 6.28;
    for (let k = 0; k < n; k++) {
      const t = k / n, d = jitter * (r() - 0.5) * 2 + sine * Math.sin(t * len * 1.3 + ph);
      out.push([a[0] + (b[0] - a[0]) * t + nx * d, a[1] + (b[1] - a[1]) * t + ny * d]);
    }
  }
  return out;
}

/** 撕纸区域：填充 + 一圈浅色纤维毛边（约 2–4 px）。 */
export function torn(g, pts, fill, r, { fringe = 'rgba(255,248,230,0.7)', fringeW = 0.06, ...o } = {}) {
  const p = tornPath(pts, r, o);
  g.beginPath();
  p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fillStyle = fill; g.fill();
  if (fringe) { g.save(); g.lineJoin = 'round'; g.strokeStyle = fringe; g.lineWidth = fringeW; g.stroke(); g.restore(); }
  return p;
}

/** 多尺度水彩斑。scales: [[数量, 最小半径, 最大半径, 透明度], ...] */
export function washes(g, r, cols, { x0, y0, x1, y1 }, { scales = [[26, 2.2, 5.5, 0.3], [70, 0.8, 2.2, 0.22], [220, 0.25, 0.7, 0.14]] } = {}) {
  for (const [n, r0, r1, a] of scales) for (let i = 0; i < n; i++) {
    const x = x0 + r() * (x1 - x0), y = y0 + r() * (y1 - y0), rad = r0 + r() * (r1 - r0), col = cols[Math.floor(r() * cols.length)];
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, rgba(col, a)); gr.addColorStop(1, rgba(col, 0));
    g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
}

/** 轮廓的顶缘剖面（画山脊带、下层带用）。 */
export function profile(pts, n = 60) {
  const b = bbox(pts), xs = [], ys = [];
  for (let i = 0; i <= n; i++) {
    const x = b.x0 + (b.w * i) / n; let y = 0;
    for (let k = 0; k < pts.length; k++) {
      const [x0, y0] = pts[k], [x1, y1] = pts[(k + 1) % pts.length];
      if ((x0 <= x && x1 >= x) || (x1 <= x && x0 >= x)) {
        if (x1 === x0) y = Math.max(y, y0, y1);
        else { const t = (x - x0) / (x1 - x0); y = Math.max(y, y0 + (y1 - y0) * t); }
      }
    }
    xs.push(x); ys.push(y);
  }
  return { xs, ys, b };
}
/** 沿顶缘往下 thick（相对高度）的浅色脊带。 */
export function crest(g, pts, thick, wave = 0.03) {
  const { xs, ys, b } = profile(pts);
  g.beginPath();
  xs.forEach((x, i) => (i ? g.lineTo(x, ys[i] + 0.06) : g.moveTo(x, ys[0] + 0.06)));
  for (let i = xs.length - 1; i >= 0; i--) g.lineTo(xs[i], ys[i] - thick * b.h * (1 + wave * Math.sin(i * 0.7)));
  g.closePath(); g.fill();
}
/** 从底边到顶缘 frac 高度的深色下带。 */
export function fillBelow(g, pts, frac, wob = 0.04) {
  const { xs, ys, b } = profile(pts);
  g.beginPath(); g.moveTo(xs[0], b.y0 - 0.1);
  xs.forEach((x, i) => g.lineTo(x, b.y0 + ys[i] * frac + wob * Math.sin(i * 0.9)));
  g.lineTo(xs[xs.length - 1], b.y0 - 0.1); g.closePath(); g.fill();
}

const ringPath = (w, h, m, t) => (c) => {
  c.beginPath(); c.rect(m, m, w - 2 * m, h - 2 * m); c.rect(m + t, m + t, w - 2 * m - 2 * t, h - 2 * m - 2 * t); c.fill('evenodd');
};
const diamond = (c, cx, cy, s) => { c.beginPath(); c.moveTo(cx, cy + s); c.lineTo(cx + s * 0.7, cy); c.lineTo(cx, cy - s); c.lineTo(cx - s * 0.7, cy); c.closePath(); c.fill(); };

function ornament(g, cx, y, hw, col = C.ink) {
  g.save(); g.strokeStyle = col; g.fillStyle = col; g.lineWidth = 0.035;
  g.beginPath(); g.moveTo(cx - hw, y); g.lineTo(cx - 0.38, y); g.moveTo(cx + 0.38, y); g.lineTo(cx + hw, y); g.stroke();
  diamond(g, cx, y, 0.17);
  g.restore();
}

export function butterflyGlyph(g, cx, cy, s, col) {
  g.save(); g.translate(cx, cy); g.fillStyle = col;
  for (const sd of [-1, 1]) {
    g.beginPath(); g.moveTo(0, -0.1 * s);
    g.bezierCurveTo(sd * 0.5 * s, 0.8 * s, sd * 1.2 * s, 0.6 * s, sd * 0.82 * s, 0.02 * s);
    g.bezierCurveTo(sd * 1.05 * s, -0.38 * s, sd * 0.45 * s, -0.8 * s, 0, -0.16 * s);
    g.closePath(); g.fill();
  }
  g.fillRect(-0.045 * s, -0.52 * s, 0.09 * s, 0.95 * s);
  g.restore();
}

function pageFrame(P, { m = 1.2, col = C.ink } = {}) {
  const { box } = P, w = box.w, h = box.h;
  P.layer(ringPath(w, h, m, 0.045), col, { lip: 0.3, shadow: 0.5, depth: 0.5, alpha: 0.85 });
  P.layer(ringPath(w, h, m + 0.2, 0.018), col, { lip: 0, shadow: 0.3, depth: 0.4, alpha: 0.6 });
}

export const pageRect = (w, d) => [[0, 0], [w, 0], [w, d], [0, d]];

/**
 * 把一张卡的画法局部化。printCard 的绘制坐标是**绝对形状坐标**（画布变换里减掉了 box.x0 / box.y1），
 * 而封面、书名签、徽章、桌垫的画法都按“自己这张卡的局部坐标”写（原点 = 印刷框左下角）。
 * 这里把 P.layer / P.draw 的回调整体平移到局部原点，并把 ox / oy 交给画法，让它平移自己直接用 g 的那一段。
 */
function localPaint(paint, originOf = (box) => [box.x0, box.y0]) {
  return (P0) => {
    const [ox, oy] = originOf(P0.box);
    const at = (fn) => (c, pp) => { c.save(); c.translate(ox, oy); fn(c, pp); c.restore(); };
    paint({ ...P0, ox, oy, layer: (shape, color, o) => P0.layer(typeof shape === 'function' ? at(shape) : shape, color, o), draw: (fn) => P0.draw(at(fn)) });
  };
}

// ---------------------------------------------------------------------------------------------------------------
// 封面：布面 + 压凹烫金框 + 四角 + 作者
// ---------------------------------------------------------------------------------------------------------------
export const paintCover = localPaint((P) => {
  const { g, box } = P, w = box.w, h = box.h;
  P.gradient(C.cloth, C.clothDeep, 0.3);
  P.marks('hatch', { color: '#0d1c1a', alpha: 0.16, size: 0.045, units: true, angle: 0.6, width: 1.1 });
  P.marks('hatch', { color: '#7fa8a2', alpha: 0.07, size: 0.045, units: true, angle: -0.6, width: 1.1 });
  P.felt(0.8);
  P.layer((c) => { ringPath(w, h, 1.05, 0.09)(c); for (const [sx, sy] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const cx = sx ? w - 1.32 : 1.32, cy = sy ? h - 1.32 : 1.32, dx = sx ? -1 : 1, dy = sy ? -1 : 1; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + dx * 1.7, cy); c.lineTo(cx, cy + dy * 1.7); c.closePath(); c.fill(); } }, C.foil, { lip: 0.6, shadow: 0.9, depth: 0.7 });
  P.layer(ringPath(w, h, 1.32, 0.04), C.foil, { lip: 0.3, shadow: 0.6, depth: 0.5, alpha: 0.85 });
  P.layer((c) => { txt(c, 'GARCÍA MÁRQUEZ', w / 2, 2.5, { size: 0.5, font: FONT_LATIN, weight: 600, spacing: 0.3, align: 'center', color: C.foil }); }, C.foil, { lip: 0.4, shadow: 0.7, depth: 0.5 });
  P.draw((c) => { txt(c, '加西亚·马尔克斯　著', w / 2, 1.72, { size: 0.42, spacing: 0.16, align: 'center', color: C.foil, alpha: 0.85 }); });
  P.innerShade('#0a1614', { dx: 0.02, dy: -0.02, alpha: 0.45, blurPx: 14 });
});

/** 封面书名签（一张贴在布面上的凸起纸签）。 */
export const paintLabel = localPaint((P) => {
  const { g, box } = P, w = box.w;
  P.gradient(C.cream, shade(C.cream, -0.08), 0);
  P.felt(0.5);
  P.layer(ringPath(w, box.h, 0.32, 0.045), C.ink, { lip: 0.3, shadow: 0.5, depth: 0.5, alpha: 0.9 });
  P.layer(ringPath(w, box.h, 0.47, 0.02), C.ink, { lip: 0, shadow: 0.3, depth: 0.4, alpha: 0.7 });
  P.layer((c) => { txt(c, '百年孤独', w / 2, 3.2, { size: 1.9, weight: 700, spacing: 0.42, align: 'center', color: C.ink }); }, C.ink, { lip: 0.5, shadow: 0.8, depth: 0.8 });
  g.save(); g.translate(P.ox, P.oy);
  ornament(g, w / 2, 2.68, 3.4);
  txt(g, 'CIEN AÑOS DE SOLEDAD', w / 2, 2.05, { size: 0.5, font: FONT_LATIN, weight: 600, spacing: 0.2, align: 'center', color: C.ink });
  txt(g, '加西亚·马尔克斯　著', w / 2, 1.3, { size: 0.46, spacing: 0.14, align: 'center', color: C.inkSoft });
  txt(g, '立体书 · 纸艺版', w / 2, 0.74, { size: 0.36, spacing: 0.3, align: 'center', color: C.oxblood });
  g.restore();
  P.innerShade(C.ink, { alpha: 0.18, blurPx: 8 });
});

/** 封面椭圆徽章：马孔多的黄昏——远山、河、房子、栗树与一只黄蝴蝶。 */
export const paintMedallion = localPaint((P) => {
  const { g } = P, cx = 0, cy = 4.9;
  P.gradient(C.cream, shade(C.cream, -0.08), 0);
  P.felt(0.5);
  const inner = ellipsePts(cx, cy, 3.75, 4.35, 80);
  P.layer((c) => { tracePath(c, inner); c.fill(); }, '#e6d2a6', { rim: 0.8, lip: 0.3, shadow: 0.9, depth: 0.8 });
  g.save(); g.translate(P.ox, P.oy); tracePath(g, inner); g.clip();
  P.draw((c) => { const gr = c.createLinearGradient(0, cy + 4.4, 0, cy - 1); gr.addColorStop(0, '#dcc088'); gr.addColorStop(1, '#f0e1bd'); c.fillStyle = gr; c.fillRect(-5, cy - 5, 10, 10); });
  P.layer((c) => { c.beginPath(); c.arc(1.25, cy + 2.0, 0.8, 0, 6.3); c.fill(); }, C.oxblood, { lip: 0.5, shadow: 0.7, depth: 0.6 });
  const hillBand = (base, amp, ph) => (c) => {
    c.beginPath(); c.moveTo(-4.5, cy - 5);
    for (let x = -4.5; x <= 4.5; x += 0.25) c.lineTo(x, cy + base + amp * Math.sin(x * 0.9 + ph) + amp * 0.4 * Math.sin(x * 2.3 + ph * 2));
    c.lineTo(4.5, cy - 5); c.closePath(); c.fill();
  };
  P.layer(hillBand(0.5, 0.35, 0.3), '#a8b08a', { lip: 0.5, shadow: 0.7, depth: 0.6 });
  P.layer(hillBand(-0.5, 0.3, 1.9), '#87975a', { lip: 0.5, shadow: 0.7, depth: 0.6 });
  P.layer((c) => { c.beginPath(); c.moveTo(-4.5, cy - 5); c.lineTo(4.5, cy - 5); c.lineTo(4.5, cy - 3.1); c.bezierCurveTo(2, cy - 2.7, -1, cy - 3.7, -4.5, cy - 3.1); c.closePath(); c.fill(); }, C.water, { lip: 0.5, shadow: 0.6, depth: 0.6 });
  P.draw((c) => { c.strokeStyle = 'rgba(240,246,240,0.75)'; c.lineWidth = 0.035; c.lineCap = 'round'; for (let i = 0; i < 12; i++) { const x = -3.4 + (i % 6) * 1.3 + (i > 5 ? 0.5 : 0), y = cy - 4.3 + (i > 5 ? 0.45 : 0); c.beginPath(); c.moveTo(x - 0.25, y); c.quadraticCurveTo(x, y + 0.08, x + 0.25, y); c.stroke(); } });
  P.layer((c) => { c.fillRect(-2.3, cy - 2.5, 2.2, 1.5); }, C.adobe, { lip: 0.6, shadow: 0.8, depth: 0.6 });
  P.layer((c) => { c.beginPath(); c.moveTo(-2.65, cy - 2.5); c.lineTo(-1.2, cy - 1.05); c.lineTo(0.25, cy - 2.5); c.closePath(); c.fill(); }, C.thatch, { lip: 0.6, shadow: 0.8, depth: 0.6 });
  P.draw((c) => { c.fillStyle = C.ink; c.fillRect(-1.45, cy - 2.3, 0.42, 0.9); });
  P.layer((c) => { P2.fillLimb(c, 1.7, cy - 2.4, 1.75, cy - 1.2, 1.7, cy - 0.4, 0.3, 0.2); }, C.trunk, { lip: 0.4, shadow: 0.6, depth: 0.5 });
  P.layer((c) => { c.beginPath(); c.ellipse(1.7, cy + 0.2, 1.35, 1.05, 0, 0, 6.3); c.fill(); c.beginPath(); c.ellipse(2.45, cy - 0.2, 0.8, 0.7, 0, 0, 6.3); c.fill(); }, C.leafDeep, { rim: 0.6, lip: 0.6, shadow: 0.8, depth: 0.6 });
  P.layer((c) => { const r = rng(31); for (let i = 0; i < 12; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 0.95; P2.fillLeaf(c, 1.7 + Math.cos(a) * d, cy + 0.2 + Math.sin(a) * d * 0.75, 0.42, r() * 6.28, 0.32); } }, C.leafLight, { lip: 0.8, shadow: 0.8, depth: 0.6 });
  P.layer((c) => { butterflyGlyph(c, -0.7, cy + 2.7, 0.6, C.butterfly); }, C.butterfly, { lip: 0.5, shadow: 0.9, depth: 0.6 });
  g.restore();
  P.draw((c) => { c.strokeStyle = C.ink; c.lineWidth = 0.06; tracePath(c, ellipsePts(cx, cy, 4.0, 4.6, 80)); c.stroke(); c.lineWidth = 0.025; tracePath(c, ellipsePts(cx, cy, 4.14, 4.74, 80)); c.stroke(); });
  P.innerShade(C.ink, { alpha: 0.2, blurPx: 8 });
}, (box) => [(box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2 - 4.9]);   // 徽章的局部原点：框中心（画法里 cy = 4.9）

// ---------------------------------------------------------------------------------------------------------------
// 环衬 / 章节文字页
// ---------------------------------------------------------------------------------------------------------------
export function paintTextPage(ch, { pageNo = 1 } = {}) {
  return (P) => {
    const { g } = P;
    P.fill(C.page); P.felt(0.45);
    pageFrame(P);
    txt(g, `CAPÍTULO ${ch.roman}`, 10, 24.15, { size: 0.4, font: FONT_LATIN, weight: 600, spacing: 0.24, align: 'center', color: C.inkSoft });
    txt(g, `第${CN[ch.n - 1]}章`, 10, 23.3, { size: 0.5, spacing: 0.5, align: 'center', color: C.ink });
    P.layer((c) => { txt(c, ch.title, 10, 20.5, { size: 1.55, weight: 700, spacing: 0.4, align: 'center', color: C.ink }); }, C.ink, { lip: 0.5, shadow: 0.7, depth: 0.7 });
    ornament(g, 10, 19.72, 3.2);
    txt(g, ch.sub, 10, 18.98, { size: 0.42, spacing: 0.2, align: 'center', color: C.inkSoft });
    let y = 17.6;
    const x0 = 3.3, colW = 13.4, size = 0.6, lh = 1.1;
    for (const para of ch.text) {
      const lines = wrap(g, para, colW - size * 2, { size });
      lines.forEach((ln, i) => { txt(g, ln, x0 + (i === 0 ? size * 2 : 0), y, { size, color: C.ink }); y -= lh; });
      y -= 0.34;
    }
    butterflyGlyph(g, 10, 3.0, 0.5, C.oxblood);
    txt(g, String(pageNo), 10, 1.75, { size: 0.42, font: FONT_LATIN, align: 'center', color: C.inkSoft });
    P.innerShade(C.ink, { alpha: 0.12, blurPx: 10 });
  };
}

export function paintColophon(P) {
  const { g } = P;
  P.fill(C.page); P.felt(0.45);
  pageFrame(P);
  butterflyGlyph(g, 10, 19.6, 0.9, C.oxblood);
  P.layer((c) => { txt(c, '完', 10, 14.6, { size: 2.6, weight: 700, align: 'center', color: C.ink }); }, C.ink, { lip: 0.5, shadow: 0.8, depth: 0.8 });
  txt(g, '《百年孤独》立体书 · 纸艺脚本版', 10, 11.9, { size: 0.6, weight: 600, spacing: 0.2, align: 'center', color: C.ink });
  txt(g, '八章，八页立体机关；', 10, 10.6, { size: 0.5, align: 'center', color: C.inkSoft });
  txt(g, '每一页的纸件与图注见《脚本》。', 10, 9.8, { size: 0.5, align: 'center', color: C.inkSoft });
  ornament(g, 10, 8.6, 3);
  txt(g, 'Cien años de soledad', 10, 7.3, { size: 0.5, font: FONT_LATIN, italic: true, align: 'center', color: C.inkSoft });
  txt(g, '17', 10, 1.75, { size: 0.42, font: FONT_LATIN, align: 'center', color: C.inkSoft });
  P.innerShade(C.ink, { alpha: 0.12, blurPx: 10 });
}

export function paintEndpaper(P) {
  const { g } = P;
  P.fill(C.page); P.felt(0.5);
  pageFrame(P);
  // 封底内侧：一枚烫金蝴蝶徽记 + 一句收尾 + 「合上这本书」
  const cx = 10, cy = 16.4;
  P.layer((c) => { butterflyGlyph(c, cx, cy, 1.5, C.foil); }, C.foil, { lip: 0.5, shadow: 0.9, depth: 0.7 });
  P.draw((c) => { c.strokeStyle = C.foil; c.lineWidth = 0.07; tracePath(c, ellipsePts(cx, cy, 3.0, 3.0, 72)); c.stroke(); c.lineWidth = 0.025; tracePath(c, ellipsePts(cx, cy, 3.28, 3.28, 72)); c.stroke(); });
  ornament(g, cx, 11.4, 3.2);
  txt(g, 'Cien años de soledad', cx, 10.3, { size: 0.62, font: FONT_LATIN, italic: true, align: 'center', color: C.inkSoft });
  txt(g, '马孔多被一阵飓风从大地上抹去了', cx, 8.9, { size: 0.52, spacing: 0.16, align: 'center', color: C.ink });
  txt(g, '—— 合上这本书 ——', cx, 7.3, { size: 0.42, spacing: 0.3, align: 'center', color: C.oxblood });
  txt(g, '18', cx, 1.75, { size: 0.42, font: FONT_LATIN, align: 'center', color: C.inkSoft });
  P.innerShade(C.ink, { alpha: 0.12, blurPx: 10 });
}

// ---------------------------------------------------------------------------------------------------------------
// 第一章立体页的地面：撕纸地台、沼泽、河、路、菜畦、失眠症标签
// 页面坐标：X ∈ [0,20]，Y ∈ [0,27]，Y = 13.5 − z（Y 大的一端远离镜头）
// ---------------------------------------------------------------------------------------------------------------
export function paintGround(P) {
  const { g, r } = P;
  P.fill(C.page);
  P.felt(0.4);
  const G = { x0: 0.85, y0: 1.6, x1: 19.25, y1: 26.25 };
  const gp = tornPath([[G.x0, G.y0], [G.x1, G.y0], [G.x1, G.y1], [G.x0, G.y1]], r, { jitter: 0.14, sine: 0.05, step: 0.4 });
  g.save();
  tracePath(g, gp); g.clip();
  g.fillStyle = C.ground; g.fillRect(G.x0 - 1, G.y0 - 1, G.x1 - G.x0 + 2, G.y1 - G.y0 + 2);
  washes(g, r, [C.groundWarm, C.groundGreen, C.sand, C.ground], G);
  P.marks('tick', { color: C.moss, alpha: 0.34, size: 0.28, units: true, density: 0.8, region: G });
  P.marks('dot', { color: shade(C.groundWarm, -0.3), alpha: 0.24, size: 0.1, units: true, density: 0.6, region: G });

  // 河：沿左缘从远到近的引导线
  const rx = (y) => 2.15 + 0.8 * Math.sin(y * 0.42 + 0.6) + 0.25 * Math.sin(y * 1.1 + 2);
  const hw = (y) => 1.2 + 0.28 * Math.sin(y * 0.7 + 1);
  const band = (k) => { const L = [], R = []; for (let y = G.y1 + 0.6; y >= G.y0 - 0.6; y -= 0.4) { L.push([rx(y) - hw(y) * k, y]); R.push([rx(y) + hw(y) * k, y]); } return [...L, ...R.reverse()]; };
  torn(g, band(1.3), '#efe4c6', r, { fringeW: 0.05 });
  torn(g, band(1.0), C.water, r, { fringe: 'rgba(244,248,240,0.5)', fringeW: 0.04 });
  torn(g, band(0.45), rgba(C.waterDeep, 0.55), r, { fringe: null });
  P.draw((c) => {
    c.strokeStyle = 'rgba(238,246,240,0.72)'; c.lineWidth = 0.035; c.lineCap = 'round';
    for (let i = 0; i < 48; i++) { const y = G.y0 + r() * (G.y1 - G.y0), x = rx(y) + (r() - 0.5) * hw(y) * 1.3, l = 0.16 + r() * 0.3; c.beginPath(); c.moveTo(x - l, y); c.quadraticCurveTo(x, y + 0.07, x + l, y); c.stroke(); }
  });

  // 村道：从布恩迪亚家门口到页脚
  const px = (y) => 9.45 + (14.6 - y) * 0.085 + 0.42 * Math.sin(y * 0.5 + 0.4);
  const road = (k) => { const L = [], R = []; for (let y = 14.9; y >= G.y0 - 0.6; y -= 0.4) { L.push([px(y) - 0.6 * k, y]); R.push([px(y) + 0.6 * k, y]); } return [...L, ...R.reverse()]; };
  torn(g, road(1.3), '#eadab4', r, { fringeW: 0.05 });
  torn(g, road(0.6), rgba(C.groundWarm, 0.5), r, { fringe: null });
  P.marks('dot', { color: shade(C.groundWarm, -0.35), alpha: 0.3, size: 0.09, units: true, density: 1, region: { x0: 8.4, y0: G.y0, x1: 11.6, y1: 15 } });
  // 帐篷前的小空地
  torn(g, ellipsePts(8.6, 8.6, 3.3, 2.2, 40), '#eadab4', r, { fringeW: 0.05 });

  // 菜畦
  const plot = (x0, y0, x1, y1, ang) => {
    const c = Math.cos(ang), s = Math.sin(ang), mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    const pt = (x, y) => [mx + (x - mx) * c - (y - my) * s, my + (x - mx) * s + (y - my) * c];
    torn(g, [pt(x0, y0), pt(x1, y0), pt(x1, y1), pt(x0, y1)], '#cfbb8e', r, { fringeW: 0.04 });
    P.draw((c2) => {
      c2.strokeStyle = rgba(C.ink, 0.2); c2.lineWidth = 0.03;
      for (let y = y0 + 0.22; y < y1; y += 0.3) { const a = pt(x0 + 0.12, y), b = pt(x1 - 0.12, y); c2.beginPath(); c2.moveTo(a[0], a[1]); c2.lineTo(b[0], b[1]); c2.stroke(); }
    });
  };
  plot(13.0, 12.4, 15.7, 14.8, 0.08);
  plot(4.7, 16.4, 7.1, 18.7, -0.12);
  g.restore();
  g.save(); tracePath(g, gp); g.strokeStyle = 'rgba(255,248,230,0.75)'; g.lineWidth = 0.06; g.lineJoin = 'round'; g.stroke(); g.restore();

  // 失眠症留下的标签
  const tag = (x, y, text, rot) => P.layer((c) => {
    c.save(); c.translate(x, y); c.rotate(rot);
    c.fillStyle = C.cream; c.beginPath(); c.roundRect(-0.95, -0.42, 1.9, 0.84, 0.1); c.fill();
    c.fillStyle = rgba(C.ink, 0.5); c.beginPath(); c.arc(-0.74, 0, 0.07, 0, 6.3); c.fill();
    txt(c, text, 0.12, -0.17, { size: 0.44, weight: 600, spacing: 0.08, align: 'center', color: C.ink });
    c.restore();
  }, C.cream, { lip: 0.5, shadow: 1, depth: 0.8 });
  tag(12.6, 16.6, '房子', 0.12);
  tag(17.6, 18.9, '栗树', -0.15);
  tag(4.6, 9.4, '河', 0.2);
  tag(12.3, 5.4, '冰', -0.1);

  txt(g, '图一　马孔多村口 · 吉普赛人的冰', 10, 0.78, { size: 0.42, spacing: 0.1, align: 'center', color: C.inkSoft });
  txt(g, '2', 18.7, 0.78, { size: 0.42, font: FONT_LATIN, align: 'right', color: C.inkSoft });
  P.innerShade(C.ink, { alpha: 0.1, blurPx: 12 });
}

// ---------------------------------------------------------------------------------------------------------------
// 书桌皮垫与书脊
// ---------------------------------------------------------------------------------------------------------------
export const paintBlotter = localPaint((P) => {
  const { box } = P, w = box.w, h = box.h;
  P.gradient(C.leather, C.leatherDeep, 0.3);
  P.marks('dab', { color: '#1e100b', alpha: 0.14, size: 0.5, units: true, density: 0.8 });
  P.marks('dab', { color: '#8a5a44', alpha: 0.07, size: 0.35, units: true, density: 0.8 });
  P.felt(0.9);
  P.layer(ringPath(w, h, 1.5, 0.07), C.foil, { lip: 0.5, shadow: 0.8, depth: 0.7, alpha: 0.9 });
  P.layer(ringPath(w, h, 1.85, 0.03), C.foil, { lip: 0.2, shadow: 0.5, depth: 0.5, alpha: 0.8 });
  P.layer((c) => { for (const [sx, sy] of [[0, 0], [1, 0], [1, 1], [0, 1]]) diamond(c, sx ? w - 3.3 : 3.3, sy ? h - 3.3 : 3.3, 0.45); }, C.foil, { lip: 0.5, shadow: 0.7, depth: 0.6 });
  P.innerShade('#140a06', { dx: 0.01, dy: -0.015, alpha: 0.5, blurPx: 16 });
});

/** 书脊（长条：x 为书脊宽度方向，y 为书脊长度方向）。 */
export function paintSpine(P) {
  const { g, box } = P, w = box.w, h = box.h;
  P.gradient(C.cloth, C.clothDeep, 0);
  P.marks('hatch', { color: '#0d1c1a', alpha: 0.16, size: 0.045, units: true, angle: 0.6, width: 1.1 });
  P.felt(0.7);
  P.layer((c) => { for (const y of [2.2, 2.5, h - 2.5, h - 2.2]) c.fillRect(-0.1, y, w + 0.2, 0.09); }, C.foil, { lip: 0.4, shadow: 0.6, depth: 0.5 });
  P.draw((c) => {
    c.save(); c.translate(w / 2, h / 2); c.rotate(-Math.PI / 2);
    txt(c, '百年孤独', 0, -0.36, { size: 0.95, weight: 700, spacing: 0.5, align: 'center', color: C.foil });
    c.restore();
  });
}

/** 印一张页面：返回 printCard 的结果（含 canvas）。 */
export function printPage(paper, pts, paint, { pxPerUnit = 64, seed = 1, maxPx = 2400 } = {}) {
  return P2.printCard(pts, { pxPerUnit, sheet: paper.sheet, seed, paint, maxPx });
}
