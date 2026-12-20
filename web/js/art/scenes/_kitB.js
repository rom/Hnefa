// Shared painting helpers of scene group B (iceland, fjord, greathall, valhalla).
// Mood lighting, painterly skies, clouds, mountains, trees, water, weather,
// fire, smoke and birds. Pure drawing functions plus a few lazily built
// sprite canvases (soft puffs) cached per colour.
import {
  TAU, clamp, lerp, noise1, hex2rgb, rgb2hex, mix, rgba, ellipse, vgrad,
} from '../kit.js';

/** Hash of a number -> [0,1). */
export const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

/** Fractal 1D noise in about [-1,1]. */
export function fbm(x, seed = 0, oct = 4) {
  let a = 1, f = 1, s = 0, n = 0;
  for (let i = 0; i < oct; i++) { s += noise1(x * f, seed + i * 13) * a; n += a; a *= 0.5; f *= 2.03; }
  return s / n;
}

// ------------------------------------------------------------------ moods

const MOODS = {
  day: {
    id: 'day', sky: [[0, '#2c5b93'], [0.42, '#6996c2'], [0.8, '#b9d1e0'], [1, '#e2ecef']],
    mul: [1, 1, 1], haze: '#b8cdda', hazeA: 0.78, light: '#fff3d4', shadow: '#2c4262',
    sun: { kind: 'sun', x: 0.8, y: 0.2, r: 0.032, c: '#fffbea', glow: '#fff0c4' },
    cloud: { lit: '#ffffff', mid: '#dfe7ef', shade: '#93a7bc' },
    stars: 0, aurora: 0, precip: null, wind: 0.25, lightning: false, crows: 0, fire: 0.45,
    water: ['#7a9fb6', '#2a4b62'], vig: 0.22, grade: null,
  },
  dusk: {
    id: 'dusk', sky: [[0, '#1d2350'], [0.3, '#5b4479'], [0.62, '#c8707a'], [0.85, '#f2a466'], [1, '#ffd88e']],
    mul: [1.0, 0.8, 0.66], haze: '#e5a07c', hazeA: 0.8, light: '#ffc074', shadow: '#3b2a55',
    sun: { kind: 'sun', x: 0.76, y: 0.86, r: 0.045, c: '#fff2c2', glow: '#ffae5a' },
    cloud: { lit: '#ffd59a', mid: '#d88878', shade: '#563b60' },
    stars: 0.15, aurora: 0, precip: null, wind: 0.2, lightning: false, crows: 0.3, fire: 0.85,
    water: ['#c88a74', '#2c2a48'], vig: 0.3, grade: ['#ff9a50', 0.08],
  },
  night: {
    id: 'night', sky: [[0, '#02040c'], [0.45, '#08142c'], [0.85, '#14304a'], [1, '#1e4052']],
    mul: [0.24, 0.31, 0.5], haze: '#162a40', hazeA: 0.72, light: '#a9c6ff', shadow: '#03060f',
    sun: { kind: 'moon', x: 0.18, y: 0.16, r: 0.026, c: '#f4f1e2', glow: '#8fb0e8' },
    cloud: { lit: '#5b6f93', mid: '#243250', shade: '#0d1628' },
    stars: 1, aurora: 1, precip: null, wind: 0.15, lightning: false, crows: 0, fire: 1.4,
    water: ['#1a3448', '#050c16'], vig: 0.45, grade: null,
  },
  storm: {
    id: 'storm', sky: [[0, '#191f25'], [0.45, '#353e47'], [0.85, '#5d676f'], [1, '#737d83']],
    mul: [0.5, 0.56, 0.62], haze: '#5a646c', hazeA: 0.88, light: '#c9d6e0', shadow: '#161b21',
    sun: null,
    cloud: { lit: '#7f8991', mid: '#4a535b', shade: '#22282e' },
    stars: 0, aurora: 0, precip: 'rain', wind: 1, lightning: true, crows: 0, fire: 0.95,
    water: ['#4b5960', '#151d24'], vig: 0.42, grade: null,
  },
  boss: {
    id: 'boss', sky: [[0, '#100418'], [0.4, '#40103a'], [0.75, '#97213c'], [1, '#d9512f']],
    mul: [0.74, 0.36, 0.5], haze: '#64203f', hazeA: 0.78, light: '#ff6a48', shadow: '#16051c',
    sun: { kind: 'blood', x: 0.78, y: 0.3, r: 0.05, c: '#ff5a3c', glow: '#ff2a3a' },
    cloud: { lit: '#d8495a', mid: '#651c43', shade: '#22081e' },
    stars: 0.2, aurora: 0, precip: null, wind: 0.5, lightning: 'violet', crows: 1, fire: 1.25,
    water: ['#6a1f3a', '#12040f'], vig: 0.5, grade: ['#8a1a5a', 0.12],
  },
  ragnarok: {
    id: 'ragnarok', sky: [[0, '#140202'], [0.35, '#520c06'], [0.7, '#b8340d'], [0.9, '#f07a22'], [1, '#ffc35a']],
    mul: [0.92, 0.44, 0.28], haze: '#9c3618', hazeA: 0.72, light: '#ffa244', shadow: '#1e0303',
    sun: { kind: 'cracked', x: 0.78, y: 0.28, r: 0.06, c: '#ffe08a', glow: '#ff7a1a' },
    cloud: { lit: '#ff8a32', mid: '#7a1e0c', shade: '#260604' },
    stars: 0, aurora: 0, precip: 'ash', wind: 0.6, lightning: 'fire', crows: 0.6, fire: 1.5,
    water: ['#a83a14', '#1a0402'], vig: 0.5, grade: ['#ff4a10', 0.1], burning: true,
  },
};
export function moodOf(o) { return MOODS[(o && o.mood) || 'day'] || MOODS.day; }

const toneCache = new Map();
/** Light a base colour for the mood and push it into the haze by depth d (0 near .. 1 far). */
export function tone(M, hex, d = 0) {
  const k = M.id + hex + '|' + (d * 100 | 0);
  let c = toneCache.get(k);
  if (c) return c;
  const [r, g, b] = hex2rgb(hex), m = M.mul;
  c = rgb2hex(r * m[0], g * m[1], b * m[2]);
  if (d > 0) c = mix(c, M.haze, clamp(d * M.hazeA));
  if (toneCache.size > 20000) toneCache.clear();
  toneCache.set(k, c);
  return c;
}

/** Scale unit: 1 at a 900 px short side. */
export const unit = (w, h) => Math.min(w, h) / 900;

/** Device pixel ratio of a context (from its transform). */
export const dprOf = (ctx) => { const m = ctx.getTransform(); return Math.hypot(m.a, m.b) || 1; };

// ------------------------------------------------------------------ sprites

const sprites = new Map();
/** Soft round puff sprite (radial falloff) in a colour, 128 px. */
export function puff(color, hard = 0.35) {
  const k = color + hard;
  let c = sprites.get(k);
  if (c) return c;
  c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, rgba(color, 1)); g.addColorStop(hard, rgba(color, 0.7));
  g.addColorStop(0.7, rgba(color, 0.22)); g.addColorStop(1, rgba(color, 0));
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  sprites.set(k, c);
  return c;
}
/** Draw a puff sprite centred at x,y with radii rx, ry. */
export function drawPuff(ctx, color, x, y, rx, ry = rx, a = 1, hard) {
  if (a <= 0.003 || rx <= 0) return;
  ctx.globalAlpha = a;
  ctx.drawImage(puff(color, hard), x - rx, y - ry, rx * 2, ry * 2);
  ctx.globalAlpha = 1;
}
/** A cached offscreen canvas built once per key (cleared when too many). */
const big = new Map();
export function cached(key, w, h, dpr, draw) {
  let c = big.get(key);
  if (c) return c;
  if (big.size > 24) big.clear();
  c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * dpr)); c.height = Math.max(1, Math.round(h * dpr));
  const x = c.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0);
  draw(x);
  big.set(key, c);
  return c;
}

// ------------------------------------------------------------------ sky

/** Paint sky gradient, sun/moon, glow, stars and aurora above horizon hy. */
export function paintSky(ctx, w, h, M, hy, r, o = {}) {
  const S = Math.min(w, h);
  ctx.fillStyle = vgrad(ctx, 0, hy, M.sky);
  ctx.fillRect(0, 0, w, hy + 2);
  if (M.stars) stars(ctx, w, hy, r, M.stars, M);
  if (M.aurora && !o.noAurora) aurora(ctx, w, hy, r, M.aurora);
  const sp = sunPos(w, h, M, hy);
  if (sp) {
    const R = sp.r;
    // big atmospheric glow
    let g = ctx.createRadialGradient(sp.x, sp.y, 0, sp.x, sp.y, S * (M.sun.kind === 'moon' ? 0.45 : 0.8));
    g.addColorStop(0, rgba(M.sun.glow, M.sun.kind === 'moon' ? 0.35 : 0.6));
    g.addColorStop(0.25, rgba(M.sun.glow, 0.18));
    g.addColorStop(1, rgba(M.sun.glow, 0));
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, hy);
    if (!o.noDisc) sunDisc(ctx, sp.x, sp.y, R, M, r);
  }
  if (M.id === 'dusk' || M.burning) {
    // horizon glow
    const g = ctx.createLinearGradient(0, hy - S * 0.35, 0, hy);
    g.addColorStop(0, rgba(M.sun.glow, 0)); g.addColorStop(1, rgba(M.sun.glow, M.burning ? 0.55 : 0.4));
    ctx.fillStyle = g; ctx.fillRect(0, hy - S * 0.35, w, S * 0.35);
  }
}
export function sunPos(w, h, M, hy) {
  if (!M.sun) return null;
  const S = Math.min(w, h);
  return { x: w * M.sun.x, y: hy * M.sun.y, r: S * M.sun.r };
}
export function sunDisc(ctx, x, y, R, M, r) {
  const k = M.sun.kind;
  ctx.save();
  if (k === 'moon') {
    let g = ctx.createRadialGradient(x - R * 0.3, y - R * 0.3, R * 0.1, x, y, R);
    g.addColorStop(0, '#fffdf2'); g.addColorStop(1, '#d8d6c8');
    ellipse(ctx, x, y, R, R); ctx.fillStyle = g; ctx.fill();
    ctx.fillStyle = 'rgba(120,130,150,0.28)';
    for (let i = 0; i < 9; i++) { ellipse(ctx, x + (r() - 0.5) * R * 1.2, y + (r() - 0.5) * R * 1.2, R * (0.1 + r() * 0.22), R * (0.08 + r() * 0.18)); ctx.fill(); }
  } else if (k === 'cracked' || k === 'blood') {
    let g = ctx.createRadialGradient(x, y, R * 0.2, x, y, R);
    g.addColorStop(0, k === 'cracked' ? '#fff6d0' : '#ff9a7a'); g.addColorStop(0.7, M.sun.c); g.addColorStop(1, k === 'cracked' ? '#ff8a20' : '#a8102a');
    ellipse(ctx, x, y, R, R); ctx.fillStyle = g; ctx.fill();
    if (k === 'cracked') {
      ctx.clip();
      ctx.strokeStyle = 'rgba(70,8,0,0.85)'; ctx.lineCap = 'round';
      for (let i = 0; i < 6; i++) {
        let a = r() * TAU, px = x + Math.cos(a) * R * 0.15, py = y + Math.sin(a) * R * 0.15;
        ctx.beginPath(); ctx.moveTo(px, py);
        for (let j = 0; j < 6; j++) { a += (r() - 0.5) * 1.1; px += Math.cos(a) * R * 0.22; py += Math.sin(a) * R * 0.22; ctx.lineTo(px, py); }
        ctx.lineWidth = R * (0.04 + r() * 0.05); ctx.stroke();
      }
    } else {
      ctx.fillStyle = 'rgba(40,0,20,0.35)';
      ellipse(ctx, x + R * 0.25, y - R * 0.05, R * 0.95, R * 0.95); ctx.fill();
    }
  } else {
    let g = ctx.createRadialGradient(x, y, 0, x, y, R * 2.2);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.42, M.sun.c); g.addColorStop(0.5, rgba(M.sun.glow, 0.5)); g.addColorStop(1, rgba(M.sun.glow, 0));
    ctx.fillStyle = g; ctx.fillRect(x - R * 2.2, y - R * 2.2, R * 4.4, R * 4.4);
  }
  ctx.restore();
}

export function stars(ctx, w, hy, r, amt, M) {
  const n = Math.min(2600, (w * hy) / 900) * amt | 0;
  ctx.save();
  // milky way band
  if (amt > 0.5) {
    ctx.save();
    ctx.translate(w * 0.5, hy * 0.4); ctx.rotate(-0.5);
    const L = Math.hypot(w, hy);
    for (let i = 0; i < 40; i++) {
      const x = (r() - 0.5) * L, y = (r() - 0.5) * hy * 0.12;
      drawPuff(ctx, i % 3 ? '#8aa0d8' : '#c8b8e8', x, y, hy * (0.06 + r() * 0.1), hy * (0.03 + r() * 0.05), 0.05);
    }
    for (let i = 0; i < n * 0.6; i++) {
      const x = (r() - 0.5) * L, y = (r() + r() + r() - 1.5) * hy * 0.09;
      ctx.fillStyle = `rgba(230,235,255,${0.15 + r() * 0.5})`;
      ctx.fillRect(x, y, 0.8, 0.8);
    }
    ctx.restore();
  }
  for (let i = 0; i < n; i++) {
    const x = r() * w, y = Math.pow(r(), 1.3) * hy;
    const b = r();
    const s = b > 0.985 ? 2.2 : b > 0.9 ? 1.5 : 1;
    ctx.fillStyle = `rgba(${230 + r() * 25 | 0},${230 + r() * 25 | 0},255,${(0.25 + r() * 0.75) * (1 - y / hy * 0.6)})`;
    ctx.fillRect(x, y, s, s);
    if (b > 0.993) { ctx.fillStyle = 'rgba(220,230,255,0.5)'; ctx.fillRect(x - s * 2, y + s / 2 - 0.4, s * 5, 0.8); ctx.fillRect(x + s / 2 - 0.4, y - s * 2, 0.8, s * 5); }
  }
  ctx.restore();
}

/** Aurora curtains (static part). */
export function aurora(ctx, w, hy, r, amt = 1) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const bands = 3;
  for (let b = 0; b < bands; b++) {
    const base = hy * (0.32 + b * 0.12), amp = hy * 0.08, seed = r() * 100;
    const hgt = hy * (0.32 - b * 0.06);
    const step = Math.max(2, w / 500);
    for (let x = -20; x < w + 20; x += step) {
      const y = base + fbm(x / w * 3 + seed, seed, 3) * amp * 2 + Math.sin(x / w * 5 + seed) * amp;
      const intensity = clamp(0.5 + fbm(x / w * 9 + seed * 2, seed + 4, 3) * 1.4) * amt;
      if (intensity < 0.05) continue;
      const hh = hgt * (0.6 + 0.6 * clamp(0.5 + fbm(x / w * 14 + seed, seed + 9, 2)));
      const g = ctx.createLinearGradient(0, y - hh, 0, y);
      g.addColorStop(0, 'rgba(150,60,200,0)');
      g.addColorStop(0.55, `rgba(60,200,170,${0.05 * intensity})`);
      g.addColorStop(0.9, `rgba(90,255,160,${0.14 * intensity})`);
      g.addColorStop(1, 'rgba(90,255,160,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x, y - hh, step + 0.6, hh);
    }
  }
  ctx.restore();
}
/** Cheap aurora shimmer for drawAnim. */
export function auroraShimmer(ctx, w, hy, t, amt = 1) {
  ctx.save();
  const g = ctx.createLinearGradient(0, hy * 0.08, 0, hy * 0.6);
  g.addColorStop(0, 'rgba(160,90,230,0)'); g.addColorStop(0.55, 'rgba(70,240,180,0.5)'); g.addColorStop(0.85, 'rgba(90,255,170,0.8)'); g.addColorStop(1, 'rgba(90,255,170,0)');
  ctx.fillStyle = g;
  for (let i = 0; i < 40; i++) {
    const p = hash(i * 3.1);
    const x = ((p * 1.3 + t * 0.008 * (0.5 + hash(i))) % 1.3 - 0.15) * w;
    const a = Math.max(0, Math.sin(t * (0.4 + hash(i + 9) * 0.8) + i * 1.7)) * amt;
    if (a < 0.05) continue;
    ctx.globalAlpha = 0.09 * a;
    const ww = w * (0.002 + 0.006 * hash(i + 4));
    const y0 = hy * (0.08 + 0.15 * hash(i + 7));
    ctx.fillRect(x, y0, ww, hy * 0.52);
  }
  ctx.restore();
}

// ------------------------------------------------------------------ clouds

/**
 * Painterly cumulus: puffs on a dome profile, lit from (lx, ly) direction.
 * o: { n, lx, ly, a, flat, depth }
 */
export function cloud(ctx, r, x, y, cw, ch, M, o = {}) {
  const n = o.n || Math.round(18 + (cw / ch) * 7);
  const lx = o.lx ?? 0.4, ly = o.ly ?? -0.7, a = o.a ?? 1, d = o.depth || 0;
  const pts = [];
  for (let i = 0; i < n; i++) {
    const u = (r() + r()) - 1;
    const dome = Math.sqrt(Math.max(0, 1 - u * u * 0.95));
    const pr = Math.max(ch * (0.12 + 0.42 * dome * Math.pow(r(), 0.6)), cw * 0.06 * (0.6 + r() * 0.6));
    pts.push([x + u * (cw * 0.5 - pr * 0.6), y - dome * ch * (0.1 + r() * 0.55) + pr * 0.4, pr]);
  }
  pts.sort((p, q) => q[1] - p[1]);
  const shade = d ? mix(M.cloud.shade, M.haze, d * 0.6) : M.cloud.shade;
  const mid = d ? mix(M.cloud.mid, M.haze, d * 0.5) : M.cloud.mid;
  const lit = d ? mix(M.cloud.lit, M.haze, d * 0.4) : M.cloud.lit;
  for (const [px, py, pr] of pts) drawPuff(ctx, shade, px, py + pr * 0.3, pr * 1.6, pr * 1.1, 0.5 * a, 0.25);
  for (const [px, py, pr] of pts) drawPuff(ctx, mid, px + lx * pr * 0.12, py + ly * pr * 0.12, pr * 1.3, pr * 0.95, 0.6 * a, 0.3);
  for (const [px, py, pr] of pts) drawPuff(ctx, lit, px + lx * pr * 0.38, py + ly * pr * 0.4, pr * 0.95, pr * 0.62, 0.5 * a, 0.15);
  if (o.flat !== false) {
    drawPuff(ctx, shade, x, y + ch * 0.2, cw * 0.55, ch * 0.16, 0.45 * a, 0.5);
  }
}
/** Long stratus streak. */
export function streak(ctx, x, y, len, thick, color, a = 0.5) {
  drawPuff(ctx, color, x, y, len / 2, thick / 2, a, 0.5);
}
/** A bank of storm/ragnarok cloud mass across the top. */
export function cloudDeck(ctx, w, y0, y1, M, r, a = 1) {
  const n = Math.round(w / 40) + 20;
  for (let i = 0; i < n; i++) {
    const x = r() * w, y = lerp(y0, y1, Math.pow(r(), 0.8)), s = (y1 - y0) * (0.25 + r() * 0.4);
    drawPuff(ctx, M.cloud.shade, x, y, s * 2, s, 0.7 * a, 0.5);
  }
  for (let i = 0; i < n; i++) {
    const x = r() * w, y = lerp(y0, y1, r()), s = (y1 - y0) * (0.15 + r() * 0.3);
    drawPuff(ctx, M.cloud.mid, x, y + s * 0.3, s * 1.8, s * 0.7, 0.5 * a, 0.5);
  }
  for (let i = 0; i < n * 0.6; i++) {
    const x = r() * w, y = lerp(y0, y1, r()), s = (y1 - y0) * (0.1 + r() * 0.2);
    drawPuff(ctx, M.cloud.lit, x, y + s, s * 1.6, s * 0.35, 0.35 * a, 0.5);
  }
}

/** Crepuscular rays fanning out from (x, y). */
export function godRays(ctx, x, y, len, color, a, r, n = 9, spread = 1.4, dir = Math.PI / 2) {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < n; i++) {
    const ang = dir + (r() - 0.5) * spread, wd = 0.02 + r() * 0.05;
    const g = ctx.createRadialGradient(x, y, 0, x, y, len);
    g.addColorStop(0, rgba(color, a * (0.5 + r() * 0.5))); g.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang - wd) * len, y + Math.sin(ang - wd) * len);
    ctx.lineTo(x + Math.cos(ang + wd) * len, y + Math.sin(ang + wd) * len);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

// ------------------------------------------------------------------ terrain

/**
 * Mountain profile: peaks [{x, y, wl, wr}] (absolute px; wl/wr half-widths of the
 * slopes) plus fbm roughness. Returns y(x) function (smaller = higher).
 */
export function profile(peaks, base, rough, seed, scale) {
  return (x) => {
    let y = base;
    for (const p of peaks) {
      const dx = x - p.x, wd = dx < 0 ? p.wl : p.wr;
      const t = Math.abs(dx) / wd;
      const k = p.sharp ?? 1.25;
      const v = p.y + (base - p.y) * Math.pow(Math.min(1, t), k);
      if (v < y) y = v;
    }
    return y + fbm(x / scale, seed, 5) * rough + fbm(x / (scale * 0.12), seed + 5, 3) * rough * 0.25;
  };
}

/**
 * Paint a mountain range from profile fn over [x0, x1] down to yb.
 * o: { rock, rock2, snow, snowLine (px), snowJag, depth, lightX (-1 left .. 1 right), r, stroke }
 */
export function mountains(ctx, M, fn, x0, x1, yb, o) {
  const r = o.r, d = o.depth || 0, step = Math.max(2, (x1 - x0) / 700);
  const pts = [];
  for (let x = x0; x <= x1 + step; x += step) pts.push([x, fn(x)]);
  let top = yb;
  for (const p of pts) top = Math.min(top, p[1]);
  const path = () => { ctx.beginPath(); ctx.moveTo(x0, yb); for (const p of pts) ctx.lineTo(p[0], p[1]); ctx.lineTo(x1, yb); ctx.closePath(); };
  ctx.save();
  path();
  ctx.fillStyle = vgrad(ctx, top, yb, [[0, tone(M, o.rock, d)], [0.6, tone(M, o.rock2 || o.rock, d + 0.08)], [1, tone(M, o.rock2 || o.rock, d + 0.3)]]);
  ctx.fill();
  ctx.clip();
  const lx = o.lightX ?? (M.sun ? (M.sun.x > 0.5 ? 1 : -1) : 1);
  // rock striations following the slopes
  const strokesN = Math.round((x1 - x0) * (yb - top) / 900 * (o.detail ?? 1));
  const dark = tone(M, mix(o.rock, '#000000', 0.35), d), lite = tone(M, mix(o.rock, '#ffffff', 0.18), d);
  ctx.lineCap = 'round';
  for (let pass = 0; pass < 2; pass++) {
    ctx.strokeStyle = rgba(pass ? lite : dark, pass ? 0.22 : 0.3);
    ctx.lineWidth = Math.max(0.8, (yb - top) / 260);
    ctx.beginPath();
    for (let i = 0; i < strokesN / 2; i++) {
      const x = lerp(x0, x1, r()), sy = fn(x), y = lerp(sy, yb, Math.pow(r(), 1.4));
      const slope = (fn(x + 4) - fn(x - 4)) / 8;
      const len = (yb - top) * (0.02 + r() * 0.06);
      const dir = slope > 0 ? 1 : -1;
      ctx.moveTo(x, y); ctx.lineTo(x + dir * len * 0.5, y + len);
    }
    ctx.stroke();
  }
  // shadow sides: spurs from each local peak
  const peaksF = [];
  for (let i = 3; i < pts.length - 3; i++) {
    const y = pts[i][1];
    if (y < pts[i - 3][1] && y < pts[i + 3][1] && y <= pts[i - 1][1] && y <= pts[i + 1][1]) peaksF.push(pts[i]);
  }
  // warm wash on the lit side, cool on the other
  const wash = ctx.createLinearGradient(x0, 0, x1, 0);
  wash.addColorStop(lx > 0 ? 1 : 0, rgba(M.light, 0.12)); wash.addColorStop(0.5, rgba(M.light, 0)); wash.addColorStop(lx > 0 ? 0 : 1, rgba(M.shadow, 0.15));
  ctx.fillStyle = wash; ctx.fillRect(x0, top, x1 - x0, yb - top);
  ctx.fillStyle = rgba(M.shadow, o.shadowA ?? 0.34);
  const shadowPoly = [];
  for (const pk of peaksF) {
    const [px, py] = pk;
    const side = -lx;
    const hgt = yb - py;
    if (hgt < (yb - top) * 0.15) continue;
    // walk down the silhouette on the shadow side to the next valley
    let j = pts.indexOf(pk);
    const dj = side > 0 ? 1 : -1;
    while (j + dj >= 0 && j + dj < pts.length && pts[j + dj][1] >= pts[j][1] - 0.5) j += dj;
    const vx = pts[j][0];
    const spread = Math.min(Math.abs(vx - px) * 0.9, hgt * (0.2 + r() * 0.45));
    const poly = [[px, py]];
    const seg = 10;
    for (let s = 1; s <= seg; s++) poly.push([px + side * spread * s / seg + (r() - 0.5) * hgt * 0.04, py + hgt * s / seg]);
    poly.push([lerp(vx, px + side * spread, 0.55), yb]);
    poly.push([lerp(vx, px + side * spread, 0.2), lerp(pts[j][1], yb, 0.45)]);
    for (let k = j; k !== pts.indexOf(pk); k -= dj) poly.push(pts[k]);
    shadowPoly.push(poly);
  }
  // snow
  if (o.snow) {
    const sl = o.snowLine, jag = o.snowJag ?? (yb - top) * 0.15;
    const snowC = tone(M, o.snow, d * 0.7), snowS = tone(M, mix(o.snow, '#7d93b8', 0.45), d * 0.7);
    const sk = rng2(r);
    // build the lower edge as zig-zag couloirs
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x0, top - 20);
    for (let x = x0; x <= x1 + step * 3; x += step * 3) {
      const ry = fn(x);
      const n = fbm(x / (jag * 4) + sk, sk, 3), n2 = fbm(x / (jag * 0.8) + sk, sk + 2, 2);
      let ly = Math.max(ry + jag * 0.15, sl + n * jag + n2 * jag * 0.6);
      ctx.lineTo(x, ly);
    }
    ctx.lineTo(x1, top - 20); ctx.closePath();
    ctx.fillStyle = vgrad(ctx, top, sl + jag, [[0, snowC], [1, mix(snowC, snowS, 0.4)]]);
    ctx.fill();
    // couloirs: tapered tongues of snow running down the gullies
    ctx.fillStyle = rgba(snowC, 0.7);
    ctx.beginPath();
    for (let i = 0; i < (x1 - x0) / Math.max(14, jag * 0.5); i++) {
      const x = lerp(x0, x1, r()), ry = fn(x);
      const yy = Math.max(ry, sl + fbm(x / (jag * 4) + sk, sk, 3) * jag);
      if (yy > yb) continue;
      const len = jag * (0.3 + Math.pow(r(), 2) * 2.2);
      const slope = (fn(x + 4) - fn(x - 4)) / 8, dir = slope > 0 ? 1 : -1;
      const wd = jag * (0.03 + r() * 0.1);
      const bend = dir * len * (0.15 + r() * 0.3);
      ctx.moveTo(x - wd, yy - 2);
      ctx.quadraticCurveTo(x - wd * 0.6 + bend * 0.4, yy + len * 0.5, x + bend, yy + len);
      ctx.quadraticCurveTo(x + wd * 0.6 + bend * 0.4, yy + len * 0.45, x + wd, yy - 2);
      ctx.closePath();
    }
    ctx.fill();
    // scattered snow patches on ledges
    ctx.fillStyle = rgba(snowC, 0.45);
    ctx.beginPath();
    for (let i = 0; i < (x1 - x0) / 10; i++) {
      const x = lerp(x0, x1, r()), ry = fn(x);
      const yy = lerp(Math.max(ry, sl), yb, Math.pow(r(), 2) * 0.6);
      const ww = jag * (0.05 + r() * 0.2);
      ctx.moveTo(x - ww, yy); ctx.quadraticCurveTo(x, yy - ww * 0.35, x + ww, yy + ww * 0.15); ctx.closePath();
    }
    ctx.fill();
    ctx.restore();
  }
  // shadow sides over rock and snow
  ctx.fillStyle = rgba(M.shadow, o.shadowA ?? 0.34);
  for (const poly of shadowPoly) {
    ctx.beginPath(); ctx.moveTo(poly[0][0], poly[0][1]);
    for (const q of poly) ctx.lineTo(q[0], q[1]);
    ctx.closePath(); ctx.fill();
  }
  // crest light line
  ctx.strokeStyle = rgba(M.light, o.rimA ?? 0.25);
  ctx.lineWidth = Math.max(1, (yb - top) / 300);
  ctx.beginPath();
  for (let i = 1; i < pts.length; i++) {
    const s = pts[i][1] - pts[i - 1][1];
    if ((lx > 0 && s > 0) || (lx < 0 && s < 0)) { ctx.moveTo(pts[i - 1][0], pts[i - 1][1] + 0.5); ctx.lineTo(pts[i][0], pts[i][1] + 0.5); }
  }
  ctx.stroke();
  ctx.restore();
  return { pts, top };
}
const rng2 = (r) => r() * 50;

/** Horizontal haze/mist band. */
export function hazeBand(ctx, w, y0, y1, color, a) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, rgba(color, 0)); g.addColorStop(0.6, rgba(color, a)); g.addColorStop(1, rgba(color, a * 0.6));
  ctx.fillStyle = g; ctx.fillRect(0, y0, w, y1 - y0);
}

/**
 * Batched painterly dabs: n short strokes. pos() -> [x, y] or null; colours bucketed.
 */
export function dabs(ctx, r, n, pos, colors, len, wid, ang = -Math.PI / 2, jitter = 0.6, alpha = 1) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.globalAlpha = alpha;
  const buckets = colors.map(() => []);
  for (let i = 0; i < n; i++) {
    const p = pos(i); if (!p) continue;
    buckets[(r() * colors.length) | 0].push(p[0], p[1], len * (0.5 + r()), ang + (r() - 0.5) * jitter, p[2] || 1);
  }
  buckets.forEach((b, ci) => {
    ctx.strokeStyle = colors[ci]; ctx.lineWidth = wid;
    ctx.beginPath();
    for (let i = 0; i < b.length; i += 5) {
      const x = b[i], y = b[i + 1], l = b[i + 2] * b[i + 4], a = b[i + 3];
      ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    }
    ctx.stroke();
  });
  ctx.restore();
}

// ------------------------------------------------------------------ vegetation

/** Painterly conifer (spruce/pine) at base x,y of height hgt. */
export function conifer(ctx, x, y, hgt, M, d, r, o = {}) {
  const dark = tone(M, o.dark || '#1d3326', d), mid = tone(M, o.mid || '#2e4d36', d), lit = tone(M, o.lit || '#5b7b4a', d);
  const wd = hgt * (o.wide || 0.34);
  if (hgt < 6) {
    ctx.fillStyle = mid;
    ctx.beginPath(); ctx.moveTo(x, y - hgt); ctx.lineTo(x + wd * 0.5, y); ctx.lineTo(x - wd * 0.5, y); ctx.closePath(); ctx.fill();
    return;
  }
  // trunk
  ctx.fillStyle = tone(M, '#3a2a20', d);
  ctx.fillRect(x - hgt * 0.015, y - hgt * 0.2, hgt * 0.03, hgt * 0.22);
  const tiers = Math.max(4, Math.min(14, hgt / 7 | 0));
  const lean = (o.lean || 0) * hgt;
  for (let pass = 0; pass < (hgt > 30 ? 3 : 1); pass++) {
    ctx.fillStyle = pass === 0 ? dark : pass === 1 ? mid : lit;
    ctx.beginPath();
    for (let i = 0; i < tiers; i++) {
      const t0 = i / tiers, t1 = (i + 1.6) / tiers;
      const ty = y - hgt + hgt * t0 * 0.92, by = y - hgt + Math.min(1, t1) * hgt * 0.92;
      const half = wd * 0.5 * Math.pow(Math.min(1, t1), 0.9) * (0.8 + r() * 0.35);
      const cx = x + lean * (1 - t0);
      if (pass === 0) {
        ctx.moveTo(cx, ty);
        ctx.quadraticCurveTo(cx - half * 0.4, by - (by - ty) * 0.3, cx - half, by + (by - ty) * 0.05);
        for (let k = 0; k < 4; k++) ctx.lineTo(cx - half + half * 0.5 * (k + 0.5), by - (by - ty) * (k % 2 ? 0.05 : 0.2));
        ctx.lineTo(cx + half, by + (by - ty) * 0.05);
        ctx.quadraticCurveTo(cx + half * 0.4, by - (by - ty) * 0.3, cx, ty);
      } else {
        const side = (o.lx ?? 1) > 0 ? 1 : -1;
        const f = pass === 1 ? 0.75 : 0.42;
        ctx.moveTo(cx, ty + (by - ty) * 0.1);
        ctx.quadraticCurveTo(cx + side * half * 0.4 * f, by - (by - ty) * 0.35, cx + side * half * f, by - (by - ty) * 0.12);
        ctx.lineTo(cx + side * half * f * 0.2, by - (by - ty) * 0.2);
        ctx.closePath();
      }
    }
    ctx.fill();
  }
  if (hgt > 50) {
    // needle texture along the tiers
    const n = Math.round(hgt * 3);
    dabs(ctx, r, n, () => { const u = r(), yy = y - hgt + u * hgt * 0.92, half = wd * 0.5 * u; return [x + lean * (1 - u) + (r() * 2 - 1) * half * 0.95, yy]; },
      [dark, lit, mid, tone(M, o.tip || '#7a9a58', d)], hgt * 0.01, Math.max(0.7, hgt * 0.0022), Math.PI * 0.6, 1.4, 0.55);
  }
  if (o.snow) {
    ctx.fillStyle = tone(M, '#eef3f8', d);
    ctx.beginPath();
    for (let i = 0; i < tiers; i += 1) {
      const t1 = (i + 1.6) / tiers, ty = y - hgt + hgt * (i / tiers) * 0.92, by = y - hgt + Math.min(1, t1) * hgt * 0.92;
      const half = wd * 0.5 * Math.min(1, t1) * 0.8;
      ellipse(ctx, x, by - (by - ty) * 0.45, half * 0.7, (by - ty) * 0.12); ctx.fill();
    }
  }
}

/** Birch: white trunk with dark marks and loose foliage dabs. */
export function birch(ctx, x, y, hgt, M, d, r, o = {}) {
  const bend = (o.bend ?? (r() - 0.5) * 0.15) * hgt;
  const trunkW = hgt * 0.035;
  const bark = tone(M, '#e8e4da', d), barkS = tone(M, '#a9a59c', d), mark = tone(M, '#262222', d);
  ctx.save();
  ctx.lineCap = 'round';
  // branches
  ctx.strokeStyle = tone(M, '#5a4c44', d);
  for (let i = 0; i < 7; i++) {
    const t = 0.3 + r() * 0.55, bx = x + bend * t * t, by = y - hgt * t;
    const side = r() < 0.5 ? -1 : 1, len = hgt * (0.12 + r() * 0.18);
    ctx.lineWidth = trunkW * 0.3;
    ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(bx + side * len * 0.5, by - len * 0.5, bx + side * len, by - len * 0.2 + r() * len * 0.4); ctx.stroke();
  }
  // trunk
  ctx.beginPath();
  ctx.moveTo(x - trunkW, y);
  ctx.quadraticCurveTo(x - trunkW * 0.8 + bend * 0.3, y - hgt * 0.5, x + bend - trunkW * 0.2, y - hgt);
  ctx.lineTo(x + bend + trunkW * 0.2, y - hgt);
  ctx.quadraticCurveTo(x + trunkW * 0.8 + bend * 0.3, y - hgt * 0.5, x + trunkW, y);
  ctx.closePath();
  ctx.fillStyle = hgradLocal(ctx, x - trunkW, x + trunkW, barkS, bark, o.lx ?? 1);
  ctx.fill();
  ctx.fillStyle = mark;
  for (let i = 0; i < hgt / 6; i++) {
    const t = r() * 0.85, bx = x + bend * t * t * 0.9, by = y - hgt * t, ww = trunkW * (1 - t * 0.6);
    ctx.fillRect(bx - ww * (0.2 + r() * 0.8), by, ww * (0.3 + r() * 0.9), Math.max(0.8, hgt * 0.006));
  }
  ctx.fillStyle = tone(M, '#1c1818', d);
  ctx.fillRect(x - trunkW, y - hgt * 0.12, trunkW * 2, hgt * 0.12);
  // foliage: soft drooping clusters, dark underneath, light on top
  const cols = o.leaves || ['#5e7a30', '#8fa848', '#3e5622', '#c4c060'];
  const tc = cols.map((c) => tone(M, c, d));
  const cl = [];
  for (let i = 0; i < 9; i++) cl.push([x + bend * 0.9 + (r() - 0.5) * hgt * 0.42, y - hgt * (0.5 + r() * 0.45), hgt * (0.08 + r() * 0.08)]);
  for (const [cx, cy, cr] of cl) drawPuff(ctx, tc[2], cx, cy + cr * 0.3, cr * 1.3, cr, 0.85, 0.55);
  for (const [cx, cy, cr] of cl) drawPuff(ctx, tc[0], cx, cy, cr * 1.05, cr * 0.8, 0.85, 0.55);
  for (const [cx, cy, cr] of cl) drawPuff(ctx, tc[1], cx + (o.lx ?? 1) * cr * 0.3, cy - cr * 0.3, cr * 0.6, cr * 0.45, 0.75, 0.4);
  // hanging twigs and leaf texture
  dabs(ctx, r, Math.round(hgt * 2.2), () => { const c = cl[(r() * cl.length) | 0]; return [c[0] + (r() - 0.5) * c[2] * 2.2, c[1] + (r() - 0.5) * c[2] * 1.6]; },
    tc, hgt * 0.014, Math.max(0.7, hgt * 0.006), Math.PI / 2, 0.8, 0.8);
  ctx.restore();
}
function hgradLocal(ctx, x0, x1, a, b, lx) {
  const g = ctx.createLinearGradient(x0, 0, x1, 0);
  g.addColorStop(0, lx > 0 ? a : b); g.addColorStop(1, lx > 0 ? b : a);
  return g;
}

/** Grass tufts along a line y(x) from x0 to x1. */
export function grass(ctx, r, x0, x1, yfn, hgt, colors, density = 1) {
  ctx.save(); ctx.lineCap = 'round';
  const n = Math.round((x1 - x0) / 2 * density);
  const buckets = colors.map(() => []);
  for (let i = 0; i < n; i++) {
    const x = lerp(x0, x1, r()), y = yfn(x) + r() * hgt * 0.3, hh = hgt * (0.4 + r() * 0.8);
    buckets[(r() * colors.length) | 0].push(x, y, hh, (r() - 0.4) * 0.6);
  }
  buckets.forEach((b, ci) => {
    ctx.strokeStyle = colors[ci]; ctx.lineWidth = Math.max(0.7, hgt * 0.06);
    ctx.beginPath();
    for (let i = 0; i < b.length; i += 4) { const x = b[i], y = b[i + 1], hh = b[i + 2], lean = b[i + 3]; ctx.moveTo(x, y); ctx.quadraticCurveTo(x + lean * hh * 0.3, y - hh * 0.6, x + lean * hh, y - hh); }
    ctx.stroke();
  });
  ctx.restore();
}

// ------------------------------------------------------------------ water

/** Mirror the already painted band [y0 - hh, y0] below y0 (reflection). */
export function reflect(ctx, w, y0, hh, a = 0.6) {
  const dpr = dprOf(ctx);
  const src = ctx.canvas;
  const sy = Math.max(0, (y0 - hh) * dpr), sh = Math.min(hh * dpr, y0 * dpr - sy);
  if (sh <= 0) return;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.translate(0, y0 * 2);
  ctx.scale(1, -1);
  // draw in slices with tiny offsets for a rippled mirror
  const slices = Math.max(8, Math.round(hh / 3));
  const sliceH = sh / slices;
  for (let i = 0; i < slices; i++) {
    const syy = sy + i * sliceH;
    const off = Math.sin(i * 1.7) * (1 + (slices - i) / slices * 3) * dpr * 0.6;
    ctx.drawImage(src, Math.max(0, off), syy, src.width - Math.abs(off), sliceH + 1, 0, syy / dpr, w - Math.abs(off) / dpr, sliceH / dpr + 0.5);
  }
  ctx.restore();
}

// ------------------------------------------------------------------ weather (drawFront)

const hashes = new Float32Array(4096);
for (let i = 0; i < 4096; i++) hashes[i] = hash(i * 1.618 + 0.5);

/** Rain streaks: cheap, one path. */
export function rain(ctx, w, h, t, o = {}) {
  const n = Math.min(o.max || 520, (w * h) / (o.per || 3500)) | 0;
  const ang = o.angle ?? 0.25, sp = (o.speed || 1.6) * h, len = (o.len || 0.035) * h;
  const dx = Math.sin(ang), dy = Math.cos(ang);
  ctx.save();
  ctx.strokeStyle = o.color || 'rgba(200,215,230,0.35)'; ctx.lineWidth = o.width || Math.max(1, h / 900);
  ctx.beginPath();
  const W = w + h * dx;
  for (let i = 0; i < n; i++) {
    const a = hashes[i & 4095], b = hashes[(i * 7 + 3) & 4095], c = hashes[(i * 13 + 5) & 4095];
    const v = 0.75 + c * 0.5;
    const y = ((b * h * 1.2 + t * sp * v) % (h * 1.2)) - h * 0.1;
    const x = ((a * W - y * dx / dy) % W + W) % W - h * dx * 0.1;
    const l = len * v;
    ctx.moveTo(x, y); ctx.lineTo(x - dx * l, y - dy * l);
  }
  ctx.stroke();
  ctx.restore();
}
/** Snow / sleet / ash flakes. o: { color, size, speed, drift, max, glow } */
export function flakes(ctx, w, h, t, o = {}) {
  const n = Math.min(o.max || 380, (w * h) / (o.per || 5000)) | 0;
  const sp = (o.speed || 0.12) * h, sz = (o.size || 0.004) * Math.min(w, h), drift = (o.drift || 0.05) * w, wind = (o.wind || 0) * w;
  ctx.save();
  ctx.fillStyle = o.color || 'rgba(255,255,255,0.8)';
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const a = hashes[(i * 3 + 1) & 4095], b = hashes[(i * 11 + 2) & 4095], c = hashes[(i * 17 + 9) & 4095];
    const v = 0.6 + c * 0.8;
    const y = ((b * h * 1.1 + t * sp * v) % (h * 1.1)) - h * 0.05;
    let x = a * w + Math.sin(t * (0.5 + c) + i) * drift * c + t * wind * v;
    x = ((x % w) + w) % w;
    const s = sz * (0.4 + c);
    if (o.rect) { ctx.rect(x, y, s * 1.6, s * 0.7); } else { ctx.moveTo(x + s, y); ctx.arc(x, y, s, 0, TAU); }
  }
  ctx.fill();
  ctx.restore();
}
/** Rising glowing embers. */
export function embers(ctx, w, h, t, o = {}) {
  const n = Math.min(o.max || 120, (w * h) / (o.per || 14000)) | 0;
  const x0 = o.x0 ?? 0, x1 = o.x1 ?? w, yb = o.y ?? h;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const S = Math.min(w, h);
  for (let i = 0; i < n; i++) {
    const a = hashes[(i * 5 + 7) & 4095], b = hashes[(i * 19 + 1) & 4095], c = hashes[(i * 23 + 4) & 4095];
    const life = 3 + c * 4, ph = ((t + b * life) % life) / life;
    const y = yb - ph * (o.rise || 0.8) * h;
    const x = lerp(x0, x1, a) + Math.sin(t * (1 + c) + i) * S * 0.02 + ph * (o.wind || 0.05) * w;
    const al = Math.sin(ph * Math.PI) * (0.5 + 0.5 * Math.sin(t * 9 + i * 3));
    const s = S * (0.0015 + c * 0.0025);
    ctx.fillStyle = `rgba(255,${150 + c * 90 | 0},60,${al})`;
    ctx.fillRect(x, y, s, s);
  }
  ctx.restore();
}

/** Lightning intensity at time t: { a, k } (k = strike index). */
export function flash(t, seed = 0, period = 7) {
  const tt = t + seed * 3.3;
  const k = Math.floor(tt / period);
  const local = tt - k * period;
  const off = 0.5 + hash(k + seed) * (period - 2);
  const dt = local - off;
  if (dt < 0 || dt > 0.9) return { a: 0, k };
  let a = dt < 0.06 ? 1 : dt < 0.12 ? 0.3 : dt < 0.18 ? 0.85 : Math.exp(-(dt - 0.18) * 7);
  return { a: a * (0.6 + 0.4 * hash(k * 3 + 1)), k };
}
/** Draw a forked bolt from (x, y0) down to y1. */
export function bolt(ctx, x, y0, y1, k, a, color = '#e8f0ff', S = 900) {
  if (a <= 0.05) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const seg = 14, pts = [];
  let px = x;
  for (let i = 0; i <= seg; i++) { pts.push([px, lerp(y0, y1, i / seg)]); px += (hash(k * 31 + i) - 0.5) * S * 0.05; }
  const drawPath = (p) => { ctx.beginPath(); ctx.moveTo(p[0][0], p[0][1]); for (const q of p) ctx.lineTo(q[0], q[1]); ctx.stroke(); };
  ctx.strokeStyle = rgba(color, 0.25 * a); ctx.lineWidth = S * 0.012; drawPath(pts);
  ctx.strokeStyle = rgba(color, 0.95 * a); ctx.lineWidth = S * 0.0028; drawPath(pts);
  for (let b = 0; b < 3; b++) {
    const st = 3 + ((hash(k * 7 + b) * (seg - 6)) | 0), br = [pts[st]];
    let bx = pts[st][0], by = pts[st][1];
    for (let i = 0; i < 5; i++) { bx += (hash(k * 13 + b * 5 + i) - 0.3) * S * 0.04 * (b % 2 ? -1 : 1); by += (y1 - y0) / seg * 0.9; br.push([bx, by]); }
    ctx.strokeStyle = rgba(color, 0.6 * a); ctx.lineWidth = S * 0.0015; drawPath(br);
  }
  ctx.restore();
}

/** Flat full-screen flash overlay. */
export function flashOverlay(ctx, w, h, a, color = '#dfe8ff') {
  if (a <= 0.01) return;
  ctx.save(); ctx.globalCompositeOperation = 'screen';
  ctx.fillStyle = rgba(color, a); ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

/** Flapping birds (crows, eagles, ravens). birds: [{x, y, rx, ry, sp, s, ph}] in px. */
export function birds(ctx, t, list, color = '#140c12', kind = 'crow') {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  for (const b of list) {
    const ang = t * b.sp + b.ph;
    const x = b.x + Math.cos(ang) * b.rx, y = b.y + Math.sin(ang) * b.ry;
    const dir = Math.sign(-Math.sin(ang) * b.sp) || 1;
    const s = b.s;
    if (kind === 'eagle') {
      const fl = Math.sin(t * 1.3 + b.ph * 3) * 0.25; // mostly soaring
      wingPath(ctx, x, y, s, fl, dir, true);
    } else {
      const fl = Math.sin(t * 9 + b.ph * 7);
      wingPath(ctx, x, y, s, fl, dir, false);
    }
  }
  ctx.fill();
  ctx.restore();
}
function wingPath(ctx, x, y, s, fl, dir, eagle) {
  if (eagle) {
    // broad soaring wings with fingered primaries, slight dihedral
    const lift = -s * (0.12 + fl * 0.3);
    for (const side of [-1, 1]) {
      const span = s * (side === dir ? 1.25 : 1.1);
      ctx.moveTo(x - s * 0.08, y - s * 0.04);
      ctx.quadraticCurveTo(x + side * span * 0.4, y + lift - s * 0.12, x + side * span, y + lift);
      for (let f = 0; f < 4; f++) {
        ctx.lineTo(x + side * (span - s * 0.04 * f), y + lift + s * (0.06 + 0.035 * f));
        ctx.lineTo(x + side * (span - s * 0.04 * f - s * 0.04), y + lift + s * (0.04 + 0.035 * f));
      }
      ctx.quadraticCurveTo(x + side * span * 0.45, y + lift * 0.4 + s * 0.16, x + s * 0.08, y + s * 0.08);
      ctx.closePath();
    }
    // body, white tail, head
    ctx.moveTo(x - dir * s * 0.32, y); ctx.lineTo(x + dir * s * 0.28, y - s * 0.04); ctx.lineTo(x + dir * s * 0.34, y + s * 0.01); ctx.lineTo(x - dir * s * 0.2, y + s * 0.08); ctx.closePath();
    return;
  }
  const tipY = y - fl * s * 0.55, span = s;
  ctx.moveTo(x + dir * s * 0.32, y - s * 0.02);
  ctx.quadraticCurveTo(x, y - s * 0.1, x - dir * s * 0.3, y + s * 0.02);
  ctx.lineTo(x - dir * s * 0.38, y + s * 0.07);
  ctx.lineTo(x - dir * s * 0.25, y + s * 0.08);
  ctx.quadraticCurveTo(x, y + s * 0.1, x + dir * s * 0.32, y - s * 0.02);
  for (const side of [-1, 1]) {
    const tx = x + side * span * (side === dir ? 0.95 : 0.8), ty = tipY + (side === dir ? 0 : s * 0.05);
    ctx.moveTo(x - s * 0.08, y);
    ctx.quadraticCurveTo(x + side * span * 0.35, y - fl * s * 0.45 - s * 0.12, tx, ty);
    ctx.quadraticCurveTo(x + side * span * 0.4, y - fl * s * 0.2 + s * 0.08, x + s * 0.08, y + s * 0.05);
  }
}

/** Animated plume of smoke/steam puffs from (x, y). */
export function plume(ctx, x, y, t, o) {
  const n = o.n || 10, life = o.life || 6, rise = o.rise, wind = o.wind || 0, s0 = o.s0, s1 = o.s1, col = o.color, a = o.a ?? 0.4;
  for (let i = 0; i < n; i++) {
    const ph = ((t / life + i / n + (o.seed || 0)) % 1);
    const px = x + wind * ph * ph * rise + Math.sin(t * 0.7 + i * 2.1) * s0 * 0.5 * ph;
    const py = y - ph * rise;
    const s = lerp(s0, s1, ph);
    const al = a * Math.sin(Math.min(1, ph * 4) * Math.PI / 2) * (1 - ph);
    drawPuff(ctx, col, px, py, s, s * 0.85, al, 0.3);
  }
}

/** Layered fire tongues at base (x, y) of width fw and height fh. */
export function fire(ctx, x, y, fw, fh, t, seed = 0, o = {}) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const n = (o.n || 5) + 2;
  const layers = [['#b02006', 1, 0.6], ['#f06a14', 0.82, 0.7], ['#ffb43c', 0.6, 0.8], ['#fff0b0', 0.34, 0.85]];
  for (const [c, sc, al] of layers) {
    ctx.fillStyle = rgba(c, al * (o.a ?? 1));
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const u = (hash(seed * 7 + i) - 0.5) * 0.9;
      const ph = t * (4 + hash(seed + i) * 4) + seed * 10 + i * 2.3;
      const fl = 0.55 + 0.25 * Math.sin(ph * 0.6) + 0.2 * Math.sin(ph * 1.7 + 1);
      const hh = fh * sc * fl * (0.55 + 0.45 * hash(seed + i * 3)) * (1 - Math.abs(u) * 0.9);
      const bx = x + u * fw, bw = fw * (0.12 + 0.1 * hash(i + seed)) * (0.5 + sc * 0.6);
      const sway = Math.sin(ph) * fw * 0.06 + (o.wind || 0) * hh * 0.5;
      ctx.moveTo(bx - bw, y);
      ctx.bezierCurveTo(bx - bw * 1.1, y - hh * 0.35, bx + sway * 0.5 - bw * 0.5, y - hh * 0.65, bx + sway, y - hh);
      ctx.bezierCurveTo(bx + sway * 0.5 + bw * 0.4, y - hh * 0.6, bx + bw * 1.1, y - hh * 0.3, bx + bw, y);
      ctx.closePath();
    }
    ctx.fill();
  }
  ctx.restore();
}

/** Light shaft polygon from a top segment to a bottom segment with fading gradient. */
export function shaft(ctx, xt, yt, wt, xb, yb, wb, color, a) {
  const g = ctx.createLinearGradient(xt, yt, xb, yb);
  g.addColorStop(0, rgba(color, a)); g.addColorStop(0.6, rgba(color, a * 0.45)); g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(xt - wt / 2, yt); ctx.lineTo(xt + wt / 2, yt); ctx.lineTo(xb + wb / 2, yb); ctx.lineTo(xb - wb / 2, yb); ctx.closePath(); ctx.fill();
}

/** Vignette + optional colour grade (end of drawBack). */
export function finish(ctx, w, h, M, extra = 0, sp = null) {
  ctx.save();
  if (sp) {
    const S = Math.min(w, h);
    const g = ctx.createRadialGradient(sp.x, sp.y, 0, sp.x, sp.y, S * 1.1);
    g.addColorStop(0, rgba(M.sun.glow, M.sun.kind === 'moon' ? 0.08 : 0.22)); g.addColorStop(1, rgba(M.sun.glow, 0));
    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'source-over';
  }
  if (M.grade) {
    ctx.globalCompositeOperation = 'soft-light';
    ctx.fillStyle = rgba(M.grade[0], M.grade[1] * 3);
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'source-over';
  }
  const v = M.vig + extra;
  const g = ctx.createRadialGradient(w / 2, h * 0.5, Math.min(w, h) * 0.3, w / 2, h * 0.5, Math.hypot(w, h) * 0.62);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(5,3,10,${v})`);
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  ctx.restore();
}
/** Burning horizon: glowing band with licking flame silhouettes along y. */
export function burningHorizon(ctx, w, y, S, r) {
  ctx.save();
  let g = ctx.createLinearGradient(0, y - S * 0.2, 0, y + S * 0.02);
  g.addColorStop(0, 'rgba(255,90,20,0)'); g.addColorStop(0.8, 'rgba(255,120,30,0.45)'); g.addColorStop(1, 'rgba(255,210,120,0.7)');
  ctx.fillStyle = g; ctx.fillRect(0, y - S * 0.2, w, S * 0.22);
  ctx.globalCompositeOperation = 'lighter';
  // glow pools along the horizon
  for (let x = 0; x < w; x += S * 0.06) drawPuff(ctx, '#ff6a18', x + r() * S * 0.05, y - S * 0.01, S * (0.05 + r() * 0.06), S * (0.015 + r() * 0.025), 0.35, 0.3);
  // licking flame tongues
  const fg = ctx.createLinearGradient(0, y - S * 0.06, 0, y);
  fg.addColorStop(0, 'rgba(255,80,10,0)'); fg.addColorStop(0.5, 'rgba(255,120,30,0.35)'); fg.addColorStop(1, 'rgba(255,230,150,0.7)');
  ctx.fillStyle = fg;
  ctx.beginPath();
  for (let x = -S * 0.02; x < w; x += S * (0.006 + r() * 0.01)) {
    const fh = S * (0.008 + Math.pow(r(), 2.5) * 0.05), fw = S * (0.004 + r() * 0.006), lean = (r() - 0.3) * fw * 2;
    ctx.moveTo(x - fw, y + 1);
    ctx.quadraticCurveTo(x - fw * 0.5, y - fh * 0.5, x + lean, y - fh);
    ctx.quadraticCurveTo(x + fw * 0.6, y - fh * 0.4, x + fw, y + 1);
    ctx.closePath();
  }
  ctx.fill();
  ctx.restore();
  // smoke columns
  for (let i = 0; i < 7; i++) {
    const x = r() * w, hh = S * (0.2 + r() * 0.3);
    for (let j = 0; j < 9; j++) drawPuff(ctx, '#2a0a06', x + j * j * S * 0.003 * (1 + r()), y - hh * j / 9, S * (0.02 + j * 0.008), S * (0.016 + j * 0.006), 0.3);
  }
}
