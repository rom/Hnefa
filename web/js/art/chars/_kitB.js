// Shared helpers of character group B (halla, orm, hild, knut, bersi).
// Pure drawing + pose maths; no state except cached random tables.
import {
  TAU, clamp, lerp, smooth, easeOut, easeInOut, bump, mix, shade, rgba,
  ellipse, circle, limb, curve,
} from '../kit.js';

export const INK = '#26170f';

// ---------------------------------------------------------------- random tables

const RT = new Map();
/** Cached deterministic random table (values 0..1). */
export function rtab(seed, n = 256) {
  const k = seed * 4096 + n;
  let a = RT.get(k);
  if (!a) {
    a = new Float32Array(n);
    let x = (seed * 2654435761) >>> 0 || 1;
    for (let i = 0; i < n; i++) {
      x = (x + 0x6d2b79f5) >>> 0;
      let t = x;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      a[i] = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    RT.set(k, a);
  }
  return a;
}

// ---------------------------------------------------------------- painting

/**
 * Paint the current path: fill, inner core shadow (lower right), rim light
 * (right edge) and an outline. box = [x0, y0, x1, y1] (bounds of the shape).
 * o: { box, q, shade (alpha), sw (shadow band), rim (colour|null), ra, rw, ink (|null), lw, hl (alpha of top-left highlight) }
 */
export function paint(ctx, fill, o = {}) {
  ctx.fillStyle = fill;
  ctx.fill();
  const q = o.q ?? 2;
  if (q > 0 && o.box) {
    const b = o.box;
    ctx.save();
    ctx.clip();
    const sa = o.shade ?? 0.32;
    if (sa > 0) {
      const g = ctx.createLinearGradient(b[0], b[1], b[2], b[3]);
      g.addColorStop(0, 'rgba(28,12,22,0)');
      g.addColorStop(0.45, 'rgba(28,12,22,0)');
      g.addColorStop(1, `rgba(28,12,22,${sa})`);
      ctx.lineWidth = o.sw ?? 18;
      ctx.strokeStyle = g;
      ctx.stroke();
    }
    if (o.hl) {
      const g = ctx.createLinearGradient(b[0], b[1], b[2], b[3]);
      g.addColorStop(0, `rgba(255,248,230,${o.hl})`);
      g.addColorStop(0.35, 'rgba(255,248,230,0)');
      ctx.lineWidth = o.hw ?? 10;
      ctx.strokeStyle = g;
      ctx.stroke();
    }
    if (o.rim !== null) {
      const rc = o.rim || '#fff0d2';
      const g = ctx.createLinearGradient(b[0], 0, b[2], 0);
      g.addColorStop(0, rgba(rc, 0));
      g.addColorStop(0.7, rgba(rc, 0));
      g.addColorStop(1, rgba(rc, o.ra ?? 0.6));
      ctx.lineWidth = o.rw ?? 7;
      ctx.strokeStyle = g;
      ctx.stroke();
    }
    ctx.restore();
  }
  if (o.ink !== null) {
    ctx.lineWidth = o.lw ?? 2.6;
    ctx.strokeStyle = o.ink || INK;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();
  }
}

/** Vertical light-to-dark gradient of one colour. */
export function vg(ctx, y0, y1, c, l = 0.18, d = 0.28) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, shade(c, l));
  g.addColorStop(0.5, c);
  g.addColorStop(1, shade(c, -d));
  return g;
}
/** Horizontal (left lit) gradient of one colour. */
export function hg(ctx, x0, x1, c, l = 0.2, d = 0.3) {
  const g = ctx.createLinearGradient(x0, 0, x1, 0);
  g.addColorStop(0, shade(c, l));
  g.addColorStop(0.45, c);
  g.addColorStop(1, shade(c, -d));
  return g;
}
/** Radial volume gradient lit from the upper left. */
export function rg(ctx, x, y, r, c, l = 0.3, d = 0.35) {
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.05, x, y, r * 1.1);
  g.addColorStop(0, shade(c, l));
  g.addColorStop(0.55, c);
  g.addColorStop(1, shade(c, -d));
  return g;
}
/** Polished metal gradient along a direction. */
export function metal(ctx, x0, y0, x1, y1, c) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, shade(c, -0.35));
  g.addColorStop(0.28, shade(c, 0.25));
  g.addColorStop(0.4, shade(c, 0.65));
  g.addColorStop(0.5, shade(c, 0.1));
  g.addColorStop(0.75, shade(c, -0.15));
  g.addColorStop(1, shade(c, -0.45));
  return g;
}
/** Four-pointed glint. */
export function glint(ctx, x, y, r, a = 1) {
  if (a <= 0.02) return;
  ctx.save();
  ctx.globalAlpha *= a;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x, y, x + r * 0.32, y);
  ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r * 0.32, y);
  ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.moveTo(x - r * 0.75, y);
  ctx.quadraticCurveTo(x, y, x, y - r * 0.25);
  ctx.quadraticCurveTo(x, y, x + r * 0.75, y);
  ctx.quadraticCurveTo(x, y, x, y + r * 0.25);
  ctx.quadraticCurveTo(x, y, x - r * 0.75, y);
  ctx.fill();
  ctx.restore();
}
/** Thin fold / crease lines: each line is [[x,y]...]; a dark stroke with a light companion. */
export function folds(ctx, lines, dark = 'rgba(30,14,20,0.32)', light = 'rgba(255,240,220,0.16)', lw = 2) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = light;
  ctx.lineWidth = lw * 1.2;
  for (const l of lines) { ctx.save(); ctx.translate(-1.6, 0.4); curve(ctx, l); ctx.stroke(); ctx.restore(); }
  ctx.strokeStyle = dark;
  ctx.lineWidth = lw;
  for (const l of lines) { curve(ctx, l); ctx.stroke(); }
}
/** Soft contact shadow under the feet. */
export function floorShadow(ctx, rx, ry, a = 0.38, x = 0) {
  const g = ctx.createRadialGradient(x, 0, 0, x, 0, rx);
  g.addColorStop(0, `rgba(10,6,4,${a})`);
  g.addColorStop(0.55, `rgba(10,6,4,${a * 0.5})`);
  g.addColorStop(1, 'rgba(10,6,4,0)');
  ctx.save();
  ctx.translate(x, 0);
  ctx.scale(1, ry / rx);
  ctx.fillStyle = g;
  ctx.fillRect(-rx, -rx, rx * 2, rx * 2);
  ctx.restore();
}

// ---------------------------------------------------------------- texture strokes

/** Many short strokes along a polyline, pointing along its normal (fur edge). */
export function furEdge(ctx, pts, o = {}) {
  const tab = rtab(o.seed ?? 7, 512);
  const step = o.step ?? 4, len = o.len ?? 10, side = o.side ?? 1, sway = o.sway ?? 0;
  ctx.beginPath();
  let k = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
    const dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy) || 1;
    const nx = (-dy / d) * side, ny = (dx / d) * side;
    for (let u = 0; u < d; u += step) {
      const r1 = tab[k++ & 511], r2 = tab[k++ & 511];
      const x = ax + (dx * u) / d, y = ay + (dy * u) / d;
      const l = len * (0.55 + r1 * 0.75);
      const a = Math.atan2(ny, nx) + (r2 - 0.5) * 0.9 + sway * (0.5 + r1);
      ctx.moveTo(x - nx * l * 0.35, y - ny * l * 0.35);
      ctx.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + dx / d * 2, y + Math.sin(a) * l * 0.5 + dy / d * 2,
        x + Math.cos(a) * l, y + Math.sin(a) * l);
    }
  }
  ctx.strokeStyle = o.color || '#ffffff';
  ctx.lineWidth = o.lw ?? 1.6;
  ctx.lineCap = 'round';
  ctx.stroke();
}
/** Short strokes scattered in a box (use inside a clip). ang = mean direction. */
export function furFill(ctx, x0, y0, x1, y1, o = {}) {
  const tab = rtab(o.seed ?? 3, 1024);
  const n = o.n ?? 60, len = o.len ?? 9, ang = o.ang ?? Math.PI / 2, jit = o.jit ?? 0.6;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const x = x0 + tab[(i * 3) & 1023] * (x1 - x0), y = y0 + tab[(i * 3 + 1) & 1023] * (y1 - y0);
    const a = ang + (tab[(i * 3 + 2) & 1023] - 0.5) * jit + (o.bend ? o.bend(x, y) : 0);
    const l = len * (0.6 + tab[(i * 5 + 7) & 1023] * 0.7);
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + 1.5, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l);
  }
  ctx.strokeStyle = o.color || 'rgba(0,0,0,0.25)';
  ctx.lineWidth = o.lw ?? 1.3;
  ctx.lineCap = 'round';
  ctx.stroke();
}
/** Closed fluffy outline path through polygon pts (bumps outward). */
export function fluff(ctx, pts, amp = 5, step = 12, seed = 1) {
  const tab = rtab(seed, 256);
  // resample
  const P = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % n];
    const d = Math.hypot(bx - ax, by - ay);
    const m = Math.max(1, Math.round(d / step));
    for (let j = 0; j < m; j++) P.push([ax + ((bx - ax) * j) / m, ay + ((by - ay) * j) / m]);
  }
  let area = 0;
  for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; area += a[0] * b[1] - b[0] * a[1]; }
  const sg = area > 0 ? -1 : 1;
  ctx.beginPath();
  ctx.moveTo(P[0][0], P[0][1]);
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length];
    const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1;
    const k = amp * (0.5 + tab[i & 255]);
    ctx.quadraticCurveTo((a[0] + b[0]) / 2 + (dy / d) * k * sg, (a[1] + b[1]) / 2 - (dx / d) * k * sg, b[0], b[1]);
  }
  ctx.closePath();
}
/** Thick fluffy fur roll along a polyline (hood rims, collars, boot tops). */
export function furRoll(ctx, pts, w, c, o = {}) {
  const q = o.q ?? 2, dk = o.dark || shade(c, -0.3), sd = o.side ?? 1;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  curve(ctx, pts);
  ctx.strokeStyle = o.ink || INK;
  ctx.lineWidth = w + 3.5;
  ctx.stroke();
  ctx.strokeStyle = dk;
  ctx.lineWidth = w;
  ctx.stroke();
  ctx.translate(-w * 0.12, -w * 0.14);
  curve(ctx, pts);
  ctx.strokeStyle = c;
  ctx.lineWidth = w * 0.72;
  ctx.stroke();
  ctx.translate(-w * 0.06, -w * 0.08);
  curve(ctx, pts);
  ctx.strokeStyle = o.light || shade(c, 0.4);
  ctx.lineWidth = w * 0.28;
  ctx.stroke();
  ctx.restore();
  if (q > 0) {
    furEdge(ctx, pts, { side: sd, len: w * 0.55, step: 3.2, color: dk, lw: 1.5, seed: o.seed ?? 5, sway: o.sway || 0 });
    furEdge(ctx, pts, { side: -sd, len: w * 0.5, step: 3.6, color: c, lw: 1.6, seed: (o.seed ?? 5) + 1, sway: o.sway || 0 });
    furEdge(ctx, pts, { side: sd, len: w * 0.35, step: 5, color: o.light || shade(c, 0.4), lw: 1.2, seed: (o.seed ?? 5) + 2 });
  }
}

/** Wooden shaft from a to b with grain. */
export function haft(ctx, ax, ay, bx, by, w, c, o = {}) {
  const dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy) || 1;
  const nx = -dy / d, ny = dx / d;
  limb(ctx, ax, ay, bx, by, w, o.w1 ?? w, o.bend ?? 0);
  const g = ctx.createLinearGradient(ax + nx * w / 2, ay + ny * w / 2, ax - nx * w / 2, ay - ny * w / 2);
  g.addColorStop(0, shade(c, -0.35));
  g.addColorStop(0.35, c);
  g.addColorStop(0.62, shade(c, 0.32));
  g.addColorStop(1, shade(c, -0.25));
  ctx.fillStyle = g;
  ctx.fill();
  if ((o.q ?? 2) > 0) {
    ctx.save();
    ctx.clip();
    const tab = rtab(o.seed ?? 11, 64);
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const off = (tab[i] - 0.5) * w * 0.7;
      const s0 = tab[i + 8] * 0.3, s1 = 0.6 + tab[i + 16] * 0.4;
      const wob = (tab[i + 24] - 0.5) * w * 0.4;
      ctx.moveTo(ax + dx * s0 + nx * off, ay + dy * s0 + ny * off);
      ctx.quadraticCurveTo(ax + dx * (s0 + s1) / 2 + nx * (off + wob), ay + dy * (s0 + s1) / 2 + ny * (off + wob),
        ax + dx * s1 + nx * off, ay + dy * s1 + ny * off);
    }
    ctx.strokeStyle = rgba(shade(c, -0.55), 0.5);
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }
  ctx.lineWidth = o.lw ?? 2.2;
  ctx.strokeStyle = o.ink || INK;
  ctx.stroke();
}
/** Mail ring pattern in a box (use inside a clip). */
export function mailFill(ctx, x0, y0, x1, y1, r = 3.2, c = 'rgba(20,20,30,0.45)', hl = 'rgba(255,255,255,0.25)') {
  ctx.beginPath();
  let row = 0;
  for (let y = y0; y < y1; y += r * 1.5, row++) {
    for (let x = x0 + (row & 1 ? r : 0); x < x1; x += r * 2) { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, Math.PI); }
  }
  ctx.strokeStyle = c;
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.beginPath();
  row = 0;
  for (let y = y0; y < y1; y += r * 1.5, row++) {
    for (let x = x0 + (row & 1 ? r : 0); x < x1; x += r * 2) { ctx.moveTo(x - r * 0.6, y - r * 0.5); ctx.arc(x, y, r * 0.75, Math.PI * 1.15, Math.PI * 1.6); }
  }
  ctx.strokeStyle = hl;
  ctx.lineWidth = 0.9;
  ctx.stroke();
}

// ---------------------------------------------------------------- trims, jewellery

/**
 * Tablet-weave band along a straight segment. o: { base, fg, fg2, edge, pattern: 'diamond'|'chevron'|'step'|'dots'|'cross', q }
 */
export function trim(ctx, x0, y0, x1, y1, h, o = {}) {
  const L = Math.hypot(x1 - x0, y1 - y0);
  ctx.save();
  ctx.translate(x0, y0);
  ctx.rotate(Math.atan2(y1 - y0, x1 - x0));
  ctx.beginPath();
  ctx.rect(0, -h / 2, L, h);
  ctx.fillStyle = o.base || '#7a2a1e';
  ctx.fill();
  if ((o.q ?? 2) > 0) {
    ctx.save();
    ctx.clip();
    const fg = o.fg || '#e6c063', p = o.pattern || 'diamond', s = h * 0.9;
    ctx.fillStyle = fg;
    ctx.strokeStyle = fg;
    ctx.beginPath();
    for (let x = 0; x < L + s; x += s) {
      if (p === 'diamond') { ctx.moveTo(x, -h * 0.3); ctx.lineTo(x + s * 0.3, 0); ctx.lineTo(x, h * 0.3); ctx.lineTo(x - s * 0.3, 0); ctx.closePath(); }
      else if (p === 'chevron') { ctx.moveTo(x, -h * 0.32); ctx.lineTo(x + s * 0.4, 0); ctx.lineTo(x, h * 0.32); ctx.lineTo(x + s * 0.18, h * 0.32); ctx.lineTo(x + s * 0.58, 0); ctx.lineTo(x + s * 0.18, -h * 0.32); ctx.closePath(); }
      else if (p === 'step') { ctx.rect(x, -h * 0.3, s * 0.25, h * 0.3); ctx.rect(x + s * 0.5, 0, s * 0.25, h * 0.3); }
      else if (p === 'dots') { ctx.moveTo(x + h * 0.18, 0); ctx.arc(x, 0, h * 0.18, 0, TAU); }
      else { ctx.rect(x - s * 0.08, -h * 0.3, s * 0.16, h * 0.6); ctx.rect(x - s * 0.25, -h * 0.08, s * 0.5, h * 0.16); }
    }
    ctx.fill();
    if (o.fg2) {
      ctx.beginPath();
      for (let x = s / 2; x < L + s; x += s) { ctx.moveTo(x + h * 0.1, 0); ctx.arc(x, 0, h * 0.1, 0, TAU); }
      ctx.fillStyle = o.fg2;
      ctx.fill();
    }
    ctx.fillStyle = o.edge || 'rgba(20,10,10,0.45)';
    ctx.fillRect(0, -h / 2, L, h * 0.14);
    ctx.fillRect(0, h / 2 - h * 0.14, L, h * 0.14);
    ctx.restore();
  }
  ctx.beginPath();
  ctx.rect(0, -h / 2, L, h);
  ctx.lineWidth = o.lw ?? 1.6;
  ctx.strokeStyle = o.ink || INK;
  ctx.stroke();
  ctx.restore();
}
/** Woven band along a curved polyline (hems, neck openings). */
export function trimPath(ctx, pts, h, o = {}) {
  ctx.save();
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'round';
  curve(ctx, pts);
  ctx.strokeStyle = o.ink || INK;
  ctx.lineWidth = h + 2.4;
  ctx.stroke();
  ctx.strokeStyle = o.edge || shade(o.base || '#7a2a1e', -0.35);
  ctx.lineWidth = h;
  ctx.stroke();
  ctx.strokeStyle = o.base || '#7a2a1e';
  ctx.lineWidth = h * 0.72;
  ctx.stroke();
  if ((o.q ?? 2) > 0) {
    ctx.setLineDash([h * 0.42, h * 0.42]);
    ctx.strokeStyle = o.fg || '#e6c063';
    ctx.lineWidth = h * 0.36;
    ctx.stroke();
    if (o.fg2) {
      ctx.setLineDash([0.01, h * 0.84]);
      ctx.lineDashOffset = -h * 0.42;
      ctx.lineCap = 'round';
      ctx.strokeStyle = o.fg2;
      ctx.lineWidth = h * 0.3;
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }
  ctx.restore();
}
/** String of beads hanging between two points; sag in px, swing shifts the lowest point. */
export function beads(ctx, x0, y0, x1, y1, sag, n, colors, o = {}) {
  const mx = (x0 + x1) / 2 + (o.swing || 0), my = Math.max(y0, y1) + sag;
  const r = o.r ?? 3.4;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(mx * 2 - (x0 + x1) / 2, my * 2 - (y0 + y1) / 2, x1, y1);
  ctx.strokeStyle = 'rgba(40,25,15,0.6)';
  ctx.lineWidth = 1;
  ctx.stroke();
  const cx = mx * 2 - (x0 + x1) / 2, cy = my * 2 - (y0 + y1) / 2;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, u = 1 - t;
    const x = u * u * x0 + 2 * u * t * cx + t * t * x1, y = u * u * y0 + 2 * u * t * cy + t * t * y1;
    const c = colors[i % colors.length];
    const rr = r * (c === colors[0] ? 1.15 : 1);
    circle(ctx, x, y, rr);
    ctx.fillStyle = c;
    ctx.fill();
    ctx.lineWidth = 0.8;
    ctx.strokeStyle = 'rgba(30,15,10,0.7)';
    ctx.stroke();
    if ((o.q ?? 2) > 0) {
      circle(ctx, x - rr * 0.35, y - rr * 0.4, rr * 0.35);
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.fill();
    }
  }
}
/** Twisted metal ring band (arm ring) centred at x,y; w width, h thickness, ang rotation. */
export function armRing(ctx, x, y, w, h, ang, c = '#cfd4da', q = 2) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.beginPath();
  ctx.moveTo(-w / 2, -h / 2);
  ctx.quadraticCurveTo(0, -h / 2 + w * 0.12, w / 2, -h / 2);
  ctx.lineTo(w / 2, h / 2);
  ctx.quadraticCurveTo(0, h / 2 + w * 0.12, -w / 2, h / 2);
  ctx.closePath();
  ctx.fillStyle = metal(ctx, -w / 2, 0, w / 2, 0, c);
  ctx.fill();
  if (q > 0) {
    ctx.save();
    ctx.clip();
    ctx.beginPath();
    for (let x2 = -w / 2 - h; x2 < w / 2 + h; x2 += h * 0.55) { ctx.moveTo(x2, -h); ctx.lineTo(x2 + h * 0.6, h * 1.4); }
    ctx.strokeStyle = 'rgba(30,30,40,0.45)';
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.restore();
  }
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.restore();
}
/** Oval tortoise brooch (domed bronze with openwork). */
export function tortoise(ctx, x, y, rx, ry, o = {}) {
  const c = o.c || '#c08a3a', q = o.q ?? 2;
  ellipse(ctx, x, y + 2, rx + 1, ry + 1);
  ctx.fillStyle = 'rgba(20,10,5,0.35)';
  ctx.fill();
  ellipse(ctx, x, y, rx, ry);
  const g = ctx.createRadialGradient(x - rx * 0.35, y - ry * 0.45, 1, x, y, rx * 1.1);
  g.addColorStop(0, '#fff0bf');
  g.addColorStop(0.25, shade(c, 0.3));
  g.addColorStop(0.7, c);
  g.addColorStop(1, shade(c, -0.5));
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = INK;
  ctx.stroke();
  if (q > 0) {
    // openwork: inner ring, cross ribs, bosses
    ellipse(ctx, x, y, rx * 0.68, ry * 0.66);
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = rgba(shade(c, -0.6), 0.8);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - rx * 0.68, y); ctx.lineTo(x + rx * 0.68, y);
    ctx.moveTo(x, y - ry * 0.66); ctx.lineTo(x, y + ry * 0.66);
    ctx.stroke();
    // beaded rim
    ctx.fillStyle = rgba(shade(c, 0.5), 0.9);
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * TAU;
      circle(ctx, x + Math.cos(a) * rx * 0.85, y + Math.sin(a) * ry * 0.84, 1.2);
      ctx.fill();
    }
    const bos = [[0, 0], [-0.42, -0.36], [0.42, -0.36], [-0.42, 0.36], [0.42, 0.36]];
    for (const [bx, by] of bos) {
      const px = x + bx * rx, py = y + by * ry, br = (bx || by) ? rx * 0.12 : rx * 0.17;
      circle(ctx, px, py, br);
      ctx.fillStyle = rg(ctx, px, py, br, shade(c, 0.1), 0.6, 0.4);
      ctx.fill();
      ctx.lineWidth = 0.9;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }
    glint(ctx, x - rx * 0.35, y - ry * 0.5, rx * 0.35, 0.85);
  }
}

// ---------------------------------------------------------------- limbs

/** Two-bone IK: returns elbow/knee and the (clamped) end point. bend = +1/-1 chooses the side. */
export function ik(ax, ay, bx, by, l1, l2, bend = 1) {
  let dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy) || 0.001;
  const maxd = (l1 + l2) * 0.995;
  if (d > maxd) { bx = ax + (dx / d) * maxd; by = ay + (dy / d) * maxd; dx = bx - ax; dy = by - ay; d = maxd; }
  const a = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
  const e = Math.atan2(dy, dx) + a * bend;
  return { ex: ax + Math.cos(e) * l1, ey: ay + Math.sin(e) * l1, hx: bx, hy: by };
}

/**
 * Hand at x,y oriented along ang (radians, direction the hand points).
 * kind: 'fist' 'grip' 'open' 'point' 'relax'; side flips the thumb.
 */
export function hand(ctx, x, y, ang, r, skin, kind = 'fist', side = 1, o = {}) {
  const ink = o.ink || INK, q = o.q ?? 2, lw = o.lw ?? 2;
  const dk = shade(skin, -0.22);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.scale(1, side);
  const box = [-r, -r, r * 2, r];
  const fingerRow = (len, spread, w) => {
    for (let i = 3; i >= 0; i--) {
      const fy = (i - 1.5) * r * 0.38 * spread;
      const fl = len * (i === 0 || i === 3 ? 0.82 : 1);
      limb(ctx, r * 0.55, fy * 0.8, r * 0.55 + fl, fy + (i - 1.5) * spread * r * 0.18, w, w * 0.85, r * 0.06);
      paint(ctx, skin, { box, q, rim: null, shade: 0.25, sw: 4, lw: lw * 0.8, ink });
    }
  };
  if (kind === 'open' || kind === 'relax') {
    const sp = kind === 'open' ? 1.25 : 0.75;
    fingerRow(r * (kind === 'open' ? 1.2 : 1.0), sp, r * 0.42);
    ellipse(ctx, r * 0.35, 0, r * 0.78, r * 0.72);
    paint(ctx, rg(ctx, r * 0.35, 0, r * 0.8, skin, 0.15, 0.2), { box, q, rim: null, shade: 0.2, sw: 5, lw, ink });
    limb(ctx, r * 0.15, -r * 0.45, r * 0.75, -r * (kind === 'open' ? 1.35 : 0.95), r * 0.44, r * 0.36, -r * 0.1);
    paint(ctx, skin, { box, q, rim: null, shade: 0.2, sw: 4, lw: lw * 0.8, ink });
  } else {
    // fist / grip / point: back of the hand with knuckles toward +x
    ctx.beginPath();
    ctx.moveTo(-r * 0.2, -r * 0.72);
    ctx.quadraticCurveTo(r * 0.7, -r * 0.92, r * 1.15, -r * 0.62);
    ctx.quadraticCurveTo(r * 1.42, 0, r * 1.15, r * 0.66);
    ctx.quadraticCurveTo(r * 0.6, r * 0.95, -r * 0.2, r * 0.7);
    ctx.quadraticCurveTo(-r * 0.4, 0, -r * 0.2, -r * 0.72);
    ctx.closePath();
    paint(ctx, rg(ctx, r * 0.4, 0, r, skin, 0.2, 0.25), { box, q, rim: null, shade: 0.28, sw: 6, lw, ink });
    // finger segments curled
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const fy = -r * 0.42 + i * r * 0.42;
      ctx.moveTo(r * 0.92, fy);
      ctx.quadraticCurveTo(r * 1.22, fy + r * 0.12, r * 1.3, fy + r * 0.2);
    }
    ctx.strokeStyle = dk;
    ctx.lineWidth = lw * 0.8;
    ctx.stroke();
    // thumb across the front
    limb(ctx, r * 0.05, -r * 0.62, r * 0.95, -r * 0.28, r * 0.42, r * 0.34, -r * 0.12);
    paint(ctx, skin, { box, q, rim: null, shade: 0.2, sw: 4, lw: lw * 0.8, ink });
    if (kind === 'point') {
      limb(ctx, r * 0.9, -r * 0.45, r * 2.25, -r * 0.55, r * 0.42, r * 0.34, 0);
      paint(ctx, skin, { box, q, rim: null, shade: 0.2, sw: 4, lw: lw * 0.85, ink });
      ellipse(ctx, r * 2.08, -r * 0.62, r * 0.12, r * 0.08);
      ctx.fillStyle = 'rgba(255,240,230,0.7)';
      ctx.fill();
    }
  }
  ctx.restore();
}

/**
 * Arm from shoulder (ax, ay) reaching for (tx, ty). Returns joints.
 * o: { l1, l2, bend, w0, w1, w2, skin, sleeve (colour|null), sleeveTo ('wrist'|'elbow'|'none'), cuff ({base, fg, pattern}),
 *      hand kind ('fist'...|'none'), hr (hand radius), side, q, deco(ctx, j) (callback after painting skin) }
 */
export function arm(ctx, ax, ay, tx, ty, o) {
  let bend = o.bend;
  if (bend == null) {
    // automatic: elbow down and outward
    const sd = o.side ?? 1, l1 = o.l1 ?? 60, l2 = o.l2 ?? 56;
    const A = ik(ax, ay, tx, ty, l1, l2, 1), B = ik(ax, ay, tx, ty, l1, l2, -1);
    const sc = (J) => J.ey + sd * J.ex * 0.8;
    bend = sc(A) >= sc(B) ? 1 : -1;
  }
  const j = ik(ax, ay, tx, ty, o.l1 ?? 60, o.l2 ?? 56, bend);
  const q = o.q ?? 2, ink = o.ink || INK;
  const w0 = o.w0 ?? 26, w1 = o.w1 ?? 20, w2 = o.w2 ?? 15;
  const sl = o.sleeve, to = o.sleeveTo || 'wrist';
  const box = [Math.min(ax, j.hx) - w0, Math.min(ay, j.hy) - w0, Math.max(ax, j.hx) + w0, Math.max(ay, j.hy) + w0];
  const foreC = sl && to === 'wrist' ? sl : o.skin;
  const upC = sl && to !== 'none' ? sl : o.skin;
  // forearm
  limb(ctx, j.ex, j.ey, j.hx, j.hy, w1, w2, o.bend2 ?? 0);
  paint(ctx, hg(ctx, Math.min(j.ex, j.hx) - w1 / 2, Math.max(j.ex, j.hx) + w1 / 2, foreC, 0.15, 0.25), { box, q, sw: 12, shade: 0.3, rw: 6, lw: o.lw ?? 2.4, ink });
  if (o.deco) o.deco(ctx, j, 'fore');
  // upper arm
  limb(ctx, ax, ay, j.ex, j.ey, w0, w1, o.bend1 ?? 0);
  paint(ctx, hg(ctx, Math.min(ax, j.ex) - w0 / 2, Math.max(ax, j.ex) + w0 / 2, upC, 0.15, 0.25), { box, q, sw: 14, shade: 0.3, rw: 6, lw: o.lw ?? 2.4, ink });
  if (o.deco) o.deco(ctx, j, 'upper');
  if (sl && q > 0 && to !== 'none') {
    // sleeve creases
    const mx = (ax + j.ex) / 2, my = (ay + j.ey) / 2;
    const dx = j.ex - ax, dy = j.ey - ay, d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d;
    ctx.beginPath();
    ctx.moveTo(mx - nx * w0 * 0.3 - dx / d * 4, my - ny * w0 * 0.3 - dy / d * 4);
    ctx.quadraticCurveTo(mx + dx / d * 4, my + dy / d * 4, mx + nx * w0 * 0.25 + dx / d * 8, my + ny * w0 * 0.25 + dy / d * 8);
    ctx.moveTo(j.ex - nx * w1 * 0.4 - dx / d * 6, j.ey - ny * w1 * 0.4 - dy / d * 6);
    ctx.quadraticCurveTo(j.ex, j.ey, j.ex + nx * w1 * 0.4 - dx / d * 4, j.ey + ny * w1 * 0.4 - dy / d * 4);
    ctx.strokeStyle = 'rgba(30,12,18,0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  const ang = Math.atan2(j.hy - j.ey, j.hx - j.ex);
  j.ang = ang;
  if (o.cuff && sl && to === 'wrist') {
    const cx = j.hx - Math.cos(ang) * 6, cy = j.hy - Math.sin(ang) * 6;
    const px = -Math.sin(ang) * w2 * 0.62, py = Math.cos(ang) * w2 * 0.62;
    trim(ctx, cx - px, cy - py, cx + px, cy + py, 7, { ...o.cuff, q });
  }
  if (o.hand && o.hand !== 'none') hand(ctx, j.hx, j.hy, o.handAng ?? ang, o.hr ?? 11, o.skin, o.hand, o.side ?? 1, { q, ink });
  return j;
}

/**
 * Leg from hip to foot (front view). o: { l1, l2, bend, w0, w1, w2, cloth, wrap (winingas colour|null), shoe, dir (-1/+1), q, kneel }
 */
export function leg(ctx, hx, hy, fx, fy, o) {
  const j = ik(hx, hy, fx, fy, o.l1 ?? 80, o.l2 ?? 74, o.bend ?? 1);
  const q = o.q ?? 2, dir = o.dir ?? 1;
  const w0 = o.w0 ?? 34, w1 = o.w1 ?? 24, w2 = o.w2 ?? 18;
  const box = [Math.min(hx, fx) - w0, hy - 10, Math.max(hx, fx) + w0, fy + 10];
  // shin
  limb(ctx, j.ex, j.ey, j.hx, j.hy - 6, w1, w2, 0);
  paint(ctx, hg(ctx, j.ex - w1, j.ex + w1, o.wrap || o.cloth), { box, q, sw: 12, shade: 0.3 });
  if (o.wrap && q > 0) {
    ctx.save();
    ctx.clip();
    ctx.beginPath();
    const ang = Math.atan2(j.hy - j.ey, j.hx - j.ex);
    const L = Math.hypot(j.hx - j.ex, j.hy - j.ey);
    ctx.translate(j.ex, j.ey);
    ctx.rotate(ang);
    for (let u = 6; u < L; u += 8) { ctx.moveTo(u, -w1); ctx.lineTo(u + 7, w1); }
    ctx.strokeStyle = rgba(shade(o.wrap, -0.5), 0.55);
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.beginPath();
    for (let u = 9; u < L; u += 8) { ctx.moveTo(u, -w1); ctx.lineTo(u + 7, w1); }
    ctx.strokeStyle = rgba(shade(o.wrap, 0.4), 0.35);
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
    limb(ctx, j.ex, j.ey, j.hx, j.hy - 6, w1, w2, 0);
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }
  // thigh
  limb(ctx, hx, hy, j.ex, j.ey, w0, w1 * 1.1, o.bendT ?? 0);
  paint(ctx, hg(ctx, Math.min(hx, j.ex) - w0 / 2, Math.max(hx, j.ex) + w0 / 2, o.cloth), { box, q, sw: 16, shade: 0.32 });
  if (q > 0) {
    ctx.beginPath();
    ctx.moveTo(j.ex - w1 * 0.4, j.ey - 4);
    ctx.quadraticCurveTo(j.ex, j.ey + 2, j.ex + w1 * 0.35, j.ey - 5);
    ctx.moveTo((hx + j.ex) / 2 - w0 * 0.15, (hy + j.ey) / 2 - 8);
    ctx.quadraticCurveTo((hx + j.ex) / 2 + 2, (hy + j.ey) / 2, (hx + j.ex) / 2 + w0 * 0.2, (hy + j.ey) / 2 + 6);
    ctx.strokeStyle = 'rgba(30,12,18,0.3)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  // shoe (turnshoe, toe pointing out and toward the viewer)
  if (o.shoe) {
    const sx = j.hx + dir * 5, sy = j.hy;
    ctx.beginPath();
    ctx.moveTo(sx - dir * 14, sy - 16);
    ctx.quadraticCurveTo(sx - dir * 18, sy - 2, sx - dir * 12, sy);
    ctx.lineTo(sx + dir * 14, sy);
    ctx.quadraticCurveTo(sx + dir * 26, sy - 1, sx + dir * 22, sy - 8);
    ctx.quadraticCurveTo(sx + dir * 14, sy - 14, sx + dir * 8, sy - 18);
    ctx.closePath();
    paint(ctx, vg(ctx, sy - 18, sy, o.shoe, 0.25, 0.3), { box: [sx - 22, sy - 20, sx + 26, sy], q, sw: 8, shade: 0.35, rw: 5 });
    if (q > 0) {
      ctx.beginPath();
      ctx.moveTo(sx - dir * 13, sy - 12);
      ctx.quadraticCurveTo(sx, sy - 9, sx + dir * 10, sy - 15);
      ctx.strokeStyle = rgba(shade(o.shoe, 0.4), 0.6);
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(sx - dir * 12, sy - 1.5);
      ctx.lineTo(sx + dir * 16, sy - 1.5);
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  return j;
}

// ---------------------------------------------------------------- hair

/** Braid along points (top -> bottom). w0 -> w1 width. */
export function braid(ctx, pts, w0, w1, c, o = {}) {
  const q = o.q ?? 2;
  const seg = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
    const d = Math.hypot(bx - ax, by - ay);
    const m = Math.max(1, Math.round(d / (w0 * 0.5)));
    for (let k = 0; k < m; k++) seg.push([ax + ((bx - ax) * k) / m, ay + ((by - ay) * k) / m, Math.atan2(by - ay, bx - ax)]);
  }
  const N = seg.length;
  // underlay so gaps never show
  ctx.beginPath();
  ctx.moveTo(seg[0][0], seg[0][1]);
  for (let i = 1; i < N; i++) ctx.lineTo(seg[i][0], seg[i][1]);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = o.ink || INK;
  ctx.lineWidth = (w0 + w1) * 0.5 + 2;
  ctx.stroke();
  ctx.strokeStyle = shade(c, -0.45);
  ctx.lineWidth = (w0 + w1) * 0.5 - 1;
  ctx.stroke();
  for (let i = 0; i < N; i++) {
    const [x, y, a] = seg[i];
    const t = i / Math.max(1, N - 1);
    const w = lerp(w0, w1, t);
    const sd = i & 1 ? 1 : -1;
    const nx = -Math.sin(a), ny = Math.cos(a);
    const cx = x + nx * w * 0.17 * sd, cy = y + ny * w * 0.17 * sd;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a + sd * 0.55);
    ellipse(ctx, 0, 0, w * 0.6, w * 0.4);
    const g = ctx.createLinearGradient(-w * 0.3, -w * 0.4, w * 0.2, w * 0.4);
    g.addColorStop(0, shade(c, 0.4));
    g.addColorStop(0.45, c);
    g.addColorStop(1, shade(c, -0.35));
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = rgba(o.ink || INK, 0.85);
    ctx.stroke();
    if (q > 0) {
      ctx.beginPath();
      ctx.moveTo(-w * 0.45, -w * 0.1); ctx.quadraticCurveTo(0, -w * 0.26, w * 0.45, -w * 0.08);
      ctx.moveTo(-w * 0.38, w * 0.12); ctx.quadraticCurveTo(0, 0, w * 0.4, w * 0.14);
      ctx.strokeStyle = rgba(shade(c, 0.55), 0.5);
      ctx.lineWidth = 0.9;
      ctx.stroke();
    }
    ctx.restore();
  }
  // tie and tuft
  const [ex, ey, ea] = seg[N - 1];
  const w = w1;
  const tx = ex + Math.cos(ea) * w * 0.5, ty = ey + Math.sin(ea) * w * 0.5;
  ctx.save();
  ctx.translate(tx, ty);
  ctx.rotate(ea - Math.PI / 2);
  ctx.beginPath();
  ctx.moveTo(-w * 0.35, 0);
  ctx.quadraticCurveTo(-w * 0.75, w * 1.4, -w * 0.15 + (o.flick || 0), w * 2.1);
  ctx.quadraticCurveTo(0, w * 1.6, w * 0.25 + (o.flick || 0), w * 2.0);
  ctx.quadraticCurveTo(w * 0.75, w * 1.3, w * 0.35, 0);
  ctx.closePath();
  paint(ctx, vg(ctx, 0, w * 2, c, 0.2, 0.35), { box: [-w, 0, w, w * 2], q, sw: 6, lw: 1.4, rim: null });
  if (q > 0) {
    ctx.beginPath();
    for (let i = -2; i <= 2; i++) { ctx.moveTo(i * w * 0.1, w * 0.3); ctx.quadraticCurveTo(i * w * 0.2, w * 1.2, i * w * 0.15 + (o.flick || 0) * 0.8, w * 1.9); }
    ctx.strokeStyle = rgba(shade(c, -0.45), 0.6);
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  roundRectPath(ctx, -w * 0.45, -w * 0.15, w * 0.9, w * 0.45, 2);
  ctx.fillStyle = o.tie || '#b8862f';
  ctx.fill();
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.restore();
}
function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
/** Strand lines: a family of curves made by offsetting a base curve sideways. */
export function strands(ctx, pts, n, spread, color, lw = 1.2, taper = 1) {
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const off = (i / Math.max(1, n - 1) - 0.5) * spread;
    const L = pts.length;
    for (let k = 0; k < L; k++) {
      const f = lerp(1, taper, k / (L - 1));
      const x = pts[k][0] + off * f, y = pts[k][1];
      if (k === 0) ctx.moveTo(x, y);
      else {
        const px = pts[k - 1][0] + off * lerp(1, taper, (k - 1) / (L - 1)), py = pts[k - 1][1];
        ctx.quadraticCurveTo(px, py, (px + x) / 2, (py + y) / 2);
        if (k === L - 1) ctx.lineTo(x, y);
      }
    }
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  ctx.stroke();
}

// ---------------------------------------------------------------- moods & poses

const FACE_B = {
  idle: { brow: 0.05, tilt: 0, lid: 0.12, squint: 0.05, blush: 0.15, tear: 0, sweat: 0, vein: 0, asym: 0, pupil: 0.5, happy: 0, open: 0 },
  think: { brow: 0.3, tilt: -0.12, lid: 0.32, squint: 0.15, blush: 0, tear: 0, sweat: 0, vein: 0, asym: 0.9, pupil: 0.5, happy: 0, open: 0 },
  happy: { brow: 0.55, tilt: -0.08, lid: 0, squint: 0.4, blush: 0.55, tear: 0, sweat: 0, vein: 0, asym: 0, pupil: 0.55, happy: 0, open: 0.35 },
  sad: { brow: 0.35, tilt: -0.42, lid: 0.42, squint: 0.1, blush: 0, tear: 0.5, sweat: 0, vein: 0, asym: 0, pupil: 0.55, happy: 0, open: 0 },
  angry: { brow: -0.75, tilt: 0.5, lid: 0.22, squint: 0.25, blush: 0.5, tear: 0, sweat: 0, vein: 1, asym: 0, pupil: 0.38, happy: 0, open: 0 },
  taunt: { brow: 0.3, tilt: 0.18, lid: 0.42, squint: 0.2, blush: 0.15, tear: 0, sweat: 0, vein: 0, asym: 1, pupil: 0.5, happy: 0, open: 0 },
  surprised: { brow: 1, tilt: -0.12, lid: 0, squint: 0, blush: 0, tear: 0, sweat: 1, vein: 0, asym: 0, pupil: 0.32, happy: 0, open: 0.6 },
  win: { brow: 0.75, tilt: -0.1, lid: 0, squint: 0.5, blush: 0.75, tear: 0, sweat: 0, vein: 0, asym: 0, pupil: 0.55, happy: 1, open: 0.7 },
  lose: { brow: 0.45, tilt: -0.55, lid: 0.45, squint: 0.15, blush: 0.1, tear: 1, sweat: 0.4, vein: 0, asym: 0, pupil: 0.55, happy: 0, open: 0.5 },
};
const MOUTH_B = { idle: 'smile', think: 'flat', happy: 'grin', sad: 'frown', angry: 'teeth', taunt: 'smirk', surprised: 'o', win: 'grin', lose: 'wail' };

/** Blended face parameters for the current mood (overrides: {mood: {...}}). */
export function faceParams(s, over = {}) {
  const get = (m) => Object.assign({}, FACE_B[m] || FACE_B.idle, { mouth: MOUTH_B[m] || 'smile' }, over[m] || {});
  const cur = get(s.mood), prev = get(s.prevMood);
  const k = smooth(s.moodT / 0.25);
  const P = {};
  for (const key in cur) P[key] = typeof cur[key] === 'number' ? lerp(prev[key] ?? cur[key], cur[key], k) : cur[key];
  P.mouth = k > 0.5 ? cur.mouth : prev.mouth;
  P.k = k;
  return P;
}

function moodBody(m, t, mt) {
  const B = { bob: 0, lean: 0, tilt: 0, headDy: 0, shUp: 0, slump: 0, shake: 0, armsUp: 0, armsOut: 0, chin: 0, hip: 0, think: 0, bounce: 0, fists: 0 };
  switch (m) {
    case 'idle': B.lean = Math.sin(t * 0.8) * 0.012; B.tilt = Math.sin(t * 0.6 + 1) * 0.03; break;
    case 'think': B.tilt = 0.12 + Math.sin(t * 0.9) * 0.02; B.think = 1; B.lean = -0.01; break;
    case 'happy': B.bounce = Math.abs(Math.sin(t * 5.5)) * 5; B.tilt = Math.sin(t * 5.5) * 0.05; B.armsOut = 0.4; break;
    case 'sad': B.slump = 1; B.headDy = 6; B.tilt = -0.06; B.lean = 0.03; break;
    case 'angry': B.shake = Math.sin(t * 38) * 1.3; B.lean = 0.05; B.shUp = 6; B.fists = 1; B.tilt = 0.02; break;
    case 'taunt': B.lean = -0.04 + Math.sin(t * 2.2) * 0.01; B.chin = 1; B.hip = 1; B.tilt = -0.08; break;
    case 'surprised': B.bounce = bump(Math.min(1, mt / 0.35)) * 14; B.armsOut = 1; B.shUp = 8; B.lean = -0.03; break;
    case 'win': B.bounce = Math.abs(Math.sin(t * 6)) * 10; B.armsUp = 1; B.tilt = Math.sin(t * 6) * 0.05; break;
    case 'lose': B.slump = 1.3; B.headDy = 10; B.tilt = -0.12; B.lean = 0.05; break;
  }
  return B;
}

/**
 * Whole-body pose from mood and action. Returns numbers the character uses to place its parts:
 * bob (px up), lean (rad, + forward/right), tilt (head rad), headDy, shUp, slump, shake, armsUp, armsOut,
 * chin, hip, think, fists, point (0..1 place gesture), flinch, cheer, attack, kneel, dx, alpha, step.
 */
export function rig(s) {
  const t = s.t;
  const a = moodBody(s.mood, t, s.moodT), b = moodBody(s.prevMood, t, s.moodT + 10);
  const k = smooth(s.moodT / 0.35);
  const R = {};
  for (const key in a) R[key] = lerp(b[key], a[key], k);
  R.breath = s.breath;
  R.bob = R.bounce;
  R.point = 0; R.flinch = 0; R.cheer = 0; R.attack = 0; R.kneel = 0; R.dx = 0; R.alpha = 1; R.step = 0; R.hitShake = 0;
  const at = s.actionT;
  switch (s.action) {
    case 'place': R.point = easeOut(Math.min(1, at * 2.2)) * (1 - smooth((at - 0.65) / 0.35)); R.lean += R.point * 0.05; break;
    case 'hit': R.flinch = bump(Math.min(1, at * 1.6)); R.hitShake = Math.sin(at * 46) * (1 - at) * 6; R.lean -= R.flinch * 0.09; R.tilt -= R.flinch * 0.12; break;
    case 'attack': R.attack = at < 0.35 ? -smooth(at / 0.35) * 0.4 : easeOut((at - 0.35) / 0.2) * (1 - smooth((at - 0.7) / 0.3)); R.lean += R.attack * 0.12; break;
    case 'cheer': R.cheer = bump(at); R.bob += Math.abs(Math.sin(at * Math.PI * 3)) * 14 * (1 - at * 0.5); R.armsUp = Math.max(R.armsUp, R.cheer); break;
    case 'enter': {
      const e = easeOut(Math.min(1, at * 1.15));
      R.dx = (1 - e) * -260; R.alpha = clamp(at * 3); R.step = (1 - e) * Math.abs(Math.sin(at * Math.PI * 4)) * 14; R.bob += R.step;
      R.lean += (1 - e) * 0.08;
      break;
    }
    case 'defeat': R.kneel = easeInOut(Math.min(1, at * 1.3)); R.slump = Math.max(R.slump, R.kneel * 1.3); R.lean += R.kneel * 0.1; R.headDy += R.kneel * 8; R.tilt -= R.kneel * 0.1; break;
  }
  R.armsOut = Math.max(R.armsOut, R.flinch);
  R.kneelDrop = R.kneel * 62;
  return R;
}

// ---------------------------------------------------------------- faces

/**
 * Almond eye with proper lids. o: { r (half width), h (half height), look, blink, lid, low, ang, iris, pupil, skin, lidC, ink, lash, side, q, happy }
 */
export function eyeB(ctx, x, y, o) {
  const r = o.r, h = o.h ?? r * 0.85, ink = o.ink || INK, side = o.side || 1, q = o.q ?? 2;
  const closed = clamp(Math.max(o.blink || 0, o.lid || 0));
  const lidC = o.lidC || shade(o.skin || '#f0c29c', -0.08);
  if ((o.happy || 0) > 0.5 && (o.blink || 0) < 0.9) {
    // laughing closed eye ^
    ctx.beginPath();
    ctx.moveTo(x - r, y + h * 0.25);
    ctx.quadraticCurveTo(x, y - h * 1.1, x + r, y + h * 0.25);
    ctx.lineWidth = Math.max(2, r * 0.3);
    ctx.strokeStyle = ink;
    ctx.lineCap = 'round';
    ctx.stroke();
    if (o.lash) { ctx.beginPath(); ctx.moveTo(x - side * r * 0.9, y + h * 0.1); ctx.lineTo(x - side * r * 1.35, y - h * 0.2); ctx.lineWidth = r * 0.2; ctx.stroke(); }
    return;
  }
  const tilt = (o.ang || 0) * h * 1.2; // + = inner corner down
  const inner = -side; // inner corner direction (toward the nose)
  const yInner = y, yOuter = y - (o.outerUp || 0) * h;
  const xl = x - r, xr = x + r;
  const yl = inner < 0 ? yInner : yOuter, yr = inner > 0 ? yInner : yOuter;
  const almond = () => {
    ctx.beginPath();
    ctx.moveTo(xl, yl);
    ctx.bezierCurveTo(xl + r * 0.3, y - h * 1.35, xr - r * 0.3, y - h * 1.35, xr, yr);
    ctx.bezierCurveTo(xr - r * 0.35, y + h * 1.25, xl + r * 0.35, y + h * 1.25, xl, yl);
    ctx.closePath();
  };
  almond();
  ctx.save();
  ctx.clip();
  const sg = ctx.createLinearGradient(0, y - h, 0, y + h);
  sg.addColorStop(0, '#d9d2d6');
  sg.addColorStop(0.45, o.sclera || '#fbf8f4');
  sg.addColorStop(1, '#ece4e2');
  ctx.fillStyle = sg;
  ctx.fillRect(xl - 2, y - h * 1.6, r * 2 + 4, h * 3.2);
  const look = o.look || { x: 0, y: 0 };
  const ix = x + look.x * r * 0.4, iy = y + look.y * h * 0.35 + h * 0.05;
  const ir = Math.min(r, h * 1.15) * (o.irisR ?? 0.62);
  const ic = o.iris || '#4a7bd0';
  const ig = ctx.createRadialGradient(ix, iy + ir * 0.35, ir * 0.1, ix, iy, ir);
  ig.addColorStop(0, shade(ic, 0.45));
  ig.addColorStop(0.65, ic);
  ig.addColorStop(1, shade(ic, -0.55));
  circle(ctx, ix, iy, ir);
  ctx.fillStyle = ig;
  ctx.fill();
  if (q > 0) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) { const aa = (i / 10) * TAU; ctx.moveTo(ix + Math.cos(aa) * ir * 0.5, iy + Math.sin(aa) * ir * 0.5); ctx.lineTo(ix + Math.cos(aa) * ir * 0.9, iy + Math.sin(aa) * ir * 0.9); }
    ctx.strokeStyle = rgba(shade(ic, -0.5), 0.4);
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }
  circle(ctx, ix, iy, ir * (o.pupil ?? 0.5));
  ctx.fillStyle = '#0d0710';
  ctx.fill();
  circle(ctx, ix - ir * 0.32, iy - ir * 0.36, ir * 0.3);
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.fill();
  circle(ctx, ix + ir * 0.35, iy + ir * 0.3, ir * 0.13);
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.fill();
  // upper lid shadow
  const ls = ctx.createLinearGradient(0, y - h * 1.2, 0, y);
  ls.addColorStop(0, 'rgba(60,25,40,0.45)');
  ls.addColorStop(1, 'rgba(60,25,40,0)');
  ctx.fillStyle = ls;
  ctx.fillRect(xl - 2, y - h * 1.6, r * 2 + 4, h * 1.6);
  // upper lid
  const yc = y - h * 1.4 + closed * h * 2.75;
  const lidL = yc + 0.0 + tilt * (inner < 0 ? 1 : -1) * 0.5, lidR = yc + tilt * (inner > 0 ? 1 : -1) * 0.5;
  const lidPath = () => {
    ctx.moveTo(xl - 3, lidL - h * 0.1 * (1 - closed));
    ctx.bezierCurveTo(xl + r * 0.3, lidL - h * 0.55 * (1 - closed), xr - r * 0.3, lidR - h * 0.55 * (1 - closed), xr + 3, lidR - h * 0.1 * (1 - closed));
  };
  ctx.beginPath();
  ctx.moveTo(xl - 4, y - h * 3);
  ctx.lineTo(xr + 4, y - h * 3);
  ctx.lineTo(xr + 4, lidR);
  ctx.bezierCurveTo(xr - r * 0.3, lidR - h * 0.55 * (1 - closed), xl + r * 0.3, lidL - h * 0.55 * (1 - closed), xl - 4, lidL);
  ctx.closePath();
  ctx.fillStyle = lidC;
  ctx.fill();
  // lower lid
  const low = o.low || 0;
  if (low > 0.01) {
    const yb = y + h * 1.3 - low * h * 1.3;
    ctx.beginPath();
    ctx.moveTo(xl - 4, y + h * 3);
    ctx.lineTo(xr + 4, y + h * 3);
    ctx.lineTo(xr + 4, yb + h * 0.4);
    ctx.quadraticCurveTo(x, yb - h * 0.35, xl - 4, yb + h * 0.4);
    ctx.closePath();
    ctx.fillStyle = lidC;
    ctx.fill();
  }
  ctx.restore();
  // lash line along the upper lid
  ctx.beginPath();
  if (closed > 0.02) lidPath();
  else { ctx.moveTo(xl, yl); ctx.bezierCurveTo(xl + r * 0.3, y - h * 1.35, xr - r * 0.3, y - h * 1.35, xr, yr); }
  ctx.lineWidth = Math.max(1.6, r * (o.lashW ?? 0.24));
  ctx.strokeStyle = ink;
  ctx.lineCap = 'round';
  ctx.stroke();
  // lower outline (thin)
  ctx.beginPath();
  ctx.moveTo(xl, yl);
  ctx.bezierCurveTo(xl + r * 0.35, y + h * 1.25, xr - r * 0.35, y + h * 1.25, xr, yr);
  ctx.lineWidth = Math.max(1, r * 0.09);
  ctx.strokeStyle = rgba(ink, 0.65);
  ctx.stroke();
  if (o.lash) {
    const ox = side > 0 ? xr : xl, oy = (side > 0 ? lidR : lidL) - h * 0.1 * (1 - closed);
    ctx.beginPath();
    ctx.moveTo(ox - side * r * 0.15, oy + 1);
    ctx.quadraticCurveTo(ox + side * r * 0.25, oy - h * 0.1, ox + side * r * 0.45, oy - h * 0.45);
    ctx.moveTo(ox - side * r * 0.45, oy - h * 0.45 * (1 - closed));
    ctx.quadraticCurveTo(ox - side * r * 0.1, oy - h * 0.5, ox + side * r * 0.1, oy - h * 0.85 * (1 - closed * 0.6));
    ctx.lineWidth = Math.max(1.2, r * 0.16);
    ctx.stroke();
  }
  // crease
  if (closed < 0.7 && q > 0) {
    ctx.beginPath();
    ctx.moveTo(xl + r * 0.25, y - h * 1.25 - 2);
    ctx.quadraticCurveTo(x, y - h * 1.9 - 2 + closed * h, xr - r * 0.15, y - h * 1.2 - 2);
    ctx.lineWidth = 1.1;
    ctx.strokeStyle = rgba(ink, 0.35);
    ctx.stroke();
  }
}

/** Mouth with lips (closed shapes) or kit mouth (open shapes). o: { lip, ink, inside, tongue, teeth } */
export function mouthB(ctx, x, y, w, shape, open, o = {}) {
  const ink = o.ink || INK, lip = o.lip || '#b8545a';
  if (open < 0.15 && (shape === 'smile' || shape === 'flat' || shape === 'smirk' || shape === 'frown')) {
    const hw = w / 2;
    let lx = x - hw, ly = y, rx = x + hw, ry = y, cy = y;
    if (shape === 'smile') { ly = y - w * 0.08; ry = ly; cy = y + w * 0.22; }
    else if (shape === 'frown') { ly = y + w * 0.12; ry = ly; cy = y - w * 0.12; }
    else if (shape === 'smirk') { ly = y + w * 0.04; ry = y - w * 0.16; cy = y + w * 0.12; lx = x - hw * 0.8; }
    // lower lip
    if (o.lipFill !== false) {
      ctx.beginPath();
      ctx.moveTo(lx + w * 0.12, (ly + cy) / 2);
      ctx.quadraticCurveTo(x, cy + w * 0.24, rx - w * 0.12, (ry + cy) / 2);
      ctx.quadraticCurveTo(x, cy + w * 0.02, lx + w * 0.12, (ly + cy) / 2);
      ctx.fillStyle = lip;
      ctx.fill();
      ellipse(ctx, x - w * 0.05, cy + w * 0.1, w * 0.12, w * 0.035);
      ctx.fillStyle = 'rgba(255,240,235,0.45)';
      ctx.fill();
      // upper lip
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.quadraticCurveTo(x - w * 0.2, cy - w * 0.12, x, cy - w * 0.08);
      ctx.quadraticCurveTo(x + w * 0.2, cy - w * 0.12, rx, ry);
      ctx.quadraticCurveTo(x, cy + w * 0.02, lx, ly);
      ctx.fillStyle = shade(lip, -0.15);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.quadraticCurveTo(x, cy + (shape === 'smirk' ? 0 : w * 0.02) , rx, ry);
    ctx.lineWidth = Math.max(1.6, w * 0.075);
    ctx.strokeStyle = ink;
    ctx.lineCap = 'round';
    ctx.stroke();
    if (shape === 'smile' || shape === 'smirk') {
      // dimples
      ctx.beginPath();
      if (shape === 'smile') { ctx.moveTo(lx - w * 0.06, ly - w * 0.07); ctx.quadraticCurveTo(lx - w * 0.02, ly + w * 0.02, lx + w * 0.03, ly + w * 0.04); }
      ctx.moveTo(rx + w * 0.06, ry - w * 0.07);
      ctx.quadraticCurveTo(rx + w * 0.02, ry + w * 0.02, rx - w * 0.03, ry + w * 0.04);
      ctx.lineWidth = Math.max(1, w * 0.045);
      ctx.stroke();
    }
    return;
  }
  // open shapes: corners (cy), top edge depth (top), bottom depth (bot)
  const hw = w / 2;
  let top = 0, bot = 0, cy = 0, teethTop = true, teethBot = false, tongue = true, ww = hw;
  switch (shape) {
    case 'grin': top = -w * 0.06; bot = w * (0.42 + open * 0.15); cy = -w * 0.14; break;
    case 'wail': top = w * 0.2; bot = w * (0.36 + open * 0.15); cy = w * 0.16; ww = hw * 0.85; teethTop = true; break;
    case 'o': top = w * (0.22 + open * 0.1); bot = w * (0.3 + open * 0.12); cy = 0; ww = hw * 0.48; teethTop = false; break;
    case 'teeth': top = w * 0.06; bot = w * 0.2; cy = -w * 0.02; teethBot = true; tongue = false; break;
    case 'frown': top = w * 0.12; bot = w * (0.12 + open * 0.22); cy = w * 0.1; ww = hw * 0.9; break;
    case 'smirk': top = w * 0.04; bot = w * (0.12 + open * 0.25); cy = -w * 0.05; break;
    default: top = w * (0.04 + open * 0.06); bot = w * (0.14 + open * 0.3); cy = -w * 0.06; ww = hw * 0.9;
  }
  if (o.wide) ww *= o.wide;
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(x - ww, y + cy);
    if (shape === 'o') {
      ctx.bezierCurveTo(x - ww, y - top, x + ww, y - top, x + ww, y + cy);
      ctx.bezierCurveTo(x + ww, y + bot, x - ww, y + bot, x - ww, y + cy);
    } else {
      ctx.quadraticCurveTo(x, y - top * 2 + cy * 0.3, x + ww, y + cy);
      ctx.quadraticCurveTo(x + ww * 0.85, y + bot * 1.1, x, y + bot);
      ctx.quadraticCurveTo(x - ww * 0.85, y + bot * 1.1, x - ww, y + cy);
    }
    ctx.closePath();
  };
  // lower lip
  path();
  ctx.save();
  ctx.translate(0, w * 0.07);
  path();
  ctx.restore();
  path();
  const ig = ctx.createLinearGradient(0, y - top, 0, y + bot);
  ig.addColorStop(0, '#2a0b12');
  ig.addColorStop(1, o.inside || '#6a1e2a');
  ctx.fillStyle = ig;
  ctx.fill();
  ctx.save();
  ctx.clip();
  if (tongue) {
    ellipse(ctx, x + ww * 0.08, y + bot * 0.95, ww * 0.62, Math.max(2, bot * 0.42));
    ctx.fillStyle = o.tongue || '#d9636c';
    ctx.fill();
    ellipse(ctx, x - ww * 0.1, y + bot * 0.78, ww * 0.2, Math.max(1, bot * 0.1));
    ctx.fillStyle = 'rgba(255,220,220,0.5)';
    ctx.fill();
  }
  if (o.teeth !== false && teethTop) {
    const th = Math.max(2.5, w * 0.13);
    const ty = Math.min(y + cy, y - top * 2 + cy * 0.3) - 1;
    ctx.fillStyle = '#fbf6ea';
    ctx.fillRect(x - ww, ty, ww * 2, th + Math.abs(cy) * 0.6 + 1.5);
    ctx.fillStyle = 'rgba(160,140,130,0.45)';
    ctx.fillRect(x - ww, ty + th + Math.abs(cy) * 0.6, ww * 2, 1.2);
    if (o.gap) { ctx.fillStyle = '#2a0b12'; ctx.fillRect(x - 1.2 + o.gap, ty, 2.4, th + 3); }
  }
  if (teethBot && o.teeth !== false) {
    ctx.fillStyle = '#fbf6ea';
    ctx.fillRect(x - ww, y + bot * 0.45, ww * 2, bot);
    ctx.beginPath();
    for (let i = 1; i < 6; i++) { const xx = x - ww + (ww * 2 * i) / 6; ctx.moveTo(xx, y - top * 2); ctx.lineTo(xx, y + bot * 1.2); }
    ctx.moveTo(x - ww, y + bot * 0.45);
    ctx.lineTo(x + ww, y + bot * 0.45);
    ctx.strokeStyle = 'rgba(120,100,90,0.6)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.restore();
  path();
  ctx.lineWidth = Math.max(1.6, w * 0.075);
  ctx.strokeStyle = ink;
  ctx.lineJoin = 'round';
  ctx.stroke();
  // lower lip fullness
  if (o.lipFill !== false) {
    ctx.beginPath();
    ctx.moveTo(x - ww * 0.55, y + bot * 0.98 + w * 0.05);
    ctx.quadraticCurveTo(x, y + bot * 1.06 + w * 0.13, x + ww * 0.55, y + bot * 0.98 + w * 0.05);
    ctx.strokeStyle = rgba(lip, 0.75);
    ctx.lineWidth = Math.max(1.5, w * 0.09);
    ctx.stroke();
  }
}

/**
 * Full face set: brows, eyes, mouth, cheeks, emote marks.
 * F: { ex, ey, er, eh, iris, skin, ink, browC, browW, browT, browY, mouthY, mouthW, lip, lash, cheekC, q, mouthOpenBias }
 */
export function face(ctx, s, P, F) {
  const q = s.quality, ink = F.ink || INK;
  const talk = s.talk;
  // cheeks
  if (P.blush > 0.03 && q > 0) {
    for (const sd of [-1, 1]) {
      const cx = sd * (F.cheekX ?? F.ex * 1.25), cy = F.cheekY ?? F.ey + F.er * 1.9;
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, F.er * 1.4);
      g.addColorStop(0, rgba(F.cheekC || '#e8616a', 0.45 * P.blush));
      g.addColorStop(1, rgba(F.cheekC || '#e8616a', 0));
      ctx.fillStyle = g;
      ctx.fillRect(cx - F.er * 1.5, cy - F.er * 1.5, F.er * 3, F.er * 3);
    }
  }
  // eyes
  for (const sd of [-1, 1]) {
    eyeB(ctx, sd * F.ex, F.ey, {
      r: F.er, h: F.eh ?? F.er * 0.82, look: s.look, blink: s.blink, lid: P.lid + (F.lidBias || 0),
      low: P.squint + (F.lowBias || 0), ang: P.tilt * 1.1, iris: F.iris, pupil: P.pupil, skin: F.skin, lidC: F.lidC,
      ink, lash: F.lash, side: sd, q, happy: P.happy, irisR: F.irisR, outerUp: F.outerUp, lashW: F.lashW,
    });
  }
  // brows
  for (const sd of [-1, 1]) {
    const raise = P.brow + (sd < 0 ? P.asym * 0.45 : -P.asym * 0.25);
    browB(ctx, sd * (F.ex + (F.browDx || 0)), F.ey - (F.browY ?? F.er * 1.55), F.browW ?? F.er * 2.1, raise, P.tilt, sd, F.browC || '#3a2416', F.browT ?? 5, F);
  }
  // mouth
  const open = Math.max(P.open * (F.openScale ?? 1), talk);
  mouthB(ctx, F.mouthX || 0, F.mouthY, F.mouthW * (P.mouth === 'grin' || P.mouth === 'wail' ? 1.25 : 1), P.mouth, open, { lip: F.lip, ink, teeth: F.teeth, lipFill: F.lipFill, gap: F.gap, inside: F.inside });
  // emotes
  if (q > 0) {
    if (P.tear > 0.05) tear(ctx, -F.ex - F.er * 0.2, F.ey + F.er * 0.9, F.er * 0.55, s.t, P.tear);
    if (P.tear > 0.6) tear(ctx, F.ex + F.er * 0.3, F.ey + F.er * 0.9, F.er * 0.5, s.t + 0.7, P.tear - 0.3);
    if (P.sweat > 0.05) sweat(ctx, F.ex + F.er * 2.2, F.ey - F.er * 2.0, F.er * 0.8, P.sweat, s.t);
    if (P.vein > 0.05 && !F.noVein) vein(ctx, F.ex + F.er * 0.9, F.ey - F.er * 3.0, F.er * 0.9 * P.vein, s.t);
  }
}

/** Tapered eyebrow with hair texture. */
export function browB(ctx, x, y, w, raise, tilt, side, c, thick, F = {}) {
  ctx.save();
  ctx.translate(x, y - raise * w * 0.22);
  ctx.rotate(tilt * -side * 0.9);
  ctx.scale(side, 1);
  // inner end at -w/2 (toward nose) for side +1 after mirror: inner = -x local
  const th = thick;
  const arch = F.browArch ?? 0.35;
  ctx.beginPath();
  ctx.moveTo(-w * 0.5, th * 0.35);
  ctx.quadraticCurveTo(-w * 0.1, -th * (1.1 + arch * 2) - raise * 2, w * 0.5, -th * 0.1 + th * 0.4);
  ctx.quadraticCurveTo(w * 0.05, -th * (0.2 + arch * 1.6) - raise * 2, -w * 0.5, th * 0.35 + th * 0.9);
  ctx.closePath();
  ctx.fillStyle = c;
  ctx.fill();
  if (F.bushy) {
    ctx.beginPath();
    for (let i = 0; i < 9; i++) {
      const u = -w * 0.5 + (i / 8) * w;
      const by = -th * 0.2 - Math.sin((i / 8) * Math.PI) * th * (0.6 + arch);
      ctx.moveTo(u, by + th * 0.6);
      ctx.quadraticCurveTo(u + w * 0.05, by - th * 0.2, u + w * 0.12, by - th * (0.6 + (i % 3) * 0.3));
    }
    ctx.strokeStyle = c;
    ctx.lineWidth = th * 0.35;
    ctx.lineCap = 'round';
    ctx.stroke();
  }
  ctx.restore();
}
export function tear(ctx, x, y, r, t, a) {
  const ph = (t * 0.7) % 1;
  const yy = y + ph * r * 4;
  ctx.save();
  ctx.globalAlpha *= clamp(a) * (1 - ph * 0.6);
  ctx.beginPath();
  ctx.moveTo(x, yy - r * 1.2);
  ctx.quadraticCurveTo(x + r * 0.8, yy, x, yy + r * 0.6);
  ctx.quadraticCurveTo(x - r * 0.8, yy, x, yy - r * 1.2);
  ctx.fillStyle = 'rgba(150,210,255,0.85)';
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(40,90,140,0.8)';
  ctx.stroke();
  circle(ctx, x - r * 0.2, yy - r * 0.1, r * 0.2);
  ctx.fillStyle = '#fff';
  ctx.fill();
  ctx.restore();
}
export function sweat(ctx, x, y, r, a, t = 0) {
  ctx.save();
  ctx.globalAlpha *= clamp(a);
  const yy = y + Math.sin(t * 3) * 1.5;
  ctx.beginPath();
  ctx.moveTo(x, yy - r * 1.5);
  ctx.quadraticCurveTo(x + r, yy, x, yy + r * 0.7);
  ctx.quadraticCurveTo(x - r, yy, x, yy - r * 1.5);
  ctx.fillStyle = 'rgba(190,230,255,0.95)';
  ctx.fill();
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = '#2f6b9a';
  ctx.stroke();
  circle(ctx, x - r * 0.25, yy - r * 0.1, r * 0.22);
  ctx.fillStyle = '#fff';
  ctx.fill();
  ctx.restore();
}
/** Comic anger mark. */
export function vein(ctx, x, y, r, t = 0) {
  if (r < 0.5) return;
  const p = 1 + Math.sin(t * 9) * 0.12;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(p, p);
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 2 + Math.PI / 4);
    ctx.moveTo(r * 0.25, -r * 0.55);
    ctx.quadraticCurveTo(r * 0.3, -r * 0.25, r * 0.65, -r * 0.2);
    ctx.restore();
  }
  ctx.restore();
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(p, p);
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#c8202a';
  ctx.lineWidth = Math.max(1.5, r * 0.22);
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 2 + Math.PI / 4);
    ctx.beginPath();
    ctx.moveTo(r * 0.2, -r * 0.6);
    ctx.quadraticCurveTo(r * 0.25, -r * 0.25, r * 0.6, -r * 0.2);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}
/** Steam puffs (angry). */
export function steam(ctx, x, y, dir, t, a = 1, size = 10) {
  if (a <= 0.02) return;
  ctx.save();
  for (let i = 0; i < 3; i++) {
    const ph = (t * 1.6 + i / 3) % 1;
    const px = x + dir * (ph * size * 3.2), py = y - ph * size * 2.5;
    const r = size * (0.4 + ph * 0.8);
    ctx.globalAlpha = a * (1 - ph) * 0.85;
    circle(ctx, px, py, r);
    ctx.fillStyle = '#f4f1ee';
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = 'rgba(90,80,80,0.6)';
    ctx.stroke();
  }
  ctx.restore();
}
/** Twinkling sparkles around a point (win). */
export function sparkles(ctx, x, y, R, t, a = 1, n = 5) {
  if (a <= 0.02) return;
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * TAU + t * 0.6;
    const tw = 0.5 + 0.5 * Math.sin(t * 5 + i * 2.1);
    const px = x + Math.cos(ang) * R, py = y + Math.sin(ang) * R * 0.6;
    ctx.save();
    ctx.globalAlpha *= a * tw;
    glint(ctx, px, py, 6 + tw * 5, 1);
    ctx.restore();
  }
}
/** Simple nose: shading crescent, nostrils, tip highlight. kind: 'button'|'straight'|'big'|'snub' */
export function nose(ctx, x, y, w, skin, kind = 'straight', ink = INK) {
  const dk = shade(skin, -0.28);
  ctx.save();
  ctx.lineCap = 'round';
  if (kind === 'big') {
    ellipse(ctx, x, y - w * 0.1, w * 0.62, w * 0.5);
    ctx.fillStyle = rg(ctx, x, y - w * 0.1, w * 0.6, mix(skin, '#e07a6a', 0.45), 0.35, 0.25);
    ctx.fill();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = rgba(ink, 0.7);
    ctx.stroke();
  } else {
    // bridge shadow on the right
    ctx.beginPath();
    ctx.moveTo(x + w * 0.12, y - w * (kind === 'straight' ? 1.6 : 1.0));
    ctx.quadraticCurveTo(x + w * 0.3, y - w * 0.4, x + w * 0.42, y - w * 0.02);
    ctx.lineWidth = w * 0.18;
    ctx.strokeStyle = rgba(dk, 0.5);
    ctx.stroke();
    ellipse(ctx, x, y - w * 0.12, w * 0.32, w * 0.24);
    ctx.fillStyle = rgba(shade(skin, 0.18), 0.8);
    ctx.fill();
  }
  // nostrils / underside
  ctx.beginPath();
  ctx.moveTo(x - w * 0.42, y - w * 0.05);
  ctx.quadraticCurveTo(x - w * 0.3, y + w * 0.22, x - w * 0.06, y + w * 0.12);
  ctx.moveTo(x + w * 0.06, y + w * 0.12);
  ctx.quadraticCurveTo(x + w * 0.3, y + w * 0.22, x + w * 0.42, y - w * 0.05);
  ctx.lineWidth = Math.max(1.3, w * 0.12);
  ctx.strokeStyle = rgba(ink, 0.75);
  ctx.stroke();
  circle(ctx, x - w * 0.1, y - w * 0.28, w * 0.1);
  ctx.fillStyle = 'rgba(255,250,240,0.75)';
  ctx.fill();
  ctx.restore();
}
/** Ear (front view): side -1 left, +1 right. */
export function ear(ctx, x, y, r, skin, side, ink = INK, q = 2) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(side, 1);
  ctx.beginPath();
  ctx.moveTo(-r * 0.2, -r * 0.8);
  ctx.bezierCurveTo(r * 0.9, -r * 1.3, r * 1.1, r * 0.2, r * 0.35, r * 0.8);
  ctx.quadraticCurveTo(r * 0.0, r * 1.05, -r * 0.25, r * 0.6);
  ctx.closePath();
  paint(ctx, rg(ctx, r * 0.3, 0, r, skin, 0.15, 0.3), { box: [-r, -r, r, r], q, sw: 6, shade: 0.25, rw: 4, lw: 2.2, ink });
  if (q > 0) {
    ctx.beginPath();
    ctx.moveTo(r * 0.05, -r * 0.45);
    ctx.bezierCurveTo(r * 0.65, -r * 0.75, r * 0.7, r * 0.1, r * 0.25, r * 0.45);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = rgba(shade(skin, -0.45), 0.8);
    ctx.stroke();
  }
  ctx.restore();
}

export { TAU, clamp, lerp, smooth, easeOut, easeInOut, bump, mix, shade, rgba, ellipse, circle, limb, curve };
