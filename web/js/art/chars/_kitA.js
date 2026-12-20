// Shared helpers of the character group A (sigrid, ulf, thora, eirik, gunnar).
// Rig (moods/actions -> pose numbers), body parts (legs, arms, hands, heads,
// faces), materials (mail, wool, wood, metal, fur, tablet weave, braids).
// Pure drawing: nothing here keeps per-character state; only texture
// patterns are cached (module level, built lazily).
import {
  TAU, clamp, lerp, smooth, easeOut, easeInOut, easeOutBack, bump, noise1,
  mix, shade, rgba, ellipse, circle, blob, curve, limb, eye, mouth as kitMouth, contactShadow,
} from '../kit.js';

export const INK = '#25160e';

// ------------------------------------------------------------------ rig

const FACE = {
  idle:      { mouth: 'smile', brow: 0.05, tilt: 0, lid: 0.12, squint: 0.05, cheek: 0.35, head: 0, asym: 0, wrinkle: 0 },
  think:     { mouth: 'flat', brow: 0.3, tilt: -0.2, lid: 0.3, squint: 0.15, cheek: 0.2, head: -0.09, asym: 0.6, wrinkle: 0.5 },
  happy:     { mouth: 'grin', brow: 0.6, tilt: -0.08, lid: 0, squint: 0.45, cheek: 0.85, head: 0.05, asym: 0, wrinkle: 0 },
  sad:       { mouth: 'frown', brow: 0.35, tilt: -0.45, lid: 0.42, squint: 0, cheek: 0.15, head: -0.07, asym: 0, wrinkle: 0.4 },
  angry:     { mouth: 'teeth', brow: -0.7, tilt: 0.5, lid: 0.22, squint: 0.3, cheek: 0.6, head: 0, asym: 0, wrinkle: 0.8 },
  taunt:     { mouth: 'smirk', brow: 0.45, tilt: 0.25, lid: 0.38, squint: 0.15, cheek: 0.55, head: 0.1, asym: 1, wrinkle: 0 },
  surprised: { mouth: 'o', brow: 1, tilt: -0.12, lid: 0, squint: 0, cheek: 0.3, head: -0.02, asym: 0, wrinkle: 1 },
  win:       { mouth: 'grin', brow: 0.85, tilt: -0.12, lid: 0, squint: 0.55, cheek: 1, head: 0.07, asym: 0, wrinkle: 0 },
  lose:      { mouth: 'wail', brow: 0.4, tilt: -0.5, lid: 0.5, squint: 0, cheek: 0.1, head: -0.1, asym: 0, wrinkle: 0.6 },
};
const NUM = ['brow', 'tilt', 'lid', 'squint', 'cheek', 'head', 'asym', 'wrinkle'];

/**
 * Pose numbers from the state. o: { faceOverride:{mood:{...}} }.
 * Envelopes are 0..1. Characters turn them into arm angles and props.
 */
export function rig(s, o = {}) {
  const t = s.t, e = clamp(s.actionT), a = s.action;
  const P = {
    s, t, q: s.quality, look: s.look, x: 0, y: 0, alpha: 1, tilt: 0, bow: 0, kneel: 0, shake: 0,
    place: 0, hit: 0, windup: 0, strike: 0, attack: 0, cheer: 0, jump: 0, enter: 0, walk: 0, wave: 0, defeat: 0,
    breath: s.breath, mood: s.mood, moodT: s.moodT, sway: 0, bounce: 0, droop: 0, headTilt: 0, headY: 0,
  };
  // mood body language
  const m = s.mood, mt = s.moodT;
  const mk = smooth(mt / 0.35);
  P.sway = Math.sin(t * 0.9) * 0.012 + noise1(t * 0.4, 3) * 0.008;
  if (m === 'happy') P.bounce = Math.abs(Math.sin(t * 5.2)) * 4 * mk;
  if (m === 'win') P.bounce = Math.abs(Math.sin(t * 4.2)) * 7 * mk;
  if (m === 'angry') P.shake += Math.sin(t * 47) * 0.9 * mk;
  if (m === 'sad' || m === 'lose') P.droop = mk * (m === 'lose' ? 1 : 0.6);
  if (m === 'surprised') { P.jump += bump(clamp(mt / 0.35)) * 10; P.bow -= 0.15 * mk; }
  if (m === 'think') P.headTilt = -0.06 * mk + Math.sin(t * 0.7) * 0.02;
  if (m === 'taunt') P.headTilt = 0.07 * mk + Math.sin(t * 2.2) * 0.02;
  // actions
  if (a === 'place') {
    P.place = smooth(e / 0.28) * (1 - smooth((e - 0.68) / 0.32));
    P.bow += 0.25 * P.place;
  } else if (a === 'hit') {
    P.hit = e < 0.12 ? smooth(e / 0.12) : 1 - smooth((e - 0.12) / 0.88);
    P.shake += Math.sin(e * 75) * (1 - e) * 6;
    P.tilt -= 0.07 * P.hit;
  } else if (a === 'attack') {
    P.windup = smooth(e / 0.35) * (1 - smooth((e - 0.35) / 0.1));
    P.strike = smooth((e - 0.35) / 0.12) * (1 - smooth((e - 0.78) / 0.22));
    P.attack = Math.max(P.windup, P.strike);
    P.tilt += -0.06 * P.windup + 0.08 * P.strike;
    P.bow += 0.3 * P.strike - 0.15 * P.windup;
  } else if (a === 'cheer') {
    P.cheer = smooth(e / 0.15) * (1 - smooth((e - 0.82) / 0.18));
    P.jump += Math.abs(Math.sin(e * TAU)) * (1 - e * 0.4) * 26;
  } else if (a === 'enter') {
    const k = easeOut(clamp(e / 0.7));
    P.x = -300 * (1 - k);
    P.alpha = smooth(e / 0.3);
    P.walk = 1 - smooth((e - 0.55) / 0.2);
    P.jump += Math.abs(Math.sin(e * Math.PI * 6)) * 7 * P.walk;
    P.wave = smooth((e - 0.6) / 0.12) * (1 - smooth((e - 0.9) / 0.1));
    P.enter = 1 - e;
  } else if (a === 'defeat') {
    P.defeat = easeInOut(clamp(e / 0.6));
    P.kneel = P.defeat;
    P.droop = Math.max(P.droop, P.defeat);
    P.tilt += 0.05 * P.defeat;
  }
  P.headTilt += P.sway * 2 - 0.12 * P.hit + 0.05 * P.cheer;
  P.headY += P.droop * 6 + P.bow * 8;
  P.y = -P.jump - P.bounce;
  P.tilt += P.sway;
  // face (blend previous -> current mood)
  const fo = o.face || {};
  const cur = Object.assign({}, FACE[m] || FACE.idle, fo[m]);
  const prv = Object.assign({}, FACE[s.prevMood] || FACE.idle, fo[s.prevMood]);
  const k = smooth(mt / 0.25);
  const F = {};
  for (const n of NUM) F[n] = lerp(prv[n] ?? 0, cur[n] ?? 0, k);
  F.mouth = k > 0.5 ? cur.mouth : prv.mouth;
  F.open = s.talk;
  F.blink = s.blink;
  if (P.hit > 0.2) { F.blink = Math.max(F.blink, P.hit); F.mouth = 'wail'; F.brow = 0.5; F.tilt = -0.4; }
  if (P.strike > 0.3) { F.mouth = 'teeth'; F.brow = -0.6; F.tilt = 0.45; }
  if (P.cheer > 0.3) { F.mouth = 'grin'; F.open = Math.max(F.open, 0.6); F.brow = 0.8; F.squint = 0.5; }
  if (P.defeat > 0.2) { F.mouth = 'frown'; F.brow = 0.4; F.tilt = -0.45; F.lid = Math.max(F.lid, 0.55 * P.defeat); }
  if (P.wave > 0.2) { F.mouth = 'grin'; }
  if (m === 'happy' || m === 'win') F.open = Math.max(F.open, 0.25 + 0.15 * Math.sin(t * 6));
  P.face = F;
  return P;
}

// ------------------------------------------------------------------ texture patterns

const PAT = {};
function canvas(w, h) {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  if (typeof document !== 'undefined') { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  return null;
}
function pattern(ctx, key, w, h, res, draw) {
  if (PAT[key] !== undefined) return PAT[key];
  const c = canvas(w * res, h * res);
  if (!c) { PAT[key] = null; return null; }
  const g = c.getContext('2d');
  g.scale(res, res);
  draw(g);
  let p = null;
  try {
    p = ctx.createPattern(c, 'repeat');
    if (p && p.setTransform && typeof DOMMatrix !== 'undefined') p.setTransform(new DOMMatrix([1 / res, 0, 0, 1 / res, 0, 0]));
  } catch (err) { p = null; }
  PAT[key] = p;
  return p;
}
/** Riveted mail rings (transparent tile, overlay on a metal gradient). */
export function mailPat(ctx) {
  return pattern(ctx, 'mail', 8, 7, 4, (g) => {
    g.lineWidth = 1.05;
    const ring = (x, y) => {
      g.beginPath(); g.arc(x, y, 2.7, 0, TAU); g.strokeStyle = 'rgba(15,12,14,0.75)'; g.stroke();
      g.beginPath(); g.arc(x, y, 2.7, Math.PI * 1.05, Math.PI * 1.7); g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 0.7; g.stroke();
      g.lineWidth = 1.05;
    };
    for (const [x, y] of [[0, 0], [8, 0], [4, 3.5], [0, 7], [8, 7]]) ring(x, y);
  });
}
/** Wool twill weave (very subtle). */
export function woolPat(ctx) {
  return pattern(ctx, 'wool', 6, 6, 4, (g) => {
    g.lineWidth = 0.6;
    g.strokeStyle = 'rgba(0,0,0,0.16)';
    for (let i = -6; i < 12; i += 2) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 6, 6); g.stroke(); }
    g.strokeStyle = 'rgba(255,255,255,0.09)';
    for (let i = -5; i < 12; i += 2) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 6, 6); g.stroke(); }
  });
}
/** Linen plain weave. */
export function linenPat(ctx) {
  return pattern(ctx, 'linen', 4, 4, 4, (g) => {
    g.fillStyle = 'rgba(0,0,0,0.07)'; g.fillRect(0, 0, 4, 1); g.fillRect(0, 2, 4, 0.6);
    g.fillStyle = 'rgba(0,0,0,0.05)'; g.fillRect(0, 0, 0.8, 4); g.fillRect(2, 0, 0.6, 4);
  });
}
/** Overlay a pattern on the current path. */
export function texture(ctx, pat, alpha = 1) { if (globalThis.__nt) return;
  if (!pat) return;
  ctx.save(); ctx.globalAlpha *= alpha; ctx.fillStyle = pat; ctx.fill(); ctx.restore();
}

// ------------------------------------------------------------------ shading

/**
 * Fill a shape with volume, core shadow, rim light and an outline.
 * path: () => builds the path (with beginPath). o: { fill, shadow(color), sd (shadow offset), rim(color), rw, ink, lw, q, tex, texA }
 */
export function shape(ctx, path, o) {
  path();
  ctx.fillStyle = o.fill; ctx.fill();
  if (o.tex) texture(ctx, o.tex, o.texA ?? 1);
  const q = o.q ?? 2;
  if (q > 0 && (o.shadow || o.rim)) {
    ctx.save();
    path(); ctx.clip();
    if (o.shadow) crescent(ctx, path, o.shadow, -(o.sd ?? 9), -(o.sd ?? 9) * 0.5);
    if (o.rim && q > 1) crescent(ctx, path, o.rim, -(o.rw ?? 3), (o.rw ?? 3) * 0.6);
    ctx.restore();
  }
  if (o.lw !== 0) {
    path();
    ctx.lineWidth = o.lw ?? 3; ctx.strokeStyle = o.ink || INK; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke();
  }
}
/** Inside an existing clip: paint the part of the clip not covered by the path shifted by (dx, dy). */
export function crescent(ctx, path, color, dx, dy) { if (globalThis.__nc) return;
  ctx.save();
  ctx.translate(dx, dy);
  path();
  ctx.rect(-4000, -4000, 8000, 8000);
  ctx.fillStyle = color;
  ctx.fill('evenodd');
  ctx.restore();
}
/** Gradient across a segment (for shafts, limbs). stops at 0 (left side) .. 1. */
export function crossGrad(ctx, x0, y0, x1, y1, w, stops) {
  const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1;
  const nx = -dy / l * w / 2, ny = dx / l * w / 2, mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
  const g = ctx.createLinearGradient(mx - nx, my - ny, mx + nx, my + ny);
  for (const [p, c] of stops) g.addColorStop(p, c);
  return g;
}
/** Soft fold line: a dark stroke with a light highlight beside it. */
export function fold(ctx, pts, dark, light, w = 2.2, off = 1.6) {
  ctx.save();
  ctx.lineCap = 'round';
  if (light) { ctx.translate(-off, -off * 0.5); curve(ctx, pts); ctx.strokeStyle = light; ctx.lineWidth = w * 0.8; ctx.stroke(); ctx.translate(off, off * 0.5); }
  curve(ctx, pts); ctx.strokeStyle = dark; ctx.lineWidth = w; ctx.stroke();
  ctx.restore();
}
/** Metal gradient (bright specular band). */
export function metalGrad(ctx, x0, y0, x1, y1, base) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, shade(base, -0.35));
  g.addColorStop(0.28, shade(base, 0.25));
  g.addColorStop(0.4, shade(base, 0.75));
  g.addColorStop(0.52, shade(base, 0.1));
  g.addColorStop(1, shade(base, -0.5));
  return g;
}
/** Specular sparkle (star) at x, y. */
export function sparkle(ctx, x, y, r, a = 1) {
  if (a <= 0.01) return;
  ctx.save();
  ctx.globalAlpha *= a;
  ctx.fillStyle = '#fffdf2';
  ctx.beginPath();
  ctx.moveTo(x, y - r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y); ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.fill();
  circle(ctx, x, y, r * 0.22); ctx.fill();
  ctx.restore();
}

// ------------------------------------------------------------------ materials

/** Wood shaft from a to b with grain, knots and outline. */
export function shaft(ctx, x0, y0, x1, y1, w, base, q = 2, seed = 1) {
  ctx.save();
  limb(ctx, x0, y0, x1, y1, w, w * 0.92, 0);
  ctx.fillStyle = crossGrad(ctx, x0, y0, x1, y1, w, [[0, shade(base, 0.3)], [0.35, shade(base, 0.1)], [0.7, base], [1, shade(base, -0.45)]]);
  ctx.fill();
  if (q > 0) {
    const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
    ctx.save(); ctx.clip();
    ctx.strokeStyle = rgba(shade(base, -0.55), 0.55); ctx.lineWidth = 0.9;
    ctx.beginPath();
    const n = q > 1 ? 4 : 2;
    for (let i = 0; i < n; i++) {
      const o = (i / (n - 1) - 0.5) * w * 0.6;
      for (let k = 0; k <= 12; k++) {
        const u = k / 12, wob = noise1(u * 6 + i * 3, seed) * w * 0.12;
        const x = x0 + dx * u + nx * (o + wob), y = y0 + dy * u + ny * (o + wob);
        if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
    }
    ctx.stroke();
    if (q > 1) {
      for (let k = 0; k < 2; k++) {
        const u = 0.25 + 0.45 * k + 0.05 * seed % 0.1, o = (k ? -0.15 : 0.18) * w;
        ellipse(ctx, x0 + dx * u + nx * o, y0 + dy * u + ny * o, w * 0.12, w * 0.32, Math.atan2(dy, dx) + Math.PI / 2);
        ctx.fillStyle = rgba(shade(base, -0.6), 0.6); ctx.fill();
      }
    }
    ctx.restore();
  }
  limb(ctx, x0, y0, x1, y1, w, w * 0.92, 0);
  ctx.lineWidth = 2.2; ctx.strokeStyle = INK; ctx.stroke();
  ctx.restore();
}

/** Fur along an open polyline: base band + many short strokes. */
export function fur(ctx, pts, o) {
  const { w = 14, color = '#8a6a48', light, dark, seed = 1, t = 0, q = 2, len = 9, out = 1 } = o;
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  curve(ctx, pts); ctx.strokeStyle = INK; ctx.lineWidth = w + 4; ctx.stroke();
  curve(ctx, pts); ctx.strokeStyle = dark || shade(color, -0.25); ctx.lineWidth = w; ctx.stroke();
  curve(ctx, pts); ctx.strokeStyle = color; ctx.lineWidth = w * 0.6; ctx.stroke();
  if (q > 0) {
    const R = rngA(seed);
    const lt = light || shade(color, 0.35), dk = dark || shade(color, -0.35);
    const step = q > 1 ? 2.4 : 5;
    const passes = [[dk, 1.6, 1.0], [color, 1.3, 0.8], [lt, 1.0, 0.6]];
    for (const [col, lw, lf] of passes) {
      ctx.beginPath();
      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
        const L = Math.hypot(bx - ax, by - ay), nx = -(by - ay) / (L || 1), ny = (bx - ax) / (L || 1);
        for (let d = 0; d < L; d += step) {
          const u = d / L, px = ax + (bx - ax) * u, py = ay + (by - ay) * u;
          const side = (R() - 0.5) * 2, sw = Math.sin(t * 2.1 + px * 0.08 + py * 0.05) * 1.6;
          const ll = len * lf * (0.6 + R() * 0.7);
          const sx = px + nx * side * w * 0.45, sy = py + ny * side * w * 0.45;
          const dir = side >= 0 ? out : -out;
          ctx.moveTo(sx, sy);
          ctx.quadraticCurveTo(sx + nx * ll * 0.5 * dir + sw * 0.5, sy + ny * ll * 0.5 * dir, sx + nx * ll * dir + sw + (R() - 0.5) * 3, sy + ny * ll * dir + (R() - 0.5) * 3);
        }
      }
      ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.stroke();
    }
  }
  ctx.restore();
}

/** Small deterministic rng used inside drawing (cheap). */
export function rngA(seed) {
  let a = (seed * 2654435761) >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/**
 * Tablet-woven band along a polyline. o: { w, bg, a, b, motif: 'diamond'|'chevron'|'hook'|'dots', step, q }
 */
export function weave(ctx, pts, o) {
  const { w = 10, bg = '#7a2418', a = '#e0b45a', b = '#1d3d6a', motif = 'diamond', q = 2 } = o;
  const step = o.step || w * 0.9;
  ctx.save();
  ctx.lineCap = 'butt'; ctx.lineJoin = 'round';
  curve(ctx, pts, 0.3); ctx.strokeStyle = INK; ctx.lineWidth = w + 3; ctx.stroke();
  curve(ctx, pts, 0.3); ctx.strokeStyle = bg; ctx.lineWidth = w; ctx.stroke();
  if (q > 0) {
    // edge cords
    ctx.save();
    curve(ctx, pts, 0.3); ctx.strokeStyle = a; ctx.lineWidth = w - 2.5; ctx.stroke();
    curve(ctx, pts, 0.3); ctx.strokeStyle = bg; ctx.lineWidth = w - 4; ctx.stroke();
    ctx.restore();
    let carry = step / 2, idx = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
      const L = Math.hypot(bx - ax, by - ay), ang = Math.atan2(by - ay, bx - ax);
      let d = carry;
      while (d < L) {
        const u = d / L, x = ax + (bx - ax) * u, y = ay + (by - ay) * u;
        ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
        const h = (w - 4) / 2, s = step / 2;
        ctx.beginPath();
        if (motif === 'diamond') {
          ctx.moveTo(-s * 0.8, 0); ctx.lineTo(0, -h * 0.85); ctx.lineTo(s * 0.8, 0); ctx.lineTo(0, h * 0.85); ctx.closePath();
          ctx.fillStyle = idx % 2 ? b : a; ctx.fill();
          if (q > 1) { circle(ctx, 0, 0, h * 0.28); ctx.fillStyle = idx % 2 ? a : b; ctx.fill(); }
        } else if (motif === 'chevron') {
          ctx.moveTo(-s * 0.7, -h * 0.8); ctx.lineTo(0, 0); ctx.lineTo(-s * 0.7, h * 0.8);
          ctx.lineTo(-s * 0.2, h * 0.8); ctx.lineTo(s * 0.5, 0); ctx.lineTo(-s * 0.2, -h * 0.8); ctx.closePath();
          ctx.fillStyle = idx % 2 ? b : a; ctx.fill();
        } else if (motif === 'hook') {
          ctx.moveTo(-s, h * 0.7); ctx.lineTo(-s * 0.2, -h * 0.7); ctx.lineTo(s * 0.4, -h * 0.7); ctx.lineTo(s * 0.4, 0);
          ctx.lineTo(0, 0); ctx.lineTo(0, -h * 0.3); ctx.lineTo(-s * 0.15, -h * 0.3); ctx.lineTo(-s * 0.55, h * 0.7); ctx.closePath();
          ctx.fillStyle = a; ctx.fill();
          if (q > 1) { circle(ctx, s * 0.7, h * 0.4, h * 0.22); ctx.fillStyle = b; ctx.fill(); }
        } else {
          circle(ctx, 0, 0, h * 0.45); ctx.fillStyle = idx % 2 ? b : a; ctx.fill();
        }
        ctx.restore();
        d += step; idx++;
      }
      carry = d - L;
    }
  }
  ctx.restore();
}

/**
 * Braided (plaited) hair along a polyline of centre points.
 * o: { w0, w1, color, light, dark, q, tie (colour or null), tail (length) }
 */
export function braid(ctx, pts, o) {
  const { w0 = 22, w1 = 14, color = '#e0b050', q = 2 } = o;
  const light = o.light || shade(color, 0.4), dark = o.dark || shade(color, -0.4);
  // resample
  const seg = [];
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) { const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); seg.push(l); total += l; }
  const at = (d) => {
    let i = 0; while (i < seg.length - 1 && d > seg[i]) { d -= seg[i]; i++; }
    const u = clamp(d / (seg[i] || 1));
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
    return [ax + (bx - ax) * u, ay + (by - ay) * u, Math.atan2(by - ay, bx - ax)];
  };
  const tieAt = total - (o.tail ?? 18);
  // under-layer: dark core
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const core = [];
  for (let d = 0; d <= tieAt; d += 6) core.push(at(d));
  if (core.length > 1) {
    ctx.beginPath(); ctx.moveTo(core[0][0], core[0][1]); for (const c of core) ctx.lineTo(c[0], c[1]);
    ctx.strokeStyle = INK; ctx.lineWidth = w0 + 3; ctx.stroke();
    ctx.strokeStyle = shade(color, -0.25); ctx.lineWidth = w0 - 1; ctx.stroke();
  }
  // lobes: alternating plaits, each a tilted leaf with strand lines
  const step = q > 0 ? (w0 + w1) * 0.21 : (w0 + w1) * 0.34;
  let k = 0;
  for (let d = step * 0.5; d < tieAt; d += step, k++) {
    const [x, y, ang] = at(d);
    const u = d / total, w = lerp(w0, w1, u);
    const side = k % 2 ? 1 : -1;
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    ctx.translate(step * 0.1, side * w * 0.2);
    ctx.rotate(side * -0.75);
    ctx.beginPath();
    ctx.moveTo(-step * 1.15, 0);
    ctx.quadraticCurveTo(-step * 0.1, -w * 0.62, step * 1.1, -w * 0.06);
    ctx.quadraticCurveTo(step * 0.2, w * 0.42, -step * 1.15, 0);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, -w * 0.3, 0, w * 0.25);
    g.addColorStop(0, light); g.addColorStop(0.5, color); g.addColorStop(1, dark);
    ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = 1.3; ctx.strokeStyle = rgba(INK, 0.85); ctx.stroke();
    if (q > 1) {
      ctx.beginPath();
      ctx.moveTo(-step * 0.8, -w * 0.03); ctx.quadraticCurveTo(0, -w * 0.15, step * 0.8, -w * 0.05);
      ctx.moveTo(-step * 0.7, w * 0.06); ctx.quadraticCurveTo(0, w * 0.04, step * 0.6, w * 0.0);
      ctx.strokeStyle = rgba(shade(color, -0.45), 0.6); ctx.lineWidth = 0.8; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-step * 0.5, -w * 0.12); ctx.quadraticCurveTo(0, -w * 0.21, step * 0.45, -w * 0.12);
      ctx.strokeStyle = rgba('#ffffff', 0.5); ctx.lineWidth = 1.1; ctx.stroke();
    }
    ctx.restore();
  }
  // tie + tail tuft
  const [tx, ty, ta] = at(Math.max(0, tieAt));
  const [ex, ey] = at(total);
  const wt = w1 * 0.7;
  ctx.save();
  ctx.translate(tx, ty); ctx.rotate(ta);
  const L = Math.hypot(ex - tx, ey - ty);
  ctx.beginPath();
  ctx.moveTo(0, -wt * 0.4);
  ctx.quadraticCurveTo(L * 0.5, -wt * 0.9, L, -wt * 0.2);
  ctx.quadraticCurveTo(L * 1.05, 0, L, wt * 0.25);
  ctx.quadraticCurveTo(L * 0.5, wt * 0.9, 0, wt * 0.4);
  ctx.closePath();
  const g2 = ctx.createLinearGradient(0, -wt, 0, wt); g2.addColorStop(0, light); g2.addColorStop(0.5, color); g2.addColorStop(1, dark);
  ctx.fillStyle = g2; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = INK; ctx.stroke();
  if (q > 1) {
    ctx.beginPath();
    for (let i = -2; i <= 2; i++) { ctx.moveTo(2, i * wt * 0.15); ctx.quadraticCurveTo(L * 0.6, i * wt * 0.3, L * 0.95, i * wt * 0.08); }
    ctx.strokeStyle = rgba(shade(color, -0.5), 0.6); ctx.lineWidth = 0.8; ctx.stroke();
  }
  if (o.tie) {
    ellipse(ctx, 0, 0, 5, wt * 0.62);
    ctx.fillStyle = metalGrad(ctx, 0, -wt * 0.6, 0, wt * 0.6, o.tie); ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = INK; ctx.stroke();
    if (q > 1) { ctx.beginPath(); ctx.moveTo(-2, -wt * 0.5); ctx.lineTo(-2, wt * 0.5); ctx.moveTo(2, -wt * 0.5); ctx.lineTo(2, wt * 0.5); ctx.strokeStyle = rgba(INK, 0.5); ctx.lineWidth = 0.8; ctx.stroke(); }
  }
  ctx.restore();
  ctx.restore();
}

/** Points of a hanging chain (braid, rope, cord) from (x, y), swinging with t. */
export function chain(x, y, len, n, o = {}) {
  const { ang = 0, swing = 0.12, t = 0, speed = 1.7, curl = 0, phase = 0 } = o;
  const pts = [[x, y]];
  let a = ang, px = x, py = y;
  const l = len / n;
  for (let i = 1; i <= n; i++) {
    const u = i / n;
    a = ang + Math.sin(t * speed - u * 1.6 + phase) * swing * u + curl * u * u;
    px += Math.sin(a) * l; py += Math.cos(a) * l;
    pts.push([px, py]);
  }
  return pts;
}

/** Strands of hair: list of tapered strokes. strands: [[x0,y0,x1,y1,w,bend], ...] */
export function strands(ctx, list, color, alpha = 1) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = color;
  for (const [x0, y0, x1, y1, w, bend] of list) { limb(ctx, x0, y0, x1, y1, w, 0.6, bend); ctx.fill(); }
  ctx.restore();
}

/** Bead string between two anchors (sagging), beads alternate colours. */
export function beads(ctx, x0, y0, x1, y1, sag, colors, o = {}) {
  const { r = 4, n = 11, q = 2, swing = 0 } = o;
  ctx.save();
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo((x0 + x1) / 2 + swing, (y0 + y1) / 2 + sag * 2, x1, y1);
  ctx.strokeStyle = rgba(INK, 0.6); ctx.lineWidth = 1; ctx.stroke();
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n, iu = 1 - u;
    const cx = (x0 + x1) / 2 + swing, cy = (y0 + y1) / 2 + sag * 2;
    const x = iu * iu * x0 + 2 * iu * u * cx + u * u * x1;
    const y = iu * iu * y0 + 2 * iu * u * cy + u * u * y1;
    const c = colors[i % colors.length];
    const rr = r * (i % 3 === 1 ? 1.25 : 1);
    circle(ctx, x, y, rr);
    if (q > 0) {
      const g = ctx.createRadialGradient(x - rr * 0.4, y - rr * 0.4, rr * 0.1, x, y, rr);
      g.addColorStop(0, shade(c, 0.55)); g.addColorStop(0.6, c); g.addColorStop(1, shade(c, -0.45));
      ctx.fillStyle = g;
    } else ctx.fillStyle = c;
    ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = INK; ctx.stroke();
  }
  ctx.restore();
}

/** Oval (tortoise) brooch or round disc brooch. */
export function brooch(ctx, x, y, rx, ry, metal = '#c9933a', q = 2, rot = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  ellipse(ctx, 0, 0, rx, ry);
  const g = ctx.createRadialGradient(-rx * 0.35, -ry * 0.4, 1, 0, 0, Math.max(rx, ry));
  g.addColorStop(0, shade(metal, 0.7)); g.addColorStop(0.45, metal); g.addColorStop(1, shade(metal, -0.5));
  ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 1.8; ctx.strokeStyle = INK; ctx.stroke();
  if (q > 0) {
    ellipse(ctx, 0, 0, rx * 0.62, ry * 0.62); ctx.strokeStyle = rgba(shade(metal, -0.6), 0.9); ctx.lineWidth = 1.1; ctx.stroke();
    ctx.beginPath();
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.4; ctx.moveTo(Math.cos(a) * rx * 0.62, Math.sin(a) * ry * 0.62); ctx.lineTo(Math.cos(a) * rx * 0.95, Math.sin(a) * ry * 0.95); }
    ctx.stroke();
    circle(ctx, 0, 0, Math.min(rx, ry) * 0.28); ctx.fillStyle = shade(metal, 0.3); ctx.fill(); ctx.stroke();
    if (q > 1) sparkle(ctx, -rx * 0.35, -ry * 0.4, Math.min(rx, ry) * 0.5, 0.8);
  }
  ctx.restore();
}

/** Silver/bronze arm ring around a limb at (x, y), across direction ang. */
export function armRing(ctx, x, y, ang, w, metal = '#c8ccd2') {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
  for (let i = 0; i < 2; i++) {
    ellipse(ctx, i * 4 - 2, 0, 3, w * 0.56);
    ctx.fillStyle = metalGrad(ctx, 0, -w / 2, 0, w / 2, metal); ctx.fill(); ctx.lineWidth = 1.3; ctx.strokeStyle = INK; ctx.stroke();
  }
  ctx.restore();
}

// ------------------------------------------------------------------ body parts

/** Arm joint positions. side -1 screen-left, +1 screen-right. a1: 0 down, + outward/up. bend: + folds forearm inward. */
export function armPts(sx, sy, side, a1, bend, L1, L2) {
  const ex = sx + side * Math.sin(a1) * L1, ey = sy + Math.cos(a1) * L1;
  const a2 = a1 - bend;
  const hx = ex + side * Math.sin(a2) * L2, hy = ey + Math.cos(a2) * L2;
  return { sx, sy, ex, ey, hx, hy, ang: Math.atan2(hy - ey, hx - ex), side };
}

/** Two-bone IK: arm from shoulder (sx, sy) reaching (tx, ty); the elbow bends outward (side) or down (elbowUp < 0). */
export function ik(sx, sy, tx, ty, L1, L2, side, elbowOut = 1) {
  let dx = tx - sx, dy = ty - sy, d = Math.hypot(dx, dy);
  const maxD = (L1 + L2) * 0.999, minD = Math.abs(L1 - L2) + 1;
  if (d > maxD) { tx = sx + dx / d * maxD; ty = sy + dy / d * maxD; d = maxD; }
  if (d < minD) d = minD;
  dx = tx - sx; dy = ty - sy;
  const base = Math.atan2(dy, dx);
  const a = Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
  const e1 = [sx + Math.cos(base + a) * L1, sy + Math.sin(base + a) * L1];
  const e2 = [sx + Math.cos(base - a) * L1, sy + Math.sin(base - a) * L1];
  const score = (e) => (e[0] - sx) * side * elbowOut + (e[1] - sy) * 0.3;
  const [ex, ey] = score(e1) > score(e2) ? e1 : e2;
  return { sx, sy, ex, ey, hx: tx, hy: ty, ang: Math.atan2(ty - ey, tx - ex), side };
}

/**
 * Draw an arm. A: from armPts. o: { sleeve, sleeveEnd (0..1 along forearm where sleeve stops), skin, w (upper width), cuff (colours for weave), ring, q, hand: mode, handSize, rolled }
 */
export function arm(ctx, A, o) {
  const q = o.q ?? 2, w = o.w ?? 30, skin = o.skin;
  const { sx, sy, ex, ey, hx, hy } = A;
  const sleeve = o.sleeve;
  const sE = o.sleeveEnd ?? 0.85;
  const fx = ex + (hx - ex) * sE, fy = ey + (hy - ey) * sE;
  // forearm skin (under sleeve)
  const fw0 = w * 0.74, fw1 = w * 0.56;
  if (sE < 1) {
    shape(ctx, () => limb(ctx, ex, ey, hx, hy, fw0 * 0.95, fw1, 0), {
      fill: crossGrad(ctx, ex, ey, hx, hy, fw0, [[0, shade(skin, 0.18)], [0.6, skin], [1, shade(skin, -0.3)]]),
      rim: o.rimC, q, lw: 2.4,
    });
    if (o.hairy && q > 1) {
      const R = rngA(7);
      ctx.beginPath();
      for (let i = 0; i < 16; i++) {
        const u = sE + (1 - sE) * (0.1 + 0.75 * R()), x = ex + (hx - ex) * u + (R() - 0.5) * fw0 * 0.6, y = ey + (hy - ey) * u + (R() - 0.5) * fw0 * 0.5;
        ctx.moveTo(x, y); ctx.lineTo(x + (hx - ex) * 0.06 + 1.5, y + (hy - ey) * 0.06);
      }
      ctx.strokeStyle = rgba(o.hairy, 0.6); ctx.lineWidth = 0.9; ctx.stroke();
    }
  }
  // upper sleeve
  shape(ctx, () => limb(ctx, sx, sy, ex, ey, w, w * 0.8, A.side * -2), {
    fill: crossGrad(ctx, sx, sy, ex, ey, w, [[0, shade(sleeve, 0.22)], [0.55, sleeve], [1, shade(sleeve, -0.35)]]),
    shadow: rgba('#000000', 0.18), sd: 7, rim: o.rimC, q, lw: 2.8, tex: o.tex, texA: 0.9,
  });
  // forearm sleeve
  if (sE > 0) {
    shape(ctx, () => limb(ctx, ex, ey, fx, fy, w * 0.82, w * (o.rolled ? 0.86 : 0.72), 0), {
      fill: crossGrad(ctx, ex, ey, fx, fy, w * 0.8, [[0, shade(sleeve, 0.2)], [0.55, sleeve], [1, shade(sleeve, -0.35)]]),
      shadow: rgba('#000000', 0.15), sd: 6, rim: o.rimC, q, lw: 2.6, tex: o.tex, texA: 0.9,
    });
    if (q > 0) {
      // sleeve wrinkles at elbow
      const mx = ex, my = ey;
      ctx.save(); ctx.strokeStyle = rgba(shade(sleeve, -0.55), 0.7); ctx.lineWidth = 1.4; ctx.lineCap = 'round';
      ctx.beginPath();
      const ang = Math.atan2(fy - ey, fx - ex) + Math.PI / 2;
      for (let i = -1; i <= 1; i++) {
        const cx = mx + Math.cos(ang - Math.PI / 2) * i * 6, cy = my + Math.sin(ang - Math.PI / 2) * i * 6;
        ctx.moveTo(cx - Math.cos(ang) * w * 0.25, cy - Math.sin(ang) * w * 0.25);
        ctx.quadraticCurveTo(cx + 2, cy + 2, cx + Math.cos(ang) * w * 0.2, cy + Math.sin(ang) * w * 0.2);
      }
      ctx.stroke(); ctx.restore();
    }
    if (o.rolled) {
      // rolled cuff
      const a = Math.atan2(fy - ey, fx - ex);
      ctx.save(); ctx.translate(fx, fy); ctx.rotate(a);
      ellipse(ctx, 0, 0, 6, w * 0.47);
      ctx.fillStyle = crossGrad(ctx, 0, -w / 2, 0, w / 2, 0, [[0, shade(o.rolled, 0.2)], [1, shade(o.rolled, -0.3)]]);
      ctx.fillStyle = shade(o.rolled, 0.05); ctx.fill(); ctx.lineWidth = 2.2; ctx.strokeStyle = INK; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-2, -w * 0.4); ctx.lineTo(-2, w * 0.4); ctx.strokeStyle = rgba(INK, 0.4); ctx.lineWidth = 1; ctx.stroke();
      ctx.restore();
    } else if (o.cuff) {
      const a = Math.atan2(fy - ey, fx - ex), n = [Math.cos(a + Math.PI / 2), Math.sin(a + Math.PI / 2)], cw = w * 0.38;
      weave(ctx, [[fx - n[0] * cw - Math.cos(a) * 4, fy - n[1] * cw - Math.sin(a) * 4], [fx + n[0] * cw - Math.cos(a) * 4, fy + n[1] * cw - Math.sin(a) * 4]],
        Object.assign({ w: 7, q, motif: 'dots', step: 6 }, o.cuff));
    }
  }
  if (o.ring) armRing(ctx, ex + (hx - ex) * 0.93, ey + (hy - ey) * 0.93, Math.atan2(hy - ey, hx - ex), fw1 * 1.05, o.ring);
  if (o.hand !== false) hand(ctx, hx, hy, Math.atan2(hy - ey, hx - ex), o.handSize ?? w * 0.62, o.hand || 'fist', skin, q, { side: A.side, curl: o.curl, thumbOut: o.thumbOut });
}

/**
 * Hand at the wrist (x, y); ang = direction wrist -> fingers. mode: fist | open | point | grip | wave | flat
 * o.curl: [c0..c3] finger curl 0..1 for open hands, o.side mirrors the thumb.
 */
export function hand(ctx, x, y, ang, sz, mode, skin, q = 2, o = {}) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(ang - Math.PI / 2);
  ctx.scale(o.side === 1 ? -1 : 1, 1); // thumb towards the body side
  const lit = shade(skin, 0.2), drk = shade(skin, -0.32);
  const fillG = () => { const g = ctx.createLinearGradient(-sz * 0.6, 0, sz * 0.6, 0); g.addColorStop(0, drk); g.addColorStop(0.35, skin); g.addColorStop(0.7, lit); g.addColorStop(1, shade(skin, -0.15)); return g; };
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  if (mode === 'open' || mode === 'wave' || mode === 'flat') {
    const curl = o.curl || [0, 0, 0, 0];
    const spread = mode === 'flat' ? 0.06 : 0.2;
    // fingers
    for (let i = 0; i < 4; i++) {
      const a = (i - 1.5) * spread, L = sz * (i === 1 || i === 2 ? 0.78 : 0.66) * (1 - curl[i] * 0.55);
      const bx = (i - 1.5) * sz * 0.2, by = sz * 0.62;
      limb(ctx, bx, by, bx + Math.sin(a) * L, by + Math.cos(a) * L, sz * 0.22, sz * 0.18, curl[i] * 3);
      ctx.fillStyle = fillG(); ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = INK; ctx.stroke();
      if (q > 1 && curl[i] < 0.5) { circle(ctx, bx + Math.sin(a) * L * 0.92, by + Math.cos(a) * L * 0.92, sz * 0.05); ctx.fillStyle = rgba('#ffffff', 0.5); ctx.fill(); }
    }
    // palm
    blob(ctx, [[-sz * 0.42, 0], [sz * 0.42, 0], [sz * 0.48, sz * 0.5], [sz * 0.3, sz * 0.72], [-sz * 0.3, sz * 0.72], [-sz * 0.48, sz * 0.5]], 0.6);
    ctx.fillStyle = fillG(); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
    // thumb
    limb(ctx, -sz * 0.4, sz * 0.25, -sz * 0.75, sz * 0.62, sz * 0.26, sz * 0.2, -2);
    ctx.fillStyle = fillG(); ctx.fill(); ctx.lineWidth = 1.6; ctx.stroke();
    if (q > 0) { ctx.beginPath(); ctx.moveTo(-sz * 0.1, sz * 0.2); ctx.quadraticCurveTo(-sz * 0.2, sz * 0.45, -sz * 0.05, sz * 0.6); ctx.strokeStyle = rgba(INK, 0.35); ctx.lineWidth = 1; ctx.stroke(); }
  } else {
    // fist / grip / point
    blob(ctx, [[-sz * 0.45, -sz * 0.02], [sz * 0.42, -sz * 0.02], [sz * 0.55, sz * 0.45], [sz * 0.42, sz * 0.92], [-sz * 0.1, sz * 0.98], [-sz * 0.52, sz * 0.62]], 0.55);
    ctx.fillStyle = fillG(); ctx.fill(); ctx.lineWidth = 2.2; ctx.strokeStyle = INK; ctx.stroke();
    if (q > 0) {
      ctx.beginPath();
      for (let i = 0; i < 3; i++) { const fx = -sz * 0.2 + i * sz * 0.24; ctx.moveTo(fx, sz * 0.62); ctx.quadraticCurveTo(fx + sz * 0.05, sz * 0.8, fx + sz * 0.02, sz * 0.94); }
      ctx.strokeStyle = rgba(INK, 0.6); ctx.lineWidth = 1.2; ctx.stroke();
      // knuckle highlights
      if (q > 1) {
        ctx.fillStyle = rgba('#ffffff', 0.28);
        for (let i = 0; i < 4; i++) { circle(ctx, -sz * 0.3 + i * sz * 0.22, sz * 0.58, sz * 0.07); ctx.fill(); }
      }
    }
    // thumb wrapped over the fingers
    limb(ctx, -sz * 0.45, sz * 0.2, -sz * 0.05, sz * 0.62, sz * 0.26, sz * 0.22, 2.5);
    ctx.fillStyle = fillG(); ctx.fill(); ctx.lineWidth = 1.7; ctx.strokeStyle = INK; ctx.stroke();
    if (mode === 'point') {
      limb(ctx, sz * 0.32, sz * 0.62, sz * 0.38, sz * 1.45, sz * 0.24, sz * 0.19, 0);
      ctx.fillStyle = fillG(); ctx.fill(); ctx.lineWidth = 1.7; ctx.strokeStyle = INK; ctx.stroke();
      if (q > 1) { ellipse(ctx, sz * 0.38, sz * 1.36, sz * 0.06, sz * 0.05); ctx.fillStyle = rgba('#fff3e8', 0.8); ctx.fill(); }
    }
  }
  ctx.restore();
}

/**
 * A leg: trousers from the hip to the knee, winingas (leg wraps) to the ankle, a turnshoe.
 * L: { hx, hy, kx, ky, fx, fy } o: { trousers, wrap, wrapDark, shoe, w, q, side, tex, hideFoot }
 */
export function leg(ctx, L, o) {
  const q = o.q ?? 2, w = o.w ?? 34;
  const { hx, hy, kx, ky, fx, fy } = L;
  // shin + wraps
  if (o.wrap) {
    shape(ctx, () => limb(ctx, kx, ky, fx, fy - 8, w * 0.72, w * 0.5, 0), {
      fill: crossGrad(ctx, kx, ky, fx, fy, w * 0.7, [[0, shade(o.wrap, 0.25)], [0.55, o.wrap], [1, shade(o.wrap, -0.4)]]), q, lw: 2.5,
    });
    if (q > 0) {
      ctx.save(); limb(ctx, kx, ky, fx, fy - 8, w * 0.72, w * 0.5, 0); ctx.clip();
      ctx.beginPath();
      const n = q > 1 ? 9 : 5, dx = fx - kx, dy = fy - 8 - ky;
      for (let i = 0; i <= n; i++) {
        const u = i / n, x = kx + dx * u, y = ky + dy * u, ww = lerp(w * 0.72, w * 0.5, u) * 0.6;
        ctx.moveTo(x - ww, y + 4); ctx.lineTo(x + ww, y - 5);
      }
      ctx.strokeStyle = o.wrapDark || shade(o.wrap, -0.45); ctx.lineWidth = 2; ctx.stroke();
      ctx.restore();
    }
  }
  // thigh (baggy trousers)
  shape(ctx, () => limb(ctx, hx, hy, kx, ky + 4, w, w * 0.78, o.side * 3), {
    fill: crossGrad(ctx, hx, hy, kx, ky, w, [[0, shade(o.trousers, 0.2)], [0.5, o.trousers], [1, shade(o.trousers, -0.4)]]),
    shadow: rgba('#000000', 0.2), sd: 8, q, lw: 2.8, tex: o.tex,
  });
  if (q > 0) {
    fold(ctx, [[hx + o.side * 4, hy + 18], [lerp(hx, kx, 0.5) - o.side * 3, lerp(hy, ky, 0.55)], [kx + o.side * 2, ky - 6]], rgba(shade(o.trousers, -0.6), 0.55), rgba(shade(o.trousers, 0.4), 0.35), 1.6);
  }
  if (!o.hideFoot) shoe(ctx, fx, fy, o.side, o.shoe || '#4a2e1c', q, o.shoeW || w * 0.62);
}
/** Leather turnshoe, toe pointing outward a little. */
export function shoe(ctx, x, y, side, col, q = 2, w = 22) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(side, 1);
  const path = () => blob(ctx, [[-w * 0.45, -w * 0.7], [w * 0.35, -w * 0.7], [w * 0.9, -w * 0.25], [w * 1.05, 0], [-w * 0.55, 0], [-w * 0.6, -w * 0.35]], 0.55);
  shape(ctx, path, { fill: crossGrad(ctx, 0, -w, 0, 0, w * 2, [[0, shade(col, 0.3)], [1, shade(col, -0.35)]]), q, lw: 2.6, rim: rgba('#ffe7c2', 0.35), rw: 2 });
  if (q > 0) {
    ctx.beginPath(); ctx.moveTo(-w * 0.5, -w * 0.52); ctx.quadraticCurveTo(w * 0.1, -w * 0.38, w * 0.5, -w * 0.62);
    ctx.strokeStyle = rgba(INK, 0.6); ctx.lineWidth = 1.4; ctx.stroke();
    if (q > 1) { ctx.beginPath(); ctx.setLineDash([2, 3]); ctx.moveTo(-w * 0.5, -w * 0.08); ctx.lineTo(w * 0.9, -w * 0.08); ctx.strokeStyle = rgba(shade(col, 0.5), 0.6); ctx.lineWidth = 1; ctx.stroke(); ctx.setLineDash([]); }
  }
  ctx.restore();
}

/** Standard leg joints for standing / walking / kneeling. */
export function legPts(P, side, hipY, o = {}) {
  const hx = side * (o.hipX ?? 22), sep = o.footX ?? 30;
  const walk = P.walk * Math.sin(P.t * 11 + (side > 0 ? Math.PI : 0));
  let fx = side * sep + walk * 6, fy = -Math.max(0, walk) * 10;
  let kx = side * (sep * 0.85), ky = lerp(hipY, fy, 0.5) - 2;
  const k = P.kneel;
  if (k > 0) {
    if (side < 0) { // knee to the ground
      kx = lerp(kx, side * 26, k); ky = lerp(ky, -12, k);
      fx = lerp(fx, side * 34, k); fy = lerp(fy, -4, k);
    } else { // knee up, foot planted
      kx = lerp(kx, side * 48, k); ky = lerp(ky, -62, k);
      fx = lerp(fx, side * 44, k);
    }
  }
  return { hx, hy: hipY, kx, ky, fx, fy, hideFoot: side < 0 && k > 0.6 };
}

// ------------------------------------------------------------------ head & face

/**
 * Face features on a head of radius r centred at (0, 0) (caller translated/rotated).
 * o: { skin, ink, iris, browColor, browW, browT, lash, nose: 'button'|'long'|'bulb', mouthW, mouthY, lip, freckles, wrinkles (age 0..1), blushC, turn }
 */
export function face(ctx, P, r, o) {
  const F = P.face, q = P.q, turn = o.turn ?? 0;
  const skin = o.skin;
  const ex = r * (o.eyeX ?? 0.36), ey = r * (o.eyeY ?? -0.02), er = r * (o.eyeR ?? 0.185);
  // cheeks
  if (q > 0) {
    const bc = o.blushC || '#e86a5a';
    for (const sd of [-1, 1]) {
      const cx = sd * r * 0.52 + turn, cy = r * 0.3;
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 0.3);
      g.addColorStop(0, rgba(bc, 0.18 + F.cheek * 0.32)); g.addColorStop(1, rgba(bc, 0));
      ctx.fillStyle = g; ctx.fillRect(cx - r * 0.3, cy - r * 0.3, r * 0.6, r * 0.6);
    }
  }
  // freckles
  if (o.freckles && q > 1) {
    const R = rngA(31);
    ctx.fillStyle = rgba(shade(skin, -0.45), 0.55);
    for (let i = 0; i < 16; i++) {
      const sd = i % 2 ? 1 : -1;
      circle(ctx, sd * r * (0.28 + R() * 0.34) + turn, r * (0.12 + R() * 0.2), 0.9 + R() * 0.9); ctx.fill();
    }
  }
  // eyes
  const look = { x: P.look.x, y: P.look.y + (P.mood === 'think' ? -0.6 : 0) + P.droop * 0.5 };
  const lidBase = F.lid;
  for (const sd of [-1, 1]) {
    const x = sd * ex + turn * (1 + sd * 0.15), y = ey;
    const lidT = clamp(lidBase + (F.asym > 0.3 && sd > 0 ? 0.25 * F.asym : 0));
    const closedNow = clamp(Math.max(F.blink, lidT));
    if (closedNow > 0.88) {
      // closed eye: a happy arc when smiling, a soft lid line otherwise
      ctx.save(); ctx.translate(x, y); ctx.rotate(-F.tilt * sd * 0.8);
      ctx.beginPath();
      const happyArc = F.mouth === 'grin' || F.mouth === 'smile' || F.squint > 0.4;
      if (happyArc) { ctx.moveTo(-er * 1.05, er * 0.25); ctx.quadraticCurveTo(0, -er * 0.75, er * 1.05, er * 0.25); }
      else { ctx.moveTo(-er * 1.05, 0); ctx.quadraticCurveTo(0, er * 0.6, er * 1.05, 0); }
      ctx.strokeStyle = o.ink || INK; ctx.lineWidth = er * 0.32; ctx.lineCap = 'round'; ctx.stroke();
      if (o.lash) { ctx.beginPath(); ctx.moveTo(sd * er * 0.95, happyArc ? er * 0.15 : er * 0.1); ctx.lineTo(sd * er * 1.4, happyArc ? -er * 0.1 : er * 0.3); ctx.lineWidth = er * 0.2; ctx.stroke(); }
      ctx.restore();
    } else eye(ctx, x, y, {
      r: er, look, blink: F.blink, lidTop: lidT, lidAngle: -F.tilt * sd * 0.8, ink: o.ink || INK,
      irisColor: o.iris || '#4c7fc0', skin: shade(skin, -0.04), lash: false, squint: F.squint, iris: o.irisR || 0.7, pupil: P.mood === 'surprised' ? 0.32 : 0.46,
    });
    // lash line (thick upper lid edge)
    const cl = clamp(Math.max(F.blink, lidT));
    if (cl < 0.85) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(-F.tilt * sd * 0.8);
      const ly = -er * 1.12 + cl * er * 2.1;
      ctx.beginPath(); ctx.moveTo(-er * 1.08, ly * 0.4 + er * 0.1); ctx.quadraticCurveTo(0, ly - er * 0.45 * (1 - cl), er * 1.08, ly * 0.4 + er * 0.1);
      ctx.strokeStyle = o.ink || INK; ctx.lineWidth = er * (o.lash ? 0.36 : 0.26); ctx.lineCap = 'round'; ctx.stroke();
      if (o.lash) { ctx.beginPath(); ctx.moveTo(sd * er * 0.95, ly * 0.4 + er * 0.05); ctx.lineTo(sd * er * 1.4, ly * 0.4 - er * 0.3); ctx.lineWidth = er * 0.22; ctx.stroke(); }
      ctx.restore();
    }
    // upper lid crease
    if (q > 0) {
      ctx.beginPath(); ctx.arc(x, y + er * 0.1, er * 1.45, Math.PI * 1.2, Math.PI * 1.8);
      ctx.strokeStyle = rgba(shade(skin, -0.5), 0.45); ctx.lineWidth = 1.2; ctx.stroke();
    }
    // age lines
    if ((o.wrinkles || 0) > 0 && q > 0) {
      ctx.beginPath();
      for (let i = 0; i < 3; i++) { const a = (i - 1) * 0.35; ctx.moveTo(x + sd * er * 1.3, y + Math.sin(a) * er * 0.9); ctx.lineTo(x + sd * er * (1.75 + 0.1 * i), y + Math.sin(a) * er * 1.5); }
      ctx.moveTo(x - er * 0.8, y + er * 1.35); ctx.quadraticCurveTo(x, y + er * 1.75, x + er * 0.8, y + er * 1.35);
      ctx.strokeStyle = rgba(shade(skin, -0.5), 0.35 + o.wrinkles * 0.3); ctx.lineWidth = 1.1; ctx.stroke();
    }
    // brows
    const raise = F.brow + (F.asym > 0.3 ? (sd > 0 ? 0.45 : -0.2) * F.asym : 0);
    browA(ctx, x - sd * er * 0.1, y - er * 1.75 - (o.browLift || 0), er * 2.6, raise, F.tilt, sd, o.browColor || '#5a3a1c', o.browT || er * 0.55, q);
  }
  // forehead wrinkles (surprise / worry)
  if (F.wrinkle > 0.25 && q > 0 && !o.noForehead) {
    ctx.beginPath();
    for (let i = 0; i < 2; i++) { const yy = -r * (0.48 + i * 0.12); ctx.moveTo(-r * 0.25 + turn, yy); ctx.quadraticCurveTo(turn, yy - r * 0.05, r * 0.25 + turn, yy); }
    ctx.strokeStyle = rgba(shade(skin, -0.45), 0.4 * F.wrinkle); ctx.lineWidth = 1.2; ctx.stroke();
  }
  // nose
  nose(ctx, turn * 1.4, r * 0.16, r, o.nose || 'button', skin, q);
  // nasolabial folds
  if (q > 0 && (o.wrinkles || F.mouth === 'grin')) {
    ctx.beginPath();
    for (const sd of [-1, 1]) { ctx.moveTo(sd * r * 0.2 + turn, r * 0.26); ctx.quadraticCurveTo(sd * r * 0.32 + turn, r * 0.4, sd * r * 0.28 + turn, r * 0.52); }
    ctx.strokeStyle = rgba(shade(skin, -0.45), 0.4); ctx.lineWidth = 1.3; ctx.stroke();
  }
  // mouth
  if (!o.noMouth) mouthA(ctx, turn * 1.2, r * (o.mouthY ?? 0.48), r * (o.mouthW ?? 0.42), F, o);
}

/** Thick tapered eyebrow with hair texture. */
export function browA(ctx, x, y, w, raise, tilt, side, color, thick, q = 2) {
  ctx.save();
  ctx.translate(x, y - raise * w * 0.22);
  ctx.rotate(tilt * -side);
  ctx.scale(side, 1);
  // inner end at -w/2*side... build so inner end is towards the face centre (x<0 after mirror means inner)
  ctx.beginPath();
  ctx.moveTo(-w * 0.5, thick * 0.35);
  ctx.quadraticCurveTo(-w * 0.1, -thick * 1.25 - raise * 2.5, w * 0.52, -thick * 0.1);
  ctx.quadraticCurveTo(w * 0.05, -thick * 0.25 - raise * 2, -w * 0.5, thick * 0.35);
  ctx.closePath();
  // left part (inner) thicker: draw again shifted
  ctx.fillStyle = color; ctx.fill();
  ctx.lineWidth = thick * 0.55; ctx.strokeStyle = color; ctx.lineJoin = 'round'; ctx.stroke();
  if (q > 1) {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) { const u = -0.4 + i * 0.16, xx = u * w, yy = -thick * 0.5 * (1 - Math.abs(u)) - raise * 1.5; ctx.moveTo(xx - 2, yy + thick * 0.5); ctx.lineTo(xx + 3, yy - thick * 0.4); }
    ctx.strokeStyle = rgba(shade(color, 0.45), 0.55); ctx.lineWidth = 0.8; ctx.stroke();
  }
  ctx.restore();
}

export function nose(ctx, x, y, r, kind, skin, q) {
  ctx.save(); ctx.translate(x, y);
  const dk = shade(skin, -0.32);
  if (kind === 'bulb') {
    ellipse(ctx, 0, r * 0.02, r * 0.17, r * 0.15);
    ctx.fillStyle = (() => { const g = ctx.createRadialGradient(-r * 0.05, -r * 0.04, 1, 0, 0, r * 0.18); g.addColorStop(0, shade(skin, 0.25)); g.addColorStop(0.6, mix(skin, '#e0705a', 0.35)); g.addColorStop(1, shade(mix(skin, '#c8503a', 0.4), -0.2)); return g; })();
    ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = rgba(INK, 0.85); ctx.stroke();
    ctx.beginPath(); ctx.arc(-r * 0.12, r * 0.08, r * 0.06, 0.3, 2.6); ctx.moveTo(r * 0.18, r * 0.08); ctx.arc(r * 0.12, r * 0.08, r * 0.06, 0.55, 2.85);
    ctx.strokeStyle = rgba(INK, 0.6); ctx.lineWidth = 1.3; ctx.stroke();
  } else {
    const L = kind === 'long' ? 1.3 : 1;
    ctx.beginPath();
    ctx.moveTo(-r * 0.0, -r * 0.1 * L);
    ctx.quadraticCurveTo(r * 0.05, -r * 0.05, r * 0.11, r * 0.05);
    ctx.quadraticCurveTo(r * 0.12, r * 0.12, r * 0.04, r * 0.12);
    ctx.strokeStyle = rgba(INK, 0.8); ctx.lineWidth = 1.8; ctx.lineCap = 'round'; ctx.stroke();
    // shadow side
    ctx.beginPath(); ctx.moveTo(r * 0.03, -r * 0.08 * L); ctx.quadraticCurveTo(r * 0.12, -r * 0.02, r * 0.14, r * 0.07); ctx.lineTo(r * 0.06, r * 0.04); ctx.closePath();
    ctx.fillStyle = rgba(dk, 0.35); ctx.fill();
    ctx.beginPath(); ctx.arc(-r * 0.08, r * 0.1, r * 0.05, 0.2, 2.8); ctx.strokeStyle = rgba(INK, 0.5); ctx.lineWidth = 1.3; ctx.stroke();
    if (q > 1) { ellipse(ctx, r * 0.01, r * 0.03, r * 0.04, r * 0.025); ctx.fillStyle = rgba('#ffffff', 0.45); ctx.fill(); }
  }
  ctx.restore();
}

/** Mouth with lips; shapes from the kit plus nicer smile/grin. */
export function mouthA(ctx, x, y, w, F, o = {}) {
  const lip = o.lip || '#b4505a';
  const opts = { ink: o.ink || INK, lip, inside: o.inside || '#5a1a22', tongue: '#d8687a' };
  const sh = F.mouth;
  if ((sh === 'smile' || sh === 'flat' || sh === 'smirk') && F.open < 0.15) {
    ctx.save(); ctx.lineCap = 'round';
    ctx.beginPath();
    if (sh === 'smile') { ctx.moveTo(x - w / 2, y - w * 0.06); ctx.quadraticCurveTo(x, y + w * 0.3, x + w / 2, y - w * 0.06); }
    else if (sh === 'flat') { ctx.moveTo(x - w * 0.4, y + w * 0.02); ctx.quadraticCurveTo(x, y - w * 0.03, x + w * 0.4, y + w * 0.04); }
    else { ctx.moveTo(x - w * 0.45, y + w * 0.06); ctx.quadraticCurveTo(x + w * 0.1, y + w * 0.16, x + w * 0.52, y - w * 0.16); }
    ctx.strokeStyle = opts.ink; ctx.lineWidth = Math.max(2, w * 0.09); ctx.stroke();
    // lower lip hint
    ctx.beginPath(); ctx.moveTo(x - w * 0.2, y + w * (sh === 'smile' ? 0.26 : 0.16)); ctx.quadraticCurveTo(x, y + w * (sh === 'smile' ? 0.34 : 0.24), x + w * 0.2, y + w * (sh === 'smile' ? 0.26 : 0.16));
    ctx.strokeStyle = rgba(lip, 0.6); ctx.lineWidth = w * 0.08; ctx.stroke();
    // corner dimples
    if (sh !== 'flat') { ctx.beginPath(); ctx.arc(x + w * 0.53, y - w * 0.1, w * 0.06, -0.5, 1.6); if (sh === 'smile') { ctx.moveTo(x - w * 0.5, y - w * 0.16); ctx.arc(x - w * 0.53, y - w * 0.1, w * 0.06, Math.PI + 0.5, Math.PI - 1.6, true); } ctx.strokeStyle = rgba(opts.ink, 0.6); ctx.lineWidth = 1.2; ctx.stroke(); }
    ctx.restore();
    return;
  }
  if (sh === 'o') { kitMouth(ctx, x, y, w * 1.05, 'o', F.open, opts); return; }
  // open shapes: corners (cy), upper edge dip (top), lower edge depth (bot), teeth rows
  const op = F.open;
  let hw = w / 2, cy = 0, top = 0, bot = 0, upT = 0.3, loT = 0, tongue = true;
  switch (sh) {
    case 'grin': hw = w * 0.62; cy = -w * 0.16; top = -w * 0.02; bot = w * (0.5 + op * 0.12); upT = 0.32; break;
    case 'teeth': hw = w * 0.56; cy = w * 0.06; top = -w * 0.1; bot = w * (0.26 + op * 0.2); upT = 0.45; loT = 0.4; tongue = false; break;
    case 'wail': hw = w * 0.42; cy = w * 0.16; top = -w * 0.14; bot = w * (0.42 + op * 0.18); upT = 0.18; break;
    case 'frown': hw = w * 0.4; cy = w * 0.14; top = -w * 0.08; bot = w * (0.06 + op * 0.3); upT = 0.2; break;
    case 'flat': hw = w * 0.4; cy = 0; top = 0; bot = w * (0.06 + op * 0.3); upT = 0.25; break;
    case 'smirk': hw = w * 0.5; cy = -w * 0.08; top = 0.02 * w; bot = w * (0.12 + op * 0.3); upT = 0.3; break;
    default: hw = w * 0.52; cy = -w * 0.1; top = w * 0.02; bot = w * (0.16 + op * 0.32); upT = 0.3;
  }
  const L = x - hw, R = x + hw;
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(L, y + cy);
    ctx.bezierCurveTo(x - hw * 0.5, y + top, x + hw * 0.5, y + top, R, y + cy);
    ctx.bezierCurveTo(x + hw * 0.6, y + bot, x - hw * 0.6, y + bot, L, y + cy);
    ctx.closePath();
  };
  ctx.save();
  path(); ctx.fillStyle = opts.inside; ctx.fill();
  ctx.save(); path(); ctx.clip();
  const span = Math.max(bot - top, 1);
  if (tongue) { ellipse(ctx, x, y + bot - span * 0.05, hw * 0.55, span * 0.32); ctx.fillStyle = opts.tongue; ctx.fill(); }
  if (upT > 0) {
    ctx.beginPath(); ctx.moveTo(L, y + cy - 4); ctx.bezierCurveTo(x - hw * 0.5, y + top - 4, x + hw * 0.5, y + top - 4, R, y + cy - 4);
    ctx.lineTo(R, y + cy + span * upT * 0.5); ctx.bezierCurveTo(x + hw * 0.5, y + top + span * upT, x - hw * 0.5, y + top + span * upT, L, y + cy + span * upT * 0.5); ctx.closePath();
    ctx.fillStyle = '#fbf6ea'; ctx.fill();
    if (sh === 'teeth') { ctx.beginPath(); for (let i = -2; i <= 2; i++) { ctx.moveTo(x + i * hw * 0.3, y + top); ctx.lineTo(x + i * hw * 0.3, y + top + span * upT); } ctx.strokeStyle = rgba(opts.ink, 0.3); ctx.lineWidth = 1; ctx.stroke(); }
  }
  if (loT > 0) {
    ctx.beginPath(); ctx.moveTo(L, y + bot + 4); ctx.lineTo(R, y + bot + 4); ctx.lineTo(R, y + bot - span * loT); ctx.quadraticCurveTo(x, y + bot - span * loT - 3, L, y + bot - span * loT); ctx.closePath();
    ctx.fillStyle = '#efe6d2'; ctx.fill();
  }
  ctx.restore();
  path(); ctx.lineWidth = Math.max(2, w * 0.085); ctx.strokeStyle = opts.ink; ctx.lineJoin = 'round'; ctx.stroke();
  // lower lip
  ctx.beginPath(); ctx.moveTo(x - hw * 0.45, y + bot + w * 0.08); ctx.quadraticCurveTo(x, y + bot + w * 0.16, x + hw * 0.45, y + bot + w * 0.08);
  ctx.strokeStyle = rgba(lip, 0.55); ctx.lineWidth = w * 0.07; ctx.lineCap = 'round'; ctx.stroke();
  ctx.restore();
}

/** Ear at (x, y), side -1/1. */
export function ear(ctx, x, y, r, side, skin, q = 2) {
  ctx.save(); ctx.translate(x, y); ctx.scale(side, 1);
  ellipse(ctx, 0, 0, r * 0.62, r);
  ctx.fillStyle = (() => { const g = ctx.createRadialGradient(-r * 0.1, -r * 0.2, 1, 0, 0, r); g.addColorStop(0, shade(skin, 0.15)); g.addColorStop(0.7, mix(skin, '#e07a68', 0.25)); g.addColorStop(1, shade(skin, -0.25)); return g; })();
  ctx.fill(); ctx.lineWidth = 2.2; ctx.strokeStyle = INK; ctx.stroke();
  if (q > 0) { ctx.beginPath(); ctx.arc(-r * 0.05, -r * 0.05, r * 0.4, -1.6, 1.4); ctx.strokeStyle = rgba(shade(skin, -0.5), 0.7); ctx.lineWidth = 1.4; ctx.stroke(); }
  ctx.restore();
}

/** Head base shape path: round-ish skull with jaw (jaw 0 round .. 1 square, chin length). */
export function headPath(ctx, r, jaw = 0.4, chin = 1.0, cheek = 1) {
  const j = jaw;
  blob(ctx, [
    [0, -r * 1.02], [r * 0.72, -r * 0.82], [r * 0.98 * cheek, -r * 0.15], [r * (0.9 + 0.05 * j) * cheek, r * 0.38],
    [r * (0.55 + 0.25 * j), r * 0.78 * chin], [0, r * 0.98 * chin], [-r * (0.55 + 0.25 * j), r * 0.78 * chin],
    [-r * (0.9 + 0.05 * j) * cheek, r * 0.38], [-r * 0.98 * cheek, -r * 0.15], [-r * 0.72, -r * 0.82],
  ], 0.55);
}
/** Skin fill + shading for a head (call after headPath-producing fn). */
export function skinHead(ctx, pathFn, r, skin, q) {
  const g = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r * 1.15);
  g.addColorStop(0, shade(skin, 0.25)); g.addColorStop(0.55, skin); g.addColorStop(1, shade(skin, -0.28));
  shape(ctx, pathFn, { fill: g, shadow: rgba(shade(skin, -0.5), 0.3), sd: r * 0.16, rim: rgba('#fff1da', 0.55), rw: 2.5, q, lw: 3 });
}

/** Neck from shoulders to head. */
export function neck(ctx, x, y0, y1, w, skin, q) {
  shape(ctx, () => { ctx.beginPath(); ctx.moveTo(x - w / 2, y1); ctx.lineTo(x + w / 2, y1); ctx.lineTo(x + w * 0.56, y0); ctx.lineTo(x - w * 0.56, y0); ctx.closePath(); }, {
    fill: crossGrad(ctx, x - w, y0, x + w, y0, 0.0001, [[0, skin], [1, skin]]), q, lw: 2.5,
  });
  const g = ctx.createLinearGradient(0, y1, 0, y1 + (y0 - y1) * 0.6);
  g.addColorStop(0, rgba(shade(skin, -0.6), 0.55)); g.addColorStop(1, rgba(shade(skin, -0.6), 0));
  ctx.fillStyle = g; ctx.fillRect(x - w * 0.55, y1, w * 1.1, (y0 - y1) * 0.6);
}

/** Begin the character: contact shadow, global transforms. Returns a restore function. */
export function begin(ctx, P, o = {}) {
  ctx.save();
  ctx.globalAlpha *= P.alpha;
  contactShadow(ctx, P.x, 0, (o.shadowW ?? 120) * (1 + P.jump * 0.004), 18, 0.42 * (1 - P.jump * 0.012));
  ctx.translate(P.x + P.shake, 0);
}

/** Transform for the upper body (tilt around the hip, bob). */
export function upper(ctx, P, hipY) {
  ctx.translate(0, hipY);
  ctx.rotate(P.tilt);
  ctx.translate(0, -hipY);
}

/** Small motion lines / impact stars (for hits). */
export function impact(ctx, x, y, r, a, color = '#fff2b0') {
  if (a <= 0.02) return;
  ctx.save(); ctx.globalAlpha *= a; ctx.strokeStyle = color; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i < 7; i++) { const an = i / 7 * TAU + 0.3; ctx.moveTo(x + Math.cos(an) * r * 0.5, y + Math.sin(an) * r * 0.5); ctx.lineTo(x + Math.cos(an) * r, y + Math.sin(an) * r); }
  ctx.stroke(); ctx.restore();
}

export { TAU, clamp, lerp, smooth, easeOut, easeInOut, easeOutBack, bump, noise1, mix, shade, rgba, ellipse, circle, blob, curve, limb };
