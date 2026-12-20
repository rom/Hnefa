// Shared helpers of the four boss character modules (draugr, troll, hrafn,
// fenrir). Pure drawing / maths helpers, no state.
import { TAU, rng, clamp, lerp, smooth, easeOut, easeIn, easeInOut, bump, rgba } from '../kit.js';

/** Pre-computed deterministic random table: rand(seed, n) -> Float32Array of n values in [0,1). */
export function randTable(seed, n) {
  const r = rng(seed), a = new Float32Array(n);
  for (let i = 0; i < n; i++) a[i] = r();
  return a;
}

/** Piecewise progress: maps t from [a,b] to [0,1] (clamped). */
export const seg = (t, a, b) => clamp((t - a) / (b - a));

/**
 * Decompose the current action into smooth, named channels (all 0..1).
 *   enter   1 at the start of the entrance -> 0 when arrived
 *   hit     flinch envelope; shake: signed fast oscillation
 *   windup / strike / attack (overall envelope) for the power move
 *   cheer, place envelopes; defeat: 0 -> 1 (stays 1 when the action is over)
 */
export function actions(s) {
  const a = s.action, t = clamp(s.actionT);
  const r = { enter: 0, hit: 0, shake: 0, windup: 0, strike: 0, attack: 0, release: 0, cheer: 0, place: 0, defeat: 0, t };
  switch (a) {
    case 'enter': r.enter = 1 - easeInOut(t); break;
    case 'hit': {
      r.hit = t < 0.18 ? easeOut(t / 0.18) : 1 - smooth((t - 0.18) / 0.82);
      r.shake = Math.sin(t * 46) * (1 - t) * (1 - t);
      break;
    }
    case 'attack': {
      r.windup = t < 0.4 ? easeInOut(t / 0.4) : 1 - easeIn(seg(t, 0.4, 0.5));
      r.strike = t < 0.4 ? 0 : t < 0.52 ? easeOut(seg(t, 0.4, 0.52)) : 1 - smooth(seg(t, 0.72, 1));
      r.release = seg(t, 0.42, 1); // time since the blow landed (fx)
      r.attack = bump(t);
      break;
    }
    case 'cheer': r.cheer = t < 0.25 ? easeOutBackSoft(t / 0.25) : t > 0.8 ? 1 - smooth((t - 0.8) / 0.2) : 1; break;
    case 'place': r.place = t < 0.3 ? easeOut(t / 0.3) : t > 0.7 ? 1 - smooth((t - 0.7) / 0.3) : 1; break;
    case 'defeat': r.defeat = easeInOut(t); break;
    default: break;
  }
  return r;
}
function easeOutBackSoft(t) { const c1 = 1.2, c3 = c1 + 1; t = clamp(t); return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); }

/**
 * Blend facial parameters between the previous and current mood.
 * table: { mood: { key: number | string } }. Numbers lerp, strings switch half way.
 */
export function faceBlend(s, table, speed = 5) {
  const cur = table[s.mood] || table.idle, prev = table[s.prevMood] || table.idle;
  const k = smooth(s.moodT * speed);
  const out = {};
  for (const key in cur) {
    const a = prev[key], b = cur[key];
    out[key] = typeof b === 'number' ? lerp(typeof a === 'number' ? a : b, b, k) : (k < 0.5 && a !== undefined ? a : b);
  }
  out.k = k;
  return out;
}

/** Mood intensity in 0..1 for a given mood name (eases in, and out when it is left). */
export function moodAmt(s, m, speed = 5) {
  const k = smooth(s.moodT * speed);
  return (s.mood === m ? k : 0) + (s.prevMood === m && s.mood !== m ? 1 - k : 0);
}

/**
 * Fill the current path, light it (rim light on one side, core shadow on the
 * other, by stroking a clipped gradient band along the edge) and outline it.
 * o: { fill, ink, lw, rim, rimA, dark, darkA, ang (rad: direction of the light), cx, cy, R, band }
 */
export function paint(ctx, o) {
  ctx.fillStyle = o.fill;
  ctx.fill();
  if (o.rim || o.dark) {
    const ang = o.ang ?? -0.8, R = o.R || 100, c = Math.cos(ang), s = Math.sin(ang);
    const g = ctx.createLinearGradient(o.cx - c * R, o.cy - s * R, o.cx + c * R, o.cy + s * R);
    g.addColorStop(0, o.dark ? rgba(o.dark, o.darkA ?? 0.5) : 'rgba(0,0,0,0)');
    g.addColorStop(0.45, 'rgba(0,0,0,0)');
    g.addColorStop(0.62, 'rgba(0,0,0,0)');
    g.addColorStop(1, o.rim ? rgba(o.rim, o.rimA ?? 0.8) : 'rgba(0,0,0,0)');
    ctx.save();
    ctx.clip();
    ctx.lineWidth = o.band || R * 0.18;
    ctx.strokeStyle = g;
    ctx.stroke();
    ctx.restore();
  }
  if (o.ink) {
    ctx.lineWidth = o.lw || 3;
    ctx.strokeStyle = o.ink;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();
  }
}

/** Scale/mail ring pattern clipped to the current clip region (call inside save/clip). */
export function mailRings(ctx, x0, y0, w, h, r, dark, light, wave = 0) {
  ctx.lineWidth = Math.max(0.8, r * 0.32);
  const rows = Math.ceil(h / (r * 1.25)) + 1, cols = Math.ceil(w / (r * 1.6)) + 2;
  ctx.beginPath();
  for (let j = 0; j < rows; j++) {
    const y = y0 + j * r * 1.25;
    const off = (j & 1) * r * 0.8 + Math.sin(j * 0.7 + wave) * r * 0.2;
    for (let i = -1; i < cols; i++) {
      const x = x0 + i * r * 1.6 + off;
      ctx.moveTo(x + r * 0.75, y);
      ctx.arc(x, y, r * 0.75, 0, Math.PI);
    }
  }
  ctx.strokeStyle = dark; ctx.stroke();
  if (light) {
    ctx.lineWidth = Math.max(0.6, r * 0.18);
    ctx.beginPath();
    for (let j = 0; j < rows; j++) {
      const y = y0 + j * r * 1.25;
      const off = (j & 1) * r * 0.8 + Math.sin(j * 0.7 + wave) * r * 0.2;
      for (let i = -1; i < cols; i++) {
        const x = x0 + i * r * 1.6 + off;
        ctx.moveTo(x - r * 0.62, y + r * 0.3);
        ctx.arc(x, y, r * 0.68, Math.PI * 0.8, Math.PI * 0.55, true);
      }
    }
    ctx.strokeStyle = light; ctx.stroke();
  }
}

/** Branching crack (deterministic). amount 0..1 grows it. Returns nothing; strokes with color. */
export function crack(ctx, x, y, ang, len, seed, amount, color, lw = 2, glowCol = null) {
  if (amount <= 0.01) return;
  const r = rng(seed);
  const segs = [];
  const grow = (px, py, a, l, depth, w) => {
    let cx = px, cy = py;
    const n = 4 + Math.floor(r() * 3);
    for (let i = 0; i < n; i++) {
      const sl = (l / n) * (0.7 + r() * 0.6);
      a += (r() - 0.5) * 0.9;
      const nx = cx + Math.cos(a) * sl, ny = cy + Math.sin(a) * sl;
      segs.push([cx, cy, nx, ny, w, (depth * 0.25 + i / n * 0.6)]);
      if (depth < 2 && r() < 0.35) grow(nx, ny, a + (r() < 0.5 ? -1 : 1) * (0.6 + r() * 0.5), l * 0.45, depth + 1, w * 0.6);
      cx = nx; cy = ny;
    }
  };
  grow(x, y, ang, len, 0, lw);
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (glowCol) {
    ctx.strokeStyle = rgba(glowCol, 0.35);
    for (const sg of segs) {
      if (sg[5] > amount) continue;
      ctx.lineWidth = sg[4] * 3.2;
      ctx.beginPath(); ctx.moveTo(sg[0], sg[1]); ctx.lineTo(sg[2], sg[3]); ctx.stroke();
    }
  }
  ctx.strokeStyle = color;
  for (const sg of segs) {
    if (sg[5] > amount) continue;
    ctx.lineWidth = sg[4];
    ctx.beginPath(); ctx.moveTo(sg[0], sg[1]); ctx.lineTo(sg[2], sg[3]); ctx.stroke();
  }
  ctx.restore();
}

/**
 * Particles rising / falling in a box, looping. tbl: randTable(seed, n*4).
 * o: { n, x, y, w, h, speed (box heights per s, + = up), size, color, alpha, sway, t, shape:'dot'|'spark'|'shard'|'flake' }
 */
export function particles(ctx, tbl, o) {
  const n = Math.min(o.n, (tbl.length / 4) | 0);
  const dir = o.speed >= 0 ? -1 : 1, sp = Math.abs(o.speed);
  ctx.save();
  for (let i = 0; i < n; i++) {
    const a = tbl[i * 4], b = tbl[i * 4 + 1], c = tbl[i * 4 + 2], d = tbl[i * 4 + 3];
    const p = (o.t * sp * (0.6 + c * 0.8) + a) % 1;
    const life = Math.sin(p * Math.PI);
    const x = o.x + (b - 0.5) * o.w + Math.sin(o.t * (1 + d * 2) + i) * (o.sway || 0) * p;
    const y = o.y + (dir < 0 ? -p : p) * o.h;
    const sz = o.size * (0.5 + d) * (o.shape === 'spark' ? 1 : 0.6 + life * 0.6);
    const al = (o.alpha ?? 1) * life;
    if (al < 0.02) continue;
    if (o.shape === 'shard') {
      ctx.save(); ctx.translate(x, y); ctx.rotate(o.t * (2 + d * 4) + i);
      ctx.beginPath(); ctx.moveTo(0, -sz * 1.6); ctx.lineTo(sz * 0.6, 0); ctx.lineTo(0, sz * 1.6); ctx.lineTo(-sz * 0.6, 0); ctx.closePath();
      ctx.fillStyle = rgba(o.color, al); ctx.fill();
      ctx.lineWidth = 0.8; ctx.strokeStyle = rgba('#ffffff', al * 0.8); ctx.stroke();
      ctx.restore();
    } else if (o.shape === 'spark') {
      ctx.fillStyle = rgba(o.glow || o.color, al * 0.25);
      ctx.beginPath(); ctx.arc(x, y, sz * 2.6, 0, TAU); ctx.fill();
      ctx.fillStyle = rgba(o.color, al);
      ctx.beginPath(); ctx.arc(x, y, sz, 0, TAU); ctx.fill();
    } else if (o.shape === 'flake') {
      ctx.strokeStyle = rgba(o.color, al); ctx.lineWidth = Math.max(0.6, sz * 0.25);
      ctx.beginPath();
      for (let k = 0; k < 3; k++) {
        const an = k * Math.PI / 3 + o.t * 0.8 + i;
        ctx.moveTo(x - Math.cos(an) * sz, y - Math.sin(an) * sz); ctx.lineTo(x + Math.cos(an) * sz, y + Math.sin(an) * sz);
      }
      ctx.stroke();
    } else {
      ctx.fillStyle = rgba(o.color, al);
      ctx.beginPath(); ctx.arc(x, y, sz, 0, TAU); ctx.fill();
    }
  }
  ctx.restore();
}

/** Soft cloud/mist puff band: n puffs drifting horizontally around (x, y). */
export function mist(ctx, tbl, t, x, y, w, h, n, color, alpha, drift = 12) {
  for (let i = 0; i < n; i++) {
    const a = tbl[(i * 3) % tbl.length], b = tbl[(i * 3 + 1) % tbl.length], c = tbl[(i * 3 + 2) % tbl.length];
    const ph = (t * drift * (0.4 + c) / w + a) % 1;
    const px = x + (ph - 0.5) * w * 1.1;
    const py = y + (b - 0.5) * h + Math.sin(t * 0.7 + i) * h * 0.15;
    const r = h * (0.5 + c * 0.7);
    const al = alpha * Math.sin(ph * Math.PI);
    const g = ctx.createRadialGradient(px, py, 0, px, py, r);
    g.addColorStop(0, rgba(color, al));
    g.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = g;
    ctx.fillRect(px - r, py - r, r * 2, r * 2);
  }
}

/** Short fur/hair strokes following an outline (array of [x,y]); out: stroke length outward (sign flips). */
export function furEdge(ctx, pts, len, color, lw, seed = 1, wave = 0) {
  const r = rng(seed);
  ctx.beginPath();
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
    const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1;
    const nx = dy / L, ny = -dx / L;
    const k = Math.max(1, Math.round(L / (lw * 2.2)));
    for (let j = 0; j < k; j++) {
      const f = j / k, x = ax + dx * f, y = ay + dy * f;
      const l = len * (0.55 + r() * 0.7);
      const sw = Math.sin(wave + i * 0.7 + j) * l * 0.25;
      ctx.moveTo(x - nx * l * 0.3, y - ny * l * 0.3);
      ctx.quadraticCurveTo(x + nx * l * 0.5 + dx / L * sw, y + ny * l * 0.5 + dy / L * sw, x + nx * l + dx / L * sw * 1.6, y + ny * l + dy / L * sw * 1.6);
    }
  }
  ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.stroke();
}

/** Strand bundle (hair, beard): from (x,y) along direction with sway; n strands. */
export function strands(ctx, x, y, w, len, n, ang, sway, color, lw, seed = 3, curl = 0) {
  const r = rng(seed);
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const f = n === 1 ? 0.5 : i / (n - 1);
    const sx = x + (f - 0.5) * w, l = len * (0.7 + r() * 0.45);
    const a = ang + (f - 0.5) * 0.25 + (r() - 0.5) * 0.15;
    const sw = sway * (0.6 + r() * 0.8);
    const ex = sx + Math.cos(a) * l + sw, ey = y + Math.sin(a) * l;
    const mx = sx + Math.cos(a) * l * 0.5 + sw * 0.3 + curl * (f - 0.5) * l * 0.3, my = y + Math.sin(a) * l * 0.5;
    ctx.moveTo(sx, y);
    ctx.quadraticCurveTo(mx, my, ex, ey);
  }
  ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.stroke();
}

/** Four-point sparkle (specular glint). */
export function glint(ctx, x, y, r, color = '#ffffff', a = 1) {
  if (a <= 0.01) return;
  ctx.save();
  ctx.fillStyle = rgba(color, a);
  ctx.beginPath();
  ctx.moveTo(x, y - r); ctx.quadraticCurveTo(x, y, x + r * 0.28, y);
  ctx.quadraticCurveTo(x, y, x, y + r); ctx.quadraticCurveTo(x, y, x - r * 0.28, y);
  ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.moveTo(x - r * 0.7, y); ctx.quadraticCurveTo(x, y, x, y - r * 0.2);
  ctx.quadraticCurveTo(x, y, x + r * 0.7, y); ctx.quadraticCurveTo(x, y, x, y + r * 0.2);
  ctx.quadraticCurveTo(x, y, x - r * 0.7, y);
  ctx.fill();
  ctx.restore();
}

/** Small ice crystal cluster (hex prisms) at (x, y), size sz, rotation ang. */
export function iceCluster(ctx, x, y, sz, ang, seed, light = '#e8f8ff', mid = '#9fd4f0', dark = '#3f7fa8') {
  const r = rng(seed);
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
  const n = 3 + Math.floor(r() * 3);
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (r() - 0.5) * 1.6, l = sz * (0.5 + r() * 0.8), w = sz * (0.14 + r() * 0.12);
    ctx.save(); ctx.rotate(a + Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(-w, 0); ctx.lineTo(-w, -l * 0.8); ctx.lineTo(0, -l); ctx.lineTo(w, -l * 0.8); ctx.lineTo(w, 0); ctx.closePath();
    const g = ctx.createLinearGradient(-w, 0, w, 0);
    g.addColorStop(0, light); g.addColorStop(0.5, mid); g.addColorStop(1, dark);
    ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = Math.max(0.6, sz * 0.04); ctx.strokeStyle = rgba('#14324a', 0.8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-w * 0.3, -l * 0.1); ctx.lineTo(-w * 0.3, -l * 0.75);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

/** Tablet-weave trim band along a polyline (pattern of small diamonds). */
export function weaveBand(ctx, pts, w, base, pat, ink, seed = 0) {
  ctx.save();
  ctx.lineCap = 'butt'; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.lineWidth = w + 2; ctx.strokeStyle = ink; ctx.stroke();
  ctx.lineWidth = w; ctx.strokeStyle = base; ctx.stroke();
  ctx.fillStyle = pat;
  let acc = seed;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
    const L = Math.hypot(bx - ax, by - ay); if (L < 0.01) continue;
    const ux = (bx - ax) / L, uy = (by - ay) / L, step = w * 0.9;
    for (let d = (step - (acc % step)) % step; d < L; d += step) {
      const x = ax + ux * d, y = ay + uy * d, h = w * 0.32;
      ctx.beginPath();
      ctx.moveTo(x - ux * h, y - uy * h); ctx.lineTo(x - uy * h, y + ux * h);
      ctx.lineTo(x + ux * h, y + uy * h); ctx.lineTo(x + uy * h, y - ux * h); ctx.closePath();
      ctx.fill();
    }
    acc += L;
  }
  ctx.restore();
}

/** Glowing eye blob (for creatures): core + halo. */
export function glowEye(ctx, x, y, rx, ry, rot, core, halo, intensity, haloR) {
  if (intensity <= 0.01) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, haloR);
  g.addColorStop(0, rgba(halo, 0.55 * intensity));
  g.addColorStop(0.35, rgba(halo, 0.22 * intensity));
  g.addColorStop(1, rgba(halo, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - haloR, y - haloR, haloR * 2, haloR * 2);
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, TAU);
  const g2 = ctx.createRadialGradient(x, y, 0, x, y, Math.max(rx, ry));
  g2.addColorStop(0, rgba('#ffffff', intensity));
  g2.addColorStop(0.45, rgba(core, intensity));
  g2.addColorStop(1, rgba(halo, intensity * 0.9));
  ctx.fillStyle = g2; ctx.fill();
}

export { TAU, clamp, lerp, smooth, easeOut, easeIn, easeInOut, bump };

/** Two-bone IK: shoulder (sx,sy) -> hand (hx,hy) with segment lengths l1,l2; bend +1/-1 picks the elbow side. Returns [ex, ey]. */
export function ik(sx, sy, hx, hy, l1, l2, bend = 1) {
  const dx = hx - sx, dy = hy - sy;
  let d = Math.hypot(dx, dy);
  const maxD = (l1 + l2) * 0.999;
  if (d > maxD) d = maxD;
  if (d < 1e-3) return [sx + l1, sy];
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  const ux = dx / Math.hypot(dx, dy), uy = dy / Math.hypot(dx, dy);
  return [sx + ux * a - uy * h * bend, sy + uy * a + ux * h * bend];
}

/**
 * Parametric mouth (blends smoothly between moods).
 * p: { curve -1..1 (frown..smile), open 0..1, asym -1..1 (smirk), teeth 0..1, fang 0..1, round 0..1 ('o') }
 * c: { ink, inside, tongue, tooth, lip, lw }
 */
export function mouthP(ctx, x, y, w, p, c) {
  const hw = w / 2 * (1 - (p.round || 0) * 0.45);
  const cu = p.curve || 0, op = Math.max(0, p.open || 0), as = p.asym || 0;
  const lx = x - hw, ly = y - cu * w * 0.22 + as * w * 0.14;
  const rx = x + hw, ry = y - cu * w * 0.22 - as * w * 0.14;
  const topY = y + cu * w * 0.1 - op * w * (0.1 + (p.round || 0) * 0.25);
  const botY = y + cu * w * 0.12 + op * w * 0.7;
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const lw = c.lw || Math.max(1.5, w * 0.07);
  if (op < 0.04) {
    ctx.beginPath(); ctx.moveTo(lx, ly); ctx.quadraticCurveTo(x + as * w * 0.1, topY + cu * w * 0.12, rx, ry);
    ctx.lineWidth = lw; ctx.strokeStyle = c.ink; ctx.stroke();
  } else {
    const path = () => {
      ctx.beginPath(); ctx.moveTo(lx, ly);
      ctx.quadraticCurveTo(x + as * w * 0.1, topY * 2 - (ly + ry) / 2, rx, ry);
      ctx.quadraticCurveTo(x, botY * 2 - (ly + ry) / 2, lx, ly);
      ctx.closePath();
    };
    path();
    ctx.fillStyle = c.inside; ctx.fill();
    ctx.save(); ctx.clip();
    if (c.tongue) { ctx.beginPath(); ctx.ellipse(x, botY + w * 0.05, hw * 0.55, w * 0.18 * (0.4 + op), 0, 0, Math.PI * 2); ctx.fillStyle = c.tongue; ctx.fill(); }
    const tooth = c.tooth || '#f4ecd6';
    const ucx = x + as * w * 0.1, ucy = topY * 2 - (ly + ry) / 2, bcy = botY * 2 - (ly + ry) / 2;
    const q = (t, a0, c0, b0) => (1 - t) * (1 - t) * a0 + 2 * (1 - t) * t * c0 + t * t * b0;
    if ((p.teeth || 0) > 0.05) {
      const th = w * 0.2 * p.teeth;
      ctx.beginPath(); ctx.moveTo(lx, ly); ctx.quadraticCurveTo(ucx, ucy, rx, ry);
      ctx.lineWidth = th * 1.5; ctx.strokeStyle = tooth; ctx.stroke();
      if (op > 0.3) {
        ctx.beginPath(); ctx.moveTo(lx, ly); ctx.quadraticCurveTo(x, bcy, rx, ry);
        ctx.lineWidth = th * 0.8; ctx.stroke();
      }
      ctx.lineWidth = Math.max(0.8, w * 0.02); ctx.strokeStyle = c.toothLine || 'rgba(60,40,30,0.5)';
      ctx.beginPath();
      for (let i = 1; i < 7; i++) {
        const t = i / 7, xx = q(t, lx, ucx, rx), yy = q(t, ly, ucy, ry);
        ctx.moveTo(xx, yy - 2); ctx.lineTo(xx, yy + th);
        if (op > 0.3) { const by = q(t, ly, bcy, ry); const bx = q(t, lx, x, rx); ctx.moveTo(bx, by + 2); ctx.lineTo(bx, by - th * 0.65); }
      }
      ctx.stroke();
    }
    if ((p.fang || 0) > 0.05) {
      ctx.fillStyle = tooth;
      for (const sd of [-1, 1]) {
        const fx = x + sd * hw * 0.62, fy = lerp(topY, sd < 0 ? ly : ry, 0.6) - 2;
        ctx.beginPath(); ctx.moveTo(fx - w * 0.06, fy - 4); ctx.lineTo(fx + w * 0.06, fy - 4); ctx.lineTo(fx, fy + w * 0.22 * p.fang); ctx.closePath(); ctx.fill();
      }
    }
    ctx.restore();
    path();
    ctx.lineWidth = lw; ctx.strokeStyle = c.ink; ctx.stroke();
  }
  // corner creases
  ctx.lineWidth = lw * 0.7; ctx.strokeStyle = c.ink;
  ctx.beginPath();
  ctx.moveTo(lx - 2, ly - 3 + cu * 2); ctx.quadraticCurveTo(lx - 5, ly, lx - 3, ly + 4 - cu * 2);
  ctx.moveTo(rx + 2, ry - 3 + cu * 2); ctx.quadraticCurveTo(rx + 5, ry, rx + 3, ry + 4 - cu * 2);
  ctx.stroke();
  ctx.restore();
}

/** Wavy hair strands: n strands from a segment [x0,y0]-[x1,y1] going down by len, waving with amp. */
export function wavyStrands(ctx, x0, y0, x1, y1, len, n, amp, phase, color, lw, sway = 0) {
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const f = n === 1 ? 0.5 : i / (n - 1);
    let x = lerp(x0, x1, f), y = lerp(y0, y1, f);
    ctx.moveTo(x, y);
    const L = len * (0.75 + 0.25 * Math.sin(i * 2.3));
    const steps = 4;
    for (let k = 1; k <= steps; k++) {
      const g = k / steps;
      const nx = x + Math.sin(phase + i * 1.7 + g * 4) * amp * g + sway * g * g;
      const ny = lerp(y0, y1, f) + L * g;
      ctx.quadraticCurveTo((x + nx) / 2 + Math.cos(phase + i + k) * amp * 0.5, (y + ny) / 2, nx, ny);
      x = nx; y = ny;
    }
  }
  ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.stroke();
}

/** Blend a per-mood table of numeric records between the previous and current mood. */
export function moodTable(s, T, speed = 4) {
  const cur = T[s.mood] || T.idle, prev = T[s.prevMood] || T.idle;
  const k = smooth(s.moodT * speed), o = {};
  for (const key in cur) o[key] = lerp(prev[key] ?? cur[key], cur[key], k);
  return o;
}
/** IK elbow on the outer side (side -1 = viewer's left, +1 = viewer's right). */
export function elbowOut(sx, sy, hx, hy, l1, l2, side, down = 0.3) {
  const a = ik(sx, sy, hx, hy, l1, l2, 1), b = ik(sx, sy, hx, hy, l1, l2, -1);
  return (a[0] - b[0]) * side + (a[1] - b[1]) * down > 0 ? a : b;
}
/** Lerp a pose record toward a target record by k (only keys present in target). */
export function toward(p, target, k) {
  if (k <= 0) return p;
  for (const key in target) p[key] = lerp(p[key], target[key], k);
  return p;
}
