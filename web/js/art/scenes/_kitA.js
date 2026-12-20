// Shared painting helpers for the scene group A (longship, village, raid, camp).
// Everything here is pure drawing on a CanvasRenderingContext2D; the only state
// is a small cache of soft sprites (smoke puffs, glows) and of scene layers.
import {
  TAU, rng, clamp, lerp, noise1, hex2rgb, rgb2hex, mix, shade, rgba, ellipse, circle, curve,
} from '../kit.js';

// ------------------------------------------------------------------ moods

const MOOD_DEF = {
  day: {
    sky: [[0, '#3a6eae'], [0.45, '#6d9ccb'], [0.8, '#b7d2df'], [1, '#e4ece4']],
    haze: '#c2d4da', amb: [1, 1, 1], light: '#fff1d2', lightAmt: 0.55,
    sun: { x: 0.16, y: 0.13, r: 0.034, core: '#fffdf0', glow: '#fff1c0', kind: 'sun' },
    cloudLit: '#ffffff', cloudShade: '#a3b4c6', cloudRim: '#fffaf0', cloudBelow: false,
    sea: ['#3e7f98', '#235a74', '#123a50'], seaHi: '#d4eef0', foam: '#f4fbfb',
    fog: '#d6e2e4', stars: 0, aurora: 0, fire: 0.25, dark: 0, grade: null, vig: 0.28,
  },
  dusk: {
    sky: [[0, '#1f2650'], [0.3, '#4d3b6e'], [0.58, '#b0566a'], [0.8, '#f08a58'], [1, '#ffd07a']],
    haze: '#e09068', amb: [0.95, 0.74, 0.62], light: '#ffb45a', lightAmt: 0.85,
    sun: { x: 0.8, y: 0.5, r: 0.05, core: '#fff2c0', glow: '#ffa040', kind: 'sun' },
    cloudLit: '#ffc07a', cloudShade: '#7a5278', cloudRim: '#ffe0a0', cloudBelow: true,
    sea: ['#c0705a', '#5a3e60', '#22233c'], seaHi: '#ffd08a', foam: '#ffe0c0',
    fog: '#e8a07a', stars: 0.25, aurora: 0, fire: 0.6, dark: 0.2, grade: ['#ff9040', 0.08], vig: 0.38,
  },
  night: {
    sky: [[0, '#02050d'], [0.4, '#081329'], [0.78, '#142b4a'], [1, '#24425e']],
    haze: '#1d3250', amb: [0.3, 0.36, 0.56], light: '#a8c4ec', lightAmt: 0.35,
    sun: { x: 0.82, y: 0.14, r: 0.026, core: '#f4f6ff', glow: '#9fc0f0', kind: 'moon' },
    cloudLit: '#5a6e90', cloudShade: '#141e30', cloudRim: '#b8c8e8', cloudBelow: false,
    sea: ['#1c3450', '#0e1d30', '#060c16'], seaHi: '#c0d8ff', foam: '#9ab4d4',
    fog: '#2a3e5a', stars: 1, aurora: 1, fire: 1, dark: 0.75, grade: ['#2a4a90', 0.12], vig: 0.55,
  },
  storm: {
    sky: [[0, '#181e24'], [0.4, '#2e383f'], [0.8, '#4e5a60'], [1, '#6e7a7c']],
    haze: '#56626a', amb: [0.5, 0.55, 0.6], light: '#c8d8e0', lightAmt: 0.2,
    sun: null,
    cloudLit: '#6a767c', cloudShade: '#1c2228', cloudRim: '#9aa6aa', cloudBelow: false,
    sea: ['#4a5a5c', '#2a3a3e', '#141e22'], seaHi: '#c8d8d8', foam: '#e8f0ee',
    fog: '#6a767a', stars: 0, aurora: 0, fire: 0.7, dark: 0.45, grade: ['#203038', 0.12], vig: 0.5,
  },
  boss: {
    sky: [[0, '#0e0414'], [0.35, '#2e0c2a'], [0.7, '#6e1830'], [1, '#c63a28']],
    haze: '#5a2034', amb: [0.6, 0.36, 0.46], light: '#ff5a3a', lightAmt: 0.7,
    sun: { x: 0.78, y: 0.22, r: 0.05, core: '#ff5a30', glow: '#ff2a1a', kind: 'eclipse' },
    cloudLit: '#a0304a', cloudShade: '#1e0a1e', cloudRim: '#ff6a4a', cloudBelow: true,
    sea: ['#6a1c30', '#2e0c22', '#100410'], seaHi: '#ff7050', foam: '#d08090',
    fog: '#4a1a32', stars: 0.2, aurora: 0, fire: 1, dark: 0.55, grade: ['#600a30', 0.16], vig: 0.6,
  },
  ragnarok: {
    sky: [[0, '#140302'], [0.32, '#4a0c06'], [0.66, '#a82a08'], [0.9, '#f06a14'], [1, '#ffb040']],
    haze: '#9a3416', amb: [0.82, 0.42, 0.28], light: '#ff7a1a', lightAmt: 0.9,
    sun: { x: 0.2, y: 0.2, r: 0.06, core: '#ffd080', glow: '#ff5010', kind: 'cracked' },
    cloudLit: '#ff8a3a', cloudShade: '#2a0806', cloudRim: '#ffc060', cloudBelow: true,
    sea: ['#c0401a', '#4a1208', '#160402'], seaHi: '#ffb050', foam: '#ffb080',
    fog: '#8a2c12', stars: 0, aurora: 0, fire: 1, dark: 0.5, grade: ['#a02000', 0.14], vig: 0.6,
  },
};

const _pal = {};
/** Mood palette (cached). Unknown moods fall back to day. */
export function pal(mood) {
  const m = MOOD_DEF[mood] ? mood : 'day';
  if (_pal[m]) return _pal[m];
  const P = { ...MOOD_DEF[m], mood: m };
  P.hazeRGB = hex2rgb(P.haze);
  P.lightRGB = hex2rgb(P.light);
  P.outdoorNight = m === 'night';
  _pal[m] = P;
  return P;
}

/** Base colour as seen under the mood's ambient light, mixed into haze by depth d (0 near .. 1 far). */
const _tone = new Map();
export function tone(hex, P, d = 0, lit = 0) {
  const key = hex + '|' + (P.mood || '') + '|' + (P.amb ? P.amb.join(',') : '') + '|' + d + '|' + lit;
  let v = _tone.get(key);
  if (v) return v;
  v = toneRaw(hex, P, d, lit);
  if (_tone.size > 20000) _tone.clear();
  _tone.set(key, v);
  return v;
}
function toneRaw(hex, P, d, lit) {
  const [r, g, b] = hex2rgb(hex);
  const a = P.amb, L = P.lightRGB, H = P.hazeRGB;
  let c0 = r * a[0], c1 = g * a[1], c2 = b * a[2];
  if (lit) { const k = lit * P.lightAmt; c0 += (L[0] - c0) * k * 0.45; c1 += (L[1] - c1) * k * 0.45; c2 += (L[2] - c2) * k * 0.45; }
  if (d > 0) { d = clamp(d); c0 += (H[0] - c0) * d; c1 += (H[1] - c1) * d; c2 += (H[2] - c2) * d; }
  return rgb2hex(c0, c1, c2);
}

/** Quality factor 0.4 .. 1 for counts. */
export const qf = (o) => [0.4, 0.7, 1][clamp(o && o.quality != null ? o.quality : 2, 0, 2)] || 1;
/** Scale unit for a canvas: relative to the smaller side, capped for ultra-wide. */
export const unit = (w, h) => Math.min(w, h * 1.25) / 1000;

// ------------------------------------------------------------------ sprites

const _sprites = new Map();
function sprite(key, size, paint) {
  let c = _sprites.get(key);
  if (c) return c;
  if (typeof document === 'undefined') return null;
  c = document.createElement('canvas');
  c.width = c.height = size;
  paint(c.getContext('2d'), size);
  _sprites.set(key, c);
  return c;
}
/** Soft round puff (for smoke, mist and dust), coloured. */
export function puff(color) {
  return sprite('puff' + color, 96, (x, s) => {
    const r = rng(hex2rgb(color).reduce((a, v) => a * 31 + v, 7));
    for (let i = 0; i < 9; i++) {
      const cx = s / 2 + (r() - 0.5) * s * 0.3, cy = s / 2 + (r() - 0.5) * s * 0.3, rr = s * (0.22 + r() * 0.18);
      const g = x.createRadialGradient(cx, cy, 0, cx, cy, rr);
      g.addColorStop(0, rgba(color, 0.32)); g.addColorStop(0.6, rgba(color, 0.14)); g.addColorStop(1, rgba(color, 0));
      x.fillStyle = g; x.fillRect(0, 0, s, s);
    }
  });
}
/** Soft glow dot sprite. */
export function glowDot(color) {
  return sprite('glow' + color, 64, (x, s) => {
    const g = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, rgba(color, 1)); g.addColorStop(0.25, rgba(color, 0.5)); g.addColorStop(1, rgba(color, 0));
    x.fillStyle = g; x.fillRect(0, 0, s, s);
  });
}

// ------------------------------------------------------------------ layer cache

const _layers = new Map();
/** Remember offscreen layers of a scene for drawAnim (small LRU). */
export function storeLayers(key, layers) {
  _layers.delete(key); _layers.set(key, layers);
  while (_layers.size > 4) _layers.delete(_layers.keys().next().value);
}
export function getLayers(key) { return _layers.get(key); }
/** Offscreen canvas matching ctx's device pixel ratio; returns [canvas, ctx2d]. */
export function offscreen(ctx, w, h) {
  if (typeof document === 'undefined') return [null, null];
  const tr = ctx.getTransform ? ctx.getTransform() : { a: 1 };
  const dpr = tr.a || 1;
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * dpr)); c.height = Math.max(1, Math.round(h * dpr));
  const x = c.getContext('2d');
  x.setTransform(dpr, 0, 0, dpr, 0, 0);
  return [c, x];
}

// ------------------------------------------------------------------ sky

/** Fractal noise in [-1,1]. */
export function fbm(x, seed = 0, oct = 4) {
  let a = 0, amp = 1, f = 1, n = 0;
  for (let i = 0; i < oct; i++) { a += noise1(x * f, seed + i * 13) * amp; n += amp; amp *= 0.5; f *= 2.03; }
  return a / n;
}

/** Sky gradient from y=0 to horizon, plus sun/moon, stars, aurora. Returns the sun position. */
export function sky(ctx, w, h, P, hy, R, opt = {}) {
  ctx.fillStyle = (() => {
    const g = ctx.createLinearGradient(0, 0, 0, hy);
    P.sky.forEach(([o, c]) => g.addColorStop(o, c));
    return g;
  })();
  ctx.fillRect(0, 0, w, hy + 2);
  const U = unit(w, h);
  const sunPos = P.sun ? {
    x: w * (opt.sunX != null ? opt.sunX : P.sun.x),
    y: P.mood === 'dusk' ? hy - Math.min(h * 0.07, hy * 0.18) : hy * (opt.sunY != null ? opt.sunY : P.sun.y / 0.6),
    r: Math.max(14, P.sun.r * 1000 * U),
  } : null;
  // broad horizon glow
  if (sunPos) {
    const gr = Math.max(w, hy) * (P.mood === 'day' ? 0.5 : 0.75);
    const g = ctx.createRadialGradient(sunPos.x, sunPos.y, 0, sunPos.x, sunPos.y, gr);
    g.addColorStop(0, rgba(P.sun.glow, P.mood === 'night' ? 0.18 : 0.45));
    g.addColorStop(0.3, rgba(P.sun.glow, P.mood === 'night' ? 0.05 : 0.16));
    g.addColorStop(1, rgba(P.sun.glow, 0));
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, hy + 2);
  }
  if (P.stars) stars(ctx, w, hy, R, P.stars, U);
  if (P.aurora && opt.aurora !== false) aurora(ctx, w, hy, R, U);
  if (sunPos) body(ctx, sunPos.x, sunPos.y, sunPos.r, P, R);
  return sunPos;
}

export function stars(ctx, w, hy, R, k, U) {
  const n = Math.round((w * hy) / 900 * k);
  // milky way band
  if (k > 0.6) {
    ctx.save();
    ctx.translate(w * 0.5, hy * 0.35); ctx.rotate(-0.5);
    const g = ctx.createLinearGradient(0, -hy * 0.18, 0, hy * 0.18);
    g.addColorStop(0, 'rgba(160,180,230,0)'); g.addColorStop(0.5, 'rgba(170,190,240,0.09)'); g.addColorStop(1, 'rgba(160,180,230,0)');
    ctx.fillStyle = g; ctx.fillRect(-w, -hy * 0.18, w * 2, hy * 0.36);
    for (let i = 0; i < n * 0.6; i++) {
      const x = (R() - 0.5) * w * 2, y = (R() + R() + R() - 1.5) * hy * 0.12;
      ctx.fillStyle = `rgba(220,228,255,${0.15 + R() * 0.35})`;
      ctx.fillRect(x, y, 1, 1);
    }
    ctx.restore();
  }
  for (let i = 0; i < n; i++) {
    const x = R() * w, y = Math.pow(R(), 1.3) * hy * 0.95;
    const b = R(), s = b > 0.985 ? 2.4 : b > 0.9 ? 1.6 : 1;
    const a = (0.25 + R() * 0.75) * (1 - y / hy * 0.6) * k;
    ctx.fillStyle = b > 0.96 ? `rgba(255,236,210,${a})` : `rgba(225,235,255,${a})`;
    if (s > 2) { ctx.globalAlpha = a * 0.25; circle(ctx, x, y, s * 2.2); ctx.fill(); ctx.globalAlpha = 1; }
    circle(ctx, x, y, s * 0.6); ctx.fill();
  }
}

/** Static aurora curtains (column sprites). */
export function aurora(ctx, w, hy, R, U, alpha = 1, t = 0) {
  const col = sprite('aur', 64, (x, s) => {
    const g = x.createLinearGradient(0, 0, 0, s);
    g.addColorStop(0, 'rgba(170,90,220,0)'); g.addColorStop(0.35, 'rgba(120,120,230,0.18)');
    g.addColorStop(0.75, 'rgba(70,240,180,0.55)'); g.addColorStop(0.92, 'rgba(160,255,210,0.85)'); g.addColorStop(1, 'rgba(120,255,200,0)');
    x.fillStyle = g; x.fillRect(0, 0, s, s);
    x.globalCompositeOperation = 'destination-in';
    const hg = x.createLinearGradient(0, 0, s, 0);
    hg.addColorStop(0, 'rgba(0,0,0,0)'); hg.addColorStop(0.5, 'rgba(0,0,0,1)'); hg.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = hg; x.fillRect(0, 0, s, s);
  });
  if (!col) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const seed = Math.floor(R() * 1000);
  for (let band = 0; band < 2; band++) {
    const base = hy * (0.32 + band * 0.2), len = hy * (0.32 - band * 0.08);
    const step = Math.max(2, w / 260);
    for (let x = -step; x < w + step; x += step) {
      const u = x / w;
      const yy = base + fbm(u * 2.2 + band * 3 + t * 0.03, seed + band, 3) * hy * 0.16 + Math.sin(u * 9 + t * 0.4 + band) * hy * 0.02;
      const inten = clamp(0.5 + fbm(u * 5 + t * 0.08, seed + 7 + band, 3) * 0.9) * (band ? 0.55 : 0.85);
      ctx.globalAlpha = inten * alpha * 0.3;
      ctx.drawImage(col, x - step * 1.5, yy - len, step * 4, len);
    }
  }
  ctx.restore();
}

/** Aurora pre-rendered into its own canvas (for animation in drawAnim). */
export function auroraLayer(ctx, w, hy, seed, U) {
  const [c, x] = offscreen(ctx, w, hy);
  if (!c) return null;
  aurora(x, w, hy, rng(seed), U, 1, 0);
  return c;
}

/** Sun / moon / eclipse / cracked sun. */
export function body(ctx, x, y, r, P, R) {
  const k = P.sun.kind;
  ctx.save();
  if (k === 'sun') {
    const hg = ctx.createRadialGradient(x, y, r * 0.8, x, y, r * 6);
    hg.addColorStop(0, rgba(P.sun.glow, 0.55)); hg.addColorStop(0.25, rgba(P.sun.glow, 0.18)); hg.addColorStop(1, rgba(P.sun.glow, 0));
    ctx.fillStyle = hg; ctx.fillRect(x - r * 6, y - r * 6, r * 12, r * 12);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.7, P.sun.core); g.addColorStop(1, rgba(P.sun.glow, 0.9));
    circle(ctx, x, y, r); ctx.fillStyle = g; ctx.fill();
  } else if (k === 'moon') {
    const hg = ctx.createRadialGradient(x, y, r * 0.8, x, y, r * 7);
    hg.addColorStop(0, rgba(P.sun.glow, 0.45)); hg.addColorStop(0.3, rgba(P.sun.glow, 0.12)); hg.addColorStop(1, rgba(P.sun.glow, 0));
    ctx.fillStyle = hg; ctx.fillRect(x - r * 7, y - r * 7, r * 14, r * 14);
    const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 0, x, y, r);
    g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#c8d2e8');
    circle(ctx, x, y, r); ctx.fillStyle = g; ctx.fill();
    ctx.globalAlpha = 0.16; ctx.fillStyle = '#6a7898';
    for (let i = 0; i < 7; i++) { circle(ctx, x + (R() - 0.5) * r * 1.2, y + (R() - 0.5) * r * 1.2, r * (0.1 + R() * 0.2)); ctx.fill(); }
  } else if (k === 'eclipse') {
    // blood eclipse with corona
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 40; i++) {
      const a = R() * TAU, l = r * (1.2 + R() * 1.6);
      ctx.strokeStyle = rgba('#ff4a20', 0.08 + R() * 0.12); ctx.lineWidth = 1 + R() * 3;
      ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); ctx.stroke();
    }
    const g = ctx.createRadialGradient(x, y, r * 0.9, x, y, r * 3);
    g.addColorStop(0, 'rgba(255,90,40,0.8)'); g.addColorStop(0.3, 'rgba(200,30,40,0.25)'); g.addColorStop(1, 'rgba(120,0,40,0)');
    ctx.fillStyle = g; ctx.fillRect(x - r * 3, y - r * 3, r * 6, r * 6);
    ctx.globalCompositeOperation = 'source-over';
    circle(ctx, x, y, r * 0.96); ctx.fillStyle = '#1a0408'; ctx.fill();
    ctx.lineWidth = r * 0.08; ctx.strokeStyle = 'rgba(255,140,90,0.9)'; ctx.stroke();
  } else if (k === 'cracked') {
    const hg = ctx.createRadialGradient(x, y, r * 0.8, x, y, r * 6);
    hg.addColorStop(0, 'rgba(255,110,30,0.7)'); hg.addColorStop(0.3, 'rgba(255,70,10,0.22)'); hg.addColorStop(1, 'rgba(255,50,0,0)');
    ctx.fillStyle = hg; ctx.fillRect(x - r * 6, y - r * 6, r * 12, r * 12);
    const g = ctx.createRadialGradient(x - r * 0.2, y - r * 0.2, 0, x, y, r);
    g.addColorStop(0, '#fff0b0'); g.addColorStop(0.6, '#ff9a30'); g.addColorStop(1, '#d83a08');
    circle(ctx, x, y, r); ctx.fillStyle = g; ctx.fill();
    // dark cracks
    ctx.save(); circle(ctx, x, y, r); ctx.clip();
    ctx.strokeStyle = '#3a0804'; ctx.lineCap = 'round';
    for (let c = 0; c < 4; c++) {
      let a = c * 1.6 + R(), px = x + (R() - 0.5) * r * 0.3, py = y + (R() - 0.5) * r * 0.3;
      ctx.lineWidth = r * 0.07; ctx.beginPath(); ctx.moveTo(px, py);
      for (let s = 0; s < 7; s++) {
        a += (R() - 0.5) * 1.2; px += Math.cos(a) * r * 0.22; py += Math.sin(a) * r * 0.22; ctx.lineTo(px, py);
        if (R() < 0.3) { ctx.stroke(); ctx.lineWidth *= 0.7; ctx.beginPath(); ctx.moveTo(px, py); }
      }
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
}

/**
 * Painterly cloud bank. c: { x, y, w, h, n, flat } in px. Light direction from (sx, sy).
 */
export function cloud(ctx, c, P, R, sx, sy, d = 0) {
  const n = c.n || 18;
  const shadeC = tone(P.cloudShade, { amb: [1, 1, 1], lightRGB: P.lightRGB, lightAmt: 0, hazeRGB: P.hazeRGB }, d * 0.6);
  const lit = mix(P.cloudLit, P.haze, d * 0.5), rim = P.cloudRim;
  const puffs = [];
  for (let i = 0; i < n; i++) {
    const u = (i / (n - 1)) - 0.5;
    const hump = 1 - Math.pow(Math.abs(u) * 2, 1.6);
    const rr = c.h * (0.25 + R() * 0.3) * (0.5 + hump * 0.6);
    const px = c.x + u * c.w + (R() - 0.5) * c.w * 0.08;
    let py = c.y - hump * c.h * 0.45 + (R() - 0.3) * c.h * 0.25;
    if (c.flat) py = Math.min(py, c.y + c.h * 0.22 - rr * 0.8);
    puffs.push([px, py, rr]);
  }
  ctx.save();
  const A = c.alpha != null ? c.alpha : 0.95;
  const ang = Math.atan2(sy - c.y, sx - c.x);
  const dx = Math.cos(ang), dy = Math.sin(ang);
  const mid = mix(lit, shadeC, 0.5);
  // feathered halo
  const soft = puff(mix(lit, shadeC, 0.35));
  if (soft) { ctx.globalAlpha = A * 0.7; for (const [x, y, r] of puffs) ctx.drawImage(soft, x - r * 1.8, y - r * 1.6, r * 3.6, r * 3.2); }
  if (c.soft) {
    // soft overcast: only feathered sprites, dark body then lit side
    const sb = puff(shadeC), sl = puff(lit);
    if (sb && sl) {
      for (const [x, y, r] of puffs) { ctx.globalAlpha = A; ctx.drawImage(sb, x - r * 2, y - r * 1.6, r * 4, r * 3.2); }
      for (const [x, y, r] of puffs) { ctx.globalAlpha = A * 0.6; ctx.drawImage(sl, x + dx * r * 0.5 - r * 1.3, y + dy * r * 0.5 - r * 1, r * 2.6, r * 2); }
    }
    ctx.restore();
    return;
  }
  // offset-silhouette shading: shade body, then mid and lit shifted toward the light
  ctx.globalAlpha = A * 0.85; ctx.fillStyle = shadeC;
  for (const [x, y, r] of puffs) { ellipse(ctx, x, y, r * 1.02, r * 0.92); ctx.fill(); }
  ctx.globalAlpha = A * 0.9; ctx.fillStyle = mid;
  for (const [x, y, r] of puffs) { ellipse(ctx, x + dx * r * 0.1, y + dy * r * 0.1, r * 0.98, r * 0.88); ctx.fill(); }
  ctx.globalAlpha = A * 0.95; ctx.fillStyle = lit;
  for (const [x, y, r] of puffs) { ellipse(ctx, x + dx * r * 0.24, y + dy * r * 0.24, r * 0.84, r * 0.74); ctx.fill(); }
  // soften the silhouette edge
  const sm = puff(mid);
  if (sm) { ctx.globalAlpha = A * 0.35; for (const [x, y, r] of puffs) ctx.drawImage(sm, x - r * 1.3, y - r * 1.2, r * 2.6, r * 2.4); }
  // soft rim glow on the lit edge
  const rg = puff(rim);
  if (rg) { ctx.globalAlpha = A * 0.35; for (const [x, y, r] of puffs) ctx.drawImage(rg, x + dx * r * 0.5 - r * 0.8, y + dy * r * 0.5 - r * 0.7, r * 1.6, r * 1.4); }
  ctx.restore();
}

/** Long thin stratus streaks (dusk and ragnarok skies). */
export function streaks(ctx, w, y0, y1, P, R, n, colA, colB) {
  ctx.save();
  for (let i = 0; i < n; i++) {
    const y = lerp(y0, y1, R()), x = R() * w, len = w * (0.15 + R() * 0.4), th = (y1 - y0) * (0.01 + R() * 0.03);
    const g = ctx.createLinearGradient(x - len / 2, 0, x + len / 2, 0);
    const c = R() < 0.5 ? colA : colB, a = 0.18 + R() * 0.35;
    g.addColorStop(0, rgba(c, 0)); g.addColorStop(0.3, rgba(c, a)); g.addColorStop(0.7, rgba(c, a)); g.addColorStop(1, rgba(c, 0));
    ctx.fillStyle = g; ellipse(ctx, x, y, len / 2, th); ctx.fill();
  }
  ctx.restore();
}

/** Standard sky cloudscape for a mood (cumulus by day, heavy decks in storm, streaks at dusk). */
export function cloudscape(ctx, w, hy, P, R, sun, U, opt = {}) {
  const sx = sun ? sun.x : w * 0.5, sy = sun ? sun.y : -hy;
  const m = P.mood;
  if (m === 'dusk' || m === 'ragnarok' || m === 'boss') streaks(ctx, w, hy * 0.25, hy * 0.97, P, R, Math.round(26 * w / 1000 + 10), P.cloudLit, P.cloudRim);
  const big = m === 'storm' ? 1.6 : m === 'night' ? 0.8 : 1;
  const warm = m === 'dusk' || m === 'boss' || m === 'ragnarok';
  const count = Math.round((m === 'storm' ? 9 : warm ? 4 : 5) * Math.max(1, w / (hy * 1.9) * 0.75) * (opt.count || 1));
  for (let i = 0; i < count; i++) {
    // prefer the sides and the top: avoid the centre column
    let u = R();
    if (!opt.centre) u = u < 0.5 ? u * 0.75 : 1 - (1 - u) * 0.75;
    const depth = R();
    const y = lerp(hy * 0.12, hy * 0.82, depth);
    const cw = (w * 0.06 + 220 * U) * (1.45 - depth) * big * (0.6 + R() * 0.6) * (warm ? 0.8 : 1);
    // keep the sun or moon clear
    if (sun && m !== 'storm' && Math.abs(u * w - sx) < cw * 0.6 && Math.abs(y - sy) < cw * 0.45) u = (u * w > sx ? sx + cw * 0.75 : sx - cw * 0.75) / w;
    cloud(ctx, { x: u * w, y, w: cw, h: cw * (m === 'storm' ? 0.28 : 0.34), n: 14 + Math.floor(R() * 10), flat: m !== 'storm', alpha: warm ? 0.85 : 0.95 }, P, R, sx, sy, depth * 0.7);
  }
  if (m === 'storm' || m === 'boss' || m === 'ragnarok') {
    // heavy overcast at the top
    const g = ctx.createLinearGradient(0, 0, 0, hy * 0.45);
    g.addColorStop(0, rgba(P.cloudShade, 0.9)); g.addColorStop(1, rgba(P.cloudShade, 0));
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, hy * 0.45);
    const nOver = Math.max(3, Math.round(w / (hy * 0.9)));
    for (let i = 0; i < nOver; i++) cloud(ctx, { x: (i + R() * 0.6) / nOver * w, y: hy * (0.02 + R() * 0.1), w: w * (0.28 + R() * 0.15), h: hy * 0.2, n: 8, flat: false, alpha: 0.85, soft: true }, P, R, sx, sy, 0.1);
  }
}

/** Light shafts from a point (god rays), soft. */
export function rays(ctx, x, y, len, color, alpha, R, n = 9, spread = 1.2, dir = Math.PI / 2) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const a = dir + (R() - 0.5) * spread, wdt = 0.015 + R() * 0.04;
    const g = ctx.createRadialGradient(x, y, 0, x, y, len);
    const al = alpha * (0.3 + R() * 0.5);
    g.addColorStop(0, rgba(color, 0)); g.addColorStop(0.08, rgba(color, al)); g.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a - wdt) * len, y + Math.sin(a - wdt) * len);
    ctx.lineTo(x + Math.cos(a + wdt) * len, y + Math.sin(a + wdt) * len);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

// ------------------------------------------------------------------ land

/** Ridge line points from x=-pad..w+pad. */
export function ridgePts(w, base, amp, scale, seed, oct = 5, step = 0, sharp = 0) {
  step = step || Math.max(3, w / 320);
  const pts = [];
  for (let x = -step * 2; x <= w + step * 2; x += step) {
    let n = fbm(x / scale, seed, oct);
    if (sharp) n = lerp(n, 1 - Math.abs(n) * 2, sharp);
    pts.push([x, base - n * amp]);
  }
  return pts;
}
export function fillRidge(ctx, pts, bottom, fill) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], bottom);
  for (const p of pts) ctx.lineTo(p[0], p[1]);
  ctx.lineTo(pts[pts.length - 1][0], bottom);
  ctx.closePath();
  ctx.fillStyle = fill; ctx.fill();
}
/** y of a ridge at x (linear interpolation). */
export function ridgeY(pts, x) {
  const s = pts[1][0] - pts[0][0];
  const i = clamp(Math.floor((x - pts[0][0]) / s), 0, pts.length - 2);
  const f = (x - pts[i][0]) / s;
  return lerp(pts[i][1], pts[i + 1][1], clamp(f));
}

/**
 * Painted mountain range: base fill, brushed gullies following the fall line (lit and shadow sides),
 * snow above a ragged snow line, haze toward the foot. Returns the ridge points.
 */
export function mountains(ctx, w, h, base, amp, scale, seed, P, R, o = {}) {
  const pts = ridgePts(w, base, amp, scale, seed, 6, 0, o.sharp != null ? o.sharp : 0.55);
  const d = o.d != null ? o.d : 0.6, rock = o.rock || '#6e7a8c';
  const sunLeft = o.sunLeft != null ? o.sunLeft : true;
  const bottom = o.bottom || h;
  fillRidge(ctx, pts, bottom, tone(rock, P, d));
  ctx.save();
  ctx.beginPath(); ctx.moveTo(pts[0][0], bottom); pts.forEach((p) => ctx.lineTo(p[0], p[1])); ctx.lineTo(pts[pts.length - 1][0], bottom); ctx.closePath(); ctx.clip();
  const lit = tone(shade(rock, 0.25), P, d * 0.9, 0.9), dark = tone(shade(rock, -0.35), P, d * 0.85);
  const snow = tone('#f4f6fa', P, d * 0.7, 0.9), snowS = tone('#b8c4d8', P, d * 0.75);
  const snowLine = base - amp * (o.snow != null ? o.snow : 0.25);
  ctx.lineCap = 'round';
  const step = pts[1][0] - pts[0][0];
  for (let i = 1; i < pts.length - 1; i++) {
    const [x, y] = pts[i];
    const slope = (pts[i + 1][1] - pts[i - 1][1]) / (2 * step); // >0: descending to the right
    const facesSun = sunLeft ? slope > 0 : slope < 0;
    const k = clamp(Math.abs(slope) * 1.5);
    // gully strokes running down the fall line
    const n = 4;
    for (let j = 0; j < n; j++) {
      const len = (base + amp * 0.2 - y) * (0.08 + R() * 0.3);
      const ang = Math.PI / 2 + (slope > 0 ? 1 : -1) * (0.2 + R() * 0.5);
      const x0 = x + (R() - 0.5) * step * 2, y0 = y + R() * amp * 0.05;
      const top = y0 < snowLine;
      ctx.strokeStyle = top ? (facesSun ? snow : snowS) : (facesSun ? lit : dark);
      ctx.globalAlpha = (0.12 + k * 0.3) * (top ? 0.8 : 0.4);
      ctx.lineWidth = Math.max(0.8, step * (0.4 + R() * 0.8));
      ctx.beginPath(); ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(x0 + Math.cos(ang) * len * 0.5 + (R() - 0.5) * step * 3, y0 + Math.sin(ang) * len * 0.5, x0 + Math.cos(ang) * len, y0 + Math.sin(ang) * len);
      ctx.stroke();
    }
  }
  // snow fields: ragged band under the crest
  ctx.globalAlpha = 0.85;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x, y] = pts[i];
    if (y >= snowLine) continue;
    const slope = (pts[i + 1][1] - y) / step;
    const facesSun = sunLeft ? slope > 0 : slope < 0;
    ctx.fillStyle = facesSun ? snow : snowS;
    const depth = (snowLine - y) * (0.5 + 0.5 * noise1(x * 0.08, seed + 3)) + amp * 0.02;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(pts[i + 1][0], pts[i + 1][1]);
    ctx.lineTo(pts[i + 1][0] + (R() - 0.5) * step, y + depth * (0.6 + R() * 0.5)); ctx.lineTo(x, y + depth); ctx.closePath(); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // haze toward the foot
  const hz = ctx.createLinearGradient(0, base - amp * 0.4, 0, bottom);
  hz.addColorStop(0, rgba(P.fog, 0)); hz.addColorStop(1, rgba(P.fog, o.haze != null ? o.haze : 0.6));
  ctx.fillStyle = hz; ctx.fillRect(0, base - amp, w, bottom - base + amp);
  ctx.restore();
  return pts;
}

/** Horizontal mist band. */
export function mist(ctx, w, y, hgt, color, alpha) {
  const g = ctx.createLinearGradient(0, y - hgt, 0, y + hgt);
  g.addColorStop(0, rgba(color, 0)); g.addColorStop(0.5, rgba(color, alpha)); g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g; ctx.fillRect(0, y - hgt, w, hgt * 2);
}

/** Many short directional strokes for painterly texture inside the current clip. */
export function strokes(ctx, x, y, wd, ht, R, colors, n, len, ang = 0, lw = 1, jitter = 0.4, alpha = 0.5) {
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineWidth = lw;
  const per = Math.ceil(n / colors.length);
  for (const c of colors) {
    ctx.strokeStyle = c; ctx.globalAlpha = alpha;
    ctx.beginPath();
    for (let i = 0; i < per; i++) {
      const px = x + R() * wd, py = y + R() * ht, a = ang + (R() - 0.5) * jitter, l = len * (0.5 + R());
      ctx.moveTo(px, py); ctx.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l);
    }
    ctx.stroke();
  }
  ctx.restore();
}

/** Conifer silhouette (spruce/pine). */
export function pine(ctx, x, y, hgt, fill, R, lit) {
  const wd = hgt * 0.36, tiers = 5 + Math.floor(R() * 3);
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(x, y - hgt);
  for (let i = 1; i <= tiers; i++) {
    const t = i / tiers, yy = y - hgt + t * hgt * 0.92, ww = wd * t * (0.75 + R() * 0.35);
    ctx.lineTo(x + ww, yy + hgt * 0.02); ctx.lineTo(x + ww * 0.45, yy - hgt * 0.03);
  }
  ctx.lineTo(x + wd * 0.1, y); ctx.lineTo(x - wd * 0.1, y);
  for (let i = tiers; i >= 1; i--) {
    const t = i / tiers, yy = y - hgt + t * hgt * 0.92, ww = wd * t * (0.75 + R() * 0.35);
    ctx.lineTo(x - ww * 0.45, yy - hgt * 0.03); ctx.lineTo(x - ww, yy + hgt * 0.02);
  }
  ctx.closePath(); ctx.fill();
  if (lit) {
    // light catching the tips of the tiers on the lit side
    ctx.fillStyle = lit; ctx.globalAlpha = 0.3;
    ctx.beginPath();
    for (let i = 1; i <= tiers; i++) {
      const t = i / tiers, yy = y - hgt + t * hgt * 0.92, ww = wd * t * 0.8;
      ctx.moveTo(x - ww * 0.35, yy - hgt * 0.03); ctx.lineTo(x - ww * 0.95, yy + hgt * 0.012); ctx.lineTo(x - ww * 0.5, yy + hgt * 0.004); ctx.closePath();
    }
    ctx.fill(); ctx.globalAlpha = 1;
  }
}

/** Birch tree with white trunk, dark lenticels and a loose leaf crown. */
export function birch(ctx, x, y, hgt, P, R, d = 0, lean = 0) {
  const tw = hgt * 0.035;
  const bark = tone('#e8e4d8', P, d, 0.4), mark = tone('#2a2622', P, d);
  ctx.save();
  ctx.lineCap = 'round';
  // trunk
  ctx.beginPath(); ctx.moveTo(x - tw, y); ctx.quadraticCurveTo(x + lean * hgt * 0.3, y - hgt * 0.5, x + lean * hgt * 0.5 - tw * 0.3, y - hgt * 0.95);
  ctx.lineTo(x + lean * hgt * 0.5 + tw * 0.3, y - hgt * 0.95); ctx.quadraticCurveTo(x + lean * hgt * 0.3 + tw * 1.4, y - hgt * 0.5, x + tw, y); ctx.closePath();
  ctx.fillStyle = bark; ctx.fill();
  ctx.fillStyle = mark;
  for (let i = 0; i < 14; i++) {
    const t = R() * 0.9, yy = y - hgt * t, xx = x + lean * hgt * 0.5 * t * t + (R() - 0.5) * tw;
    ctx.fillRect(xx - tw * 0.8, yy, tw * (0.6 + R()), Math.max(1, hgt * 0.006));
  }
  // fine drooping branches
  ctx.strokeStyle = rgba(mark, 0.8); ctx.lineWidth = Math.max(0.5, tw * 0.18);
  ctx.beginPath();
  for (let i = 0; i < 12; i++) {
    const t = 0.45 + R() * 0.45, yy = y - hgt * t, xx = x + lean * hgt * 0.5 * t * t, s = R() < 0.5 ? -1 : 1, l = hgt * (0.04 + R() * 0.07);
    ctx.moveTo(xx, yy); ctx.quadraticCurveTo(xx + s * l * 0.6, yy - l * 0.35, xx + s * l, yy + l * 0.15);
  }
  ctx.stroke();
  // leaves: clusters of small dabs, darker inside, light on the sun side
  const leafs = P.mood === 'ragnarok' ? ['#3a1606', '#6a2a0a', '#a04010'] : ['#3e5a1c', '#6f8f2e', '#9cb84a', '#c4d46a'];
  const nc = 10 + Math.floor(hgt / 60), per = Math.min(220, Math.round(18 + hgt * 0.35)), ls = Math.max(1.2, hgt * 0.0075);
  for (let i = 0; i < nc; i++) {
    const cx = x + lean * hgt * 0.4 + (R() - 0.5) * hgt * 0.5, cy = y - hgt * (0.5 + R() * 0.48), cr = hgt * (0.06 + R() * 0.07);
    for (let j = 0; j < per; j++) {
      const a = R() * TAU, rr = cr * Math.sqrt(R());
      const up = -Math.sin(a) * rr / cr; // 1 at the top of the cluster
      const k = clamp(0.35 + up * 0.45 + (R() - 0.5) * 0.5, 0, 0.999);
      ctx.fillStyle = tone(leafs[Math.floor(k * leafs.length)], P, d, k > 0.6 ? 0.6 : 0);
      ellipse(ctx, cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.85 + rr * 0.15, ls, ls * 0.6, R() * 3); ctx.fill();
    }
  }
  ctx.restore();
}

// ------------------------------------------------------------------ water

/** Sun glitter column on water (static). */
export function glitter(ctx, x, y0, y1, wd, color, R, n, alpha = 0.7) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = color;
  for (let i = 0; i < n; i++) {
    const t = Math.pow(R(), 1.4), y = lerp(y0, y1, t);
    const spread = wd * (0.2 + t * 1.2), xx = x + (R() + R() - 1) * spread;
    const lw = (2 + t * 14) * (0.5 + R()), lh = 0.6 + t * 1.8;
    ctx.globalAlpha = alpha * (0.3 + R() * 0.7) * (1 - Math.abs(xx - x) / (spread * 1.1));
    ctx.fillRect(xx - lw / 2, y, lw, lh);
  }
  ctx.restore();
}

// ------------------------------------------------------------------ creatures

/** Bird silhouette, wings flap in [-1,1]. kind: 'gull' | 'crow' | 'raven'. */
export function bird(ctx, x, y, s, flap, kind = 'crow', dir = 1, col) {
  const up = flap * s * 0.7;
  ctx.save();
  ctx.translate(x, y); ctx.scale(dir, 1);
  const body = col || (kind === 'gull' ? '#f2f2ee' : '#120e14');
  ctx.fillStyle = body;
  ctx.beginPath();
  // wings
  ctx.moveTo(-s * 0.15, 0);
  ctx.quadraticCurveTo(-s * 0.5, -up - s * 0.15, -s * 1.05, -up * 0.6 + s * (kind === 'gull' ? 0.05 : 0.12));
  ctx.quadraticCurveTo(-s * 0.55, -up * 0.3 + s * 0.08, -s * 0.05, s * 0.12);
  ctx.quadraticCurveTo(s * 0.55, -up * 0.3 + s * 0.08, s * 1.05, -up * 0.6 + s * (kind === 'gull' ? 0.05 : 0.12));
  ctx.quadraticCurveTo(s * 0.5, -up - s * 0.15, s * 0.15, 0);
  ctx.closePath(); ctx.fill();
  // body, head, tail
  ellipse(ctx, s * 0.08, s * 0.06, s * 0.32, s * 0.1, -0.05); ctx.fill();
  circle(ctx, s * 0.38, s * 0.02, s * 0.085); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-s * 0.2, s * 0.05); ctx.lineTo(-s * 0.48, s * 0.0); ctx.lineTo(-s * 0.46, s * 0.16); ctx.closePath(); ctx.fill();
  if (kind === 'gull') {
    ctx.fillStyle = '#2a2a2e';
    ctx.beginPath(); ctx.moveTo(-s * 1.05, -up * 0.6 + s * 0.05); ctx.lineTo(-s * 0.85, -up * 0.66 + s * 0.02); ctx.lineTo(-s * 0.88, -up * 0.6 + s * 0.1); ctx.fill();
    ctx.beginPath(); ctx.moveTo(s * 1.05, -up * 0.6 + s * 0.05); ctx.lineTo(s * 0.85, -up * 0.66 + s * 0.02); ctx.lineTo(s * 0.88, -up * 0.6 + s * 0.1); ctx.fill();
    ctx.fillStyle = '#e8a030'; ctx.fillRect(s * 0.45, s * 0.0, s * 0.1, s * 0.035);
  } else {
    ctx.beginPath(); ctx.moveTo(s * 0.45, -s * 0.01); ctx.lineTo(s * 0.6, s * 0.03); ctx.lineTo(s * 0.45, s * 0.06); ctx.fill();
  }
  ctx.restore();
}

/** Circling crows (boss mood). */
export function crows(ctx, w, h, t, U, seed, n, cx, cy, rad, col = '#0c080e') {
  for (let i = 0; i < n; i++) {
    const r = rad * (0.55 + ((i * 0.37 + seed) % 1) * 0.7);
    const sp = 0.25 + ((i * 0.61) % 1) * 0.2;
    const a = t * sp + i * 2.39;
    const x = cx + Math.cos(a) * r * 1.6, y = cy + Math.sin(a) * r * 0.45 + Math.sin(t * 0.7 + i) * rad * 0.08;
    const s = U * (11 + (i % 3) * 4) * (0.8 + Math.sin(a) * 0.25);
    bird(ctx, x, y, s, Math.sin(t * 9 + i * 1.7), 'crow', Math.sin(a) > 0 ? -1 : 1, col);
  }
}

// ------------------------------------------------------------------ fire & smoke

/** Rising smoke plume. */
export function smoke(ctx, x, y, t, s, color, n = 10, wind = 0.35, alpha = 0.7, speed = 0.08, seed = 0) {
  const img = puff(color);
  if (!img) return;
  const H = s * 9;
  for (let i = 0; i < n; i++) {
    const age = ((t * speed + i / n + seed * 0.13) % 1 + 1) % 1;
    const yy = y - age * H;
    const xx = x + wind * age * age * H + Math.sin(age * 6 + i * 1.3 + t * 0.6) * s * 0.4 * age;
    const r = s * (0.5 + age * 3.2);
    ctx.globalAlpha = alpha * (1 - age) * clamp(age * 6);
    ctx.drawImage(img, xx - r, yy - r, r * 2, r * 2);
  }
  ctx.globalAlpha = 1;
}

/** Flames of a fire at (x, y) of size s (flame height ~ 2.2 s). */
export function flames(ctx, x, y, s, t, seed = 0, intensity = 1) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = glowDot('#ff8a2a');
  if (g) { const r = s * 3.4 * (0.92 + 0.08 * Math.sin(t * 13 + seed)); ctx.globalAlpha = 0.35 * intensity; ctx.drawImage(g, x - r, y - r * 0.8, r * 2, r * 2); }
  ctx.globalAlpha = 1;
  const layers = [['#c22a08', 1, 0.75], ['#ff6a12', 0.8, 0.8], ['#ffb43a', 0.55, 0.85], ['#fff0b0', 0.3, 0.9]];
  for (const [c, k, a] of layers) {
    ctx.fillStyle = rgba(c, a * intensity);
    for (let j = 0; j < 4; j++) {
      const ph = seed * 3.1 + j * 1.7;
      const fx = x + (j - 1.5) * s * 0.38 * k;
      const fh = s * 2.2 * k * (0.65 + 0.35 * noise1(t * 5 + ph, seed + j)) * (j === 1 || j === 2 ? 1.15 : 0.8);
      const fw = s * 0.42 * k;
      const sway = noise1(t * 3.3 + ph * 2, seed) * s * 0.35;
      ctx.beginPath();
      ctx.moveTo(fx - fw, y);
      ctx.bezierCurveTo(fx - fw, y - fh * 0.45, fx + sway - fw * 0.3, y - fh * 0.7, fx + sway, y - fh);
      ctx.bezierCurveTo(fx + sway + fw * 0.3, y - fh * 0.7, fx + fw, y - fh * 0.45, fx + fw, y);
      ctx.closePath(); ctx.fill();
    }
  }
  ctx.restore();
}

/** Rising sparks from a point. */
export function sparks(ctx, x, y, s, t, n, seed = 0, color = '#ffc060', H = 6) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = color;
  for (let i = 0; i < n; i++) {
    const sp = 0.35 + ((i * 0.618 + seed) % 1) * 0.5;
    const age = ((t * sp + i * 0.137 + seed * 0.3) % 1 + 1) % 1;
    const xx = x + Math.sin(age * 7 + i * 2.1 + t) * s * 0.6 * age + ((i * 0.31) % 1 - 0.5) * s * 0.8;
    const yy = y - age * s * H;
    ctx.globalAlpha = (1 - age) * (0.6 + 0.4 * Math.sin(t * 20 + i));
    const r = Math.max(0.6, s * 0.05 * (1 - age * 0.5));
    ctx.fillRect(xx - r, yy - r, r * 2, r * 2);
  }
  ctx.restore();
}

/** Warm light pool on the ground around a fire (static or flickering). */
export function lightPool(ctx, x, y, r, color, alpha, flat = 0.35) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(x, y); ctx.scale(1, flat);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
  g.addColorStop(0, rgba(color, alpha)); g.addColorStop(0.4, rgba(color, alpha * 0.4)); g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g; ctx.fillRect(-r, -r, r * 2, r * 2);
  ctx.restore();
}

// ------------------------------------------------------------------ figures

/**
 * Viking figure silhouette standing on (x, y), height hgt. opt: { phase (walk), shield, spear, banner, axe,
 * dir, col, rim (rim light colour), wade (0..1 fraction hidden), sit, cloak }.
 */
export function figure(ctx, x, y, hgt, opt = {}) {
  if (opt.rim) {
    // rim light: the silhouette in the light colour, nudged toward the light, under the dark one
    const off = Math.max(0.8, hgt * 0.018) * (opt.rimSide || -1);
    figure(ctx, x + off, y - Math.abs(off) * 0.5, hgt, { ...opt, rim: null, col: opt.rim, shield: opt.shield ? opt.rim : null });
    opt = { ...opt, rim: null, shieldRim: true };
  }
  const s = hgt / 100, dir = opt.dir || 1, ph = opt.phase || 0;
  const col = opt.col || '#16121a';
  ctx.save();
  ctx.translate(x, y); ctx.scale(dir * s, s);
  ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const sw = Math.sin(ph) * 14, bob = Math.abs(Math.cos(ph)) * 1.6;
  ctx.translate(0, -bob);
  if (opt.sit) {
    // seated on a log/stool: thighs forward
    ctx.lineWidth = 9;
    ctx.beginPath(); ctx.moveTo(-2, -38); ctx.lineTo(14, -36); ctx.lineTo(16, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-4, -36); ctx.lineTo(10, -34); ctx.lineTo(10, 0); ctx.stroke();
    ctx.translate(0, 26);
  } else {
    ctx.lineWidth = 9;
    ctx.beginPath(); ctx.moveTo(-1, -46); ctx.lineTo(-2 + sw * 0.5, -22); ctx.lineTo(sw, 0); ctx.lineTo(sw + 6, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(1, -46); ctx.lineTo(2 - sw * 0.5, -22); ctx.lineTo(-sw, 0); ctx.lineTo(-sw + 6, 0); ctx.stroke();
  }
  // torso with tunic skirt
  ctx.beginPath();
  ctx.moveTo(-10, -78); ctx.quadraticCurveTo(-14, -60, -13, -40); ctx.lineTo(13, -40); ctx.quadraticCurveTo(14, -60, 10, -78);
  ctx.quadraticCurveTo(0, -83, -10, -78); ctx.closePath(); ctx.fill();
  // cloak
  if (opt.cloak !== false) {
    const fl = Math.sin(ph * 0.5 + 1) * 3 + (opt.wind || 0) * 8;
    ctx.beginPath(); ctx.moveTo(-9, -80); ctx.quadraticCurveTo(-20 - fl, -55, -18 - fl * 1.6, -34);
    ctx.lineTo(-6, -40); ctx.lineTo(-2, -78); ctx.closePath(); ctx.fill();
  }
  // head + helmet with nasal
  circle(ctx, 1, -88, 7.5); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-7.5, -89); ctx.quadraticCurveTo(-6, -101, 1, -103); ctx.quadraticCurveTo(8, -101, 9, -89); ctx.closePath(); ctx.fill();
  ctx.fillRect(7, -91, 2.5, 7);
  // beard
  ctx.beginPath(); ctx.moveTo(3, -85); ctx.quadraticCurveTo(10, -78, 6, -74); ctx.lineTo(1, -80); ctx.fill();
  // arms
  ctx.lineWidth = 7;
  const arm = opt.armUp ? -1 : 0;
  ctx.beginPath(); ctx.moveTo(8, -74); ctx.lineTo(14 + sw * 0.3, -58 + arm * 22); ctx.lineTo(18 + sw * 0.2, -46 + arm * 44); ctx.stroke();
  // spear / banner pole
  if (opt.spear || opt.banner) {
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(18, -8); ctx.lineTo(19, -140); ctx.stroke();
    if (opt.spear) { ctx.beginPath(); ctx.moveTo(19, -158); ctx.lineTo(22, -140); ctx.lineTo(16, -140); ctx.closePath(); ctx.fill(); }
  }
  if (opt.axe) {
    ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(14, -40); ctx.lineTo(30, -98); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(26, -100); ctx.quadraticCurveTo(40, -104, 40, -88); ctx.lineTo(29, -90); ctx.closePath(); ctx.fill();
  }
  // shield on the near arm
  if (opt.shield) {
    const sc = opt.shield;
    ctx.save();
    ctx.translate(-8, -58);
    ellipse(ctx, 0, 0, 7, 21); ctx.fillStyle = typeof sc === 'string' ? sc : col; ctx.fill();
    ctx.lineWidth = 1.6; ctx.strokeStyle = opt.rim || col; ctx.globalAlpha = 0.6; ctx.stroke(); ctx.globalAlpha = 1;
    ctx.restore();
  }
  ctx.restore();
}

/** Small round shield with boss and painted design (in px). */
export function shield(ctx, x, y, r, c1, c2, design, P, d = 0, rimLit = 0.5) {
  const a = tone(c1, P, d, rimLit), b = tone(c2, P, d, rimLit);
  ctx.save();
  circle(ctx, x, y, r); ctx.fillStyle = a; ctx.fill();
  ctx.save(); circle(ctx, x, y, r); ctx.clip();
  ctx.fillStyle = b;
  if (design === 'half') ctx.fillRect(x, y - r, r, r * 2);
  else if (design === 'quarter') { ctx.fillRect(x, y - r, r, r); ctx.fillRect(x - r, y, r, r); }
  else if (design === 'swirl') {
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, r, i * TAU / 4, i * TAU / 4 + TAU / 8); ctx.closePath(); ctx.fill(); }
  } else if (design === 'cross') { ctx.fillRect(x - r * 0.2, y - r, r * 0.4, r * 2); ctx.fillRect(x - r, y - r * 0.2, r * 2, r * 0.4); }
  else if (design === 'ring') { circle(ctx, x, y, r * 0.7); ctx.fill(); circle(ctx, x, y, r * 0.5); ctx.fillStyle = a; ctx.fill(); }
  // wood grain / shading
  const g = ctx.createRadialGradient(x - r * 0.4, y - r * 0.5, r * 0.1, x, y, r);
  g.addColorStop(0, 'rgba(255,255,255,0.12)'); g.addColorStop(1, 'rgba(0,0,0,0.35)');
  ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
  // rim
  circle(ctx, x, y, r); ctx.lineWidth = Math.max(0.8, r * 0.1); ctx.strokeStyle = tone('#4a3626', P, d); ctx.stroke();
  // boss
  const bc = tone('#8a8a8e', P, d, rimLit);
  circle(ctx, x, y, r * 0.24); ctx.fillStyle = bc; ctx.fill();
  if (r > 4) { circle(ctx, x - r * 0.07, y - r * 0.08, r * 0.08); ctx.fillStyle = rgba('#ffffff', 0.5 * (1 - d)); ctx.fill(); }
  ctx.restore();
}

// ------------------------------------------------------------------ longship

const SAIL_STRIPES = [['#b42a20', '#efe4cc'], ['#a8241c', '#e8dcc2'], ['#22436e', '#e8dcc2'], ['#b06a1a', '#efe4cc']];

/**
 * Longship in side view. x,y = centre on the waterline, L = length in px, dir = +1 bow to the right.
 * opt: { sail (0 furled, 1 set), stripes idx, shields, oars, oarPhase, d (haze), beached, rimLit, flag, mast }
 */
export function longship(ctx, x, y, L, P, R, opt = {}) {
  const d = opt.d || 0, k = L / 100, dir = opt.dir || 1;
  const wood = tone('#5a3a22', P, d, 0.3), dark = tone('#22160e', P, d), tar = tone('#1a120c', P, d), hi = tone('#a07a4e', P, d, 0.8);
  ctx.save();
  ctx.translate(x, y); ctx.scale(dir * k, k);
  const lw = 1 / k;
  const draft = opt.beached ? 7 : 2;
  // hull
  ctx.beginPath();
  ctx.moveTo(-47, -9);
  ctx.quadraticCurveTo(0, -4, 47, -9);
  ctx.quadraticCurveTo(52, -14, 55, -25); // stem
  ctx.quadraticCurveTo(52, -10, 44, draft * 0.6);
  ctx.quadraticCurveTo(0, draft * 1.6, -44, draft * 0.6);
  ctx.quadraticCurveTo(-52, -10, -55, -24); // stern
  ctx.quadraticCurveTo(-52, -14, -47, -9);
  ctx.closePath();
  const hg = ctx.createLinearGradient(0, -12, 0, draft);
  hg.addColorStop(0, hi); hg.addColorStop(0.3, wood); hg.addColorStop(1, dark);
  ctx.fillStyle = hg; ctx.fill();
  // strakes
  ctx.strokeStyle = tar; ctx.lineWidth = Math.max(lw * 0.8, 0.5);
  for (let i = 1; i <= 4; i++) {
    const f = i / 5;
    ctx.beginPath(); ctx.moveTo(-50 + f * 4, -16 + f * 15);
    ctx.quadraticCurveTo(0, -5 + f * (draft + 6), 50 - f * 4, -16 + f * 15); ctx.stroke();
  }
  // stem & stern posts
  ctx.lineWidth = Math.max(lw * 1.2, 2.2); ctx.strokeStyle = wood; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(47, -9); ctx.quadraticCurveTo(56, -18, 56, -30); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-47, -9); ctx.quadraticCurveTo(-56, -18, -55, -28); ctx.quadraticCurveTo(-54, -33, -50.5, -31); ctx.stroke();
  // dragon head
  if (opt.head) {
    ctx.save(); ctx.translate(56.3, -29.5); ctx.scale(-1, 1);
    dragonHead(ctx, 0, 0, 0.05, P, R, (opt.rimLit != null ? opt.rimLit : 0.5) * (1 - d), -0.25);
    ctx.restore();
  } else {
  ctx.fillStyle = wood;
  ctx.beginPath(); ctx.moveTo(55, -30); ctx.quadraticCurveTo(57, -36, 61, -37); ctx.lineTo(63.5, -35.5); ctx.lineTo(60, -34.5);
  ctx.quadraticCurveTo(58, -32, 57.5, -28); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(57, -36); ctx.lineTo(56, -40); ctx.lineTo(58.5, -37); ctx.fill();
  }
  if (opt.flag !== false && opt.vane) {
    ctx.fillStyle = tone('#c8a040', P, d, 0.6);
    ctx.beginPath(); ctx.moveTo(-55, -28); ctx.lineTo(-61, -29); ctx.lineTo(-60, -25); ctx.closePath(); ctx.fill();
  }
  // mast & sail
  const sail = opt.sail != null ? opt.sail : 1;
  if (opt.mast !== false) {
    ctx.strokeStyle = dark; ctx.lineWidth = Math.max(lw, 1.4);
    ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(0, -62); ctx.stroke();
    // stays
    ctx.lineWidth = Math.max(lw * 0.5, 0.4); ctx.globalAlpha = 0.8;
    ctx.beginPath(); ctx.moveTo(0, -62); ctx.lineTo(48, -10); ctx.moveTo(0, -62); ctx.lineTo(-48, -10); ctx.stroke();
    ctx.globalAlpha = 1;
    if (sail > 0.5) {
      const sc = SAIL_STRIPES[(opt.stripes || 0) % SAIL_STRIPES.length];
      const bel = (opt.belly != null ? opt.belly : 6);
      const top = -56, bot = -18, hw = 22;
      ctx.beginPath();
      ctx.moveTo(-hw, top); ctx.lineTo(hw, top);
      ctx.quadraticCurveTo(hw + bel, (top + bot) / 2, hw - 1, bot);
      ctx.quadraticCurveTo(0, bot + 3, -hw + 1, bot);
      ctx.quadraticCurveTo(-hw + bel * 0.4, (top + bot) / 2, -hw, top);
      ctx.closePath();
      ctx.save(); ctx.clip();
      const n = 9;
      for (let i = 0; i < n; i++) {
        ctx.fillStyle = tone(sc[i % 2], P, d, 0.5);
        ctx.fillRect(-hw - bel + (i * (hw * 2 + bel * 2)) / n, top, (hw * 2 + bel * 2) / n + 0.5, bot - top + 6);
      }
      const sg = ctx.createLinearGradient(-hw, 0, hw + bel, 0);
      sg.addColorStop(0, 'rgba(0,0,0,0.35)'); sg.addColorStop(0.6, 'rgba(255,255,255,0.08)'); sg.addColorStop(1, 'rgba(0,0,0,0.2)');
      ctx.fillStyle = sg; ctx.fillRect(-hw - 2, top, hw * 2 + bel + 4, bot - top + 6);
      ctx.restore();
      ctx.strokeStyle = dark; ctx.lineWidth = Math.max(lw * 1.1, 1.2);
      ctx.beginPath(); ctx.moveTo(-hw - 2, top); ctx.lineTo(hw + 2, top); ctx.stroke();
    } else {
      ctx.strokeStyle = tone('#c0a888', P, d); ctx.lineWidth = Math.max(lw * 2.5, 1.5);
      ctx.beginPath(); ctx.moveTo(-26, -50); ctx.lineTo(26, -50); ctx.stroke();
    }
  }
  // shields along the rail
  if (opt.shields !== false) {
    const cols = [['#b8322a', '#e8d8b0'], ['#e0c060', '#2a3a5a'], ['#2c4a7a', '#e8d8b0'], ['#2a6a3a', '#e0c060']];
    for (let sx = -38, i = 0; sx <= 38; sx += 5.4, i++) {
      const c = cols[(i + (opt.stripes || 0)) % cols.length];
      const sy = -9 + (sx * sx) / 47 / 47 * -2 + 1.2;
      shield(ctx, sx, sy, 2.7, c[0], c[1], i % 2 ? 'half' : 'quarter', P, d, 0.6);
    }
  }
  // oars
  if (opt.oars) {
    ctx.strokeStyle = tone('#8a6a44', P, d, 0.3); ctx.lineWidth = Math.max(lw * 0.7, 0.6);
    ctx.beginPath();
    const ph = opt.oarPhase || 0;
    for (let ox = -33, i = 0; ox <= 33; ox += 5.4, i++) {
      const a = Math.sin(ph) * 9, lift = Math.max(0, Math.cos(ph)) * 4;
      ctx.moveTo(ox + 2.7, -6.5); ctx.lineTo(ox + 2.7 - a, 7 - lift);
    }
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Carved and painted dragon head of a ship's stem, facing left. (x, y) = neck joint, s = scale
 * (the head is ~190 units long), rot = rotation.
 */
export function dragonHead(ctx, x, y, s, P, R, lit, rot) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s);
  const red = tone('#a4261a', P, 0, lit), redD = tone('#5a120c', P), gold = tone('#d8a440', P, 0, lit * 1.5), goldD = tone('#7a5418', P);
  const wood = tone('#6e4628', P, 0, lit), woodL = tone('#c0905a', P, 0, lit * 1.6), woodD = tone('#28160a', P), ink = tone('#140a04', P);
  const ivory = tone('#efe2c0', P, 0, lit);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';

  // back crest: long curling mane lappets (Urnes style), drawn behind the skull
  const lappet = (ax, ay, bx, by, cx, cy, wd, col) => {
    ctx.beginPath(); ctx.moveTo(ax, ay - wd);
    ctx.bezierCurveTo(ax + (bx - ax) * 0.3, ay - wd * 2, bx, by - wd * 1.2, bx, by);
    ctx.bezierCurveTo(bx + (cx - bx) * 0.5, by + wd * 0.3, cx + wd * 0.5, cy - wd, cx, cy);
    ctx.bezierCurveTo(cx - wd * 0.8, cy - wd * 0.6, bx - wd * 0.3, by + wd * 0.8, ax, ay + wd);
    ctx.closePath(); ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = 2.4; ctx.stroke();
  };
  lappet(-10, -40, 60, -120, 40, -95, 9, wood);
  lappet(0, -30, 85, -85, 70, -60, 8, red);
  lappet(5, -15, 95, -40, 80, -20, 7, wood);
  // spiral curls at the lappet tips
  [[40, -95], [70, -60], [80, -20]].forEach(([cx, cy], i) => {
    ctx.beginPath();
    for (let a = 0; a < TAU * 1.6; a += 0.2) { const r = 9 - a * 0.85; ctx.lineTo(cx + Math.cos(a + i) * r, cy + Math.sin(a + i) * r); }
    ctx.strokeStyle = gold; ctx.lineWidth = 2.4; ctx.stroke();
  });

  // lower jaw (open)
  ctx.beginPath();
  ctx.moveTo(-14, 8);
  ctx.bezierCurveTo(-50, 22, -95, 34, -132, 30);
  ctx.quadraticCurveTo(-142, 30, -146, 22);
  ctx.quadraticCurveTo(-120, 20, -98, 16);
  ctx.quadraticCurveTo(-60, 10, -30, -2);
  ctx.closePath();
  const jg = ctx.createLinearGradient(0, -2, 0, 34); jg.addColorStop(0, wood); jg.addColorStop(1, woodD);
  ctx.fillStyle = jg; ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = 2.6; ctx.stroke();
  // mouth interior + tongue
  ctx.beginPath(); ctx.moveTo(-30, -1); ctx.quadraticCurveTo(-80, 2, -135, -4); ctx.quadraticCurveTo(-110, 14, -98, 16); ctx.quadraticCurveTo(-60, 10, -30, -1); ctx.closePath();
  ctx.fillStyle = tone('#3a0806', P); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-40, 4); ctx.bezierCurveTo(-90, 8, -130, 2, -165, 8); ctx.bezierCurveTo(-178, 10, -182, 0, -172, -6);
  ctx.bezierCurveTo(-176, 4, -168, 6, -160, 3); ctx.bezierCurveTo(-130, -2, -90, 0, -44, -2); ctx.closePath();
  ctx.fillStyle = red; ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = 2; ctx.stroke();
  // lower teeth
  ctx.fillStyle = ivory;
  for (let i = 0; i < 7; i++) { const tx = -46 - i * 13; const ty = 8 + i * 1.6; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx - 4, ty - 11 + i * 0.4); ctx.lineTo(tx - 8, ty + 1); ctx.closePath(); ctx.fill(); }

  // skull and upper jaw
  ctx.beginPath();
  ctx.moveTo(18, -22);
  ctx.bezierCurveTo(10, -50, -20, -62, -46, -52);      // crown
  ctx.bezierCurveTo(-60, -60, -72, -54, -76, -42);       // brow ridge
  ctx.bezierCurveTo(-100, -40, -128, -34, -150, -38);    // snout top
  ctx.bezierCurveTo(-166, -44, -172, -60, -160, -70);    // snout curl
  ctx.bezierCurveTo(-150, -76, -140, -66, -148, -60);
  ctx.bezierCurveTo(-160, -50, -150, -40, -142, -24);
  ctx.quadraticCurveTo(-140, -10, -132, -6);
  ctx.quadraticCurveTo(-80, -2, -30, -4);
  ctx.quadraticCurveTo(-4, 4, 14, 14);
  ctx.closePath();
  const sg = ctx.createLinearGradient(0, -62, 0, 10);
  sg.addColorStop(0, woodL); sg.addColorStop(0.45, wood); sg.addColorStop(1, woodD);
  ctx.fillStyle = sg; ctx.fill();
  ctx.save(); ctx.clip();
  // wood grain on the skull
  ctx.strokeStyle = rgba(tone('#2a1608', P), 0.45); ctx.lineWidth = 1;
  for (let i = 0; i < 26; i++) {
    const yy = -60 + i * 3 + R() * 2;
    ctx.beginPath(); ctx.moveTo(30, yy + 10); ctx.bezierCurveTo(-30, yy - 6, -90, yy + 6 + R() * 4, -170, yy + R() * 6); ctx.stroke();
  }
  // red painted cheek panel with interlace
  ctx.beginPath(); ctx.moveTo(-14, -10); ctx.bezierCurveTo(-30, -36, -60, -38, -88, -26); ctx.quadraticCurveTo(-60, -10, -14, -10);
  ctx.fillStyle = red; ctx.fill();
  ctx.strokeStyle = gold; ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 4; i++) { const cx = -24 - i * 16; ctx.moveTo(cx + 7, -20); ctx.bezierCurveTo(cx + 2, -32, cx - 10, -14, cx - 9, -24); }
  ctx.stroke();
  // shading under the brow
  const bg = ctx.createRadialGradient(-62, -36, 2, -62, -36, 30);
  bg.addColorStop(0, 'rgba(0,0,0,0.45)'); bg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = bg; ctx.fillRect(-100, -70, 80, 70);
  ctx.restore();
  ctx.strokeStyle = ink; ctx.lineWidth = 3; ctx.stroke();
  // carved ridges along the snout
  ctx.strokeStyle = goldD; ctx.lineWidth = 2;
  for (let i = 0; i < 6; i++) { const xx = -84 - i * 11; ctx.beginPath(); ctx.moveTo(xx, -40 + i * 0.4); ctx.quadraticCurveTo(xx - 3, -34, xx + 1, -27); ctx.stroke(); }
  ctx.strokeStyle = gold; ctx.lineWidth = 1.3;
  for (let i = 0; i < 6; i++) { const xx = -86 - i * 11; ctx.beginPath(); ctx.moveTo(xx, -40); ctx.quadraticCurveTo(xx - 3, -35, xx, -30); ctx.stroke(); }
  // nostril spiral
  ctx.beginPath(); for (let a = 0; a < TAU * 1.4; a += 0.25) { const r = 7 - a * 0.7; ctx.lineTo(-150 + Math.cos(a) * r, -55 + Math.sin(a) * r); }
  ctx.strokeStyle = ink; ctx.lineWidth = 2.6; ctx.stroke();
  // upper teeth and fangs
  ctx.fillStyle = ivory; ctx.strokeStyle = ink; ctx.lineWidth = 1.2;
  for (let i = 0; i < 8; i++) {
    const tx = -36 - i * 13, ty = -3 - i * 0.2, fang = i === 6 ? 2 : 1;
    ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx - 5, ty + 9 * fang); ctx.lineTo(tx - 9, ty); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  // brow horn-crest
  ctx.beginPath(); ctx.moveTo(-40, -52); ctx.bezierCurveTo(-30, -80, -5, -92, 20, -88); ctx.bezierCurveTo(0, -80, -16, -68, -22, -50); ctx.closePath();
  ctx.fillStyle = gold; ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-34, -56); ctx.bezierCurveTo(-24, -76, -6, -84, 12, -86); ctx.strokeStyle = goldD; ctx.lineWidth = 1.6; ctx.stroke();
  // eye: almond with red rim, gold iris, slit pupil and a glint
  ctx.save(); ctx.translate(-64, -38); ctx.rotate(-0.12);
  ellipse(ctx, 0, 0, 13, 7.5); ctx.fillStyle = redD; ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = 2.4; ctx.stroke();
  ellipse(ctx, -1, 0, 9, 5.5); ctx.fillStyle = P.mood === 'boss' || P.mood === 'ragnarok' ? '#ff7a30' : gold; ctx.fill();
  ellipse(ctx, -2, 0, 1.8, 5); ctx.fillStyle = '#100604'; ctx.fill();
  circle(ctx, -5, -2, 1.8); ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fill();
  ctx.restore();
  if (P.mood === 'boss' || P.mood === 'ragnarok' || P.mood === 'night') {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const eg = ctx.createRadialGradient(-65, -38, 0, -65, -38, 30);
    eg.addColorStop(0, P.mood === 'night' ? 'rgba(255,200,100,0.25)' : 'rgba(255,90,30,0.5)'); eg.addColorStop(1, 'rgba(255,60,20,0)');
    ctx.fillStyle = eg; ctx.fillRect(-100, -70, 70, 64); ctx.restore();
  }
  // neck collar: gold ring with beads
  ctx.beginPath(); ctx.moveTo(22, -26); ctx.quadraticCurveTo(30, -4, 18, 18);
  ctx.strokeStyle = gold; ctx.lineWidth = 7; ctx.stroke(); ctx.strokeStyle = ink; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = gold;
  for (let i = 0; i < 5; i++) { circle(ctx, 30 - (i % 2) * 2, -20 + i * 8.5, 2.6); ctx.fill(); }
  // highlights along the lit top edges
  ctx.strokeStyle = rgba(P.light, 0.5 * P.lightAmt); ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(10, -46); ctx.bezierCurveTo(0, -56, -26, -62, -46, -54); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-82, -42); ctx.bezierCurveTo(-104, -40, -126, -35, -146, -39); ctx.stroke();
  ctx.restore();
}

// ------------------------------------------------------------------ weather (front)

/** Lightning flash amount 0..1 at time t (two-stroke flicker every few seconds). */
export function flashAt(t, seed = 0, period = 7.3) {
  const c = Math.floor((t + seed) / period), f = (t + seed) - c * period;
  const off = (Math.sin(c * 12.9898 + seed) * 43758.5453) % 1;
  const st = 2 + Math.abs(off) * (period - 3.2);
  const x = f - st;
  if (x < 0 || x > 0.6) return 0;
  return Math.max(0, 1 - x / 0.12) * (x < 0.12 ? 1 : 0) + (x > 0.18 && x < 0.6 ? (1 - (x - 0.18) / 0.42) * 0.8 : 0);
}
/** Lightning bolt + sky flash (for drawAnim). */
export function lightning(ctx, w, hy, t, seed, U) {
  const f = flashAt(t, seed);
  if (f <= 0) return 0;
  const period = 7.3, c = Math.floor((t + seed) / period);
  const R = rng(c * 977 + 13);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = `rgba(190,210,255,${0.28 * f})`; ctx.fillRect(0, 0, w, hy * 1.2);
  const side = R() < 0.5 ? R() * 0.3 : 0.7 + R() * 0.3;
  let x = w * side, y = 0;
  ctx.strokeStyle = `rgba(235,240,255,${f})`; ctx.lineWidth = Math.max(1.5, 3 * U * 1.6);
  ctx.shadowColor = 'rgba(170,190,255,0.9)'; ctx.shadowBlur = 18 * U * 1.5;
  ctx.beginPath(); ctx.moveTo(x, y);
  const end = hy * (0.75 + R() * 0.2);
  while (y < end) {
    x += (R() - 0.5) * 60 * U; y += (12 + R() * 26) * U;
    ctx.lineTo(x, y);
    if (R() < 0.12) { const bx = x, by = y; ctx.moveTo(bx, by); ctx.lineTo(bx + (R() - 0.5) * 120 * U, by + 50 * U); ctx.moveTo(bx, by); }
  }
  ctx.stroke();
  ctx.restore();
  return f;
}

/** Rain streaks (for drawFront). */
export function rain(ctx, w, h, t, U, n, wind = 0.25, alpha = 0.35, seed = 0) {
  ctx.save();
  ctx.lineCap = 'round';
  for (let layer = 0; layer < 2; layer++) {
    const sp = layer ? 1.0 : 0.7, len = (layer ? 26 : 15) * U * 1.4;
    ctx.strokeStyle = `rgba(210,225,235,${alpha * (layer ? 1 : 0.6)})`;
    ctx.lineWidth = layer ? Math.max(1, 1.4 * U * 1.4) : 1;
    ctx.beginPath();
    const m = layer ? n * 0.4 : n * 0.6;
    for (let i = 0; i < m; i++) {
      const a = ((i * 0.7548776 + seed + layer * 0.3) % 1), b = ((i * 0.5698403 + layer * 0.21) % 1);
      const y = ((b * h + t * h * 1.6 * sp) % (h + len)) - len;
      const x = ((a * w + y * wind + t * 40 * U) % w + w) % w;
      ctx.moveTo(x, y); ctx.lineTo(x + len * wind, y + len);
    }
    ctx.stroke();
  }
  ctx.restore();
}

/** Falling flakes: ash (grey), snow (white) or embers (glowing, rising). Batched into a few paths. */
export function flakes(ctx, w, h, t, U, n, kind = 'ash', seed = 0) {
  ctx.save();
  const ember = kind === 'ember';
  if (ember) ctx.globalCompositeOperation = 'lighter';
  const B = 3, paths = [];
  for (let b = 0; b < B; b++) paths.push(new Path2D());
  for (let i = 0; i < n; i++) {
    const a = ((i * 0.7548776 + seed) % 1), b = ((i * 0.5698403 + seed * 0.7) % 1), c = (i * 0.3819) % 1;
    const sp = 0.04 + c * 0.06;
    const y = ember ? (1 - ((b + t * sp * 1.2) % 1)) * (h + 40) - 20 : ((b + t * sp) % 1) * (h + 40) - 20;
    const x = ((a * w + Math.sin(t * (0.5 + c) + i) * 30 * U + t * 25 * U * (ember ? 1 : 0.6)) % w + w) % w;
    const s = (ember ? 1.2 + c * 2.8 : 0.8 + c * 1.8) * U * 1.5;
    const bucket = ember ? Math.min(B - 1, Math.floor((0.5 + 0.5 * Math.sin(t * (6 + c * 8) + i)) * B)) : Math.min(B - 1, Math.floor(c * B));
    const p = paths[bucket];
    if (ember) { p.rect(x - s * 0.5, y - s * 0.5, s, s); }
    else {
      const r = t * (1 + c) + i, cx = Math.cos(r) * s, sx = Math.sin(r) * s, cy = Math.cos(r) * s * 0.5, sy = Math.sin(r) * s * 0.5;
      p.moveTo(x - cx + sy, y - sx - cy); p.lineTo(x + cx + sy, y + sx - cy); p.lineTo(x + cx - sy, y + sx + cy); p.lineTo(x - cx - sy, y - sx + cy); p.closePath();
    }
  }
  for (let b = 0; b < B; b++) {
    const f = (b + 0.5) / B;
    if (ember) ctx.fillStyle = b === 2 ? 'rgba(255,215,130,0.95)' : b === 1 ? 'rgba(255,140,50,0.75)' : 'rgba(255,90,20,0.5)';
    else if (kind === 'snow') ctx.fillStyle = `rgba(240,245,250,${0.5 + f * 0.4})`;
    else ctx.fillStyle = `rgba(${50 + f * 50 | 0},${42 + f * 40 | 0},${40 + f * 36 | 0},${0.35 + f * 0.3})`;
    ctx.fill(paths[b]);
  }
  ctx.restore();
}

/** Moving fog/smoke drifting across a band (drawAnim). */
export function drift(ctx, w, y, hgt, t, color, alpha, n = 6, speed = 12, seed = 0) {
  const img = puff(color);
  if (!img) return;
  for (let i = 0; i < n; i++) {
    const r = hgt * (1 + ((i * 0.37 + seed) % 1));
    const x = (((i / n) * (w + r * 2) + t * speed * (0.6 + (i % 3) * 0.25)) % (w + r * 2)) - r;
    ctx.globalAlpha = alpha;
    ctx.drawImage(img, x - r * 1.6, y - r * 0.5 + Math.sin(t * 0.2 + i) * hgt * 0.15, r * 3.2, r);
  }
  ctx.globalAlpha = 1;
}

/**
 * Painterly pass: re-paints the layer with many small brush strokes whose colour is sampled
 * from the picture and whose direction follows the local edges. opt: { density, size, alpha, x, y, w, h }.
 */
export function paintify(ctx, w, h, R, opt = {}) {
  const c = ctx.canvas;
  if (!c || !ctx.getImageData) return;
  const W = c.width, H = c.height, k = W / w;
  let data;
  try { data = ctx.getImageData(0, 0, W, H).data; } catch (e) { return; }
  const x0 = opt.x || 0, y0 = opt.y || 0, rw = opt.w || w, rh = opt.h || h;
  const want = (rw * rh) / (opt.density || 36);
  const n = Math.min(want, 70000);
  const size = (opt.size || 1) * Math.max(1.2, Math.min(w, h) / 520) * Math.min(1.3, Math.sqrt(want / n));
  const alpha = opt.alpha || 0.5;
  const lum = (i) => data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11;
  const st = Math.max(1, Math.round(2 * k)) * 4, row = W * 4;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.globalAlpha = alpha;
  for (let i = 0; i < n; i++) {
    const x = x0 + R() * rw, y = y0 + R() * rh;
    const px = Math.min(W - 3, Math.max(2, (x * k) | 0)), py = Math.min(H - 3, Math.max(2, (y * k) | 0));
    const idx = (py * W + px) * 4;
    if (data[idx + 3] < 250) continue;
    const gx = lum(idx + st) - lum(idx - st), gy = lum(idx + row * (st / 4)) - lum(idx - row * (st / 4));
    const g = Math.abs(gx) + Math.abs(gy);
    let a;
    if (g > 18) a = Math.atan2(gy, gx) + Math.PI / 2; else a = (opt.angle || 0) + (R() - 0.5) * 0.9;
    const len = size * (g > 40 ? 1.2 : 2 + R() * 2.5);
    ctx.strokeStyle = `rgb(${data[idx]},${data[idx + 1]},${data[idx + 2]})`;
    ctx.lineWidth = size * (0.7 + R() * 0.7) * (g > 40 ? 0.6 : 1);
    const dx = Math.cos(a) * len * 0.5, dy = Math.sin(a) * len * 0.5;
    ctx.beginPath(); ctx.moveTo(x - dx, y - dy); ctx.lineTo(x + dx, y + dy); ctx.stroke();
  }
  ctx.restore();
}

/** Final mood grade and vignette (static, in drawBack). */
export function grade(ctx, w, h, P) {
  if (P.grade) {
    ctx.save();
    if (P.atop) {
      // layer with transparency: darken-tint only where it has pixels
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = rgba(shade(P.grade[0], -0.5), P.grade[1] * 1.2);
    } else { ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = rgba(P.grade[0], P.grade[1] * 2); }
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
  vignette(ctx, w, h, P.vig);
}
export function vignette(ctx, w, h, a) {
  const r = Math.hypot(w, h) / 2;
  const g = ctx.createRadialGradient(w / 2, h * 0.48, r * 0.45, w / 2, h * 0.5, r * 1.05);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(8,4,10,${a})`);
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
}

/** Per-mood ambient overlays for drawAnim: lightning, boss crows/smoke, ragnarok horizon flicker. */
export function moodAnim(ctx, w, h, t, P, U, hy, seed, opt = {}) {
  const m = P.mood;
  if (m === 'storm') lightning(ctx, w, hy, t, seed % 5, U);
  if (m === 'boss') {
    drift(ctx, w, hy * 0.9, h * 0.1, t, '#2a0a1e', 0.35, 5, 14 * U, seed);
    crows(ctx, w, h, t, U, seed * 0.1, opt.crows || 9, w * (opt.crowX || 0.8), hy * 0.32, Math.min(w, h) * 0.12);
    crows(ctx, w, h, t + 40, U * 0.7, seed * 0.3, 5, w * (1 - (opt.crowX || 0.8)), hy * 0.22, Math.min(w, h) * 0.08);
  }
  if (m === 'ragnarok') {
    const f = 0.5 + 0.25 * Math.sin(t * 1.7) + 0.25 * noise1(t * 2.3, 4);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createLinearGradient(0, hy - h * 0.18, 0, hy + 4);
    g.addColorStop(0, 'rgba(255,90,20,0)'); g.addColorStop(1, `rgba(255,110,30,${0.22 * f})`);
    ctx.fillStyle = g; ctx.fillRect(0, hy - h * 0.18, w, h * 0.18 + 4);
    ctx.restore();
    drift(ctx, w, hy * 0.6, h * 0.12, t, '#1a0806', 0.3, 5, 10 * U, seed);
  }
  if (m === 'night' && opt.aur) {
    // the pre-rendered aurora breathes and drifts
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.25 + 0.2 * Math.sin(t * 0.35) + 0.1 * noise1(t * 0.5, 2);
    ctx.drawImage(opt.aur, Math.sin(t * 0.07) * w * 0.03, 0, w, hy);
    ctx.globalAlpha = 0.15 + 0.15 * Math.sin(t * 0.23 + 2);
    ctx.drawImage(opt.aur, -w * 0.05 + Math.sin(t * 0.05 + 1) * w * 0.04, hy * 0.04, w * 1.1, hy);
    ctx.restore();
  }
}

/** Per-mood front particles: rain, ash, embers. */
export function moodFront(ctx, w, h, t, P, U, o, opt = {}) {
  const q = qf(o), m = P.mood, area = w * h / 1e6;
  if (m === 'storm') {
    rain(ctx, w, h, t, U, Math.round(380 * q * Math.min(3, area + 0.4)), opt.wind != null ? opt.wind : 0.3, 0.32);
    const f = flashAt(t, (o.seed || 1) % 5);
    if (f > 0) { ctx.fillStyle = `rgba(200,215,255,${f * 0.12})`; ctx.fillRect(0, 0, w, h); }
  } else if (m === 'ragnarok') {
    flakes(ctx, w, h, t, U, Math.round(90 * q * Math.min(3, area + 0.4)), 'ash', 1);
    flakes(ctx, w, h, t, U, Math.round(60 * q * Math.min(3, area + 0.4)), 'ember', 2);
  } else if (m === 'boss') {
    flakes(ctx, w, h, t, U, Math.round(30 * q * Math.min(3, area + 0.4)), 'ember', 3);
  } else if (m === 'night' && opt.snow) {
    flakes(ctx, w, h, t, U, Math.round(60 * q), 'snow', 4);
  }
}

export { TAU, rng, clamp, lerp, noise1, mix, shade, rgba, ellipse, circle, curve, hex2rgb, rgb2hex };
