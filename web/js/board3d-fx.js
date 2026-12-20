// Hnefa! 3D board helpers: procedural textures (wood, stone, ivory, amber,
// iron, ice), carved knotwork and runes, normal maps from height maps, the
// figurine texture atlas, highlight textures, the environment map and the
// particle systems. Everything is drawn in code (no image files).
import * as THREE from '../vendor/three/three.module.min.js';

export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => t * t * (3 - 2 * t);

export function rng(seed = 1) {
  let s = (seed >>> 0) || 1;
  return () => {
    s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

export function hexRGB(hex) {
  const h = (hex || '#888888').replace('#', '');
  const v = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h.slice(0, 6), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}
export function rgbHex(r, g, b) {
  return '#' + [r, g, b].map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
}
export function mixHex(a, b, t) {
  const A = hexRGB(a), B = hexRGB(b);
  return rgbHex(lerp(A[0], B[0], t), lerp(A[1], B[1], t), lerp(A[2], B[2], t));
}
export function shadeHex(hex, amt) { return amt >= 0 ? mixHex(hex, '#ffffff', amt) : mixHex(hex, '#000000', -amt); }
export function rgba(hex, a) { const [r, g, b] = hexRGB(hex); return `rgba(${r},${g},${b},${a})`; }

function canvas(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

// ---------------------------------------------------------------- noise

/** Tileable fractal value noise, values 0..1, as a Float32Array of s*s. */
const noiseCache = new Map();
export function noiseField(s, cells, oct, seed, warp = 0) {
  const key = `${s}|${cells}|${oct}|${seed}|${warp}`;
  if (noiseCache.has(key)) return noiseCache.get(key);
  const out = new Float32Array(s * s);
  const R = rng(seed * 7919 + 13);
  let amp = 1, total = 0, c = cells;
  const octs = [];
  for (let o = 0; o < oct; o++) {
    const g = new Float32Array(c * c);
    for (let i = 0; i < g.length; i++) g[i] = R();
    octs.push({ g, c, amp });
    total += amp; amp *= 0.5; c *= 2;
  }
  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      let v = 0;
      for (const { g, c: C, amp: A } of octs) {
        let fx = (x / s) * C, fy = (y / s) * C;
        if (warp) { fx += warp * Math.sin((y / s) * TAU * 2); fy += warp * Math.cos((x / s) * TAU * 2); }
        const x0 = Math.floor(fx), y0 = Math.floor(fy);
        const tx = smooth(fx - x0), ty = smooth(fy - y0);
        const xa = ((x0 % C) + C) % C, xb = (xa + 1) % C, ya = ((y0 % C) + C) % C, yb = (ya + 1) % C;
        const a = g[ya * C + xa], b = g[ya * C + xb], cc = g[yb * C + xa], d = g[yb * C + xb];
        v += A * lerp(lerp(a, b, tx), lerp(cc, d, tx), ty);
      }
      out[y * s + x] = v / total;
    }
  }
  noiseCache.set(key, out);
  return out;
}

/** A canvas holding a coloured noise pattern between two colours. */
function noiseCanvas(s, cells, oct, seed, c0, c1, contrast = 1, alphaFn = null) {
  const f = noiseField(s, cells, oct, seed);
  const cv = canvas(s), ctx = cv.getContext('2d');
  const img = ctx.createImageData(s, s), d = img.data;
  const A = hexRGB(c0), B = hexRGB(c1);
  for (let i = 0; i < f.length; i++) {
    const t = clamp((f[i] - 0.5) * contrast + 0.5, 0, 1);
    d[i * 4] = lerp(A[0], B[0], t); d[i * 4 + 1] = lerp(A[1], B[1], t); d[i * 4 + 2] = lerp(A[2], B[2], t);
    d[i * 4 + 3] = alphaFn ? alphaFn(t) * 255 : 255;
  }
  ctx.putImageData(img, 0, 0);
  return cv;
}

// ---------------------------------------------------------------- materials

/** Wood: long grain lines with knots, as a canvas (grain runs along x). */
function woodCanvas(s, base, light, dark, seed) {
  const cv = canvas(s), ctx = cv.getContext('2d');
  const f = noiseField(s, 4, 4, seed, 0.6);
  const f2 = noiseField(s, 32, 3, seed + 3);
  const img = ctx.createImageData(s, s), d = img.data;
  const B = hexRGB(base), L = hexRGB(light), D = hexRGB(dark);
  const R = rng(seed);
  const knots = [];
  for (let k = 0; k < 3; k++) knots.push([R() * s, R() * s, 8 + R() * 18]);
  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      let yy = y + f[y * s + x] * s * 0.12;
      for (const [kx, ky, kr] of knots) {
        const dx = (x - kx) / 3, dy = y - ky, dd = dx * dx + dy * dy;
        yy += (kr * kr * 9) / (dd + kr * kr) * Math.sign(dy || 1) * 0.6;
      }
      const ring = Math.sin(yy * 0.3 + f2[y * s + x] * 3) * 0.5 + 0.5;
      const fine = f2[((y * 3) % s) * s + ((x >> 2) % s)];
      let t = Math.pow(ring, 4) * 0.5 + fine * 0.3 + f[y * s + x] * 0.25;
      const col = t < 0.5 ? [lerp(L[0], B[0], t * 2), lerp(L[1], B[1], t * 2), lerp(L[2], B[2], t * 2)]
        : [lerp(B[0], D[0], (t - 0.5) * 2), lerp(B[1], D[1], (t - 0.5) * 2), lerp(B[2], D[2], (t - 0.5) * 2)];
      const i = (y * s + x) * 4;
      d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return cv;
}

/** Paints a material surface into a rect of ctx (tiles of cached patterns). */
function paintMaterial(ctx, mat, x, y, w, h, colors, seed, rot = 0) {
  const { base, light, dark } = colors;
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.translate(x + w / 2, y + h / 2); ctx.rotate(rot); ctx.translate(-(x + w / 2), -(y + h / 2));
  const big = Math.max(w, h) * 1.5, ox = x + w / 2 - big / 2, oy = y + h / 2 - big / 2;
  const R = rng(seed);
  const pat = (cv, scale = 1, alpha = 1, op = 'source-over') => {
    const p = ctx.createPattern(cv, 'repeat');
    const m = new DOMMatrix().translate(R() * 512, R() * 512).scale(scale);
    p.setTransform(m);
    ctx.globalAlpha = alpha; ctx.globalCompositeOperation = op;
    ctx.fillStyle = p; ctx.fillRect(ox, oy, big, big);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  };
  if (mat === 'wood') {
    pat(woodCanvas(512, base, light, dark, (seed % 4) + 1), 1);
    pat(noiseCanvas(256, 8, 4, seed + 5, '#000000', '#ffffff', 1.4), 1.5, 0.12, 'overlay');
  } else if (mat === 'stone') {
    pat(noiseCanvas(512, 6, 6, seed % 5 + 11, dark, light, 1.6), 1);
    pat(noiseCanvas(256, 64, 2, seed % 3 + 21, '#000000', '#ffffff', 2.2), 1, 0.18, 'overlay');
    // speckles and veins
    ctx.globalAlpha = 0.35;
    for (let i = 0; i < w * h / 160; i++) {
      ctx.fillStyle = R() < 0.5 ? rgba(shadeHex(dark, -0.4), 0.6) : rgba(shadeHex(light, 0.3), 0.6);
      ctx.fillRect(x + R() * w, y + R() * h, 1 + R() * 1.5, 1 + R() * 1.5);
    }
    ctx.globalAlpha = 1;
  } else if (mat === 'ivory') {
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, shadeHex(light, 0.08)); g.addColorStop(0.6, light); g.addColorStop(1, mixHex(light, '#c9a86a', 0.35));
    ctx.fillStyle = g; ctx.fillRect(ox, oy, big, big);
    // fine growth lines of tusk ivory
    ctx.globalAlpha = 0.18; ctx.strokeStyle = shadeHex(dark, -0.15); ctx.lineWidth = 0.7;
    for (let i = 0; i < h; i += 3 + R() * 4) {
      ctx.beginPath(); ctx.moveTo(ox, y + i);
      for (let xx = 0; xx <= big; xx += 24) ctx.lineTo(ox + xx, y + i + Math.sin(xx * 0.02 + i) * 2.5);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    pat(noiseCanvas(256, 8, 4, seed + 31, '#000000', '#ffffff', 1.2), 1, 0.1, 'overlay');
  } else if (mat === 'amber') {
    const g = ctx.createRadialGradient(x + w * 0.4, y + h * 0.35, 0, x + w / 2, y + h / 2, Math.max(w, h) * 0.8);
    g.addColorStop(0, shadeHex(light, 0.25)); g.addColorStop(0.5, light); g.addColorStop(1, dark);
    ctx.fillStyle = g; ctx.fillRect(ox, oy, big, big);
    pat(noiseCanvas(512, 4, 5, seed % 4 + 41, '#000000', '#ffffff', 1.5), 1, 0.25, 'overlay');
    // inclusions and bubbles
    for (let i = 0; i < w * h / 2500; i++) {
      const bx = x + R() * w, by = y + R() * h, br = 0.6 + R() * 2.4;
      ctx.fillStyle = rgba('#fff4d0', 0.35); ctx.beginPath(); ctx.arc(bx, by, br, 0, TAU); ctx.fill();
      ctx.fillStyle = rgba(shadeHex(dark, -0.5), 0.3); ctx.beginPath(); ctx.arc(bx + br * 0.4, by + br * 0.4, br * 0.6, 0, TAU); ctx.fill();
    }
  } else if (mat === 'iron') {
    pat(noiseCanvas(512, 5, 5, seed % 4 + 51, dark, light, 1.2), 1);
    // brushed streaks
    ctx.globalAlpha = 0.08;
    for (let i = 0; i < h; i += 1.5) {
      ctx.strokeStyle = R() < 0.5 ? '#ffffff' : '#000000'; ctx.lineWidth = 0.6;
      ctx.beginPath(); ctx.moveTo(ox, y + i); ctx.lineTo(ox + big, y + i + (R() - 0.5) * 3); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // rust blooms
    for (let i = 0; i < w * h / 9000; i++) {
      const bx = x + R() * w, by = y + R() * h, br = 4 + R() * 16;
      const g = ctx.createRadialGradient(bx, by, 0, bx, by, br);
      g.addColorStop(0, 'rgba(120,58,24,0.35)'); g.addColorStop(1, 'rgba(120,58,24,0)');
      ctx.fillStyle = g; ctx.fillRect(bx - br, by - br, br * 2, br * 2);
    }
  } else if (mat === 'ice') {
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, shadeHex(light, 0.2)); g.addColorStop(0.5, light); g.addColorStop(1, dark);
    ctx.fillStyle = g; ctx.fillRect(ox, oy, big, big);
    pat(noiseCanvas(512, 5, 5, seed % 4 + 61, '#000000', '#ffffff', 1.6), 1, 0.25, 'overlay');
    // frost cracks
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    for (let i = 0; i < Math.max(1, w * h / 6000); i++) {
      let cx = x + R() * w, cy = y + R() * h, a = R() * TAU;
      ctx.lineWidth = 0.4 + R() * 0.9;
      ctx.beginPath(); ctx.moveTo(cx, cy);
      for (let k = 0; k < 6; k++) { a += (R() - 0.5) * 1.2; cx += Math.cos(a) * 8; cy += Math.sin(a) * 8; ctx.lineTo(cx, cy); }
      ctx.stroke();
    }
  }
  ctx.restore();
}

// ---------------------------------------------------------------- runes

// Elder Futhark glyphs as line segments in a 0..1 box (x right, y down).
const RUNES = {
  f: [[0.2, 0, 0.2, 1], [0.2, 0.05, 0.75, 0.25], [0.2, 0.35, 0.75, 0.55]],
  u: [[0.2, 0, 0.2, 1], [0.2, 0, 0.8, 0.3], [0.8, 0.3, 0.8, 1]],
  th: [[0.25, 0, 0.25, 1], [0.25, 0.25, 0.75, 0.5], [0.75, 0.5, 0.25, 0.75]],
  a: [[0.2, 0, 0.2, 1], [0.2, 0.05, 0.75, 0.3], [0.2, 0.3, 0.75, 0.55]],
  r: [[0.2, 0, 0.2, 1], [0.2, 0, 0.75, 0.25], [0.75, 0.25, 0.2, 0.5], [0.2, 0.5, 0.8, 1]],
  k: [[0.7, 0, 0.25, 0.5], [0.25, 0.5, 0.7, 1]],
  g: [[0.15, 0, 0.85, 1], [0.85, 0, 0.15, 1]],
  w: [[0.25, 0, 0.25, 1], [0.25, 0, 0.75, 0.25], [0.75, 0.25, 0.25, 0.5]],
  h: [[0.2, 0, 0.2, 1], [0.8, 0, 0.8, 1], [0.2, 0.3, 0.8, 0.6]],
  n: [[0.5, 0, 0.5, 1], [0.25, 0.35, 0.75, 0.6]],
  i: [[0.5, 0, 0.5, 1]],
  j: [[0.35, 0.1, 0.1, 0.4], [0.1, 0.4, 0.35, 0.65], [0.65, 0.35, 0.9, 0.6], [0.9, 0.6, 0.65, 0.9]],
  p: [[0.2, 0, 0.2, 1], [0.2, 0, 0.8, 0.25], [0.2, 1, 0.8, 0.75]],
  z: [[0.5, 0, 0.5, 1], [0.5, 0.35, 0.15, 0], [0.5, 0.35, 0.85, 0]],
  s: [[0.75, 0, 0.25, 0.4], [0.25, 0.4, 0.75, 0.6], [0.75, 0.6, 0.25, 1]],
  t: [[0.5, 0, 0.5, 1], [0.5, 0, 0.15, 0.35], [0.5, 0, 0.85, 0.35]],
  b: [[0.2, 0, 0.2, 1], [0.2, 0, 0.75, 0.25], [0.75, 0.25, 0.2, 0.5], [0.2, 0.5, 0.75, 0.75], [0.75, 0.75, 0.2, 1]],
  e: [[0.15, 0, 0.15, 1], [0.85, 0, 0.85, 1], [0.15, 0, 0.5, 0.35], [0.5, 0.35, 0.85, 0]],
  m: [[0.15, 0, 0.15, 1], [0.85, 0, 0.85, 1], [0.15, 0, 0.85, 0.45], [0.85, 0, 0.15, 0.45]],
  l: [[0.3, 0, 0.3, 1], [0.3, 0, 0.8, 0.35]],
  ng: [[0.5, 0.1, 0.15, 0.5], [0.15, 0.5, 0.5, 0.9], [0.5, 0.9, 0.85, 0.5], [0.85, 0.5, 0.5, 0.1]],
  d: [[0.1, 0, 0.1, 1], [0.9, 0, 0.9, 1], [0.1, 0, 0.9, 1], [0.9, 0, 0.1, 1]],
  o: [[0.5, 0, 0.15, 0.35], [0.5, 0, 0.85, 0.35], [0.15, 0.35, 0.85, 1], [0.85, 0.35, 0.15, 1]],
};
export const RUNE_KEYS = Object.keys(RUNES);
const LAT = { c: 'k', q: 'k', v: 'w', x: 'ks', y: 'j', å: 'o', ä: 'e', ö: 'o' };

/** Splits a latin word into rune keys. */
export function runeWord(word) {
  const out = [];
  const w = word.toLowerCase();
  for (let i = 0; i < w.length; i++) {
    const ch = w[i];
    if (ch === 't' && w[i + 1] === 'h') { out.push('th'); i++; continue; }
    if (ch === 'n' && w[i + 1] === 'g') { out.push('ng'); i++; continue; }
    if (ch === ' ') { out.push(' '); continue; }
    const m = LAT[ch] || ch;
    for (const c of m) if (RUNES[c]) out.push(c);
  }
  return out;
}

/** Draws a rune glyph (stroke) at x, y with size w x h. */
export function drawRune(ctx, key, x, y, w, h) {
  const segs = RUNES[key];
  if (!segs) return;
  ctx.beginPath();
  for (const [a, b, c, d] of segs) { ctx.moveTo(x + a * w, y + b * h); ctx.lineTo(x + c * w, y + d * h); }
  ctx.stroke();
}

/** Draws a run of runes centred at (cx, cy) along x; returns the width used. */
function drawRuneText(ctx, text, cx, cy, gh, carve, hctx) {
  const keys = runeWord(text);
  const gw = gh * 0.55, gap = gh * 0.22;
  const total = keys.length * (gw + gap) - gap;
  let x = cx - total / 2;
  for (const k of keys) {
    if (k === ' ') { // word divider: two dots
      for (const c of [ctx, hctx]) if (c) { c.beginPath(); c.arc(x + gw / 2, cy - gh * 0.18, gh * 0.06, 0, TAU); c.arc(x + gw / 2, cy + gh * 0.18, gh * 0.06, 0, TAU); c.fill(); }
    } else {
      if (hctx) drawRune(hctx, k, x, cy - gh / 2, gw, gh);
      drawRune(ctx, k, x, cy - gh / 2, gw, gh);
    }
    x += gw + gap;
  }
  return total;
}

// ---------------------------------------------------------------- knotwork

/**
 * Two interlaced strands running along a straight band from (0,0) to (len,0)
 * in the current transform, amplitude a, with over/under crossings. Draws
 * colour into ctx and raised strands into the height context hctx.
 */
function plait(ctx, hctx, len, a, sw, fill, edge) {
  const k = Math.PI / (a * 2.2);
  const periods = Math.max(2, Math.round((len * k) / Math.PI));
  const kk = (periods * Math.PI) / len;
  const strand = (sign, x0, x1, c, col, w) => {
    c.beginPath();
    for (let x = x0; x <= x1 + 0.01; x += 2) {
      const y = sign * a * Math.sin(kk * x);
      if (x === x0) c.moveTo(x, y); else c.lineTo(x, y);
    }
    c.strokeStyle = col; c.lineWidth = w; c.stroke();
  };
  const both = (c, isH) => {
    const out = isH ? '#202020' : edge, inn = isH ? '#e0e0e0' : fill;
    for (const s of [1, -1]) { strand(s, 0, len, c, out, sw * 1.55); strand(s, 0, len, c, inn, sw); }
    // over-crossings: redraw the strand on top near each crossing
    for (let m = 0; m <= periods; m++) {
      const xc = m * Math.PI / kk, s = m % 2 ? 1 : -1, d = Math.PI / kk * 0.42;
      const x0 = Math.max(0, xc - d), x1 = Math.min(len, xc + d);
      strand(s, x0, x1, c, out, sw * 1.55); strand(s, x0 + 0.5, x1 - 0.5, c, inn, sw);
    }
    // a pellet in each lobe
    c.fillStyle = isH ? '#d8d8d8' : fill;
    for (let m = 0; m < periods; m++) {
      const xc = (m + 0.5) * Math.PI / kk;
      for (const s of [1, -1]) { c.beginPath(); c.arc(xc, s * a * 0.0, 0, 0, TAU); c.fill(); }
      c.beginPath(); c.arc(xc, a * 1.15 * (m % 2 ? 1 : -1) * 0, sw * 0.32, 0, TAU); c.fill();
    }
  };
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  both(ctx, false);
  if (hctx) { hctx.lineCap = 'round'; hctx.lineJoin = 'round'; both(hctx, true); }
}

/** Triquetra in a ring, centred at (0, 0) with radius r. */
function triquetra(ctx, hctx, r, sw, fill, edge) {
  const draw = (c, isH) => {
    const out = isH ? '#202020' : edge, inn = isH ? '#e0e0e0' : fill;
    c.lineCap = 'round';
    const ring = () => { c.beginPath(); c.arc(0, 0, r * 0.62, 0, TAU); };
    const loops = (from, to) => {
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * TAU - Math.PI / 2;
        const cx = Math.cos(a) * r * 0.36, cy = Math.sin(a) * r * 0.36;
        c.beginPath(); c.arc(cx, cy, r * 0.52, a + Math.PI - 1.15 + from, a + Math.PI + 1.15 - to); c.stroke();
      }
    };
    c.strokeStyle = out; c.lineWidth = sw * 1.55; ring(); c.stroke();
    c.strokeStyle = inn; c.lineWidth = sw; ring(); c.stroke();
    c.strokeStyle = out; c.lineWidth = sw * 1.55; loops(0, 0);
    c.strokeStyle = inn; c.lineWidth = sw; loops(0, 0);
    // a second pass of half the loops on top gives the interlaced look
    c.strokeStyle = out; c.lineWidth = sw * 1.55; loops(0.9, 0.05);
    c.strokeStyle = inn; c.lineWidth = sw; loops(0.95, 0.1);
    c.fillStyle = inn; c.beginPath(); c.arc(0, 0, sw * 0.6, 0, TAU); c.fill();
  };
  draw(ctx, false);
  if (hctx) draw(hctx, true);
}

/** A round Viking shield emblem (top view), radius r, centred at 0,0. */
function shieldEmblem(ctx, hctx, r, c1, c2, metal, rim) {
  ctx.save();
  ctx.fillStyle = rim; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 ? c1 : c2;
    ctx.beginPath(); ctx.moveTo(0, 0);
    const a0 = (i / 8) * TAU, a1 = ((i + 1) / 8) * TAU;
    // curved (swirl) segments like painted shields from the Gokstad ship
    ctx.quadraticCurveTo(Math.cos(a0 + 0.5) * r * 0.6, Math.sin(a0 + 0.5) * r * 0.6, Math.cos(a0 + 0.3) * r * 0.9, Math.sin(a0 + 0.3) * r * 0.9);
    ctx.arc(0, 0, r * 0.9, a0 + 0.3, a1 + 0.3);
    ctx.quadraticCurveTo(Math.cos(a1 + 0.5) * r * 0.6, Math.sin(a1 + 0.5) * r * 0.6, 0, 0);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = r * 0.04;
  ctx.beginPath(); ctx.arc(0, 0, r * 0.9, 0, TAU); ctx.stroke();
  // rivets on the rim
  ctx.fillStyle = metal;
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; ctx.beginPath(); ctx.arc(Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95, r * 0.025, 0, TAU); ctx.fill(); }
  const g = ctx.createRadialGradient(-r * 0.08, -r * 0.08, 0, 0, 0, r * 0.26);
  g.addColorStop(0, shadeHex(metal, 0.5)); g.addColorStop(0.6, metal); g.addColorStop(1, shadeHex(metal, -0.45));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r * 0.25, 0, TAU); ctx.fill();
  ctx.restore();
  if (hctx) {
    hctx.fillStyle = '#b0b0b0'; hctx.beginPath(); hctx.arc(0, 0, r, 0, TAU); hctx.fill();
    hctx.fillStyle = '#c8c8c8'; hctx.beginPath(); hctx.arc(0, 0, r * 0.9, 0, TAU); hctx.fill();
    const g2 = hctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.26);
    g2.addColorStop(0, '#ffffff'); g2.addColorStop(1, '#c8c8c8');
    hctx.fillStyle = g2; hctx.beginPath(); hctx.arc(0, 0, r * 0.26, 0, TAU); hctx.fill();
  }
}

// ---------------------------------------------------------------- board textures

/** Material appearance per theme material (PBR). */
export const MATERIAL_PBR = {
  wood: { roughness: 0.62, metalness: 0.0, clearcoat: 0.25, clearcoatRoughness: 0.45, normal: 1.6, emissive: 0 },
  stone: { roughness: 0.86, metalness: 0.0, clearcoat: 0.0, clearcoatRoughness: 0.8, normal: 2.2, emissive: 0 },
  ivory: { roughness: 0.38, metalness: 0.0, clearcoat: 0.55, clearcoatRoughness: 0.25, normal: 1.3, emissive: 0 },
  amber: { roughness: 0.3, metalness: 0.0, clearcoat: 0.8, clearcoatRoughness: 0.12, normal: 1.0, emissive: 0.06 },
  iron: { roughness: 0.48, metalness: 0.75, clearcoat: 0.0, clearcoatRoughness: 0.5, normal: 1.8, emissive: 0 },
  ice: { roughness: 0.25, metalness: 0.0, clearcoat: 0.8, clearcoatRoughness: 0.1, normal: 1.2, emissive: 0.0 },
};

/**
 * Draws the board top: squares, carved grid, throne, refuges, edge band,
 * knotwork border with runes and coordinates. Returns {color, height} canvases.
 * geo: { n, B (border width in squares), throne, corners: [idx], escape }
 */
export function drawBoardTop(geo, theme, S) {
  const { n, B } = geo;
  const total = n + 2 * B, ppu = S / total;
  const col = canvas(S), ctx = col.getContext('2d');
  const hgt = canvas(S), h = hgt.getContext('2d');
  const bd = theme.board, mat = theme.material || 'wood';
  const R = rng(1234 + n);
  h.fillStyle = '#808080'; h.fillRect(0, 0, S, S);

  // Frame material (border) then a field panel.
  paintMaterial(ctx, mat, 0, 0, S, S, { base: bd.base, light: shadeHex(bd.base, 0.18), dark: shadeHex(bd.base, -0.3) }, 7);
  const fx0 = B * ppu, fy0 = B * ppu, fw = n * ppu;
  // squares: each a little inlaid tile, alternating grain / tone
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const alt = (x + y) % 2;
      const c = alt ? bd.dark : bd.light;
      const jitter = (R() - 0.5) * 0.06;
      paintMaterial(ctx, mat, fx0 + x * ppu, fy0 + y * ppu, ppu, ppu,
        { base: shadeHex(c, jitter), light: shadeHex(c, 0.08 + jitter), dark: shadeHex(c, -0.16 + jitter) },
        x * 31 + y * 17 + 3, mat === 'wood' ? (alt ? Math.PI / 2 : 0) + (R() - 0.5) * 0.05 : R() * TAU);
      // soft bevel shading on each tile
      const g = ctx.createLinearGradient(fx0 + x * ppu, fy0 + y * ppu, fx0 + (x + 1) * ppu, fy0 + (y + 1) * ppu);
      g.addColorStop(0, 'rgba(255,255,255,0.06)'); g.addColorStop(1, 'rgba(0,0,0,0.08)');
      ctx.fillStyle = g; ctx.fillRect(fx0 + x * ppu, fy0 + y * ppu, ppu, ppu);
    }
  }
  // the outermost ring of squares glows faintly with edge escape
  if (geo.escape === 'edge') {
    ctx.save();
    ctx.fillStyle = rgba(bd.edge === bd.line ? bd.accent : bd.accent, 0.13);
    for (let i = 0; i < n; i++) {
      for (const [x, y] of [[i, 0], [i, n - 1], [0, i], [n - 1, i]]) ctx.fillRect(fx0 + x * ppu, fy0 + y * ppu, ppu, ppu);
    }
    ctx.strokeStyle = rgba(bd.accent, 0.55); ctx.lineWidth = ppu * 0.03; ctx.setLineDash([ppu * 0.12, ppu * 0.1]);
    ctx.strokeRect(fx0 + ppu, fy0 + ppu, fw - 2 * ppu, fw - 2 * ppu);
    ctx.restore();
  }
  // carved grooves between squares
  const gw = Math.max(2, ppu * 0.045);
  for (let i = 0; i <= n; i++) {
    for (const c of [ctx, h]) {
      c.fillStyle = c === h ? '#303030' : bd.line;
      c.fillRect(fx0 + i * ppu - gw / 2, fy0 - gw / 2, gw, fw + gw);
      c.fillRect(fx0 - gw / 2, fy0 + i * ppu - gw / 2, fw + gw, gw);
    }
    // groove highlights (lit lip)
    ctx.fillStyle = 'rgba(255,240,210,0.10)';
    ctx.fillRect(fx0 + i * ppu + gw / 2, fy0, Math.max(1, gw * 0.35), fw);
    ctx.fillRect(fx0, fy0 + i * ppu + gw / 2, fw, Math.max(1, gw * 0.35));
  }
  // small carved dots at grid intersections (pegs)
  for (let y = 1; y < n; y++) for (let x = 1; x < n; x++) {
    ctx.fillStyle = rgba(bd.carve, 0.5); ctx.beginPath(); ctx.arc(fx0 + x * ppu, fy0 + y * ppu, gw * 0.9, 0, TAU); ctx.fill();
    h.fillStyle = '#404040'; h.beginPath(); h.arc(fx0 + x * ppu, fy0 + y * ppu, gw * 0.9, 0, TAU); h.fill();
  }
  // throne square: carved crown knot medallion
  const sq = (i) => [fx0 + (i % n) * ppu + ppu / 2, fy0 + Math.floor(i / n) * ppu + ppu / 2];
  if (geo.throne >= 0) {
    const [cx, cy] = sq(geo.throne);
    ctx.save(); ctx.translate(cx, cy); h.save(); h.translate(cx, cy);
    ctx.fillStyle = bd.throne; ctx.fillRect(-ppu / 2 + gw / 2, -ppu / 2 + gw / 2, ppu - gw, ppu - gw);
    paintMaterial(ctx, mat, -ppu / 2 + gw / 2, -ppu / 2 + gw / 2, ppu - gw, ppu - gw, { base: bd.throne, light: shadeHex(bd.throne, 0.2), dark: shadeHex(bd.throne, -0.25) }, 99);
    triquetra(ctx, h, ppu * 0.4, ppu * 0.05, shadeHex(bd.throne, 0.25), shadeHex(bd.carve, -0.1));
    ctx.restore(); h.restore();
  }
  // corner refuges: shield emblems
  for (const ci of geo.corners || []) {
    const [cx, cy] = sq(ci);
    ctx.save(); ctx.translate(cx, cy); h.save(); h.translate(cx, cy);
    ctx.fillStyle = bd.corner; ctx.fillRect(-ppu / 2 + gw / 2, -ppu / 2 + gw / 2, ppu - gw, ppu - gw);
    paintMaterial(ctx, mat, -ppu / 2 + gw / 2, -ppu / 2 + gw / 2, ppu - gw, ppu - gw, { base: bd.corner, light: shadeHex(bd.corner, 0.2), dark: shadeHex(bd.corner, -0.25) }, 77 + ci);
    shieldEmblem(ctx, h, ppu * 0.42, shadeHex(bd.corner, 0.3), shadeHex(bd.carve, 0.05), bd.accent, shadeHex(bd.carve, -0.2));
    ctx.restore(); h.restore();
  }

  // ----- border: beads, coordinate strip, knotwork band, rune cartouches
  const bpx = B * ppu;
  const bevel = (inset, w, light) => {
    ctx.strokeStyle = light; ctx.lineWidth = w;
    ctx.strokeRect(inset, inset, S - inset * 2, S - inset * 2);
  };
  // outer dark rim and field frame
  bevel(ppu * 0.04, ppu * 0.05, rgba(shadeHex(bd.base, 0.35), 0.5));
  ctx.strokeStyle = bd.carve; ctx.lineWidth = ppu * 0.035;
  ctx.strokeRect(fx0 - ppu * 0.06, fy0 - ppu * 0.06, fw + ppu * 0.12, fw + ppu * 0.12);
  h.strokeStyle = '#2a2a2a'; h.lineWidth = ppu * 0.035;
  h.strokeRect(fx0 - ppu * 0.06, fy0 - ppu * 0.06, fw + ppu * 0.12, fw + ppu * 0.12);

  // coordinates (a.. along x, 1.. bottom up) in a thin strip next to the field
  const coordW = Math.min(bpx * 0.32, ppu * 0.36);
  ctx.fillStyle = rgba(bd.accent, 0.85);
  h.fillStyle = '#383838';
  const fs = Math.round(coordW * 0.62);
  for (const c of [ctx, h]) { c.font = `700 ${fs}px Cinzel, Georgia, serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; }
  for (let i = 0; i < n; i++) {
    const L = String.fromCharCode(97 + i).toUpperCase(), N = String(n - i);
    for (const c of [h, ctx]) {
      c.fillText(L, fx0 + i * ppu + ppu / 2, fy0 + fw + coordW * 0.62);
      c.fillText(L, fx0 + i * ppu + ppu / 2, fy0 - coordW * 0.62);
      c.fillText(N, fx0 - coordW * 0.62, fy0 + i * ppu + ppu / 2);
      c.fillText(N, fx0 + fw + coordW * 0.62, fy0 + i * ppu + ppu / 2);
    }
  }
  // knotwork band
  const bandIn = fx0 - coordW * 1.25, bandOut = ppu * 0.16;
  const bandMid = (bandIn + bandOut) / 2, amp = (bandIn - bandOut) * 0.3;
  const strandW = Math.max(2, (bandIn - bandOut) * 0.16);
  const carve = shadeHex(bd.carve, -0.1), fillK = mixHex(bd.base, bd.accent, 0.35);
  // recessed band background
  ctx.fillStyle = rgba(shadeHex(bd.base, -0.45), 0.55);
  const bw = bandIn - bandOut;
  for (const [x, y, w, hh] of [[bandOut, bandOut, S - 2 * bandOut, bw], [bandOut, S - bandIn, S - 2 * bandOut, bw], [bandOut, bandOut, bw, S - 2 * bandOut], [S - bandIn, bandOut, bw, S - 2 * bandOut]]) {
    ctx.fillRect(x, y, w, hh);
    h.fillStyle = '#5a5a5a'; h.fillRect(x, y, w, hh);
  }
  const corner = bw * 1.0;
  const sideLen = S - 2 * bandMid - corner * 2;
  // cartouche with a rune inscription in the middle of each side
  const words = ['hnefatafl', 'konungr', 'tafl', 'odin'];
  for (let side = 0; side < 4; side++) {
    for (const c of [ctx, h]) {
      c.save();
      c.translate(S / 2, S / 2); c.rotate((side * Math.PI) / 2); c.translate(-S / 2, -S / 2);
    }
    const cartW = Math.min(sideLen * 0.42, bw * 7.5), cartH = bw * 0.82;
    const x0 = bandMid + corner, y0 = S - bandMid;
    const segL = (sideLen - cartW) / 2;
    for (const [sx, len] of [[x0, segL - bw * 0.15], [x0 + segL + cartW + bw * 0.15, segL - bw * 0.15]]) {
      ctx.save(); ctx.translate(sx, y0); h.save(); h.translate(sx, y0);
      plait(ctx, h, len, amp, strandW, fillK, carve);
      ctx.restore(); h.restore();
    }
    // cartouche
    const cx = S / 2, cy = y0;
    ctx.fillStyle = shadeHex(bd.base, -0.15); ctx.strokeStyle = carve; ctx.lineWidth = strandW * 0.6;
    ctx.beginPath(); ctx.roundRect(cx - cartW / 2, cy - cartH / 2, cartW, cartH, cartH * 0.5); ctx.fill(); ctx.stroke();
    h.fillStyle = '#9a9a9a'; h.beginPath(); h.roundRect(cx - cartW / 2, cy - cartH / 2, cartW, cartH, cartH * 0.5); h.fill();
    ctx.strokeStyle = shadeHex(bd.carve, -0.2); ctx.lineWidth = Math.max(1.5, cartH * 0.085); ctx.lineCap = 'round';
    h.strokeStyle = '#3a3a3a'; h.lineWidth = Math.max(1.5, cartH * 0.085); h.lineCap = 'round';
    ctx.fillStyle = ctx.strokeStyle; h.fillStyle = h.strokeStyle;
    drawRuneText(ctx, words[side], cx, cy, cartH * 0.62, carve, h);
    // gilded inlay inside the runes
    ctx.strokeStyle = rgba(bd.accent, 0.55); ctx.lineWidth = Math.max(0.8, cartH * 0.03);
    drawRuneText(ctx, words[side], cx, cy, cartH * 0.62, carve, null);
    ctx.restore(); h.restore();
  }
  // corner medallions
  for (const [cx, cy] of [[bandMid, bandMid], [S - bandMid, bandMid], [bandMid, S - bandMid], [S - bandMid, S - bandMid]]) {
    ctx.save(); ctx.translate(cx, cy); h.save(); h.translate(cx, cy);
    ctx.fillStyle = shadeHex(bd.base, -0.2); ctx.beginPath(); ctx.arc(0, 0, corner * 0.98, 0, TAU); ctx.fill();
    h.fillStyle = '#707070'; h.beginPath(); h.arc(0, 0, corner * 0.98, 0, TAU); h.fill();
    triquetra(ctx, h, corner * 1.05, strandW * 0.85, fillK, carve);
    ctx.restore(); h.restore();
  }
  // final glaze: vignette/aging towards the rim
  const vg = ctx.createRadialGradient(S / 2, S / 2, S * 0.3, S / 2, S / 2, S * 0.75);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, S, S);
  return { color: col, height: hgt };
}

/** Normal map canvas from a grey height canvas (Sobel). */
export function heightToNormal(hc, strength = 2, outSize = 0) {
  const S = outSize || hc.width;
  let src = hc;
  if (S !== hc.width) { src = canvas(S); src.getContext('2d').drawImage(hc, 0, 0, S, S); }
  const sd = src.getContext('2d').getImageData(0, 0, S, S).data;
  const hgt = new Float32Array(S * S);
  for (let i = 0; i < hgt.length; i++) hgt[i] = sd[i * 4] / 255;
  const out = canvas(S), octx = out.getContext('2d');
  const img = octx.createImageData(S, S), d = img.data;
  const k = strength * (S / 1024);
  for (let y = 0; y < S; y++) {
    const ym = y > 0 ? y - 1 : y, yp = y < S - 1 ? y + 1 : y;
    for (let x = 0; x < S; x++) {
      const xm = x > 0 ? x - 1 : x, xp = x < S - 1 ? x + 1 : x;
      const tl = hgt[ym * S + xm], t = hgt[ym * S + x], tr = hgt[ym * S + xp];
      const l = hgt[y * S + xm], r = hgt[y * S + xp];
      const bl = hgt[yp * S + xm], b = hgt[yp * S + x], br = hgt[yp * S + xp];
      const dx = (tr + 2 * r + br - tl - 2 * l - bl) * k;
      const dy = (bl + 2 * b + br - tl - 2 * t - tr) * k;
      const inv = 1 / Math.sqrt(dx * dx + dy * dy + 1);
      const i = (y * S + x) * 4;
      d[i] = (-dx * inv * 0.5 + 0.5) * 255;
      d[i + 1] = (dy * inv * 0.5 + 0.5) * 255;
      d[i + 2] = (inv * 0.5 + 0.5) * 255;
      d[i + 3] = 255;
    }
  }
  octx.putImageData(img, 0, 0);
  return out;
}

/** Side (frame) texture: grain along x, with a carved bead. */
export function drawSideTexture(theme, S = 512) {
  const bd = theme.board, mat = theme.material || 'wood';
  const c = canvas(S, S / 2), ctx = c.getContext('2d');
  paintMaterial(ctx, mat, 0, 0, S, S / 2, { base: shadeHex(bd.edge, 0.05), light: shadeHex(bd.edge, 0.25), dark: shadeHex(bd.edge, -0.3) }, 5);
  const h = canvas(S, S / 2), hc = h.getContext('2d');
  hc.fillStyle = '#808080'; hc.fillRect(0, 0, S, S / 2);
  // a carved band of small rune-like notches along the middle
  ctx.strokeStyle = rgba(shadeHex(bd.carve, -0.3), 0.7); hc.strokeStyle = '#404040';
  for (const cc of [ctx, hc]) {
    cc.lineWidth = 3;
    cc.beginPath(); cc.moveTo(0, S * 0.14); cc.lineTo(S, S * 0.14); cc.moveTo(0, S * 0.36); cc.lineTo(S, S * 0.36); cc.stroke();
    cc.lineWidth = 2.5;
    for (let x = 0; x < S; x += 32) {
      cc.beginPath(); cc.moveTo(x, S * 0.17); cc.lineTo(x + 16, S * 0.25); cc.lineTo(x, S * 0.33); cc.stroke();
      cc.beginPath(); cc.moveTo(x + 16, S * 0.17); cc.lineTo(x + 32, S * 0.25); cc.lineTo(x + 16, S * 0.33); cc.stroke();
    }
  }
  return { color: c, height: h };
}

export function canvasTex(cv, srgb = true, repeat = false, aniso = 8) {
  const t = new THREE.CanvasTexture(cv);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  t.anisotropy = aniso;
  t.needsUpdate = true;
  return t;
}

// ---------------------------------------------------------------- figurine atlas

export const ATLAS_SLOTS = 8; // 0 cloth, 1 att shield, 2 def shield, 3 king shield, 4 trim, 5 fur, 6 wood, 7 white
/** UV rect [u0, v0, u1, v1] of an atlas slot (with margin). */
export function slotUV(slot) {
  const m = 6 / 256 / ATLAS_SLOTS;
  return [slot / ATLAS_SLOTS + m, 0.03, (slot + 1) / ATLAS_SLOTS - m, 0.97];
}

function shieldDesign(ctx, s, kind, th) {
  const r = s * 0.5;
  ctx.save(); ctx.translate(s / 2, s / 2);
  // planks
  ctx.fillStyle = th.shield; ctx.fillRect(-r, -r, s, s);
  const lum = (h) => { const [r, g, b] = hexRGB(h); return 0.3 * r + 0.59 * g + 0.11 * b; };
  // the second paint colour is the candidate that contrasts most with the shield colour
  const cands = kind === 'att' ? [th.trim, th.body, '#e8dcc0', '#1c1612'] : ['#efe6d2', th.trim, th.cloth, '#1f2a3a'];
  const c1 = th.shield;
  const c2 = kind === 'king' ? th.cloth : cands.reduce((a, b) => (Math.abs(lum(b) - lum(c1)) > Math.abs(lum(a) - lum(c1)) + 25 ? b : a));
  if (kind === 'att') {
    // raider: four curved swirl arms (Gokstad style) alternate colours
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = c2; ctx.beginPath(); ctx.moveTo(0, 0);
      const a = (i / 4) * TAU;
      ctx.quadraticCurveTo(Math.cos(a + 0.9) * r * 0.9, Math.sin(a + 0.9) * r * 0.9, Math.cos(a + 0.35) * r, Math.sin(a + 0.35) * r);
      ctx.arc(0, 0, r, a + 0.35, a + 1.0);
      ctx.quadraticCurveTo(Math.cos(a + 1.3) * r * 0.5, Math.sin(a + 1.3) * r * 0.5, 0, 0);
      ctx.fill();
    }
  } else if (kind === 'def') {
    // housecarl: quartered cross with rim band
    ctx.fillStyle = c2;
    ctx.fillRect(-r * 0.16, -r, r * 0.32, s); ctx.fillRect(-r, -r * 0.16, s, r * 0.32);
    ctx.strokeStyle = c2; ctx.lineWidth = r * 0.1; ctx.beginPath(); ctx.arc(0, 0, r * 0.82, 0, TAU); ctx.stroke();
  } else {
    // king: a sun wheel with a raven-wing triskele in gold on the cloth colour
    ctx.fillStyle = th.cloth; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
    ctx.fillStyle = th.shield;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU;
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.bezierCurveTo(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, Math.cos(a + 0.9) * r * 0.95, Math.sin(a + 0.9) * r * 0.95, Math.cos(a + 1.5) * r * 0.75, Math.sin(a + 1.5) * r * 0.75);
      ctx.bezierCurveTo(Math.cos(a + 1.0) * r * 0.55, Math.sin(a + 1.0) * r * 0.55, Math.cos(a + 0.4) * r * 0.3, Math.sin(a + 0.4) * r * 0.3, 0, 0);
      ctx.fill();
    }
    ctx.strokeStyle = th.shield; ctx.lineWidth = r * 0.08; ctx.beginPath(); ctx.arc(0, 0, r * 0.86, 0, TAU); ctx.stroke();
    ctx.fillStyle = th.crown || th.metal;
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; ctx.beginPath(); ctx.arc(Math.cos(a) * r * 0.86, Math.sin(a) * r * 0.86, r * 0.045, 0, TAU); ctx.fill(); }
  }
  // plank seams and wear
  ctx.strokeStyle = 'rgba(0,0,0,0.22)'; ctx.lineWidth = 1.2;
  for (let x = -r; x < r; x += s / 7) { ctx.beginPath(); ctx.moveTo(x, -r); ctx.lineTo(x, r); ctx.stroke(); }
  const R = rng(kind.length * 99);
  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = `rgba(${R() < 0.5 ? '0,0,0' : '255,255,255'},${0.05 + R() * 0.08})`;
    ctx.beginPath(); ctx.ellipse((R() - 0.5) * s, (R() - 0.5) * s, 2 + R() * 10, 1 + R() * 3, R() * 3, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

/** The figurine texture atlas for a theme (8 slots of 256 x 256). */
export function drawFigureAtlas(theme) {
  const s = 256, cv = canvas(s * ATLAS_SLOTS, s), ctx = cv.getContext('2d');
  // 0 cloth weave (light grey, multiplied by vertex colour)
  ctx.drawImage(noiseCanvas(s, 32, 3, 5, '#cfcfcf', '#ffffff', 1.0), 0, 0);
  ctx.globalAlpha = 0.18; ctx.strokeStyle = '#000';
  for (let i = 0; i < s; i += 3) { ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(s, i); ctx.stroke(); }
  ctx.globalAlpha = 1;
  // 1-3 shields
  for (const [slot, kind] of [[1, 'att'], [2, 'def'], [3, 'king']]) {
    ctx.save(); ctx.translate(slot * s, 0); shieldDesign(ctx, s, kind, theme[kind]); ctx.restore();
  }
  // 4 tablet-weave trim: diamonds and chevrons (grey scale; multiplied by the trim colour)
  ctx.save(); ctx.translate(4 * s, 0);
  ctx.fillStyle = '#9a9a9a'; ctx.fillRect(0, 0, s, s);
  ctx.fillStyle = '#ffffff';
  for (let x = 0; x < s; x += 32) {
    ctx.beginPath(); ctx.moveTo(x + 16, s * 0.2); ctx.lineTo(x + 30, s * 0.5); ctx.lineTo(x + 16, s * 0.8); ctx.lineTo(x + 2, s * 0.5); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#5a5a5a';
  for (let x = 0; x < s; x += 32) { ctx.beginPath(); ctx.arc(x + 16, s * 0.5, 5, 0, TAU); ctx.fill(); }
  ctx.fillStyle = '#e8d9a0'; ctx.fillRect(0, s * 0.08, s, s * 0.06); ctx.fillRect(0, s * 0.86, s, s * 0.06);
  ctx.restore();
  // 5 fur: many short strokes
  ctx.save(); ctx.translate(5 * s, 0);
  ctx.fillStyle = '#8a8a8a'; ctx.fillRect(0, 0, s, s);
  const R = rng(55);
  for (let i = 0; i < 2600; i++) {
    const x = R() * s, y = R() * s, l = 6 + R() * 12;
    ctx.strokeStyle = R() < 0.5 ? `rgba(255,255,255,${0.25 + R() * 0.4})` : `rgba(40,40,40,${0.2 + R() * 0.3})`;
    ctx.lineWidth = 1 + R();
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (R() - 0.5) * 4, y + l); ctx.stroke();
  }
  ctx.restore();
  // 6 wood
  ctx.drawImage(woodCanvas(s, '#b0b0b0', '#e0e0e0', '#7a7a7a', 9), 6 * s, 0);
  // 7 white
  ctx.fillStyle = '#ffffff'; ctx.fillRect(7 * s, 0, s, s);
  const t = canvasTex(cv, true, false, 4);
  return t;
}

// ---------------------------------------------------------------- highlight textures

let hlCache = null;
export function highlightTextures() {
  if (hlCache) return hlCache;
  const S = 256;
  // glowing rune disc for legal targets
  const disc = canvas(S), d = disc.getContext('2d');
  d.translate(S / 2, S / 2);
  let g = d.createRadialGradient(0, 0, 0, 0, 0, S / 2);
  g.addColorStop(0, 'rgba(255,255,255,0.32)'); g.addColorStop(0.3, 'rgba(255,255,255,0.08)'); g.addColorStop(0.6, 'rgba(255,255,255,0.0)');
  g.addColorStop(0.68, 'rgba(255,255,255,0.7)'); g.addColorStop(0.72, 'rgba(255,255,255,0.2)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  d.fillStyle = g; d.beginPath(); d.arc(0, 0, S / 2, 0, TAU); d.fill();
  d.strokeStyle = 'rgba(255,255,255,0.95)'; d.lineWidth = 4; d.lineCap = 'round';
  const ks = ['f', 'u', 'th', 'a', 'r', 'k', 'g', 'w', 'h', 'n', 'i', 'j', 's', 't', 'b', 'e'];
  for (let i = 0; i < 12; i++) {
    d.save(); d.rotate((i / 12) * TAU); d.translate(0, -S * 0.42);
    drawRune(d, ks[i % ks.length], -7, -10, 14, 20);
    d.restore();
  }
  d.lineWidth = 3; d.beginPath(); d.arc(0, 0, S * 0.3, 0, TAU); d.stroke();
  // cursor frame: four corner brackets
  const cur = canvas(S), c = cur.getContext('2d');
  c.strokeStyle = '#ffffff'; c.lineWidth = 14; c.lineCap = 'round'; c.lineJoin = 'round';
  c.shadowColor = '#ffffff'; c.shadowBlur = 12;
  const m = 20, L = 70;
  for (const [x, y, sx, sy] of [[m, m, 1, 1], [S - m, m, -1, 1], [m, S - m, 1, -1], [S - m, S - m, -1, -1]]) {
    c.beginPath(); c.moveTo(x, y + sy * L); c.lineTo(x, y); c.lineTo(x + sx * L, y); c.stroke();
  }
  // soft square (hover / last move)
  const sqc = canvas(S), q = sqc.getContext('2d');
  q.fillStyle = 'rgba(255,255,255,0.35)'; q.fillRect(16, 16, S - 32, S - 32);
  q.strokeStyle = 'rgba(255,255,255,0.9)'; q.lineWidth = 8; q.strokeRect(14, 14, S - 28, S - 28);
  // last-move frame: soft rim with a faint fill
  const frc = canvas(S), fr = frc.getContext('2d');
  const fg = fr.createLinearGradient(0, 0, 0, S);
  fr.fillStyle = 'rgba(255,255,255,0.10)'; fr.fillRect(20, 20, S - 40, S - 40);
  fr.strokeStyle = 'rgba(255,255,255,0.35)'; fr.lineWidth = 22; fr.strokeRect(22, 22, S - 44, S - 44);
  fr.strokeStyle = 'rgba(255,255,255,0.95)'; fr.lineWidth = 6; fr.strokeRect(16, 16, S - 32, S - 32);
  void fg;
  // radial glow
  const glow = canvas(128), gg = glow.getContext('2d');
  g = gg.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.2, 'rgba(255,255,255,0.55)'); g.addColorStop(0.5, 'rgba(255,255,255,0.12)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  gg.fillStyle = g; gg.fillRect(0, 0, 128, 128);
  // contact shadow under the board
  const sh = canvas(256), sc = sh.getContext('2d');
  g = sc.createRadialGradient(128, 128, 30, 128, 128, 128);
  g.addColorStop(0, 'rgba(0,0,0,0.75)'); g.addColorStop(0.55, 'rgba(0,0,0,0.45)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  sc.fillStyle = g; sc.fillRect(0, 0, 256, 256);
  const mk = (cv) => { const t = canvasTex(cv, false); t.generateMipmaps = true; return t; };
  hlCache = { disc: mk(disc), cursor: mk(cur), square: mk(sqc), frame: mk(frc), glow: mk(glow), shadow: mk(sh) };
  return hlCache;
}

// ---------------------------------------------------------------- environment

/** A small procedural studio/hall environment for metal reflections. */
export function makeEnvironment(renderer) {
  const scene = new THREE.Scene();
  const geo = new THREE.SphereGeometry(10, 32, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `varying vec3 vP; void main(){
      vec3 d = normalize(vP);
      vec3 top = vec3(0.45,0.55,0.75), hor = vec3(0.9,0.72,0.5), bot = vec3(0.12,0.09,0.07);
      vec3 c = d.y > 0.0 ? mix(hor, top, pow(d.y, 0.6)) : mix(hor * 0.5, bot, pow(-d.y, 0.5));
      gl_FragColor = vec4(c, 1.0); }`,
  });
  scene.add(new THREE.Mesh(geo, mat));
  const panel = (color, intensity, pos, size) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(size[0], size[1]), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide }));
    m.position.set(...pos); m.lookAt(0, 0, 0); scene.add(m);
  };
  panel('#ffd7a0', 6, [5, 6, 4], [4, 3]); // warm key window
  panel('#a8c8ff', 2.5, [-6, 4, -3], [3, 5]); // cool fill
  panel('#ffffff', 3, [0, 8, -5], [6, 1]); // rim strip
  const pm = new THREE.PMREMGenerator(renderer);
  const rt = pm.fromScene(scene, 0.03);
  pm.dispose(); geo.dispose(); mat.dispose();
  return rt;
}

// ---------------------------------------------------------------- particles

const P_VERT = `
attribute float aSize; attribute float aAlpha; attribute vec3 aColor; attribute float aSpin;
varying float vAlpha; varying vec3 vColor; varying float vSpin;
uniform float uScale;
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = aSize * uScale / max(0.1, -mv.z);
  vAlpha = aAlpha; vColor = aColor; vSpin = aSpin;
}`;
const P_FRAG = `
varying float vAlpha; varying vec3 vColor; varying float vSpin;
uniform float uSoft;
void main(){
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float r = dot(p, p);
  if (r > 1.0) discard;
  float a = uSoft > 0.5 ? (1.0 - r) * (1.0 - r) : smoothstep(1.0, 0.0, r) * (0.5 + 0.5 * smoothstep(0.35, 0.0, r));
  if (vSpin > 0.5) { // star glint
    float s = max(0.0, 1.0 - abs(p.x * p.y) * 18.0) * (1.0 - r);
    a = max(a * 0.6, s);
  }
  gl_FragColor = vec4(vColor * a * vAlpha, a * vAlpha);
  #include <colorspace_fragment>
}`;

/** CPU particle system drawn as GL points. mode: 'add' (sparks) or 'dust'. */
export class Particles {
  constructor(cap, mode) {
    this.cap = cap; this.mode = mode; this.n = 0;
    this.p = [];
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(cap * 3); this.col = new Float32Array(cap * 3);
    this.size = new Float32Array(cap); this.alpha = new Float32Array(cap); this.spin = new Float32Array(cap);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aColor', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aSpin', new THREE.BufferAttribute(this.spin, 1).setUsage(THREE.DynamicDrawUsage));
    this.geo = g;
    this.mat = new THREE.ShaderMaterial({
      vertexShader: P_VERT, fragmentShader: P_FRAG, transparent: true, depthWrite: false,
      uniforms: { uScale: { value: 300 }, uSoft: { value: mode === 'dust' ? 1 : 0 } },
      blending: mode === 'add' ? THREE.AdditiveBlending : THREE.CustomBlending,
      blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    });
    if (mode !== 'add') this.mat.premultipliedAlpha = true;
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = mode === 'add' ? 20 : 15;
  }
  /** o: {x,y,z, vx,vy,vz, life, size, color:[r,g,b], grav, drag, grow, glint, fadeIn} */
  emit(o) {
    if (this.p.length >= this.cap) this.p.shift();
    this.p.push(Object.assign({ t: 0, grav: 0, drag: 0.5, grow: 0, glint: 0, fadeIn: 0.1, floor: -9 }, o));
  }
  update(dt) {
    const P = this.p;
    let w = 0;
    for (let i = 0; i < P.length; i++) {
      const q = P[i];
      q.t += dt;
      if (q.t >= q.life) continue;
      q.vy -= q.grav * dt;
      const dr = Math.exp(-q.drag * dt);
      q.vx *= dr; q.vy *= dr; q.vz *= dr;
      q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
      if (q.y < q.floor) { q.y = q.floor; q.vy *= -0.3; q.vx *= 0.6; q.vz *= 0.6; }
      P[w++] = q;
    }
    P.length = w;
    for (let i = 0; i < w; i++) {
      const q = P[i], k = q.t / q.life;
      this.pos[i * 3] = q.x; this.pos[i * 3 + 1] = q.y; this.pos[i * 3 + 2] = q.z;
      this.col[i * 3] = q.color[0]; this.col[i * 3 + 1] = q.color[1]; this.col[i * 3 + 2] = q.color[2];
      this.size[i] = q.size * (1 + q.grow * k);
      const fi = q.fadeIn > 0 ? Math.min(1, q.t / q.fadeIn) : 1;
      this.alpha[i] = fi * (1 - k) * (1 - k) * (q.alpha ?? 1) * (q.glint ? 0.75 + 0.25 * Math.sin(q.t * 30 + i) : 1);
      this.spin[i] = q.glint ? 1 : 0;
    }
    this.geo.setDrawRange(0, w);
    for (const k of ['position', 'aColor', 'aSize', 'aAlpha', 'aSpin']) this.geo.attributes[k].needsUpdate = true;
  }
  clear() { this.p.length = 0; this.geo.setDrawRange(0, 0); }
  dispose() { this.geo.dispose(); this.mat.dispose(); }
}

export function colorArr(hex, mul = 1) {
  const c = new THREE.Color(hex);
  return [c.r * mul, c.g * mul, c.b * mul];
}
