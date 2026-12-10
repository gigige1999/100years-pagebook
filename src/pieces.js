// 立体件：每件 = 一个可折平的纸结构（单卡 / 插接十字 / 折叠盒 / 棱柱折）+ 一张分层拼贴印刷。
// 每个构造函数返回 { node, fp: { x0, x1, depth }, height, sway }：fp 是它折平后躺在页面上的占位（供折平堆栈求解器分层）。
import * as THREE from 'three';
import * as P2 from 'papercraft/paperkit-2d.js';
import { makeCard, crossCard, boxFold, prismFold, hinge } from 'papercraft/paperkit-3d.js';
import { C, txt, crest, fillBelow, ellipsePts } from './prints.js';

const { rng, shape, roughen, shade, rgba, fillLeaf, fillLimb, limbPoint, drawnPiece, bbox } = P2;

export function makeBuilders({ paper }) {
  const CARD = { paper, thickness: 0.08, edgeWidth: 0.07, pxPerUnit: 60 };
  const card = (pts, paint, o = {}) => makeCard(pts, { ...CARD, ...o, paint });
  const fpOf = (pts, scale = 1) => { const b = bbox(pts); return { x0: b.x0 * scale, x1: b.x1 * scale, depth: b.y1 * scale }; };

  // -------------------------------------------------------------------------------------------------------------
  // 远山：平地面上的高度只来自平行的曲线卡片
  // -------------------------------------------------------------------------------------------------------------
  function hill({ w = 14, h = 4, col = '#a9b08a', seed = 1 } = {}) {
    const r = rng(seed);
    const pts = roughen(shape.hill(r, { w, h, bumps: 2 + Math.floor(r() * 2) }), r);
    const paint = (P) => {
      P.gradient(shade(col, 0.07), shade(col, -0.1), 0);
      P.felt(0.9);
      P.layer((g) => crest(g, pts, 0.17, 0.12), shade(col, 0.22), { lip: 0.5, shadow: 0.6, depth: 0.7 });
      P.layer((g) => fillBelow(g, pts, 0.42, 0.05), shade(col, -0.13), { lip: 0.3, shadow: 0.5, depth: 0.6 });
      P.marks('tick', { color: shade(col, -0.4), alpha: 0.3, size: 0.3, units: true, density: 0.7 });
      P.marks('dot', { color: C.cream, alpha: 0.5, size: 0.14, units: true, density: 0.5 });
      P.innerShade(shade(col, -0.5), { alpha: 0.22, blurPx: 10 });
    };
    return { node: card(pts, paint, { seed }), fp: { x0: -w / 2, x1: w / 2, depth: h }, height: h, sway: 0 };
  }

  // -------------------------------------------------------------------------------------------------------------
  // 栗树：插接十字，两面都有印刷
  // -------------------------------------------------------------------------------------------------------------
  function tree({ h = 8.4, w = 7.2, seed = 3 } = {}) {
    const r = rng(seed);
    const pts = shape.radial(r, { cx: 0, cy: h * 0.66, rx: w / 2, ry: h * 0.34, lobes: 7, depth: 0.17, wobble: 0.05, stalk: { w: 0.95, base: 0 } });
    const paint = (P) => {
      P.gradient(shade(C.leaf, 0.06), C.leafDeep, 0.25);
      P.felt(1);
      P.layer((g) => {
        fillLimb(g, 0, 0, 0.1, h * 0.3, 0, h * 0.56, 1.3, 0.8);
        fillLimb(g, 0, h * 0.4, -0.9, h * 0.52, -1.8, h * 0.66, 0.55, 0.3);
        fillLimb(g, 0, h * 0.4, 0.9, h * 0.52, 1.8, h * 0.66, 0.55, 0.3);
      }, C.trunk, { rim: 0.5, lip: 0.6 });
      P.draw((g) => {
        g.fillStyle = rgba(C.trunkDark, 0.55);
        for (let i = 0; i < 9; i++) { const y = 0.25 + i * 0.42; g.fillRect(-0.28 + (i % 3) * 0.14, y, 0.2, 0.07); }
      });
      P.layer((g) => { g.beginPath(); g.ellipse(-1.0, h * 0.7, 2.1, 1.55, 0.2, 0, 6.3); g.fill(); g.beginPath(); g.ellipse(1.2, h * 0.68, 1.9, 1.45, -0.2, 0, 6.3); g.fill(); }, shade(C.leafDeep, -0.12), { rim: 0.6, lip: 0.5, shadow: 0.8 });
      P.layer((g) => { g.beginPath(); g.ellipse(0.15, h * 0.8, 2.3, 1.25, 0, 0, 6.3); g.fill(); }, shade(C.leaf, 0.1), { rim: 0.6, lip: 0.6, shadow: 0.8 });
      P.layer((g) => {
        const pr = P.r, tones = [C.leafLight, C.leaf, C.leafDeep, C.leafLight, C.ochre];
        for (let i = 0; i < 26; i++) {
          const a = pr() * 6.283, d = Math.sqrt(pr()) * 0.92;
          g.fillStyle = tones[i % 5 === 4 ? 3 : i % 3];
          fillLeaf(g, Math.cos(a) * d * w * 0.4, h * 0.72 + Math.sin(a) * d * h * 0.26, 0.9 + pr() * 0.4, pr() * 6.283, 0.3);
        }
      }, C.leafLight, { lip: 0.8, shadow: 0.9, depth: 0.8 });
      P.layer((g) => { const pr = P.r; for (let i = 0; i < 9; i++) { const a = pr() * 6.283, d = Math.sqrt(pr()) * 0.85; g.beginPath(); g.ellipse(Math.cos(a) * d * w * 0.38, h * 0.74 + Math.sin(a) * d * h * 0.24, 0.1, 0.22, pr() * 3, 0, 6.3); g.fill(); } }, C.cream, { lip: 0.5, shadow: 0.7, depth: 0.6 });
      P.innerShade(C.leafDeep, { alpha: 0.35, blurPx: 12 });
    };
    const node = crossCard(pts, { ...CARD, paint, seed });
    return { node, fp: { x0: -w / 2, x1: w / 2, depth: h }, height: h, sway: 0.7 };
  }

  // -------------------------------------------------------------------------------------------------------------
  // 香蕉树 / 棕榈：一张图既描轮廓又上色（drawnPiece）
  // -------------------------------------------------------------------------------------------------------------
  function palm({ h = 6.2, seed = 5 } = {}) {
    const draw = (g, ink) => {
      const r = rng(seed);
      const tx = (0.5 + r() * 0.5) * 0.9, ty = h * 0.6;
      g.fillStyle = ink('#a1845a');
      fillLimb(g, 0, 0, tx * 0.15, ty * 0.55, tx, ty, 0.66, 0.42);
      g.fillStyle = ink('#5c4026', 'print');
      for (let k = 1; k < 9; k++) { const [px, py] = limbPoint(0, 0, tx * 0.15, ty * 0.55, tx, ty, k / 9); g.fillRect(px - 0.28, py, 0.56, 0.05); }
      g.fillStyle = ink(C.butterfly);
      g.beginPath(); g.ellipse(tx + 0.34, ty - 0.72, 0.3, 0.42, 0.3, 0, 6.3); g.fill();
      g.fillStyle = ink(C.butterflyDeep);
      g.beginPath(); g.ellipse(tx + 0.62, ty - 0.6, 0.24, 0.34, -0.2, 0, 6.3); g.fill();
      const tones = [C.leaf, C.leafDeep, C.leafLight, C.leaf, C.leafDeep, C.leafLight, C.leaf];
      for (let k = 0; k < 7; k++) {
        const a = Math.PI * (0.02 + (0.96 * (k + 0.5)) / 7), L = 2.2 + r() * 0.7;
        const ex = tx + Math.cos(a) * L, ey = ty + Math.sin(a) * L * 0.55 - 0.5 * Math.abs(Math.cos(a));
        const mx = tx + Math.cos(a) * L * 0.55, my = ty + Math.sin(a) * L * 0.42 + 0.35;
        g.fillStyle = ink(tones[k]);
        fillLimb(g, tx, ty, mx, my, ex, ey, 0.62, 0.14);
        g.fillStyle = ink(shade(tones[k], -0.4), 'print');
        g.strokeStyle = g.fillStyle; g.lineWidth = 0.05;
        g.beginPath(); g.moveTo(tx, ty); g.quadraticCurveTo(mx, my, ex, ey); g.stroke();
      }
      for (const sd of [-1, 1]) {
        g.fillStyle = ink(C.leafDeep);
        fillLimb(g, tx, ty, tx + sd * 1.3, ty + 0.2, tx + sd * 2.2, ty - 1.2, 0.5, 0.12);
      }
    };
    const [pts, paint] = drawnPiece(draw, { w: 8.2, h: h + 0.6, res: 56, simplify: 0.9, name: 'palm' });
    const node = crossCard(pts, { ...CARD, paint, seed });
    const b = bbox(pts);
    return { node, fp: { x0: b.x0, x1: b.x1, depth: b.y1 }, height: b.y1, sway: 1.2 };
  }

  // -------------------------------------------------------------------------------------------------------------
  // 房子：折叠盒 + 人字茅草顶
  // -------------------------------------------------------------------------------------------------------------
  const paintAdobe = ({ w, h, door = true, win = true }) => (P) => {
    P.gradient(shade(C.adobe, 0.1), shade(C.adobe, -0.12), 0);
    P.felt(0.9);
    P.layer((g) => { g.fillRect(-w / 2 - 1, -0.1, w + 2, 0.62); }, shade(C.adobe, -0.3), { rim: 0.5, lip: 0.5, shadow: 0.6 });
    const r = P.r;
    P.layer((g) => { for (let i = 0; i < 4; i++) { const x = -w / 2 + r() * (w - 1.7), y = 0.75 + r() * (h - 1.6), pw = 1.1 + r() * 0.9, ph = 0.6 + r() * 0.6; g.beginPath(); g.roundRect(x, y, pw, ph, 0.25); g.fill(); } }, shade(C.adobe, 0.18), { lip: 0.8, shadow: 0.7, depth: 0.7 });
    P.marks('brick', { color: shade(C.adobe, -0.35), alpha: 0.16, size: 0.2, units: true, density: 1, region: { x0: -w / 2, y0: 0.7, x1: w / 2, y1: h } });
    if (door) {
      const dx = -1.0, dw = 1.05, dh = 1.95;
      P.layer((g) => { g.beginPath(); g.roundRect(dx - dw / 2 - 0.14, 0, dw + 0.28, dh + 0.16, 0.08); g.fill(); }, C.trunk, { rim: 0.6, lip: 0.6, shadow: 0.9 });
      P.layer((g) => { g.beginPath(); g.roundRect(dx - dw / 2, 0, dw, dh, 0.05); g.fill(); }, '#33200f', { lip: 0, shadow: 0.4, shade: 0.3 });
      P.layer((g) => { g.fillRect(dx + dw / 2 - 0.42, 0, 0.42, dh); }, shade(C.trunk, 0.1), { lip: 0.5, shadow: 0.7 });
      P.draw((g) => { g.strokeStyle = rgba(C.ink, 0.5); g.lineWidth = 0.03; for (const yy of [0.5, 1.0, 1.5]) { g.beginPath(); g.moveTo(dx + dw / 2 - 0.42, yy); g.lineTo(dx + dw / 2, yy); g.stroke(); } });
    }
    if (win) {
      const wx = 1.35, wy = 1.25, ww = 1.0, wh = 0.95;
      P.layer((g) => { g.beginPath(); g.roundRect(wx - ww / 2 - 0.13, wy - 0.13, ww + 0.26, wh + 0.26, 0.06); g.fill(); }, C.trunk, { rim: 0.6, lip: 0.6, shadow: 0.9 });
      P.layer((g) => { g.fillRect(wx - ww / 2, wy, ww, wh); }, '#e9c36b', { lip: 0.3, shadow: 0.3, shade: 0.4 });
      P.draw((g) => { g.strokeStyle = C.trunkDark; g.lineWidth = 0.06; for (const k of [-0.25, 0, 0.25]) { g.beginPath(); g.moveTo(wx + k, wy); g.lineTo(wx + k, wy + wh); g.stroke(); } g.beginPath(); g.moveTo(wx - ww / 2, wy + wh / 2); g.lineTo(wx + ww / 2, wy + wh / 2); g.stroke(); });
      P.glow((gc) => { gc.fillRect(wx - ww / 2, wy, ww, wh); });
    }
    P.innerShade(C.adobeDeep, { alpha: 0.32, blurPx: 10 });
  };
  const paintGable = (wallH, roofH, d) => (P) => {
    P.gradient(shade(C.adobe, 0.06), shade(C.adobe, -0.14), 0);
    P.felt(0.9);
    P.layer((g) => { g.fillRect(-0.5, -0.1, d + 1, 0.6); }, shade(C.adobe, -0.3), { rim: 0.5, lip: 0.5 });
    P.marks('brick', { color: shade(C.adobe, -0.35), alpha: 0.16, size: 0.2, units: true, density: 1, region: { x0: 0, y0: 0.7, x1: d, y1: wallH } });
    P.layer((g) => { g.beginPath(); g.arc(d / 2, wallH + roofH * 0.26, 0.34, 0, 6.3); g.fill(); }, C.trunk, { rim: 0.6, lip: 0.5, shadow: 0.8 });
    P.layer((g) => { g.beginPath(); g.arc(d / 2, wallH + roofH * 0.26, 0.22, 0, 6.3); g.fill(); }, '#33200f', { lip: 0, shadow: 0.3 });
    P.innerShade(C.adobeDeep, { alpha: 0.3, blurPx: 10 });
  };
  const paintThatch = ({ w, over, d, roofH, col = C.thatch }) => (P) => {
    const S = Math.hypot(d / 2, roofH);
    P.gradient(col, shade(col, -0.2), 0);
    P.felt(0.9);
    P2.scallopTiles(P, { x0: -w / 2 - over, x1: w / 2 + over, y0: -over * 0.7, y1: S }, { color: col, rows: 4 });
    P.marks('tick', { color: shade(col, -0.3), alpha: 0.35, size: 0.16, units: true, density: 1 });
    P.innerShade(shade(col, -0.45), { alpha: 0.3, blurPx: 8 });
  };
  function house({ w = 5.6, d = 3.4, wallH = 3.0, roofH = 1.7, over = 0.25, seed = 11, col = C.adobe, thatch = C.thatch } = {}) {
    const node = boxFold({
      w, d, wallH, roofH, overhang: over, paper, thickness: 0.08, edgeWidth: 0.07, seed, print: { pxPerUnit: 60 },
      paints: { front: paintAdobe({ w, h: wallH }), gable: paintGable(wallH, roofH, d), roof: paintThatch({ w, over, d, roofH, col: thatch }) },
    });
    node.userData.parts.front.userData.setGlow?.(0.35);
    const L = Math.hypot(d / 2, roofH) + over;
    return { node, fp: { x0: -w / 2 - over, x1: w / 2 + over, depth: wallH + 2 * L }, height: wallH + roofH, sway: 0 };
  }

  // -------------------------------------------------------------------------------------------------------------
  // 吉普赛人的帐篷：棱柱折 + 四坡顶
  // -------------------------------------------------------------------------------------------------------------
  const paintTentWall = (front, len, h) => (P) => {
    P.gradient(C.cream, shade(C.cream, -0.1), 0);
    P.felt(0.7);
    P.layer((g) => { const n = Math.max(2, Math.round(len / 0.62)); for (let i = 0; i < n; i += 2) g.fillRect((i * len) / n, -0.1, len / n, h + 0.2); }, C.oxblood, { lip: 0.5, shadow: 0.7, depth: 0.6 });
    P.layer((g) => {
      g.beginPath(); g.moveTo(-0.2, h + 0.05);
      for (let x = 0; x < len; x += 0.3) g.arc(x + 0.15, h - 0.28, 0.15, 0, Math.PI, true);
      g.lineTo(len + 0.2, h + 0.05); g.closePath(); g.fill();
    }, C.ochre, { rim: 0.5, lip: 0.5, shadow: 0.8 });
    if (front) {
      const cx = len / 2;
      P.layer((g) => { g.beginPath(); g.moveTo(cx - 0.78, 0); g.lineTo(cx, 1.8); g.lineTo(cx + 0.78, 0); g.closePath(); g.fill(); }, '#2a1a12', { lip: 0, shadow: 0.5 });
      P.layer((g) => { g.beginPath(); g.moveTo(cx - 0.78, 0); g.lineTo(cx - 0.04, 1.75); g.lineTo(cx - 0.5, 0); g.closePath(); g.fill(); }, C.violet, { lip: 0.6, shadow: 0.9 });
      P.layer((g) => { g.beginPath(); g.moveTo(cx + 0.78, 0); g.lineTo(cx + 0.04, 1.75); g.lineTo(cx + 0.5, 0); g.closePath(); g.fill(); }, shade(C.violet, 0.12), { lip: 0.6, shadow: 0.9 });
    }
    P.innerShade(C.ink, { alpha: 0.25, blurPx: 8 });
  };
  const paintTentRoof = (col) => (P) => {
    P.gradient(col, shade(col, -0.18), 0);
    P.felt(0.8);
    P.layer((g) => { g.beginPath(); g.rect(-0.4, -0.2, 9, 0.62); g.fill(); }, C.cream, { rim: 0.5, lip: 0.5, shadow: 0.8 });
    P.layer((g) => { g.beginPath(); for (let x = -0.3; x < 8.6; x += 0.32) { g.moveTo(x, 0.42); g.arc(x + 0.16, 0.42, 0.16, Math.PI, 0, true); } g.closePath(); g.fill(); }, C.ochre, { lip: 0.5, shadow: 0.8, depth: 0.6 });
    P.marks('dot', { color: C.cream, alpha: 0.5, size: 0.16, units: true, density: 0.8 });
    P.innerShade(shade(col, -0.6), { alpha: 0.3, blurPx: 8 });
  };
  function tent({ w = 4.2, d = 3.4, h = 2.3, roofH = 2.5, seed = 21 } = {}) {
    const fp = [[-w / 2, 0], [w / 2, 0], [w / 2, -d], [-w / 2, -d]];
    const node = prismFold(fp, {
      h, roof: 'pyramid', roofH, paper, thickness: 0.08, edgeWidth: 0.07, seed, print: { pxPerUnit: 60 },
      paints: {
        wall: [paintTentWall(true, w, h), paintTentWall(false, d, h), paintTentWall(false, w, h), paintTentWall(false, d, h)],
        roof: [paintTentRoof(C.violet), paintTentRoof(C.ochre), paintTentRoof(C.violet), paintTentRoof(C.ochre)],
      },
    });
    const half = w + d;
    return { node, fp: { x0: -half / 2, x1: half / 2, depth: h + Math.hypot(roofH, Math.max(w, d) / 2) }, height: h + roofH, sway: 0 };
  }

  // -------------------------------------------------------------------------------------------------------------
  // 木箱 + 冰块：棱柱折的组合（冰块立在箱盖的 top 框架里，随箱盖一起折平）
  // -------------------------------------------------------------------------------------------------------------
  const paintCrate = (len, h, label = false) => (P) => {
    P.gradient('#b98b57', '#94683c', 0);
    P.felt(0.9);
    P.draw((g) => { g.strokeStyle = rgba(C.ink, 0.35); g.lineWidth = 0.035; for (let x = len / 4; x < len - 0.01; x += len / 4) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } });
    P.layer((g) => { g.fillRect(-0.1, h * 0.62, len + 0.2, h * 0.2); }, '#a87a48', { rim: 0.6, lip: 0.6, shadow: 0.8 });
    P.layer((g) => { g.fillRect(-0.1, h * 0.12, len + 0.2, h * 0.18); }, '#a87a48', { rim: 0.6, lip: 0.6, shadow: 0.8 });
    P.marks('rivet', { color: C.ink, alpha: 0.6, size: 0.3, units: true, density: 1, region: { x0: 0, y0: h * 0.14, x1: len, y1: h * 0.8 } });
    if (label) {
      P.layer((g) => {
        g.save(); g.translate(len / 2, h * 0.5); g.rotate(-0.08);
        g.fillStyle = C.cream; g.beginPath(); g.roundRect(-0.4, -0.3, 0.8, 0.6, 0.06); g.fill();
        txt(g, '冰', 0, -0.17, { size: 0.42, weight: 700, align: 'center', color: C.ink });
        g.restore();
      }, C.cream, { lip: 0.6, shadow: 1, depth: 0.8 });
    }
    P.innerShade(C.ink, { alpha: 0.3, blurPx: 8 });
  };
  const paintCrateLid = (s) => (P) => {
    P.gradient('#c2955f', '#a87a48', 0);
    P.felt(0.9);
    P.draw((g) => { g.strokeStyle = rgba(C.ink, 0.35); g.lineWidth = 0.035; for (let x = -s / 2 + s / 4; x < s / 2 - 0.01; x += s / 4) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, s); g.stroke(); } });
    P.layer((g) => { g.fillRect(-0.1, s * 0.4, s + 0.2, s * 0.2); }, '#b98b57', { rim: 0.6, lip: 0.6, shadow: 0.8 });
    P.innerShade(C.ink, { alpha: 0.28, blurPx: 8 });
  };
  const paintIce = (len, h) => (P) => {
    P.gradient(C.iceLight, C.ice, 0);
    P.felt(0.35);
    P.layer((g) => { g.beginPath(); g.moveTo(0, 0); g.lineTo(len * 0.55, 0); g.lineTo(len * 0.35, h); g.lineTo(0, h); g.closePath(); g.fill(); }, shade(C.ice, -0.1), { lip: 0.6, shadow: 0.5, depth: 0.6 });
    P.layer((g) => { g.beginPath(); g.moveTo(len * 0.6, 0); g.lineTo(len, 0); g.lineTo(len, h); g.lineTo(len * 0.8, h); g.closePath(); g.fill(); }, C.iceLight, { lip: 0.7, shadow: 0.6, depth: 0.6 });
    P.draw((g) => {
      const r = P.r; g.strokeStyle = rgba(C.iceDeep, 0.85); g.lineWidth = 0.035; g.lineCap = 'round';
      for (let i = 0; i < 4; i++) { let x = r() * len, y = r() * h; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 3; k++) { x += (r() - 0.5) * 0.5; y += (r() - 0.5) * 0.4; g.lineTo(x, y); } g.stroke(); }
    });
    P.marks('dot', { color: '#ffffff', alpha: 0.85, size: 0.12, units: true, density: 0.9 });
    P.glow((gc) => { gc.globalAlpha = 0.45; gc.fillRect(-0.2, -0.2, len + 0.4, h + 0.4); });
    P.innerShade(C.iceDeep, { alpha: 0.3, blurPx: 8 });
  };
  const paintIceTop = (s) => (P) => {
    P.gradient('#eef7f6', C.iceLight, 0.4);
    P.felt(0.3);
    P.layer((g) => { g.beginPath(); g.moveTo(-s / 2, 0); g.lineTo(s / 2, 0); g.lineTo(s * 0.2, s); g.lineTo(-s / 2, s); g.closePath(); g.fill(); }, C.ice, { lip: 0.6, shadow: 0.5, depth: 0.6 });
    P.draw((g) => { g.strokeStyle = rgba(C.iceDeep, 0.8); g.lineWidth = 0.035; g.beginPath(); g.moveTo(-s * 0.3, s * 0.3); g.lineTo(s * 0.1, s * 0.55); g.lineTo(s * 0.35, s * 0.4); g.stroke(); });
    P.marks('dot', { color: '#ffffff', alpha: 0.9, size: 0.12, units: true, density: 0.9 });
    P.glow((gc) => { gc.globalAlpha = 0.5; gc.fillRect(-0.2, -0.2, s + 0.4, s + 0.4); });
    P.innerShade(C.iceDeep, { alpha: 0.25, blurPx: 8 });
  };
  function crate({ s = 2.8, h = 1.05, i = 1.45, ih = 1.5, seed = 31 } = {}) {
    const node = prismFold([[-s / 2, 0], [s / 2, 0], [s / 2, -s], [-s / 2, -s]], {
      h, roof: 'flat', paper, thickness: 0.08, edgeWidth: 0.07, seed, print: { pxPerUnit: 60 },
      paints: { wall: [paintCrate(s, h, true), paintCrate(s, h), paintCrate(s, h), paintCrate(s, h)], roof: paintCrateLid(s) },
    });
    const iceNode = prismFold([[-i / 2, 0], [i / 2, 0], [i / 2, -i], [-i / 2, -i]], {
      h: ih, roof: 'flat', paper, thickness: 0.07, edgeWidth: 0.06, seed: seed + 5, print: { pxPerUnit: 60 },
      paints: { wall: [paintIce(i, ih), paintIce(i, ih), paintIce(i, ih), paintIce(i, ih)], roof: paintIceTop(i) },
    });
    iceNode.traverse((o) => { if (o.isMesh && o.material[0] && o.material[0].emissiveMap) o.material[0].emissiveIntensity = 0.28; });
    const hi = hinge(iceNode, { at: new THREE.Vector3(0, 0.006, i / 2), size: 0.3, open: 0 });
    node.userData.top.add(hi.group);
    return {
      node, fp: { x0: -s, x1: s, depth: h + s }, height: h + ih, sway: 0,
      child: { h: hi, height: ih, caption: 'ice' },
    };
  }

  // -------------------------------------------------------------------------------------------------------------
  // 人物：一张图描轮廓并上色，背面加一道 T 形支撑
  // -------------------------------------------------------------------------------------------------------------
  const drawBuendia = (g, ink) => {
    g.fillStyle = ink('#2c1b12'); g.fillRect(-0.5, 0, 0.48, 0.3); g.fillRect(0.02, 0, 0.48, 0.3);
    g.fillStyle = ink('#5d402c'); g.fillRect(-0.46, 0.25, 0.42, 0.88); g.fillRect(0.04, 0.25, 0.42, 0.88);
    g.fillStyle = ink('#efe3c6'); g.beginPath(); g.roundRect(-0.58, 1.05, 1.16, 1.42, 0.28); g.fill();
    g.fillStyle = ink('#8b5b35'); g.fillRect(-0.58, 1.05, 1.16, 0.2);
    g.fillStyle = ink('#efe3c6'); fillLimb(g, -0.5, 2.22, -0.8, 1.75, -0.68, 1.25, 0.36, 0.26);
    g.fillStyle = ink('#c98f62'); g.beginPath(); g.arc(-0.68, 1.18, 0.17, 0, 6.3); g.fill();
    g.fillStyle = ink('#efe3c6'); fillLimb(g, 0.5, 2.22, 1.0, 2.25, 1.5, 2.5, 0.36, 0.24);
    g.fillStyle = ink('#c98f62'); g.beginPath(); g.arc(1.56, 2.53, 0.17, 0, 6.3); g.fill();
    g.fillStyle = ink(C.oxblood); g.beginPath(); g.moveTo(-0.44, 2.44); g.lineTo(0.44, 2.44); g.lineTo(0.05, 1.9); g.closePath(); g.fill();
    g.fillStyle = ink('#c98f62'); g.fillRect(-0.14, 2.3, 0.28, 0.3);
    g.fillStyle = ink('#c98f62'); g.beginPath(); g.arc(0, 2.8, 0.42, 0, 6.3); g.fill();
    g.fillStyle = ink('#3a2416', 'print'); g.fillRect(-0.22, 2.62, 0.44, 0.08); g.fillRect(-0.06, 2.88, 0.05, 0.05); g.fillRect(0.12, 2.88, 0.05, 0.05);
    g.fillStyle = ink('#dcbf74'); g.beginPath(); g.ellipse(0, 3.1, 0.9, 0.17, 0, 0, 6.3); g.fill();
    g.fillStyle = ink('#c9a655'); g.beginPath(); g.roundRect(-0.42, 3.05, 0.84, 0.52, 0.22); g.fill();
    g.fillStyle = ink(C.oxblood); g.fillRect(-0.42, 3.08, 0.84, 0.11);
  };
  const drawUrsula = (g, ink) => {
    g.fillStyle = ink('#4c7b78'); g.beginPath(); g.moveTo(-0.34, 1.5); g.lineTo(0.34, 1.5); g.lineTo(0.72, 0.02); g.lineTo(-0.72, 0.02); g.closePath(); g.fill();
    g.fillStyle = ink('#3d6663'); g.fillRect(-0.72, 0, 1.44, 0.22);
    g.fillStyle = ink('#ead9b4'); g.beginPath(); g.moveTo(-0.26, 1.45); g.lineTo(0.26, 1.45); g.lineTo(0.42, 0.42); g.lineTo(-0.42, 0.42); g.closePath(); g.fill();
    g.fillStyle = ink('#f0e4c8'); g.beginPath(); g.roundRect(-0.5, 1.42, 1.0, 1.06, 0.26); g.fill();
    g.fillStyle = ink('#f0e4c8'); fillLimb(g, -0.45, 2.3, -0.95, 1.95, -0.5, 1.55, 0.3, 0.24); fillLimb(g, 0.45, 2.3, 0.95, 1.95, 0.5, 1.55, 0.3, 0.24);
    g.fillStyle = ink(C.oxblood); g.beginPath(); g.moveTo(-0.3, 2.46); g.lineTo(0.3, 2.46); g.lineTo(0, 2.18); g.closePath(); g.fill();
    g.fillStyle = ink('#c98f62'); g.beginPath(); g.arc(0, 2.82, 0.4, 0, 6.3); g.fill();
    g.fillStyle = ink('#33200f'); g.beginPath(); g.arc(0, 2.96, 0.44, Math.PI * 0.05, Math.PI * 0.95); g.fill();
    g.beginPath(); g.arc(0, 3.28, 0.22, 0, 6.3); g.fill();
    g.fillStyle = ink('#3a2416', 'print'); g.fillRect(-0.17, 2.76, 0.08, 0.05); g.fillRect(0.09, 2.76, 0.08, 0.05);
  };
  const drawMelquiades = (g, ink) => {
    g.fillStyle = ink('#2a1a12'); g.fillRect(-0.42, 0, 0.4, 0.26); g.fillRect(0.02, 0, 0.4, 0.26);
    g.fillStyle = ink(C.violet); g.beginPath(); g.moveTo(-0.5, 2.4); g.lineTo(0.5, 2.4); g.lineTo(0.66, 0.2); g.lineTo(-0.66, 0.2); g.closePath(); g.fill();
    g.fillStyle = ink(C.ochre); g.fillRect(-0.66, 0.2, 1.32, 0.16);
    g.fillStyle = ink(C.ochre); g.beginPath(); g.moveTo(-0.2, 2.4); g.lineTo(0.2, 2.4); g.lineTo(0, 1.5); g.closePath(); g.fill();
    g.fillStyle = ink(C.violet); fillLimb(g, -0.48, 2.25, -0.8, 1.7, -0.72, 1.15, 0.34, 0.26);
    g.fillStyle = ink('#c98f62'); g.beginPath(); g.arc(-0.72, 1.08, 0.16, 0, 6.3); g.fill();
    g.fillStyle = ink('#8b5b35'); g.beginPath(); g.roundRect(-1.05, 0.85, 0.62, 0.62, 0.12); g.fill();
    g.fillStyle = ink('#6e4526', 'print'); g.fillRect(-1.05, 1.25, 0.62, 0.1);
    g.fillStyle = ink(C.violet); fillLimb(g, 0.48, 2.25, 0.95, 2.05, 1.35, 2.3, 0.34, 0.24);
    g.fillStyle = ink('#c98f62'); g.beginPath(); g.arc(1.42, 2.34, 0.17, 0, 6.3); g.fill();
    g.fillStyle = ink('#c98f62'); g.fillRect(-0.14, 2.3, 0.28, 0.3);
    g.fillStyle = ink('#c98f62'); g.beginPath(); g.arc(0, 2.84, 0.4, 0, 6.3); g.fill();
    g.fillStyle = ink('#e8e0cc'); g.beginPath(); g.moveTo(-0.34, 2.76); g.lineTo(0.34, 2.76); g.lineTo(0, 2.18); g.closePath(); g.fill();
    g.fillStyle = ink('#3a2416', 'print'); g.fillRect(-0.17, 2.9, 0.08, 0.05); g.fillRect(0.09, 2.9, 0.08, 0.05);
    g.fillStyle = ink('#2e2433'); g.beginPath(); g.ellipse(0, 3.18, 0.72, 0.14, 0, 0, 6.3); g.fill();
    g.beginPath(); g.roundRect(-0.4, 3.15, 0.8, 0.85, 0.12); g.fill();
    g.fillStyle = ink(C.ochre); g.fillRect(-0.4, 3.2, 0.8, 0.12);
    g.fillStyle = ink(C.oxblood); fillLeaf(g, 0.3, 3.6, 0.95, 0.9, 0.2);
  };
  const drawAureliano = (g, ink) => {
    g.fillStyle = ink('#2c1b12'); g.fillRect(-0.3, 0, 0.28, 0.18); g.fillRect(0.02, 0, 0.28, 0.18);
    g.fillStyle = ink('#6b4c34'); g.fillRect(-0.28, 0.14, 0.26, 0.52); g.fillRect(0.02, 0.14, 0.26, 0.52);
    g.fillStyle = ink('#f0e4c8'); g.beginPath(); g.roundRect(-0.36, 0.6, 0.72, 0.86, 0.2); g.fill();
    g.fillStyle = ink('#f0e4c8'); fillLimb(g, 0.32, 1.3, 0.62, 1.2, 0.8, 0.9, 0.22, 0.16);
    g.fillStyle = ink('#c98f62'); g.beginPath(); g.arc(0.83, 0.86, 0.11, 0, 6.3); g.fill();
    g.fillStyle = ink(C.butterfly); g.beginPath(); g.moveTo(-0.28, 1.42); g.lineTo(0.28, 1.42); g.lineTo(0, 1.05); g.closePath(); g.fill();
    g.fillStyle = ink('#c98f62'); g.beginPath(); g.arc(0, 1.68, 0.3, 0, 6.3); g.fill();
    g.fillStyle = ink('#33200f'); g.beginPath(); g.arc(0, 1.76, 0.33, Math.PI * 0.05, Math.PI * 0.95); g.fill();
    g.fillStyle = ink('#3a2416', 'print'); g.fillRect(-0.12, 1.64, 0.06, 0.04); g.fillRect(0.06, 1.64, 0.06, 0.04);
  };
  /** 参数化人物：衣 / 裤 / 裙 / 发 / 帽 / 须 / 手臂姿势（arm 越大，手举得越高）。 */
  const person = ({ coat = '#efe3c6', legs = '#5d402c', shoes = '#2c1b12', skin = '#c98f62', hair = '#33200f', skirt = null, hat = null, beard = false, sash = null, arm = 0.9, s = 1 }) => (g, ink) => {
    g.save(); g.scale(s, s);
    g.fillStyle = ink(shoes); g.fillRect(-0.5, 0, 0.48, 0.3); g.fillRect(0.02, 0, 0.48, 0.3);
    if (skirt) { g.fillStyle = ink(skirt); g.beginPath(); g.moveTo(-0.34, 1.5); g.lineTo(0.34, 1.5); g.lineTo(0.74, 0.02); g.lineTo(-0.74, 0.02); g.closePath(); g.fill(); }
    else { g.fillStyle = ink(legs); g.fillRect(-0.46, 0.25, 0.42, 0.88); g.fillRect(0.04, 0.25, 0.42, 0.88); }
    g.fillStyle = ink(coat); g.beginPath(); g.roundRect(-0.58, 1.05, 1.16, 1.42, 0.28); g.fill();
    if (sash) { g.fillStyle = ink(sash); g.fillRect(-0.58, 1.05, 1.16, 0.2); }
    g.fillStyle = ink(coat); fillLimb(g, -0.5, 2.22, -0.8, 1.75, -0.68, 1.25, 0.36, 0.26);
    g.fillStyle = ink(skin); g.beginPath(); g.arc(-0.68, 1.18, 0.17, 0, 6.3); g.fill();
    g.fillStyle = ink(coat); fillLimb(g, 0.5, 2.22, 0.5 + arm * 0.5, 2.22 + arm * 0.12, 0.5 + arm, 2.22 + arm * 0.42, 0.36, 0.24);
    g.fillStyle = ink(skin); g.beginPath(); g.arc(0.5 + arm * 1.06, 2.22 + arm * 0.45, 0.17, 0, 6.3); g.fill();
    g.fillStyle = ink(skin); g.fillRect(-0.14, 2.3, 0.28, 0.3); g.beginPath(); g.arc(0, 2.8, 0.42, 0, 6.3); g.fill();
    g.fillStyle = ink('#3a2416', 'print'); g.fillRect(-0.22, 2.62, 0.44, 0.08); g.fillRect(-0.06, 2.88, 0.05, 0.05); g.fillRect(0.12, 2.88, 0.05, 0.05);
    if (beard) { g.fillStyle = ink('#e8e0cc'); g.beginPath(); g.moveTo(-0.34, 2.76); g.lineTo(0.34, 2.76); g.lineTo(0, 2.18); g.closePath(); g.fill(); }
    g.fillStyle = ink(hair); g.beginPath(); g.arc(0, 2.96, 0.44, Math.PI * 0.05, Math.PI * 0.95); g.fill();
    if (hat === 'brim') { g.fillStyle = ink('#dcbf74'); g.beginPath(); g.ellipse(0, 3.1, 0.9, 0.17, 0, 0, 6.3); g.fill(); g.fillStyle = ink('#c9a655'); g.beginPath(); g.roundRect(-0.42, 3.05, 0.84, 0.52, 0.22); g.fill(); g.fillStyle = ink(C.oxblood); g.fillRect(-0.42, 3.08, 0.84, 0.11); }
    if (hat === 'tall') { g.fillStyle = ink('#2e2433'); g.beginPath(); g.ellipse(0, 3.18, 0.72, 0.14, 0, 0, 6.3); g.fill(); g.beginPath(); g.roundRect(-0.4, 3.15, 0.8, 0.85, 0.12); g.fill(); g.fillStyle = ink(C.ochre); g.fillRect(-0.4, 3.2, 0.8, 0.12); }
    if (hat === 'cap') { g.fillStyle = ink(C.oxblood); g.beginPath(); g.roundRect(-0.46, 3.0, 0.92, 0.34, 0.1); g.fill(); g.fillStyle = ink(C.foil); g.fillRect(-0.1, 3.08, 0.2, 0.12); }
    g.restore();
  };
  const FIGURES = {
    buendia: { draw: drawBuendia, w: 3.7, h: 3.8 },
    ursula: { draw: drawUrsula, w: 2.6, h: 3.7 },
    melquiades: { draw: drawMelquiades, w: 3.5, h: 4.6 },
    aureliano: { draw: drawAureliano, w: 2.2, h: 2.4 },
    rebeca: { draw: person({ skirt: '#7a5c4a', coat: '#e8dcc0', hair: '#3a2416', s: 0.92 }), w: 3.4, h: 3.8 },
    crespi: { draw: person({ coat: '#3d4a5c', legs: '#2c2a33', hair: '#2a1c14', s: 1.0 }), w: 3.6, h: 3.9 },
    colonel: { draw: person({ coat: '#4f5a44', legs: '#3a3a34', hat: 'cap', sash: C.oxblood, s: 1.02 }), w: 3.6, h: 4.0 },
    remedios: { draw: person({ skirt: '#f6efdf', coat: '#f6efdf', hair: '#c9a655', s: 0.95, arm: 1.3 }), w: 4.2, h: 4.0 },
    lastAureliano: { draw: person({ coat: '#6b5a48', legs: '#4a3a2c', hair: '#3a2416', s: 0.96 }), w: 3.6, h: 3.9 },
  };
  function figure(name, seed = 51) {
    const F = FIGURES[name];
    const [pts, paint] = drawnPiece(F.draw, { w: F.w, h: F.h, res: 70, simplify: 0.7, name });
    const node = crossCard(pts, { ...CARD, paint, seed, halves: 'back', second: { scale: 0.62 }, thickness: 0.07, edgeWidth: 0.06 });
    const b = bbox(pts);
    return { node, fp: { x0: b.x0, x1: b.x1, depth: b.y1 }, height: b.y1, sway: 0 };
  }

  // -------------------------------------------------------------------------------------------------------------
  // 低矮的填充：灌木（两层卡）、石头、芦苇、花、草
  // -------------------------------------------------------------------------------------------------------------
  function bush({ w = 3, h = 1.5, col = C.leaf, bloom = C.cream, berry = C.oxblood, seed = 61 } = {}) {
    const mk = (ww, hh, c, s) => {
      const rr = rng(s);
      const pts = roughen(shape.mound(rr, { w: ww, h: hh, lobes: 6 + Math.floor(rr() * 3), depth: 0.15 }), rr);
      const paint = (P) => {
        P.gradient(shade(c, 0.1), shade(c, -0.16), 0.3);
        P.felt(1);
        P.layer((g) => fillBelow(g, pts, 0.55, 0.05), shade(c, -0.14), { lip: 0.3, shadow: 0.6, depth: 0.6 });
        P.layer((g) => {
          const pr = P.r;
          for (let i = 0; i < 16; i++) { g.fillStyle = [shade(c, 0.2), c, shade(c, -0.2)][i % 3]; fillLeaf(g, (pr() - 0.5) * ww * 0.8, hh * (0.18 + pr() * 0.7), 0.42 + pr() * 0.2, pr() * Math.PI, 0.32); }
        }, c, { lip: 0.8, shadow: 0.9, depth: 0.8 });
        P.layer((g) => { const pr = P.r; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc((pr() - 0.5) * ww * 0.7, hh * (0.4 + pr() * 0.45), 0.13, 0, 6.3); g.fill(); } }, bloom, { lip: 0.5, shadow: 0.8, depth: 0.7 });
        P.layer((g) => { const pr = P.r; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc((pr() - 0.5) * ww * 0.7, hh * (0.25 + pr() * 0.5), 0.1, 0, 6.3); g.fill(); } }, berry, { lip: 0.5, shadow: 0.8, depth: 0.7 });
        P.innerShade(shade(c, -0.6), { alpha: 0.3, blurPx: 8 });
      };
      return card(pts, paint, { seed: s });
    };
    const node = new THREE.Group();
    const back = mk(w, h, shade(col, -0.12), seed + 1), front = mk(w * 0.78, h * 0.72, col, seed + 2);
    back.position.set(0.25, 0, -0.3);
    node.add(back, front);
    // 两层之间的垫条随铰链压扁：折平时后层贴到前层背上（否则折平后它会往页面里戳 0.3）
    node.userData.follow = (p) => {
      const k = Math.min(1, Math.max(0, (p - 0.1) / 0.7)), e = k * k * (3 - 2 * k);
      back.position.z = -0.08 - 0.22 * e;
    };
    node.userData.follow(1);
    return { node, fp: { x0: -w / 2, x1: w / 2 + 0.3, depth: h }, height: h, sway: 0.5 };
  }
  function rock({ w = 2.2, h = 1.1, seed = 71, col = '#b3a58c' } = {}) {
    const r = rng(seed);
    const pts = roughen(shape.mound(r, { w, h, lobes: 3 + Math.floor(r() * 2), depth: 0.1 }), r, { amp: 0.03, step: 0.05 });
    const paint = (P) => {
      P.gradient(shade(col, 0.1), shade(col, -0.18), 0.4);
      P.felt(1);
      P.layer((g) => crest(g, pts, 0.34, 0.12), shade(col, 0.2), { lip: 0.6, shadow: 0.6, depth: 0.6 });
      P.layer((g) => { g.beginPath(); g.moveTo(w * 0.1, 0); g.lineTo(w * 0.42, h * 0.5); g.lineTo(w * 0.5, 0); g.closePath(); g.fill(); }, shade(col, -0.2), { lip: 0.2, shadow: 0.5, depth: 0.5 });
      P.marks('dot', { color: C.moss, alpha: 0.6, size: 0.14, units: true, density: 0.8 });
      P.draw((g) => { const pr = P.r; g.strokeStyle = rgba(C.ink, 0.35); g.lineWidth = 0.03; for (let i = 0; i < 3; i++) { let x = (pr() - 0.5) * w * 0.6, y = h * (0.2 + pr() * 0.5); g.beginPath(); g.moveTo(x, y); g.lineTo(x + (pr() - 0.5) * 0.5, y - 0.2 - pr() * 0.2); g.stroke(); } });
      P.innerShade(shade(col, -0.6), { alpha: 0.35, blurPx: 8 });
    };
    return { node: card(pts, paint, { seed }), fp: { x0: -w / 2, x1: w / 2, depth: h }, height: h, sway: 0 };
  }
  function reeds({ h = 2.6, seed = 81 } = {}) {
    const draw = (g, ink) => {
      const r = rng(seed);
      g.fillStyle = ink(C.leafDeep); g.beginPath(); g.ellipse(0, 0.2, 0.9, 0.2, 0, 0, 6.3); g.fill();
      const tones = [C.leaf, C.leafDeep, C.leafLight, C.moss];
      for (let i = 0; i < 9; i++) {
        const x0 = (r() - 0.5) * 1.3, lean = (r() - 0.5) * 1.0, hh = h * (0.62 + r() * 0.38);
        g.fillStyle = ink(tones[i % 4]);
        fillLimb(g, x0, 0.12, x0 + lean * 0.3, hh * 0.6, x0 + lean, hh, 0.22, 0.07);
        if (i % 2 === 0) { g.fillStyle = ink('#6b4526'); g.beginPath(); g.ellipse(x0 + lean * 0.95, hh - 0.2, 0.1, 0.3, lean * 0.3, 0, 6.3); g.fill(); }
      }
    };
    const [pts, paint] = drawnPiece(draw, { w: 3.0, h: h + 0.3, res: 60, simplify: 0.8, name: 'reeds' });
    return { node: card(pts, paint, { seed }), fp: fpOf(pts), height: bbox(pts).y1, sway: 1.4 };
  }
  function flowers({ w = 1.5, h = 1.15, seed = 91, bloom = null } = {}) {
    const r = rng(seed), rr = rng(seed + 9);
    const pts = roughen(shape.mound(r, { w, h, lobes: 5, depth: 0.12 }), r);
    const cols = bloom ? [bloom, shade(bloom, -0.18), C.cream] : [C.cream, C.butterfly, C.oxblood];
    const blooms = Array.from({ length: 6 }, (_, i) => ({ x: (rr() - 0.5) * w * 0.72, y: h * (0.5 + rr() * 0.36), rad: 0.17 + rr() * 0.06, col: cols[i % 3] }));
    const paint = (P) => {
      P.gradient(shade(C.leaf, 0.08), C.leafDeep, 0);
      P.felt(1);
      P.layer((g) => { const pr = P.r; for (let i = 0; i < 10; i++) fillLeaf(g, (pr() - 0.5) * w * 0.7, h * (0.1 + pr() * 0.4), 0.4, Math.PI / 2 + (pr() - 0.5) * 1.6, 0.3); }, C.leafLight, { lip: 0.8, shadow: 0.8, depth: 0.7 });
      P.layer((g) => { for (const b of blooms) { g.fillStyle = b.col; for (let k = 0; k < 5; k++) { const a = (k / 5) * 6.283 + 0.3; g.beginPath(); g.arc(b.x + Math.cos(a) * b.rad * 0.6, b.y + Math.sin(a) * b.rad * 0.6, b.rad * 0.52, 0, 6.3); g.fill(); } } }, C.cream, { lip: 0.6, shadow: 0.9, depth: 0.7 });
      P.layer((g) => { for (const b of blooms) { g.fillStyle = C.butterflyDeep; g.beginPath(); g.arc(b.x, b.y, b.rad * 0.3, 0, 6.3); g.fill(); } }, C.butterflyDeep, { lip: 0, shadow: 0.5, depth: 0.5 });
      P.innerShade(C.leafDeep, { alpha: 0.3, blurPx: 6 });
    };
    return { node: card(pts, paint, { seed }), fp: { x0: -w / 2, x1: w / 2, depth: h }, height: h, sway: 0.8 };
  }
  function grass({ w = 1.3, h = 0.75, seed = 95 } = {}) {
    const r = rng(seed);
    const pts = roughen(shape.mound(r, { w, h, lobes: 5, depth: 0.2 }), r);
    const paint = (P) => {
      P.gradient(shade(C.moss, 0.1), shade(C.moss, -0.2), 0);
      P.felt(1);
      P.layer((g) => { const pr = P.r; for (let i = 0; i < 12; i++) { g.fillStyle = [C.leafLight, C.leaf, C.moss][i % 3]; fillLeaf(g, (pr() - 0.5) * w * 0.8, 0.05, 0.4 + pr() * 0.25, Math.PI / 2 + (pr() - 0.5) * 1.1, 0.16); } }, C.leafLight, { lip: 0.8, shadow: 0.8, depth: 0.7 });
      P.innerShade(C.leafDeep, { alpha: 0.3, blurPx: 6 });
    };
    return { node: card(pts, paint, { seed }), fp: { x0: -w / 2, x1: w / 2, depth: h }, height: h, sway: 1.2 };
  }

  // -------------------------------------------------------------------------------------------------------------
  // 折纸船与望远镜
  // -------------------------------------------------------------------------------------------------------------
  function boat({ seed = 41 } = {}) {
    const hull = [[-0.95, 0], [0.95, 0], [1.6, 0.66], [1.02, 0.52], [0.6, 0.52], [0, 1.8], [-0.6, 0.52], [-1.02, 0.52], [-1.6, 0.66]];
    const paint = (P) => {
      P.gradient(C.cream, shade(C.cream, -0.12), 0);
      P.felt(0.4);
      P.layer((g) => { g.beginPath(); g.moveTo(-0.95, 0); g.lineTo(0, 0); g.lineTo(-1.02, 0.52); g.lineTo(-1.6, 0.66); g.closePath(); g.fill(); }, shade(C.cream, -0.14), { lip: 0.4, shadow: 0.5, depth: 0.5 });
      P.layer((g) => { g.beginPath(); g.moveTo(0, 0); g.lineTo(0.95, 0); g.lineTo(1.6, 0.66); g.lineTo(1.02, 0.52); g.closePath(); g.fill(); }, shade(C.cream, 0.12), { lip: 0.5, shadow: 0.5, depth: 0.5 });
      P.layer((g) => { g.beginPath(); g.moveTo(0, 0); g.lineTo(0.6, 0.52); g.lineTo(0, 1.8); g.closePath(); g.fill(); }, shade(C.cream, -0.08), { lip: 0.4, shadow: 0.5, depth: 0.5 });
      P.draw((g) => { g.strokeStyle = rgba(C.ink, 0.4); g.lineWidth = 0.025; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 1.8); g.moveTo(-1.02, 0.52); g.lineTo(1.02, 0.52); g.stroke(); });
      P.innerShade(C.ink, { alpha: 0.18, blurPx: 6 });
    };
    const sail = (P) => {
      P.gradient(shade(C.cream, 0.1), shade(C.cream, -0.14), 0);
      P.felt(0.4);
      P.layer((g) => { g.beginPath(); g.moveTo(0, 0); g.lineTo(0.42, 0); g.lineTo(0, 1.5); g.closePath(); g.fill(); }, shade(C.cream, -0.1), { lip: 0.4, shadow: 0.4, depth: 0.5 });
      P.innerShade(C.ink, { alpha: 0.18, blurPx: 6 });
    };
    const node = crossCard(hull, { ...CARD, paint, seed, second: { pts: [[-0.42, 0], [0.42, 0], [0, 1.5]], paint: sail } });
    return { node, fp: { x0: -1.6, x1: 1.6, depth: 1.8 }, height: 1.8, sway: 0.3 };
  }
  function telescope({ seed = 43 } = {}) {
    const draw = (g, ink) => {
      g.fillStyle = ink('#5d402c');
      fillLimb(g, 0, 1.3, -0.4, 0.6, -0.62, 0.12, 0.16, 0.11);
      fillLimb(g, 0, 1.3, 0.4, 0.6, 0.62, 0.12, 0.16, 0.11);
      fillLimb(g, 0, 1.3, 0, 0.7, 0.05, 0.12, 0.16, 0.11);
      g.save(); g.translate(0, 1.45); g.rotate(0.42);
      g.fillStyle = ink(C.ochre); g.beginPath(); g.roundRect(-0.95, -0.2, 1.9, 0.4, 0.1); g.fill();
      g.fillStyle = ink(C.oxblood); g.fillRect(0.75, -0.24, 0.22, 0.48); g.fillRect(-0.95, -0.16, 0.18, 0.32);
      g.fillStyle = ink('#3a2416', 'print'); g.fillRect(-0.2, -0.2, 0.08, 0.4); g.fillRect(0.3, -0.2, 0.08, 0.4);
      g.restore();
    };
    const [pts, paint] = drawnPiece(draw, { w: 2.6, h: 2.4, res: 70, simplify: 0.7, name: 'telescope' });
    const node = crossCard(pts, { ...CARD, paint, seed });
    return { node, fp: fpOf(pts), height: bbox(pts).y1, sway: 0 };
  }

  // -------------------------------------------------------------------------------------------------------------
  // 纸签 / 羊皮卷 / 床单 / 旗 / 长椅 / 电线杆 / 小金鱼 / 人群 / 雨帘 / 飓风 / 蚂蚁 / 婴儿 / 钢琴 / 骨殖袋 / 洗澡盆 / 桌案 / 火车
  // -------------------------------------------------------------------------------------------------------------
  /** 失眠症留下的标签：一张立着的小纸签。 */
  const signPts = (w, h) => [[-w / 2, 0], [w / 2, 0], [w / 2, h * 0.84], [w / 2 - 0.2, h], [-w / 2 + 0.2, h], [-w / 2, h * 0.84]];
  const paintSign = ({ w, h, text, rot, col, blank }) => (P) => {
    P.gradient(col, shade(col, -0.1), 0);
    P.felt(0.5);
    P.layer((g) => { g.save(); g.translate(0, h * 0.48); g.rotate(rot); g.beginPath(); g.roundRect(-w / 2 + 0.16, -h * 0.3, w - 0.32, h * 0.6, 0.08); g.fill(); g.restore(); }, shade(col, 0.12), { lip: 0.4, shadow: 0.6, depth: 0.5 });
    P.draw((g) => { g.fillStyle = rgba(C.ink, 0.5); g.beginPath(); g.arc(-w / 2 + 0.32, h * 0.78, 0.07, 0, 6.3); g.fill(); });
    if (blank) txt(P.g, '？', 0.06, h * 0.3, { size: Math.min(0.7, h * 0.5), weight: 600, align: 'center', color: rgba(C.ink, 0.62) });
    else txt(P.g, text, 0.06, h * 0.36, { size: Math.min(0.5, h * 0.4), weight: 600, spacing: 0.06, align: 'center', color: C.ink });
    P.innerShade(C.ink, { alpha: 0.18, blurPx: 6 });
  };
  function sign({ w = 1.9, h = 1.0, text = '桌子', rot = 0.05, col = C.cream, seed = 101 } = {}) {
    return { node: card(signPts(w, h), paintSign({ w, h, text, rot, col }), { seed }), fp: { x0: -w / 2, x1: w / 2, depth: h }, height: h, sway: 0.6 };
  }

  /** 玩法 · 标签：空白与写好名字的两层印在同一个轮廓上，配对成功才露出名字。 */
  function tag({ w = 2.4, h = 1.6, text = '桌子', rot = 0.05, col = C.cream, seed = 101 } = {}) {
    const pts = signPts(w, h);
    const blank = card(pts, paintSign({ w, h, text, rot, col, blank: true }), { seed });
    const named = card(pts, paintSign({ w, h, text, rot, col }), { seed: seed + 1 });
    named.visible = false;
    const node = new THREE.Group();
    node.add(blank, named);
    node.userData.show = (on) => { blank.visible = !on; named.visible = !!on; };
    // 不摆动：要贴的东西得稳稳地停在那儿才好点
    return { node, fp: { x0: -w / 2, x1: w / 2, depth: h }, height: h, sway: 0 };
  }

  /** 椅子（画得敦实一些：细腿的剪影太小，点不中）。 */
  function chair({ w = 1.6, h = 2.3, seed = 191 } = {}) {
    const draw = (g, ink) => {
      g.fillStyle = ink(C.trunk);
      g.fillRect(-w / 2, 0, 0.32, h);
      g.fillRect(w / 2 - 0.32, 0, 0.32, h * 0.54);
      g.fillRect(-w / 2, h * 0.42, w, 0.3);
      g.fillStyle = ink('#9a744a');
      g.fillRect(-w / 2, h * 0.74, w * 0.64, 0.26);
      g.fillRect(-w / 2, h * 0.55, w * 0.64, 0.16);
    };
    const [pts, paint] = drawnPiece(draw, { w: w + 0.4, h: h + 0.2, res: 60, simplify: 0.7, name: 'chair' });
    return { node: card(pts, paint, { seed }), fp: fpOf(pts), height: bbox(pts).y1, sway: 0 };
  }

  /** 落地钟。 */
  function clock({ w = 1.6, h = 3.1, seed = 193 } = {}) {
    const pts = [[-w / 2, 0], [w / 2, 0], [w / 2, h * 0.8], [w * 0.34, h], [-w * 0.34, h], [-w / 2, h * 0.8]];
    const paint = (P) => {
      P.gradient('#7b5b3b', '#553a25', 0); P.felt(0.8);
      P.layer((g) => { g.beginPath(); g.rect(-w * 0.3, h * 0.1, w * 0.6, h * 0.34); g.fill(); }, '#3a2416', { lip: 0.4, shadow: 0.8, depth: 0.6 });
      P.draw((g) => { g.strokeStyle = C.foil; g.lineWidth = 0.04; g.beginPath(); g.moveTo(0, h * 0.42); g.lineTo(0, h * 0.2); g.stroke(); g.fillStyle = C.foil; g.beginPath(); g.arc(0, h * 0.18, 0.13, 0, 6.3); g.fill(); });
      P.layer((g) => { g.beginPath(); g.arc(0, h * 0.66, w * 0.36, 0, 6.3); g.fill(); }, C.cream, { rim: 0.6, lip: 0.6, shadow: 0.9, depth: 0.7 });
      P.draw((g) => {
        g.strokeStyle = C.ink; g.lineWidth = 0.05; g.lineCap = 'round';
        g.beginPath(); g.moveTo(0, h * 0.66); g.lineTo(0, h * 0.66 + w * 0.22); g.moveTo(0, h * 0.66); g.lineTo(w * 0.17, h * 0.66); g.stroke();
        g.fillStyle = C.ink; g.beginPath(); g.arc(0, h * 0.66, 0.05, 0, 6.3); g.fill();
        for (let k = 0; k < 12; k++) { const a = (k / 12) * 6.283; g.fillRect(Math.cos(a) * w * 0.29 - 0.02, h * 0.66 + Math.sin(a) * w * 0.29 - 0.02, 0.04, 0.04); }
      });
      P.innerShade(C.ink, { alpha: 0.26, blurPx: 8 });
    };
    return { node: card(pts, paint, { seed }), fp: { x0: -w / 2, x1: w / 2, depth: h }, height: h, sway: 0 };
  }

  /** 牛。 */
  function cow({ w = 3.0, h = 2.1, seed = 195 } = {}) {
    const draw = (g, ink) => {
      g.fillStyle = ink('#efe6d2');
      g.beginPath(); g.ellipse(0, h * 0.56, w * 0.36, h * 0.25, 0, 0, 6.3); g.fill();
      for (const x of [-w * 0.27, -w * 0.13, w * 0.13, w * 0.27]) g.fillRect(x - 0.1, 0, 0.2, h * 0.46);
      g.beginPath(); g.ellipse(w * 0.4, h * 0.72, w * 0.15, h * 0.17, -0.3, 0, 6.3); g.fill();
      g.fillStyle = ink('#8a6840');
      g.beginPath(); g.moveTo(w * 0.33, h * 0.84); g.lineTo(w * 0.27, h * 0.99); g.lineTo(w * 0.41, h * 0.88); g.closePath(); g.fill();
      g.fillStyle = ink('#3a2416', 'print');
      g.beginPath(); g.ellipse(-w * 0.1, h * 0.6, w * 0.12, h * 0.12, 0.3, 0, 6.3); g.fill();
      g.beginPath(); g.ellipse(w * 0.14, h * 0.5, w * 0.08, h * 0.09, -0.2, 0, 6.3); g.fill();
      g.fillRect(-w * 0.33, h * 0.52, 0.09, h * 0.3);
      g.fillStyle = ink('#c98f62');
      g.beginPath(); g.ellipse(w * 0.5, h * 0.66, w * 0.07, h * 0.08, 0, 0, 6.3); g.fill();
    };
    const [pts, paint] = drawnPiece(draw, { w: w + 0.8, h: h + 0.4, res: 64, simplify: 0.5, name: 'cow' });
    return { node: card(pts, paint, { seed }), fp: fpOf(pts), height: bbox(pts).y1, sway: 0 };
  }

  /** 门：一堵土坯墙上开着的门洞。 */
  function door({ w = 2.2, h = 3.1, seed = 197 } = {}) {
    const pts = [[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]];
    const paint = (P) => {
      P.gradient(shade(C.adobe, 0.08), shade(C.adobe, -0.12), 0); P.felt(0.9);
      P.marks('brick', { color: shade(C.adobe, -0.35), alpha: 0.16, size: 0.2, units: true, density: 1, region: { x0: -w / 2, y0: 0, x1: w / 2, y1: h } });
      P.layer((g) => { g.beginPath(); g.rect(-w * 0.38, 0, w * 0.76, h * 0.84); g.fill(); }, C.trunk, { rim: 0.6, lip: 0.6, shadow: 0.9 });
      P.layer((g) => { g.beginPath(); g.rect(-w * 0.31, 0, w * 0.62, h * 0.77); g.fill(); }, '#8a6840', { lip: 0.5, shadow: 0.8, depth: 0.6 });
      P.draw((g) => {
        g.strokeStyle = rgba(C.ink, 0.45); g.lineWidth = 0.04;
        for (const y of [0.27, 0.53]) { g.beginPath(); g.moveTo(-w * 0.31, h * y); g.lineTo(w * 0.31, h * y); g.stroke(); }
        g.fillStyle = C.foil; g.beginPath(); g.arc(w * 0.2, h * 0.4, 0.08, 0, 6.3); g.fill();
      });
      P.innerShade(C.adobeDeep, { alpha: 0.3, blurPx: 10 });
    };
    return { node: card(pts, paint, { seed }), fp: { x0: -w / 2, x1: w / 2, depth: h }, height: h, sway: 0 };
  }

  /** 玩法 · 琴键：一张立着的白键，顶上那段颜色对应纸卷上那一行的孔。 */
  function pianoKey({ w = 1.05, h = 2.2, col = C.oxblood, seed = 301 } = {}) {
    const pts = [[-w / 2, 0], [w / 2, 0], [w / 2, h - 0.14], [w / 2 - 0.14, h], [-w / 2 + 0.14, h], [-w / 2, h - 0.14]];
    const paint = (P) => {
      P.gradient('#f8f1e1', '#e3d9c1', 0); P.felt(0.4);
      P.layer((g) => { g.beginPath(); g.roundRect(-w / 2 + 0.09, h * 0.58, w - 0.18, h * 0.32, 0.1); g.fill(); }, col, { rim: 0.5, lip: 0.6, shadow: 0.9, depth: 0.7 });
      P.draw((g) => { g.strokeStyle = rgba(C.ink, 0.3); g.lineWidth = 0.03; g.beginPath(); g.moveTo(-w / 2 + 0.1, h * 0.3); g.lineTo(w / 2 - 0.1, h * 0.3); g.stroke(); });
      P.innerShade(C.ink, { alpha: 0.2, blurPx: 6 });
    };
    return { node: card(pts, paint, { seed }), fp: { x0: -w / 2, x1: w / 2, depth: h }, height: h, sway: 0 };
  }

  /** 玩法 · 纸卷：五列孔，第 i 列的孔落在第 seq[i] 行（= 第几个琴键）；顶上有一枚红指针。 */
  function roll({ w = 5.2, h = 3.2, seq = [2, 0, 4, 1, 3], seed = 311 } = {}) {
    const cols = [C.oxblood, C.ochre, C.leaf, C.iceDeep, C.violet];
    const pts = [[-w / 2, 0.12], [-w / 2 + 0.2, 0], [w / 2 - 0.2, 0], [w / 2, 0.12], [w / 2, h - 0.12], [w / 2 - 0.2, h], [-w / 2 + 0.2, h], [-w / 2, h - 0.12]];
    const rowY = (r) => 0.52 + r * ((h - 1.04) / 4);
    const colX = (i) => -w / 2 + 0.7 + i * ((w - 1.4) / Math.max(1, seq.length - 1));
    const paint = (P) => {
      P.gradient('#efe2bd', '#dcc894', 0); P.felt(0.5);
      P.layer((g) => { g.beginPath(); g.ellipse(-w / 2 + 0.24, h / 2, 0.24, h / 2 - 0.02, 0, 0, 6.3); g.fill(); g.beginPath(); g.ellipse(w / 2 - 0.24, h / 2, 0.24, h / 2 - 0.02, 0, 0, 6.3); g.fill(); }, '#b89a63', { lip: 0.5, shadow: 0.8, depth: 0.7 });
      P.draw((g) => { g.strokeStyle = rgba(C.ink, 0.22); g.lineWidth = 0.025; for (let r = 0; r < 5; r++) { g.beginPath(); g.moveTo(-w / 2 + 0.68, rowY(r)); g.lineTo(w / 2 - 0.68, rowY(r)); g.stroke(); } });
      P.draw((g) => { for (let r = 0; r < 5; r++) { g.fillStyle = rgba(cols[r], 0.6); g.fillRect(-w / 2 + 0.7, rowY(r) - 0.07, 0.14, 0.14); } });
      for (let i = 0; i < seq.length; i++) P.layer((g) => { g.beginPath(); g.arc(colX(i), rowY(seq[i]), 0.26, 0, 6.3); g.fill(); }, cols[seq[i]], { rim: 0.5, lip: 0.5, shadow: 0.9, depth: 0.7 });
      P.innerShade(C.ink, { alpha: 0.2, blurPx: 8 });
    };
    const body = card(pts, paint, { seed });
    const ptr = card([[-0.3, 0.56], [0.3, 0.56], [0, 0]], (P) => { P.fill(C.oxblood); P.felt(0.4); P.innerShade(C.ink, { alpha: 0.25, blurPx: 5 }); }, { seed: seed + 1, thickness: 0.05, edgeWidth: 0.03 });
    ptr.position.set(colX(0), h - 0.06, 0.09);
    const node = new THREE.Group();
    node.add(body, ptr);
    node.userData.seq = seq;
    node.userData.point = (i) => { ptr.position.x = colX(Math.max(0, Math.min(seq.length - 1, i))); };
    node.userData.sweep = (u) => { ptr.position.x = -w / 2 + 0.7 + Math.max(0, Math.min(1, u)) * (w - 1.4); };
    return { node, fp: { x0: -w / 2, x1: w / 2, depth: h + 0.55 }, height: h + 0.5, sway: 0 };
  }

  /** 玩法 · 单条小金鱼：size 决定它在排序里的位置。 */
  function fishOne({ s = 0.8, h = 2.2, seed = 161 } = {}) {
    const draw = (g, ink) => {
      g.fillStyle = ink(shade(C.trunk, -0.15)); g.fillRect(-0.45, 0, 0.9, 0.16);
      g.fillStyle = ink('#3a2416'); g.fillRect(-0.035, 0.08, 0.07, h - 0.08);
      g.fillStyle = ink(C.foil);
      g.beginPath(); g.ellipse(0, h, s * 0.75, s * 0.42, 0, 0, 6.3); g.fill();
      g.beginPath(); g.moveTo(-s * 0.68, h); g.lineTo(-s * 1.25, h + s * 0.45); g.lineTo(-s * 1.25, h - s * 0.45); g.closePath(); g.fill();
      g.fillStyle = ink('#3a2416', 'print'); g.beginPath(); g.arc(s * 0.42, h + s * 0.08, s * 0.07, 0, 6.3); g.fill();
    };
    const [pts, paint] = drawnPiece(draw, { w: s * 2.8 + 0.6, h: h + s + 0.3, res: 64, simplify: 0.5, name: 'fishOne' });
    return { node: card(pts, paint, { seed }), fp: fpOf(pts), height: bbox(pts).y1, sway: 1.0, size: s };
  }

  /** 玩法 · 轨道块：平铺在页面上的一块轨道，点一下转 90°。kind: 'straight'（上下直通）| 'corner'（上 + 右）。 */
  function rail({ s = 2.0, kind = 'straight', rot = 0, seed = 321 } = {}) {
    const pts = [[-s / 2, -s / 2], [s / 2, -s / 2], [s / 2, s / 2], [-s / 2, s / 2]];
    const path = (g) => {
      g.beginPath();
      if (kind === 'straight') { g.moveTo(-0.3, -s / 2); g.lineTo(-0.3, s / 2); g.moveTo(0.3, -s / 2); g.lineTo(0.3, s / 2); }
      else { g.arc(s / 2, s / 2, s / 2 - 0.3, Math.PI, Math.PI * 1.5); g.moveTo(s / 2 + (s / 2 + 0.3) * Math.cos(Math.PI), s / 2 + (s / 2 + 0.3) * Math.sin(Math.PI)); g.arc(s / 2, s / 2, s / 2 + 0.3, Math.PI, Math.PI * 1.5); }
      g.stroke();
    };
    const paint = (P) => {
      P.fill('#dccba6'); P.felt(0.6);
      P.draw((g) => {
        g.fillStyle = '#8a7358';
        if (kind === 'straight') { for (let y = -s / 2 + 0.24; y < s / 2 - 0.1; y += 0.46) g.fillRect(-s * 0.3, y, s * 0.6, 0.15); }
        else for (let k = 0; k <= 5; k++) {
          const a = (k / 5) * (Math.PI / 2);
          g.save(); g.translate(s / 2 - (s / 2) * Math.cos(a), s / 2 - (s / 2) * Math.sin(a)); g.rotate(a); g.fillRect(-s * 0.3, -0.075, s * 0.6, 0.15); g.restore();
        }
      });
      P.layer((g) => { g.strokeStyle = '#4f4a44'; g.lineWidth = 0.24; g.lineCap = 'butt'; path(g); }, '#4f4a44', { lip: 0.6, shadow: 0.9, depth: 0.6 });
      P.draw((g) => { g.strokeStyle = 'rgba(232,228,218,0.85)'; g.lineWidth = 0.07; g.lineCap = 'butt'; path(g); });
      P.innerShade(C.ink, { alpha: 0.16, blurPx: 6 });
    };
    const node = card(pts, paint, { seed, contact: null, folds: [] });
    node.rotation.z = (rot * Math.PI) / 2;
    node.userData.rot = rot;          // 逻辑朝向（0..3，每格 90°）
    node.userData.turns = rot;        // 累计转了几格（画面按它缓动，不会倒着转回去）
    node.userData.turn = () => { node.userData.turns++; node.userData.rot = node.userData.turns % 4; return node.userData.rot; };
    return { node, fp: { x0: -s / 2, x1: s / 2, depth: s }, height: 0.1, sway: 0, kind };
  }

  /** 玩法 · 闸门：关着（闸板落到底）与开着（闸板提起、水流过去）两层。 */
  function gate({ w = 2.4, h = 2.7, seed = 331 } = {}) {
    const pts = [[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]];
    const paint = (open) => (P) => {
      P.gradient('#8f7a5c', '#6a563e', 0); P.felt(0.8);
      P.marks('brick', { color: '#3a2416', alpha: 0.2, size: 0.24, units: true, density: 1, region: { x0: -w / 2, y0: 0, x1: w / 2, y1: h } });
      P.layer((g) => { g.beginPath(); g.rect(-w * 0.36, 0, w * 0.72, h * 0.66); g.fill(); }, open ? C.water : '#4a3222', { lip: 0.4, shadow: 0.8, depth: 0.6 });
      if (open) P.draw((g) => { g.strokeStyle = 'rgba(238,246,240,0.75)'; g.lineWidth = 0.04; for (let k = 0; k < 3; k++) { const y = h * (0.12 + k * 0.16); g.beginPath(); g.moveTo(-w * 0.26, y); g.quadraticCurveTo(0, y + h * 0.04, w * 0.26, y); g.stroke(); } });
      else P.draw((g) => { g.strokeStyle = rgba(C.ink, 0.5); g.lineWidth = 0.04; for (let k = 1; k < 4; k++) { g.beginPath(); g.moveTo(-w * 0.36, h * 0.165 * k); g.lineTo(w * 0.36, h * 0.165 * k); g.stroke(); } });
      P.layer((g) => { g.beginPath(); g.rect(-w * 0.36, open ? h * 0.66 : 0, w * 0.72, open ? h * 0.12 : h * 0.66); g.fill(); }, '#7b5b3b', { lip: 0.5, shadow: 0.9, depth: 0.7 });
      P.layer((g) => { g.beginPath(); g.arc(0, h * 0.86, 0.24, 0, 6.3); g.fill(); }, C.foil, { lip: 0.5, shadow: 0.8, depth: 0.6 });
      P.draw((g) => { g.strokeStyle = C.ink; g.lineWidth = 0.05; g.beginPath(); g.moveTo(-0.2, h * 0.86); g.lineTo(0.2, h * 0.86); g.moveTo(0, h * 0.86 - 0.2); g.lineTo(0, h * 0.86 + 0.2); g.stroke(); });
      P.innerShade(C.ink, { alpha: 0.26, blurPx: 8 });
    };
    const shut = card(pts, paint(false), { seed });
    const open = card(pts, paint(true), { seed: seed + 1 });
    open.visible = false;
    const node = new THREE.Group();
    node.add(shut, open);
    node.userData.show = (on) => { shut.visible = !on; open.visible = !!on; };
    return { node, fp: { x0: -w / 2, x1: w / 2, depth: h }, height: h, sway: 0 };
  }

  /** 玩法 · 水位标尺：一张带窗的标尺，窗后一张会沉下去的水纸。 */
  function level({ w = 1.5, h = 3.4, seed = 341 } = {}) {
    const hole = [[-w * 0.26, 0.4], [w * 0.26, 0.4], [w * 0.26, h - 0.5], [-w * 0.26, h - 0.5]];
    const frame = makeCard([[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]], {
      ...CARD, paint: (P) => {
        P.gradient('#e9dcc0', '#cdbb95', 0); P.felt(0.5);
        P.draw((g) => { g.strokeStyle = rgba(C.ink, 0.55); g.lineWidth = 0.03; for (let k = 0; k <= 6; k++) { const y = 0.4 + k * ((h - 0.9) / 6); g.beginPath(); g.moveTo(w * 0.3, y); g.lineTo(w * 0.44, y); g.stroke(); } });
        P.innerShade(C.ink, { alpha: 0.2, blurPx: 6 });
      }, holes: [hole], contact: null, folds: [],
    });
    const water = card([[-w * 0.3, 0], [w * 0.3, 0], [w * 0.3, h], [-w * 0.3, h]], (P) => {
      P.gradient(C.water, C.waterDeep, 0); P.felt(0.3);
      P.marks('wave', { color: C.iceLight, alpha: 0.5, size: 0.18, units: true, density: 1 });
      P.innerShade(C.ink, { alpha: 0.15, blurPx: 6 });
    }, { seed: seed + 1, contact: null, folds: [] });
    water.position.z = -0.12;
    const node = new THREE.Group();
    node.add(frame, water);
    const span = h - 0.9;
    node.userData.setLevel = (k) => { water.position.y = -(1 - Math.max(0, Math.min(1, k))) * span; };
    node.userData.setLevel(1);
    return { node, fp: { x0: -w / 2, x1: w / 2, depth: h }, height: h, sway: 0 };
  }

  /** 玩法 · 词块：羊皮卷上的一小块字。 */
  function word({ text = '家族', h = 1.15, seed = 351 } = {}) {
    const n = [...text].length, w = n * 0.56 + 0.7;
    const pts = [[-w / 2, 0], [w / 2, 0], [w / 2, h - 0.12], [w / 2 - 0.12, h], [-w / 2 + 0.12, h], [-w / 2, h - 0.12]];
    const paint = (P) => {
      P.gradient('#ecdcb2', '#d8c391', 0); P.felt(0.5);
      P.layer((g) => { g.beginPath(); g.roundRect(-w / 2 + 0.1, 0.1, w - 0.2, h - 0.2, 0.08); g.fill(); }, '#f2e6c6', { lip: 0.4, shadow: 0.6, depth: 0.5 });
      txt(P.g, text, 0, h * 0.34, { size: 0.5, weight: 600, spacing: 0.04, align: 'center', color: C.ink });
      P.innerShade(C.ink, { alpha: 0.2, blurPx: 6 });
    };
    return { node: card(pts, paint, { seed }), fp: { x0: -w / 2, x1: w / 2, depth: h }, height: h, sway: 0, text, w };
  }

  /** 羊皮卷 / 停战协定：两头卷起的纸。 */
  function scroll({ w = 6.4, h = 2.4, seed = 111 } = {}) {
    const pts = [[-w / 2, 0.12], [-w / 2 + 0.2, 0], [w / 2 - 0.2, 0], [w / 2, 0.12], [w / 2, h - 0.12], [w / 2 - 0.2, h], [-w / 2 + 0.2, h], [-w / 2, h - 0.12]];
    const paint = (P) => {
      P.gradient('#e9d9ae', '#d6c08e', 0);
      P.felt(0.6);
      P.layer((g) => { g.beginPath(); g.ellipse(-w / 2 + 0.24, h / 2, 0.24, h / 2 - 0.02, 0, 0, 6.3); g.fill(); g.beginPath(); g.ellipse(w / 2 - 0.24, h / 2, 0.24, h / 2 - 0.02, 0, 0, 6.3); g.fill(); }, '#b89a63', { lip: 0.5, shadow: 0.8, depth: 0.7 });
      P.draw((g) => {
        const r = P.r; g.strokeStyle = rgba(C.ink, 0.55); g.lineWidth = 0.03;
        for (let i = 0; i < 5; i++) { const y = h * (0.2 + i * 0.15); g.beginPath(); g.moveTo(-w / 2 + 0.62, y); for (let x = -w / 2 + 0.62; x < w / 2 - 0.62; x += 0.22) g.lineTo(x + 0.22, y + (r() - 0.5) * 0.12); g.stroke(); }
      });
      P.marks('dot', { color: C.oxblood, alpha: 0.35, size: 0.1, units: true, density: 0.5 });
      P.innerShade(C.ink, { alpha: 0.22, blurPx: 8 });
    };
    return { node: card(pts, paint, { seed }), fp: { x0: -w / 2, x1: w / 2, depth: h }, height: h, sway: 0 };
  }

  /** 晾衣绳上的床单。 */
  function sheet({ w = 7.6, h = 3.2, seed = 121 } = {}) {
    const pts = [[-w / 2, 0.3], [-w / 2 + 0.3, 0], [w / 2 - 0.3, 0], [w / 2, 0.3], [w / 2, h], [-w / 2, h]];
    const paint = (P) => {
      P.gradient('#f6efdf', '#e6dcc4', 0);
      P.felt(0.4);
      P.layer((g) => { for (let i = 0; i < 5; i++) { const x = -w / 2 + (i + 0.5) * (w / 5); g.beginPath(); g.moveTo(x - 0.3, 0.05); g.lineTo(x + 0.3, 0.05); g.lineTo(x + 0.16, h - 0.35); g.lineTo(x - 0.16, h - 0.35); g.closePath(); g.fill(); } }, '#d9cfb6', { lip: 0.3, shadow: 0.5, depth: 0.5, alpha: 0.7 });
      P.layer((g) => { g.fillRect(-w / 2 - 0.1, h - 0.34, w + 0.2, 0.14); }, C.trunk, { lip: 0.4, shadow: 0.7, depth: 0.5 });
      P.draw((g) => { g.fillStyle = C.trunkDark; for (const x of [-w / 2 + 0.5, -w / 6, w / 6, w / 2 - 0.5]) g.fillRect(x - 0.07, h - 0.5, 0.14, 0.42); });
      P.innerShade(C.ink, { alpha: 0.16, blurPx: 8 });
    };
    return { node: card(pts, paint, { seed }), fp: { x0: -w / 2, x1: w / 2, depth: h }, height: h, sway: 1.6 };
  }

  /** 战旗：旗杆 + 一面随风起伏的旗。 */
  function flag({ w = 2.6, h = 4.6, col = C.oxblood, seed = 131 } = {}) {
    const draw = (g, ink) => {
      g.fillStyle = ink(C.trunk); g.fillRect(-0.07, 0, 0.14, h);
      g.fillStyle = ink(C.foil); g.beginPath(); g.arc(0, h + 0.08, 0.12, 0, 6.3); g.fill();
      g.fillStyle = ink(col);
      g.beginPath(); g.moveTo(0.07, h - 0.2);
      for (let x = 0.07; x <= w; x += 0.3) g.lineTo(x, h - 0.2 + 0.18 * Math.sin(x * 2.2));
      g.lineTo(w, h - 1.5 + 0.18 * Math.sin(w * 2.2));
      for (let x = w; x >= 0.07; x -= 0.3) g.lineTo(x, h - 1.5 + 0.18 * Math.sin(x * 2.2));
      g.closePath(); g.fill();
      g.fillStyle = ink(C.cream); g.fillRect(0.07, h - 0.95, w * 0.9, 0.18);
    };
    const [pts, paint] = drawnPiece(draw, { w: 2 * w + 0.6, h: h + 0.4, res: 60, simplify: 0.8, name: 'flag' });
    return { node: card(pts, paint, { seed }), fp: fpOf(pts), height: bbox(pts).y1, sway: 1.4 };
  }

  /** 广场上的长椅。 */
  function bench({ w = 3.4, h = 1.7, seed = 141 } = {}) {
    const draw = (g, ink) => {
      g.fillStyle = ink(C.trunk); g.fillRect(-w / 2, 0, 0.22, h * 0.55); g.fillRect(w / 2 - 0.22, 0, 0.22, h * 0.55);
      g.fillStyle = ink('#9a744a'); g.fillRect(-w / 2 - 0.1, h * 0.5, w + 0.2, 0.2);
      g.fillStyle = ink('#8a6840'); g.fillRect(-w / 2, h * 0.78, w, 0.2); g.fillRect(-w / 2, h * 0.62, w, 0.14);
      g.fillStyle = ink(C.trunkDark); g.fillRect(-w / 2 + 0.05, h * 0.55, 0.12, h * 0.25); g.fillRect(w / 2 - 0.17, h * 0.55, 0.12, h * 0.25);
    };
    const [pts, paint] = drawnPiece(draw, { w: w + 0.4, h: h + 0.2, res: 60, simplify: 0.7, name: 'bench' });
    return { node: crossCard(pts, { ...CARD, paint, seed }), fp: fpOf(pts), height: bbox(pts).y1, sway: 0 };
  }

  /** 电线杆。 */
  function pole({ h = 6.4, seed = 151 } = {}) {
    const draw = (g, ink) => {
      g.fillStyle = ink(C.trunk); fillLimb(g, 0, 0, 0.03, h * 0.5, 0, h, 0.3, 0.2);
      g.fillStyle = ink(C.trunkDark); g.fillRect(-1.1, h - 0.5, 2.2, 0.14); g.fillRect(-0.8, h - 1.1, 1.6, 0.12);
      g.fillStyle = ink(C.ice);
      for (const x of [-1.0, -0.5, 0.5, 1.0]) { g.beginPath(); g.arc(x, h - 0.36, 0.09, 0, 6.3); g.fill(); }
      g.fillStyle = ink('#3a2416', 'print'); g.fillRect(-0.06, 0.2, 0.12, 0.5);
    };
    const [pts, paint] = drawnPiece(draw, { w: 2.6, h: h + 0.3, res: 60, simplify: 0.7, name: 'pole' });
    return { node: crossCard(pts, { ...CARD, paint, seed }), fp: fpOf(pts), height: bbox(pts).y1, sway: 0 };
  }

  /** 立在细铁丝上的小金鱼：铁丝从底带上立起来（连成一片才剪得下来）。 */
  function fish({ n = 3, w = 2.6, h = 3.4, seed = 161 } = {}) {
    const draw = (g, ink) => {
      const r = rng(seed);
      g.fillStyle = ink(shade(C.trunk, -0.15)); g.fillRect(-w / 2 - 0.25, 0, w + 0.5, 0.16);
      for (let i = 0; i < n; i++) {
        const x = (i - (n - 1) / 2) * (w / n) * 0.9 + (r() - 0.5) * 0.2, y = h * (0.45 + r() * 0.25), s = 0.55 + r() * 0.2;
        g.fillStyle = ink('#3a2416'); g.fillRect(x - 0.03, 0.08, 0.06, y - 0.08);
        g.fillStyle = ink(C.foil);
        g.beginPath(); g.ellipse(x, y, s * 0.75, s * 0.42, 0, 0, 6.3); g.fill();
        g.beginPath(); g.moveTo(x - s * 0.7, y); g.lineTo(x - s * 1.25, y + s * 0.45); g.lineTo(x - s * 1.25, y - s * 0.45); g.closePath(); g.fill();
        g.fillStyle = ink('#3a2416', 'print'); g.beginPath(); g.arc(x + s * 0.42, y + s * 0.08, s * 0.07, 0, 6.3); g.fill();
      }
    };
    const [pts, paint] = drawnPiece(draw, { w: w + 1.4, h: h + 0.4, res: 64, simplify: 0.5, name: 'fish' });
    return { node: card(pts, paint, { seed }), fp: fpOf(pts), height: bbox(pts).y1, sway: 1.0 };
  }

  /** 人群剪影：一排人站在同一条底带上（剪影必须连成一片，否则只能剪下最大的一个）。 */
  function crowd({ n = 9, w = 7.4, h = 2.6, col = '#4a382b', seed = 171 } = {}) {
    const draw = (g, ink) => {
      const r = rng(seed);
      g.fillStyle = ink(shade(col, -0.1)); g.fillRect(-w / 2, 0, w, 0.16);
      for (let i = 0; i < n; i++) {
        const x = -w / 2 + ((i + 0.5) * w) / n + (r() - 0.5) * 0.3, hh = h * (0.62 + r() * 0.34);
        g.fillStyle = ink(shade(col, (r() - 0.5) * 0.3));
        g.beginPath(); g.moveTo(x - 0.34, 0); g.lineTo(x - 0.28, hh * 0.62); g.lineTo(x + 0.28, hh * 0.62); g.lineTo(x + 0.34, 0); g.closePath(); g.fill();
        g.beginPath(); g.arc(x, hh * 0.68, 0.26, 0, 6.3); g.fill();
        g.fillRect(x - 0.3, hh * 0.6, 0.6, 0.12);
      }
    };
    const [pts, paint] = drawnPiece(draw, { w: w + 0.4, h: h + 0.2, res: 56, simplify: 0.5, name: 'crowd' });
    return { node: card(pts, paint, { seed }), fp: fpOf(pts), height: bbox(pts).y1, sway: 0 };
  }

  /** 雨帘：一排细长的纸条，各自随风摆动。 */
  function rain({ n = 12, w = 6.6, h = 6.0, seed = 181 } = {}) {
    const r = rng(seed), node = new THREE.Group();
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + ((i + 0.5) * w) / n + (r() - 0.5) * 0.25, hh = h * (0.55 + r() * 0.45), ww = 0.05 + r() * 0.05, lean = (r() - 0.5) * 0.5;
      const m = card([[-ww, 0], [ww, 0], [ww + lean, hh], [-ww + lean, hh]], (P) => { P.gradient('#e8f1f0', C.ice, 0); P.felt(0.2); }, { seed: seed + i, thickness: 0.04, edgeWidth: 0.03 });
      m.position.x = x;
      node.add(m);
    }
    return { node, fp: { x0: -w / 2, x1: w / 2, depth: h }, height: h, sway: 1.8 };
  }

  /** 飓风：一个螺旋。 */
  function spiral({ r = 2.6, seed = 191 } = {}) {
    const pts = ellipsePts(0, r, r * 1.05, r, 40);
    const paint = (P) => {
      P.gradient('#e6e0cf', '#c9c2ad', 0.3);
      P.felt(0.4);
      P.layer((g) => {
        g.beginPath();
        for (let a = 0; a < 12.6; a += 0.15) { const rr = 0.2 + a * 0.2; g.lineTo(Math.cos(a) * rr, r + Math.sin(a) * rr); }
        for (let a = 12.6; a >= 0; a -= 0.15) { const rr = 0.2 + a * 0.2 + 0.34; g.lineTo(Math.cos(a) * rr, r + Math.sin(a) * rr); }
        g.closePath(); g.fill();
      }, '#a9b8b4', { lip: 0.5, shadow: 0.7, depth: 0.6 });
      P.marks('wave', { color: C.waterDeep, alpha: 0.4, size: 0.2, units: true, density: 0.8 });
      P.innerShade(C.ink, { alpha: 0.2, blurPx: 8 });
    };
    return { node: card(pts, paint, { seed }), fp: { x0: -r * 1.05, x1: r * 1.05, depth: r * 2 }, height: r * 2, sway: 1.2 };
  }

  /** 一队蚂蚁。 */
  function ants({ w = 4.2, h = 1.6, seed = 201 } = {}) {
    const pts = [[-w / 2, 0], [w / 2, 0], [w / 2, h * 0.7], [0, h], [-w / 2, h * 0.7]];
    const paint = (P) => {
      P.gradient(C.sand, shade(C.sand, -0.14), 0);
      P.felt(0.7);
      P.draw((g) => {
        for (let i = 0; i < 12; i++) {
          const t = i / 11, x = -w / 2 + 0.5 + t * (w - 1.0), y = h * 0.45 + 0.32 * Math.sin(t * 5.2 + 0.6), s = 1.7;
          g.fillStyle = '#2a1a12';
          g.beginPath(); g.ellipse(x, y, 0.11 * s, 0.07 * s, 0.5, 0, 6.3); g.fill(); g.beginPath(); g.arc(x + 0.13 * s, y + 0.05 * s, 0.05 * s, 0, 6.3); g.fill();
          g.strokeStyle = '#2a1a12'; g.lineWidth = 0.035;
          for (const d of [-1, 1]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + d * 0.08 * s, y + d * 0.12 * s + 0.06); g.stroke(); }
        }
      });
      P.innerShade(C.ink, { alpha: 0.18, blurPx: 6 });
    };
    return { node: card(pts, paint, { seed }), fp: { x0: -w / 2, x1: w / 2, depth: h }, height: h, sway: 0 };
  }

  // ---- 棱柱折的小物件：婴儿布包 / 洗澡盆 / 桌案 / 钢琴 / 火车头 / 车厢 ----
  const prism = (fp, h, wall, roof, seed) => prismFold(fp, { h, roof: 'flat', paper, thickness: 0.08, edgeWidth: 0.07, seed, print: { pxPerUnit: 60 }, paints: { wall, roof } });
  const flatRoof = (col) => (P) => { P.fill(col); P.felt(0.6); P.innerShade(C.ink, { alpha: 0.25, blurPx: 8 }); };

  function baby({ s = 1.5, h = 0.75, seed = 211 } = {}) {
    const wall = (len, hh) => (P) => {
      P.gradient('#f1e7d0', '#dccfb2', 0); P.felt(0.5);
      P.layer((g) => { g.fillRect(-0.1, 0, len + 0.2, hh * 0.45); }, C.oxblood, { lip: 0.4, shadow: 0.6, depth: 0.5 });
      P.marks('stripe', { color: C.ochre, alpha: 0.5, size: 0.18, units: true, density: 1, region: { x0: 0, y0: 0, x1: len, y1: hh * 0.45 } });
      P.innerShade(C.ink, { alpha: 0.2, blurPx: 6 });
    };
    const d = s * 0.7;
    const node = prism([[-s / 2, 0], [s / 2, 0], [s / 2, -d], [-s / 2, -d]], h, [wall(s, h), wall(d, h), wall(s, h), wall(d, h)], flatRoof('#f6efdf'), seed);
    return { node, fp: { x0: -s / 2 - d * 0.6, x1: s / 2 + d * 0.6, depth: h + d }, height: h, sway: 0 };
  }

  function tub({ w = 3.2, d = 2.0, h = 1.1, seed = 241 } = {}) {
    const wall = (len, hh) => (P) => {
      P.gradient('#a87a48', '#7e5a34', 0); P.felt(0.8);
      P.layer((g) => { g.fillRect(-0.1, hh * 0.7, len + 0.2, hh * 0.22); }, '#c2955f', { lip: 0.5, shadow: 0.7, depth: 0.6 });
      P.draw((g) => { g.strokeStyle = rgba(C.ink, 0.4); g.lineWidth = 0.03; for (let x = len / 6; x < len; x += len / 6) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, hh * 0.7); g.stroke(); } });
      P.innerShade(C.ink, { alpha: 0.28, blurPx: 8 });
    };
    const node = prism([[-w / 2, 0], [w / 2, 0], [w / 2, -d], [-w / 2, -d]], h, [wall(w, h), wall(d, h), wall(w, h), wall(d, h)], (P) => { P.fill(C.water); P.felt(0.3); P.marks('wave', { color: C.waterDeep, alpha: 0.5, size: 0.2, units: true, density: 1 }); }, seed);
    return { node, fp: { x0: -w / 2 - d * 0.6, x1: w / 2 + d * 0.6, depth: h + d }, height: h, sway: 0 };
  }

  function table({ w = 5.2, d = 2.2, h = 1.5, seed = 251 } = {}) {
    const wall = (len, hh) => (P) => {
      P.gradient('#8a6840', '#6a4c2e', 0); P.felt(0.8);
      P.layer((g) => { g.fillRect(-0.1, hh * 0.82, len + 0.2, hh * 0.18); }, '#9a744a', { lip: 0.5, shadow: 0.8, depth: 0.6 });
      P.draw((g) => { g.fillStyle = '#3a2416'; g.fillRect(0.25, 0, 0.3, hh * 0.82); g.fillRect(len - 0.55, 0, 0.3, hh * 0.82); });
      P.innerShade(C.ink, { alpha: 0.28, blurPx: 8 });
    };
    const node = prism([[-w / 2, 0], [w / 2, 0], [w / 2, -d], [-w / 2, -d]], h, [wall(w, h), wall(d, h), wall(w, h), wall(d, h)], flatRoof('#9a744a'), seed);
    return { node, fp: { x0: -w / 2 - d * 0.6, x1: w / 2 + d * 0.6, depth: h + d }, height: h, sway: 0 };
  }

  function piano({ w = 4.4, d = 2.0, h = 2.6, seed = 221 } = {}) {
    const wall = (len, hh, keys) => (P) => {
      P.gradient('#5a3f2c', '#3f2a1c', 0); P.felt(0.8);
      P.layer((g) => { g.fillRect(-0.1, hh * 0.72, len + 0.2, hh * 0.28); }, '#6e4e36', { lip: 0.5, shadow: 0.8, depth: 0.6 });
      if (keys) {
        P.layer((g) => { g.fillRect(0.2, hh * 0.28, len - 0.4, 0.42); }, C.cream, { lip: 0.5, shadow: 0.9, depth: 0.7 });
        P.draw((g) => { g.fillStyle = '#2a1a12'; for (let x = 0.34; x < len - 0.4; x += 0.24) g.fillRect(x, hh * 0.28 + 0.2, 0.1, 0.22); g.strokeStyle = rgba(C.ink, 0.4); g.lineWidth = 0.02; for (let x = 0.2; x < len - 0.2; x += 0.12) { g.beginPath(); g.moveTo(x, hh * 0.28); g.lineTo(x, hh * 0.28 + 0.42); g.stroke(); } });
      }
      P.marks('panel', { color: '#2a1a12', alpha: 0.35, size: 0.4, units: true, density: 0.8, region: { x0: 0.2, y0: hh * 0.4, x1: len - 0.2, y1: hh * 0.68 } });
      P.innerShade(C.ink, { alpha: 0.3, blurPx: 8 });
    };
    const node = prism([[-w / 2, 0], [w / 2, 0], [w / 2, -d], [-w / 2, -d]], h, [wall(w, h, true), wall(d, h), wall(w, h), wall(d, h)], flatRoof('#4a3222'), seed);
    return { node, fp: { x0: -w / 2 - d * 0.6, x1: w / 2 + d * 0.6, depth: h + d }, height: h, sway: 0 };
  }

  const paintTrainSide = (len, h, wheels) => (P) => {
    P.gradient(C.butterfly, shade(C.butterfly, -0.16), 0); P.felt(0.6);
    P.layer((g) => { g.fillRect(-0.1, 0, len + 0.2, h * 0.3); }, '#3a2a1e', { lip: 0.4, shadow: 0.7, depth: 0.6 });
    P.layer((g) => { for (let i = 0; i < 3; i++) g.fillRect(len * (0.12 + i * 0.26), h * 0.46, len * 0.18, h * 0.3); }, '#e9c36b', { lip: 0.4, shadow: 0.8, depth: 0.6 });
    P.draw((g) => { g.fillStyle = '#2a1a12'; for (let i = 0; i < wheels; i++) { const x = len * (0.18 + (i * 0.64) / Math.max(1, wheels - 1)); g.beginPath(); g.arc(x, h * 0.16, h * 0.15, 0, 6.3); g.fill(); } });
    P.marks('rivet', { color: C.ink, alpha: 0.5, size: 0.22, units: true, density: 1, region: { x0: 0, y0: h * 0.3, x1: len, y1: h * 0.42 } });
    P.innerShade(C.ink, { alpha: 0.25, blurPx: 8 });
  };
  const paintTrainFront = (len, h) => (P) => {
    P.gradient(C.butterfly, shade(C.butterfly, -0.18), 0); P.felt(0.6);
    P.layer((g) => { g.fillRect(-0.1, 0, len + 0.2, h * 0.3); }, '#3a2a1e', { lip: 0.4, shadow: 0.7, depth: 0.6 });
    P.layer((g) => { g.beginPath(); g.arc(len / 2, h * 0.62, h * 0.26, 0, 6.3); g.fill(); }, '#3a2a1e', { lip: 0.5, shadow: 0.9, depth: 0.7 });
    P.layer((g) => { g.beginPath(); g.arc(len / 2, h * 0.62, h * 0.15, 0, 6.3); g.fill(); }, '#e9c36b', { lip: 0.4, shadow: 0.6, depth: 0.5 });
    P.draw((g) => { g.fillStyle = '#2a1a12'; g.beginPath(); g.arc(len * 0.2, h * 0.16, h * 0.15, 0, 6.3); g.fill(); g.beginPath(); g.arc(len * 0.8, h * 0.16, h * 0.15, 0, 6.3); g.fill(); });
    P.innerShade(C.ink, { alpha: 0.25, blurPx: 8 });
  };
  function train({ w = 4.6, d = 2.2, h = 2.4, seed = 261 } = {}) {
    const node = prism([[-w / 2, 0], [w / 2, 0], [w / 2, -d], [-w / 2, -d]], h, [paintTrainFront(w, h), paintTrainSide(d, h, 2), paintTrainSide(w, h, 3), paintTrainSide(d, h, 2)], flatRoof(shade(C.butterfly, -0.1)), seed);
    return { node, fp: { x0: -w / 2 - d * 0.6, x1: w / 2 + d * 0.6, depth: h + d }, height: h, sway: 0 };
  }
  function wagon({ w = 4.2, d = 2.1, h = 2.2, seed = 271 } = {}) {
    const node = prism([[-w / 2, 0], [w / 2, 0], [w / 2, -d], [-w / 2, -d]], h, [paintTrainSide(w, h, 2), paintTrainSide(d, h, 2), paintTrainSide(w, h, 2), paintTrainSide(d, h, 2)], flatRoof(shade(C.ochre, -0.05)), seed);
    return { node, fp: { x0: -w / 2 - d * 0.6, x1: w / 2 + d * 0.6, depth: h + d }, height: h, sway: 0 };
  }

  /** 骨殖袋：一只扎口的布袋。 */
  function bag({ seed = 231 } = {}) {
    const draw = (g, ink) => {
      g.fillStyle = ink('#b89b6a');
      g.beginPath(); g.moveTo(-0.95, 0); g.bezierCurveTo(-1.25, 0.9, -1.0, 1.9, -0.3, 2.3); g.lineTo(0.3, 2.3); g.bezierCurveTo(1.0, 1.9, 1.25, 0.9, 0.95, 0); g.closePath(); g.fill();
      g.fillStyle = ink('#a38556'); g.beginPath(); g.moveTo(-0.3, 2.3); g.lineTo(0.3, 2.3); g.lineTo(0.5, 3.0); g.lineTo(-0.5, 3.0); g.closePath(); g.fill();
      g.fillStyle = ink(C.oxblood); g.fillRect(-0.42, 2.24, 0.84, 0.16);
      g.fillStyle = ink('#8b6f45', 'print'); for (let i = 0; i < 5; i++) g.fillRect(-0.7 + i * 0.3, 0.5 + (i % 2) * 0.5, 0.18, 0.06);
    };
    const [pts, paint] = drawnPiece(draw, { w: 2.8, h: 3.2, res: 60, simplify: 0.8, name: 'bag' });
    return { node: crossCard(pts, { ...CARD, paint, seed }), fp: fpOf(pts), height: bbox(pts).y1, sway: 0 };
  }

  /** 堂屋的墙：开一个窗洞（透过它能看到后面的栗树）。win: false 时是一堵缺了一角的土坯矮墙。 */
  function wall({ w = 9, h = 6.2, seed = 281, win = true } = {}) {
    const hole = [[-1.5, 2.0], [1.5, 2.0], [1.5, 4.6], [-1.5, 4.6]];
    const pts = win
      ? [[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]]
      : [[-w / 2, 0], [w / 2, 0], [w / 2, h * 0.86], [w * 0.3, h * 0.86], [w * 0.3, h], [-w * 0.24, h], [-w * 0.24, h * 0.92], [-w / 2, h * 0.92]];
    const paint = (P) => {
      P.gradient(shade(C.adobe, 0.08), shade(C.adobe, -0.12), 0); P.felt(0.9);
      P.layer((g) => { g.fillRect(-w / 2 - 0.1, 0, w + 0.2, h * 0.19); }, shade(C.adobe, -0.28), { lip: 0.4, shadow: 0.6, depth: 0.6 });
      P.marks('brick', { color: shade(C.adobe, -0.35), alpha: win ? 0.16 : 0.3, size: 0.2, units: true, density: 1, region: { x0: -w / 2, y0: h * 0.21, x1: w / 2, y1: h } });
      if (win) {
        P.layer((g) => { g.beginPath(); g.rect(-1.74, 1.76, 3.48, 3.08); g.rect(-1.5, 2.0, 3.0, 2.6); g.fill('evenodd'); }, C.trunk, { lip: 0.6, shadow: 0.9, depth: 0.7 });
        P.draw((g) => { g.strokeStyle = C.trunkDark; g.lineWidth = 0.07; g.beginPath(); g.moveTo(0, 2.0); g.lineTo(0, 4.6); g.moveTo(-1.5, 3.3); g.lineTo(1.5, 3.3); g.stroke(); });
      } else {
        const r = P.r;   // 露出来的几块砖：一眼看得出是墙
        P.draw((g) => {
          g.strokeStyle = rgba(shade(C.adobe, -0.5), 0.55); g.lineWidth = 0.035;
          for (let i = 0; i < 9; i++) { const x = -w / 2 + 0.25 + r() * (w - 1.0), y = h * 0.26 + r() * (h * 0.5); g.strokeRect(x, y, 0.5, 0.22); }
        });
        P.layer((g) => { g.fillRect(-w / 2 - 0.04, h * 0.86 - 0.12, w * 0.8 + 0.08, 0.14); }, shade(C.adobe, 0.2), { lip: 0.5, shadow: 0.7, depth: 0.5 });
      }
      P.innerShade(C.adobeDeep, { alpha: 0.3, blurPx: 10 });
    };
    const node = makeCard(pts, { ...CARD, paint, holes: win ? [hole] : null });
    return { node, fp: { x0: -w / 2, x1: w / 2, depth: h }, height: h, sway: 0 };
  }

  return {
    hill, tree, palm, house, tent, crate, figure, bush, rock, reeds, flowers, grass, boat, telescope,
    hut: (o = {}) => house({ w: 2.3, d: 1.9, wallH: 1.35, roofH: 0.95, over: 0.18, seed: 13, col: '#c9a679', thatch: C.thatchDeep, ...o }),
    sign, scroll, sheet, flag, bench, pole, fish, crowd, rain, spiral, ants, baby, tub, table, piano, train, wagon, bag, wall,
    tag, chair, clock, cow, door, pianoKey, roll, fishOne, rail, gate, level, word,
  };
}
