// Hnefa! – film effects: stateless (seekable) particles, light, weather,
// runes, knotwork and title typography. Every function here is a pure
// function of its arguments (time included), so a film frame can be
// rendered at any timestamp (scrubbing, freeze frames, screenshots).
import { TAU, clamp, lerp, smooth, easeOut, rgba, mix, shade, noise1 } from './art/kit.js';

/** Integer hash -> [0,1). */
export function hash(i, s = 0) {
  let x = (i * 374761393 + s * 668265263) | 0;
  x = Math.imul(x ^ (x >>> 13), 1274126177);
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}
const mod = (a, n) => ((a % n) + n) % n;
/** 0..1 ramp in over [a, a+fi] and out over [b-fo, b]. */
export function env(t, a, b, fi = 0.4, fo = 0.4) {
  if (t < a || t > b) return 0;
  return Math.min(fi > 0 ? smooth((t - a) / fi) : 1, fo > 0 ? smooth((b - t) / fo) : 1);
}
export const seg = (t, a, b) => clamp((t - a) / (b - a));

export const FONT_TITLE = "'Cinzel', 'Trajan Pro', Georgia, serif";
export const FONT_DECO = "'Metamorphous', 'Cinzel', Georgia, serif";
export const FONT_BODY = "'Alegreya Sans', 'Segoe UI', 'Helvetica Neue', Arial, sans-serif";

// ---------------------------------------------------------------- particles

/**
 * Falling snow. o: { n, speed, wind, size, alpha, color, depth (0 far .. 1 near), seed }
 * Positions are pure functions of t, so this can be seeked.
 */
export function snow(ctx, w, h, t, o = {}) {
  const n = o.n ?? 160, sp = (o.speed ?? 1) * h * 0.09, wind = (o.wind ?? 0.2) * h * 0.1;
  const sz = (o.size ?? 1) * Math.max(1.2, Math.min(w, h) * 0.0032), seed = o.seed ?? 7;
  ctx.fillStyle = o.color || '#f4f8ff';
  for (let i = 0; i < n; i++) {
    const d = 0.35 + hash(i, seed) * 0.65; // depth
    const y = mod(hash(i, seed + 1) * h * 1.2 + t * sp * d, h * 1.2) - h * 0.1;
    const x = mod(hash(i, seed + 2) * w * 1.3 + t * wind * d + Math.sin(t * (0.6 + d) + i) * sz * 6, w * 1.3) - w * 0.15;
    const r = sz * d * (0.6 + hash(i, seed + 3) * 0.8);
    ctx.globalAlpha = (o.alpha ?? 0.85) * (0.35 + d * 0.65);
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** Slanted rain streaks. o: { n, angle, speed, alpha, color, seed } */
export function rain(ctx, w, h, t, o = {}) {
  const n = o.n ?? 220, ang = o.angle ?? 0.28, sp = (o.speed ?? 1) * h * 1.9, seed = o.seed ?? 3;
  const len = Math.min(w, h) * 0.05 * (o.len ?? 1);
  ctx.strokeStyle = o.color || '#b8c8dc';
  ctx.lineCap = 'round';
  const dx = Math.sin(ang), dy = Math.cos(ang);
  for (let i = 0; i < n; i++) {
    const d = 0.4 + hash(i, seed) * 0.6;
    const tt = t * sp * d;
    const y = mod(hash(i, seed + 1) * h * 1.3 + tt * dy, h * 1.3) - h * 0.15;
    const x = mod(hash(i, seed + 2) * w * 1.4 + tt * dx, w * 1.4) - w * 0.2;
    ctx.globalAlpha = (o.alpha ?? 0.35) * d;
    ctx.lineWidth = Math.max(0.8, Math.min(w, h) * 0.0016 * d);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - dx * len * d, y - dy * len * d); ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/** Rising embers / sparks. o: { n, x0, x1 (fractions), y (fraction, source line), rise, color, color2, size, seed, life } */
export function embers(ctx, w, h, t, o = {}) {
  const n = o.n ?? 70, seed = o.seed ?? 11, life = o.life ?? 4;
  const x0 = (o.x0 ?? 0) * w, x1 = (o.x1 ?? 1) * w, y0 = (o.y ?? 1.02) * h;
  const rise = (o.rise ?? 0.5) * h, sz = (o.size ?? 1) * Math.max(1.2, Math.min(w, h) * 0.0035);
  const c1 = o.color || '#ffcf6a', c2 = o.color2 || '#ff5a1f';
  for (let i = 0; i < n; i++) {
    const ph = hash(i, seed), lt = mod(t / life + ph, 1);
    const x = lerp(x0, x1, hash(i, seed + 1)) + Math.sin(t * (1 + ph * 2) + i * 1.7) * w * 0.02 + (o.wind ?? 0.04) * w * lt;
    const y = y0 - lt * rise * (0.6 + hash(i, seed + 2) * 0.8);
    const a = Math.sin(lt * Math.PI) * (0.6 + 0.4 * Math.sin(t * 9 + i));
    const r = sz * (0.5 + hash(i, seed + 3)) * (1 - lt * 0.6);
    ctx.globalAlpha = clamp(a) * (o.alpha ?? 1);
    ctx.fillStyle = lt < 0.4 ? c1 : c2;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    if (r > 1.5) { ctx.globalAlpha *= 0.25; ctx.beginPath(); ctx.arc(x, y, r * 3, 0, TAU); ctx.fill(); }
  }
  ctx.globalAlpha = 1;
}

/** Falling ash flakes (grey, tumbling). */
export function ash(ctx, w, h, t, o = {}) {
  const n = o.n ?? 90, seed = o.seed ?? 21, sz = Math.max(1.5, Math.min(w, h) * 0.004);
  for (let i = 0; i < n; i++) {
    const d = 0.4 + hash(i, seed) * 0.6;
    const y = mod(hash(i, seed + 1) * h + t * h * 0.05 * d, h * 1.1) - h * 0.05;
    const x = mod(hash(i, seed + 2) * w + t * w * 0.03 * d + Math.sin(t + i) * 10, w * 1.1) - w * 0.05;
    ctx.save(); ctx.translate(x, y); ctx.rotate(t * (1 + d) + i);
    ctx.globalAlpha = 0.5 * d;
    ctx.fillStyle = i % 5 === 0 ? '#ff8a3a' : '#6d6260';
    ctx.fillRect(-sz * d, -sz * d * 0.4, sz * 2 * d, sz * 0.8 * d);
    ctx.restore();
  }
}

/**
 * A burst of sparks from (x, y) that started at time t0. Pure function of t.
 * o: { n, speed, color, color2, gravity, life, seed, spread (rad), dir (rad) }
 */
export function burst(ctx, x, y, t, t0, o = {}) {
  const lt = t - t0, life = o.life ?? 1.2;
  if (lt < 0 || lt > life * 1.6) return;
  const n = o.n ?? 40, sp = o.speed ?? 400, g = o.gravity ?? 500, seed = o.seed ?? 5;
  const dir = o.dir ?? -Math.PI / 2, spread = o.spread ?? TAU;
  ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const l = life * (0.5 + hash(i, seed) * 0.8);
    if (lt > l) continue;
    const a = dir + (hash(i, seed + 1) - 0.5) * spread, v = sp * (0.3 + hash(i, seed + 2) * 0.9);
    const k = lt;
    const px = x + Math.cos(a) * v * k, py = y + Math.sin(a) * v * k + 0.5 * g * k * k;
    const vx = Math.cos(a) * v, vy = Math.sin(a) * v + g * k;
    const f = 1 - lt / l;
    ctx.globalAlpha = f;
    ctx.strokeStyle = hash(i, seed + 3) < 0.5 ? (o.color || '#fff2b0') : (o.color2 || '#ffb347');
    ctx.lineWidth = (o.size ?? 3) * (0.5 + f);
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px - vx * 0.03, py - vy * 0.03); ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/** Soft drifting mist bands. o: { y (fraction), hgt (fraction), color, alpha, speed, n, seed } */
export function mist(ctx, w, h, t, o = {}) {
  const n = o.n ?? 5, y = (o.y ?? 0.8) * h, hh = (o.hgt ?? 0.18) * h, seed = o.seed ?? 2;
  const col = o.color || '#d8e2ee';
  for (let i = 0; i < n; i++) {
    const rw = w * (0.5 + hash(i, seed) * 0.6), rh = hh * (0.5 + hash(i, seed + 1) * 0.6);
    const x = mod(hash(i, seed + 2) * w * 2 + t * w * 0.02 * (o.speed ?? 1) * (0.5 + hash(i, seed + 3)), w * 2 + rw) - rw;
    const yy = y + (hash(i, seed + 4) - 0.5) * hh;
    const g = ctx.createRadialGradient(x, yy, 0, x, yy, rw / 2);
    g.addColorStop(0, rgba(col, (o.alpha ?? 0.25)));
    g.addColorStop(1, rgba(col, 0));
    ctx.save(); ctx.translate(x, yy); ctx.scale(1, rh / rw); ctx.translate(-x, -yy);
    ctx.fillStyle = g; ctx.fillRect(x - rw / 2, yy - rw / 2, rw, rw);
    ctx.restore();
  }
}

/** Falling feathers or leaves drifting (dark). */
export function feathers(ctx, w, h, t, o = {}) {
  const n = o.n ?? 12, seed = o.seed ?? 31, sz = Math.min(w, h) * 0.018;
  ctx.fillStyle = o.color || '#151320';
  for (let i = 0; i < n; i++) {
    const y = mod(hash(i, seed) * h + t * h * 0.06, h * 1.2) - h * 0.1;
    const x = mod(hash(i, seed + 1) * w + Math.sin(t * 1.3 + i) * w * 0.04, w);
    ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(t * 2 + i) * 0.9);
    ctx.globalAlpha = 0.7;
    ctx.beginPath(); ctx.ellipse(0, 0, sz * 0.25, sz, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------- light

/** Vignette (radial darkening of the edges). */
export function vignette(ctx, w, h, a = 0.6, color = '#000000', inner = 0.45) {
  const r = Math.hypot(w, h) / 2;
  const g = ctx.createRadialGradient(w / 2, h / 2, r * inner, w / 2, h / 2, r);
  g.addColorStop(0, rgba(color, 0));
  g.addColorStop(1, rgba(color, a));
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
}

/** Crepuscular rays from (x, y) fanning towards angle dir. */
export function godRays(ctx, x, y, len, t, o = {}) {
  const n = o.n ?? 9, dir = o.dir ?? Math.PI / 2, spread = o.spread ?? 0.9, col = o.color || '#fff1c4';
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const a = dir + (i / (n - 1) - 0.5) * spread + Math.sin(t * 0.3 + i * 2.1) * 0.02;
    const wd = (0.02 + hash(i, 4) * 0.05) * (o.width ?? 1);
    const al = (o.alpha ?? 0.12) * (0.5 + 0.5 * Math.sin(t * 0.7 + i * 1.3));
    const g = ctx.createLinearGradient(x, y, x + Math.cos(a) * len, y + Math.sin(a) * len);
    g.addColorStop(0, rgba(col, al)); g.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a - wd) * len, y + Math.sin(a - wd) * len);
    ctx.lineTo(x + Math.cos(a + wd) * len, y + Math.sin(a + wd) * len);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

/** Additive glow. */
export function bloom(ctx, x, y, r, color, a = 0.5) {
  if (r <= 0 || a <= 0) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(color, a)); g.addColorStop(0.35, rgba(color, a * 0.35)); g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
}

/** Flickering fire light factor for time t. */
export const flicker = (t, s = 0) => 0.82 + 0.1 * Math.sin(t * 11 + s) + 0.08 * noise1(t * 7, s);

/** Full-screen colour grade: multiply + soft light tint. */
export function grade(ctx, w, h, color, a = 0.25, op = 'soft-light') {
  ctx.save(); ctx.globalCompositeOperation = op; ctx.globalAlpha = a;
  ctx.fillStyle = color; ctx.fillRect(0, 0, w, h); ctx.restore();
}

/** Lightning bolt from (x, y0) to y1, deterministic per seed, alpha a. */
export function bolt(ctx, x, y0, y1, seed, a = 1, width = 3) {
  if (a <= 0) return;
  const pts = [[x, y0]];
  const steps = 14;
  let cx = x;
  for (let i = 1; i <= steps; i++) {
    cx += (hash(i, seed) - 0.5) * (y1 - y0) * 0.14;
    pts.push([cx, lerp(y0, y1, i / steps)]);
  }
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  for (const [lw, al, c] of [[width * 6, 0.12, '#8fb4ff'], [width * 2.5, 0.35, '#c9dcff'], [width, 1, '#ffffff']]) {
    ctx.globalAlpha = a * al; ctx.strokeStyle = c; ctx.lineWidth = lw;
    ctx.beginPath(); pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py))); ctx.stroke();
    // a branch
    const b = 4 + Math.floor(hash(1, seed) * 6);
    ctx.beginPath(); ctx.moveTo(pts[b][0], pts[b][1]);
    let bx = pts[b][0], by = pts[b][1];
    for (let i = 0; i < 5; i++) { bx += (hash(i, seed + 9) - 0.2) * (y1 - y0) * 0.08; by += (y1 - y0) * 0.05; ctx.lineTo(bx, by); }
    ctx.lineWidth = lw * 0.6; ctx.stroke();
  }
  ctx.restore();
}

/**
 * Lightning strike schedule: returns flash intensity 0..1 at time t for strikes at times[].
 * Each strike: quick double flicker over ~0.5 s.
 */
export function strikeAt(t, times) {
  let f = 0;
  for (const s of times) {
    const d = t - s;
    if (d < 0 || d > 0.7) continue;
    f = Math.max(f, d < 0.06 ? 1 : d < 0.12 ? 0.3 : d < 0.18 ? 0.85 : Math.exp(-(d - 0.18) * 7) * 0.6);
  }
  return f;
}

/** Film grain: a small noise tile drawn with a shifting offset. */
let grainTile = null;
export function grain(ctx, w, h, t, a = 0.05) {
  if (a <= 0) return;
  if (!grainTile) {
    grainTile = document.createElement('canvas');
    grainTile.width = grainTile.height = 128;
    const g = grainTile.getContext('2d'), img = g.createImageData(128, 128);
    for (let i = 0; i < 128 * 128; i++) {
      const v = Math.floor(hash(i, 77) * 255);
      img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v; img.data[i * 4 + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  }
  const f = Math.floor(t * 24);
  const ox = Math.floor(hash(f, 1) * 128), oy = Math.floor(hash(f, 2) * 128);
  ctx.save();
  ctx.globalAlpha = a; ctx.globalCompositeOperation = 'overlay';
  ctx.translate(-ox, -oy);
  ctx.fillStyle = ctx.createPattern(grainTile, 'repeat');
  ctx.fillRect(0, 0, w + 128, h + 128);
  ctx.restore();
}

// ---------------------------------------------------------------- runes

// Elder Futhark as stroke polylines on a 0.6 x 1 box (y down).
const S = [0, 0, 0, 1];
export const RUNES = {
  f: [S, [0, 0.38, 0.5, 0.08], [0, 0.62, 0.5, 0.32]],
  u: [[0, 1, 0, 0, 0.5, 0.3, 0.5, 1]],
  th: [S, [0, 0.22, 0.42, 0.5, 0, 0.78]],
  a: [S, [0, 0.02, 0.45, 0.28], [0, 0.3, 0.45, 0.56]],
  r: [S, [0, 0, 0.45, 0.25, 0, 0.5, 0.45, 1]],
  k: [[0.45, 0.15, 0.05, 0.45, 0.45, 0.75]],
  g: [[0, 0, 0.6, 1], [0.6, 0, 0, 1]],
  w: [S, [0, 0, 0.45, 0.2, 0, 0.42]],
  h: [S, [0.5, 0, 0.5, 1], [0, 0.32, 0.5, 0.62]],
  n: [[0.25, 0, 0.25, 1], [0, 0.35, 0.5, 0.6]],
  i: [[0.25, 0, 0.25, 1]],
  j: [[0.28, 0.05, 0.02, 0.3, 0.28, 0.55], [0.32, 0.45, 0.58, 0.7, 0.32, 0.95]],
  ei: [[0.3, 0, 0.3, 1], [0.3, 0, 0.56, 0.2], [0.3, 1, 0.04, 0.8]],
  p: [S, [0, 0, 0.42, 0.22, 0.42, 0.36], [0, 1, 0.42, 0.78, 0.42, 0.64]],
  z: [[0.3, 0, 0.3, 1], [0.3, 0.45, 0, 0.1], [0.3, 0.45, 0.6, 0.1]],
  s: [[0.48, 0, 0.06, 0.38, 0.5, 0.62, 0.06, 1]],
  t: [[0.3, 0, 0.3, 1], [0, 0.3, 0.3, 0, 0.6, 0.3]],
  b: [S, [0, 0, 0.45, 0.24, 0, 0.5, 0.45, 0.76, 0, 1]],
  e: [S, [0.6, 0, 0.6, 1], [0, 0, 0.3, 0.3, 0.6, 0]],
  m: [S, [0.6, 0, 0.6, 1], [0, 0, 0.6, 0.42], [0.6, 0, 0, 0.42]],
  l: [S, [0, 0, 0.45, 0.3]],
  ng: [[0.3, 0.2, 0.6, 0.5, 0.3, 0.8, 0, 0.5, 0.3, 0.2]],
  d: [S, [0.6, 0, 0.6, 1], [0, 0, 0.6, 1], [0.6, 0, 0, 1]],
  o: [[0.62, 0.98, 0.04, 0.36, 0.33, 0.02, 0.6, 0.36, 0.0, 0.98]],
};
export const RUNE_KEYS = Object.keys(RUNES);
const LATIN = { c: 'k', q: 'k', v: 'w', x: 'k', y: 'i', å: 'o', ä: 'e', ö: 'o', æ: 'e', ø: 'o', ð: 'th', þ: 'th', é: 'e', ü: 'u' };
/** Transliterate Latin text into a list of rune keys (spaces -> null = word separator). */
export function toRunes(text) {
  const out = [];
  const s = String(text || '').toLowerCase();
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === ' ' || c === '-') { out.push(null); continue; }
    if (c === 't' && s[i + 1] === 'h') { out.push('th'); i++; continue; }
    if (c === 'n' && s[i + 1] === 'g') { out.push('ng'); i++; continue; }
    const k = LATIN[c] || c;
    if (RUNES[k]) out.push(k);
  }
  return out;
}

/** Stroke one rune at (x, y) top-left with height hgt. */
export function rune(ctx, key, x, y, hgt) {
  const r = RUNES[key];
  if (!r) return;
  ctx.beginPath();
  for (const pl of r) {
    ctx.moveTo(x + pl[0] * hgt, y + pl[1] * hgt);
    for (let i = 2; i < pl.length; i += 2) ctx.lineTo(x + pl[i] * hgt, y + pl[i + 1] * hgt);
  }
  ctx.stroke();
}

/** A row of runes centred at (cx, cy), returns width. Separator dots for null. */
export function runeRow(ctx, keys, cx, cy, hgt, o = {}) {
  const adv = hgt * (o.adv ?? 0.82);
  const wd = keys.length * adv - (adv - hgt * 0.6);
  let x = cx - wd / 2;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const k of keys) {
    if (k) rune(ctx, k, x, cy - hgt / 2, hgt);
    else { ctx.beginPath(); ctx.arc(x + hgt * 0.3, cy - hgt * 0.15, hgt * 0.05, 0, TAU); ctx.arc(x + hgt * 0.3, cy + hgt * 0.15, hgt * 0.05, 0, TAU); ctx.fill(); }
    x += adv;
  }
  return wd;
}

/** Glowing rune: drawn 3 times for a soft halo. */
export function glowRune(ctx, key, x, y, hgt, color, a = 1) {
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.globalCompositeOperation = 'lighter';
  for (const [lw, al] of [[hgt * 0.22, 0.12], [hgt * 0.11, 0.3], [hgt * 0.045, 1]]) {
    ctx.globalAlpha = a * al; ctx.strokeStyle = al === 1 ? mix(color, '#ffffff', 0.6) : color; ctx.lineWidth = lw;
    rune(ctx, key, x, y, hgt);
  }
  ctx.restore();
}

/** A ring of runes around (cx, cy). */
export function runeRing(ctx, cx, cy, r, t, o = {}) {
  const n = o.n ?? 24, hgt = o.size ?? r * 0.14, col = o.color || '#ffcf6a';
  const rot = (o.spin ?? 0.05) * t;
  for (let i = 0; i < n; i++) {
    const a = rot + (i / n) * TAU;
    const k = RUNE_KEYS[(i * 7 + (o.seed ?? 0)) % RUNE_KEYS.length];
    ctx.save();
    ctx.translate(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    ctx.rotate(a + Math.PI / 2);
    const al = (o.alpha ?? 1) * (o.reveal == null ? 1 : clamp(o.reveal * n - i));
    if (al > 0) {
      if (o.glow) glowRune(ctx, k, -hgt * 0.3, -hgt / 2, hgt, col, al);
      else { ctx.globalAlpha = al; ctx.strokeStyle = col; ctx.lineWidth = hgt * 0.08; ctx.lineCap = 'round'; rune(ctx, k, -hgt * 0.3, -hgt / 2, hgt); }
    }
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

/** Interlaced two-strand band (knotwork) from x0 to x1 at y. */
export function knotBand(ctx, x0, x1, y, hgt, color, a = 1, phase = 0) {
  const per = hgt * 2.2, n = Math.max(2, Math.round((x1 - x0) / per));
  const p = (x1 - x0) / n;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.lineCap = 'round';
  for (const [off, lw, col] of [[0, hgt * 0.34, shade(color, -0.6)], [0, hgt * 0.2, color]]) {
    ctx.strokeStyle = col; ctx.lineWidth = lw;
    for (const sgn of [1, -1]) {
      ctx.beginPath();
      for (let i = 0; i <= n * 16; i++) {
        const x = x0 + (i / 16) * p;
        const yy = y + off + sgn * Math.sin((i / 16) * Math.PI + phase) * hgt * 0.42;
        if (i) ctx.lineTo(x, yy); else ctx.moveTo(x, yy);
      }
      ctx.stroke();
    }
  }
  // end terminals: small diamonds
  ctx.fillStyle = color;
  for (const x of [x0, x1]) {
    ctx.beginPath(); ctx.moveTo(x - hgt * 0.4, y); ctx.lineTo(x, y - hgt * 0.4); ctx.lineTo(x + hgt * 0.4, y); ctx.lineTo(x, y + hgt * 0.4); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- typography

/** Wrap text to lines no wider than maxW with the current font. */
export function wrap(ctx, text, maxW) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let line = '';
  for (const wd of words) {
    const test = line ? line + ' ' + wd : wd;
    if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = wd; }
    else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

/** Fit a font size so text fits maxW. */
export function fitSize(ctx, text, font, size, maxW) {
  ctx.font = font(size);
  const m = ctx.measureText(text).width;
  return m > maxW ? size * maxW / m : size;
}

/**
 * Carved-gold title text centred at (x, y). o: { weight, font, shine (0..1 sweep pos or null), gold:[..], depth }
 */
export function goldText(ctx, text, x, y, size, o = {}) {
  const font = `${o.weight ?? 900} ${size}px ${o.font || FONT_TITLE}`;
  ctx.save();
  ctx.font = font; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (o.letter) { try { ctx.letterSpacing = o.letter + 'px'; } catch (e) { /* older browsers */ } }
  const d = Math.max(1, size * (o.depth ?? 0.05));
  // drop shadow
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillText(text, x + d * 0.6, y + d * 1.6);
  // extrusion
  for (let i = d; i > 0; i -= Math.max(1, d / 4)) { ctx.fillStyle = o.edge || '#4a2a0c'; ctx.fillText(text, x, y + i); }
  // outline
  ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(2, size * 0.06); ctx.strokeStyle = o.outline || '#24130a';
  ctx.strokeText(text, x, y);
  // face
  const g = ctx.createLinearGradient(0, y - size * 0.5, 0, y + size * 0.5);
  const gold = o.gold || ['#fff6c8', '#f7d26a', '#c98a22', '#8a5212', '#e9b44c'];
  gold.forEach((c, i) => g.addColorStop(i / (gold.length - 1), c));
  ctx.fillStyle = g; ctx.fillText(text, x, y);
  // top highlight edge
  ctx.save();
  ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.25;
  ctx.fillStyle = '#fff8d0'; ctx.fillText(text, x, y - Math.max(1, size * 0.012));
  ctx.restore();
  if (o.shine != null && o.shine > -0.2 && o.shine < 1.2) {
    // shine sweep clipped to the glyphs: draw on an offscreen and composite
    const m = ctx.measureText(text);
    const tw = Math.ceil(m.width + size), th = Math.ceil(size * 1.6);
    const off = shineCanvas(tw, th);
    const c2 = off.getContext('2d');
    c2.setTransform(1, 0, 0, 1, 0, 0);
    c2.clearRect(0, 0, off.width, off.height);
    c2.font = font; c2.textAlign = 'center'; c2.textBaseline = 'middle';
    if (o.letter) { try { c2.letterSpacing = o.letter + 'px'; } catch (e) { /* ignore */ } }
    c2.fillStyle = '#fff'; c2.fillText(text, tw / 2, th / 2);
    c2.globalCompositeOperation = 'source-in';
    const sx = lerp(-tw * 0.3, tw * 1.3, o.shine);
    const sg = c2.createLinearGradient(sx - size, 0, sx + size, th);
    sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(255,255,240,0.85)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
    c2.fillStyle = sg; c2.fillRect(0, 0, tw, th);
    c2.globalCompositeOperation = 'source-over';
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(off, 0, 0, tw, th, x - tw / 2, y - th / 2, tw, th);
  }
  ctx.restore();
}
let _shine = null;
function shineCanvas(w, h) {
  if (!_shine) _shine = document.createElement('canvas');
  if (_shine.width < w || _shine.height < h) { _shine.width = Math.max(w, _shine.width); _shine.height = Math.max(h, _shine.height); }
  return _shine;
}

/** Plain readable text with a soft dark halo. */
export function softText(ctx, text, x, y, size, o = {}) {
  ctx.save();
  ctx.font = `${o.weight ?? 500} ${o.italic ? 'italic ' : ''}${size}px ${o.font || FONT_BODY}`.replace(/^(\d+) italic/, 'italic $1');
  ctx.textAlign = o.align || 'center'; ctx.textBaseline = 'middle';
  if (o.letter) { try { ctx.letterSpacing = o.letter + 'px'; } catch (e) { /* ignore */ } }
  ctx.globalAlpha = o.alpha ?? 1;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = o.halo || 'rgba(8,6,10,0.75)';
  ctx.lineWidth = size * 0.22; ctx.strokeText(text, x, y);
  ctx.lineWidth = size * 0.1; ctx.strokeText(text, x, y);
  ctx.fillStyle = o.color || '#f3ead8';
  ctx.fillText(text, x, y);
  ctx.restore();
}

export { TAU, clamp, lerp, smooth, easeOut, rgba, mix, shade, noise1 };
