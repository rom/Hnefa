// Scene: inside a Viking mead hall. A long stone-lined hearth runs down the
// middle, carved roof posts with snake-and-dragon interlace march away in
// pairs, round shields and woven tapestries line the walls, benches and tables
// carry mead horns and bowls, pelts hang from the posts, the jarl's high seat
// stands between its pillars, and light falls through the smoke holes in long
// dusty shafts. Animated: fire, flickering light, smoke, dust motes, torches.
import { TAU, rng, clamp, lerp, mix, shade, rgba, ellipse, vgrad, hgrad, glow } from '../kit.js';
import {
  hash, fbm, moodOf, drawPuff, dabs, fire, shaft, rain, flakes, embers, flash, flashOverlay, birds,
} from './_kitB.js';

// ------------------------------------------------------------------ indoor light per mood

const IN = {
  day: { mul: [0.95, 0.88, 0.8], smoke: '#2a1e18', shaft: '#ffe6b0', shaftA: 0.22, door: '#dfe8f0', fireA: 0.85 },
  dusk: { mul: [1.0, 0.8, 0.62], smoke: '#2c1a14', shaft: '#ffb060', shaftA: 0.24, door: '#ffb070', fireA: 0.95 },
  night: { mul: [0.44, 0.34, 0.32], smoke: '#120c0a', shaft: '#8aa6e0', shaftA: 0.07, door: '#1a2a48', fireA: 1.25 },
  storm: { mul: [0.5, 0.52, 0.6], smoke: '#16161a', shaft: '#b8c8d8', shaftA: 0.09, door: '#5a6670', fireA: 1.05 },
  boss: { mul: [0.8, 0.42, 0.55], smoke: '#1a0818', shaft: '#ff4a5a', shaftA: 0.16, door: '#8a1a3a', fireA: 1.2 },
  ragnarok: { mul: [0.98, 0.48, 0.3], smoke: '#1e0604', shaft: '#ff7a20', shaftA: 0.24, door: '#ff6a1a', fireA: 1.35 },
};
const inOf = (M) => IN[M.id] || IN.day;

const tc = new Map();
/** Indoor tone: mood multiplier, then fade into smoky darkness by depth d. */
function T(M, hex, d = 0) {
  const k = M.id + hex + (d * 50 | 0);
  let c = tc.get(k);
  if (c) return c;
  const I = inOf(M);
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) * I.mul[0], g = ((n >> 8) & 255) * I.mul[1], b = (n & 255) * I.mul[2];
  c = '#' + [r, g, b].map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
  if (d > 0) c = mix(c, I.smoke, clamp(d));
  if (tc.size > 8000) tc.clear();
  tc.set(k, c);
  return c;
}

// ------------------------------------------------------------------ projection

const EYE = 0.8, EAVE = 1.45, RIDGE = 2.7, ZFAR = 10;
function cam(w, h) {
  const S = Math.min(w, h);
  const f = Math.max(w * 0.6, h * 0.85);
  const cx = w / 2, vy = h * 0.4;
  const P = (X, Y, Z) => [cx + (X * f) / Z, vy + ((EYE - Y) * f) / Z];
  const k = (Z) => f / Z; // px per world unit at depth Z
  const dep = (Z) => clamp((Z - 1.2) / 9) * 0.85; // smoke fade
  return { S, f, cx, vy, P, k, dep, w, h };
}

const quad = (ctx, a, b, c, d) => { ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); ctx.closePath(); };

// ------------------------------------------------------------------ static layer

const POSTS = [1.15, 2.1, 3.3, 4.7, 6.4, 8.4];
const POSTX = 0.62, TORCHY = 1.0;

function drawBack(ctx, w, h, o = {}) {
  const M = moodOf(o), I = inOf(M), r = rng((o.seed || 1) * 4513 + 9);
  const C = cam(w, h), { P, S } = C;

  // overall darkness
  ctx.fillStyle = T(M, '#1a120c'); ctx.fillRect(0, 0, w, h);
  backWall(ctx, M, C, r);
  roof(ctx, M, C, r);
  for (const sg of [-1, 1]) sideWall(ctx, M, C, r, sg);
  floor(ctx, M, C, r);
  hearth(ctx, M, C, r);
  // benches and posts from far to near
  for (let i = POSTS.length - 1; i >= 0; i--) {
    const Z = POSTS[i];
    for (const sg of [-1, 1]) {
      bench(ctx, M, C, r, sg, Z, i);
      if (i === 1 && sg > 0) highSeat(ctx, M, C, r);
      post(ctx, M, C, r, sg * POSTX, Z, i);
    }
  }
  nearTables(ctx, M, C, r);
  // warm fire light washing over everything
  fireLight(ctx, M, C, 1);
  // static light shafts (soft); dust in drawAnim
  if (I.shaftA > 0) shafts(ctx, M, C, 1);
  if (M.id === 'boss' || M.id === 'ragnarok') ravens(ctx, M, C, r);
  // darkness beyond the reach of the fire (night, storm), cool storm light
  if (M.id === 'night' || M.id === 'storm' || M.id === 'boss') {
    const hp = P(0, 0.3, 2.6);
    const dg = ctx.createRadialGradient(hp[0], hp[1], S * 0.15, hp[0], hp[1], Math.hypot(w, h) * 0.75);
    dg.addColorStop(0, 'rgba(0,0,0,0)'); dg.addColorStop(1, M.id === 'storm' ? 'rgba(10,16,30,0.55)' : 'rgba(4,2,8,0.6)');
    ctx.fillStyle = dg; ctx.fillRect(0, 0, w, h);
    if (M.id === 'storm') { ctx.save(); ctx.globalCompositeOperation = 'soft-light'; ctx.fillStyle = 'rgba(60,90,140,0.5)'; ctx.fillRect(0, 0, w, h * 0.6); ctx.restore(); }
  }
  // heavy vignette: the hall is dim at the edges
  const g = ctx.createRadialGradient(w / 2, h * 0.55, S * 0.25, w / 2, h * 0.55, Math.hypot(w, h) * 0.6);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(6,3,2,${0.55 + (M.id === 'night' ? 0.2 : 0)})`);
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  if (M.id === 'boss') { ctx.save(); ctx.globalCompositeOperation = 'soft-light'; ctx.fillStyle = 'rgba(140,20,90,0.35)'; ctx.fillRect(0, 0, w, h); ctx.restore(); }
}

// ------------------------------------------------------------------ architecture

function backWall(ctx, M, C, r) {
  const { P } = C, I = inOf(M), Z = ZFAR, d = C.dep(Z);
  const a = P(-1, 0, Z), b = P(1, 0, Z), e1 = P(-1, EAVE, Z), e2 = P(1, EAVE, Z), rd = P(0, RIDGE, Z);
  ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(e1[0], e1[1]); ctx.lineTo(rd[0], rd[1]); ctx.lineTo(e2[0], e2[1]); ctx.lineTo(b[0], b[1]); ctx.closePath();
  ctx.fillStyle = T(M, '#4a3424', d); ctx.fill();
  // planks
  ctx.strokeStyle = rgba(T(M, '#1a100a', d), 0.7); ctx.lineWidth = 1;
  ctx.beginPath(); for (let X = -1; X <= 1; X += 0.08) { const p = P(X, 0, Z), q = P(X, RIDGE, Z); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); } ctx.stroke();
  // the doorway, open to the outside light
  const d0 = P(-0.16, 0, Z), d1 = P(0.16, 0.95, Z);
  ctx.fillStyle = I.door; ctx.fillRect(d0[0], d1[1], d1[0] - d0[0], d0[1] - d1[1]);
  glow(ctx, (d0[0] + d1[0]) / 2, (d0[1] + d1[1]) / 2, C.k(Z) * 0.8, I.door, 0.35);
}

function roof(ctx, M, C, r) {
  const { P, w, h } = C;
  // underside of the two roof slopes (from far to beyond the screen near)
  for (const sg of [-1, 1]) {
    const a = P(sg * 1, EAVE, ZFAR), b = P(0, RIDGE, ZFAR), c = P(0, RIDGE, 0.35), d = P(sg * 1, EAVE, 0.35);
    quad(ctx, a, b, c, d);
    const g = ctx.createLinearGradient(0, b[1], 0, -h * 0.2);
    g.addColorStop(0, T(M, '#24180f', 0.7)); g.addColorStop(1, T(M, '#3a281a', 0.1));
    ctx.fillStyle = g; ctx.fill();
    ctx.save(); ctx.clip();
    // purlins running the length of the hall
    for (let u = 0.08; u < 1; u += 0.12) {
      const X = sg * (1 - u), Y = lerp(EAVE, RIDGE, u);
      const p = P(X, Y, ZFAR), q = P(X, Y, 0.35);
      ctx.strokeStyle = T(M, '#120a06', 0.2); ctx.lineWidth = Math.max(1, C.S * 0.006);
      ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke();
      ctx.strokeStyle = rgba(T(M, '#7a5636', 0.1), 0.35); ctx.lineWidth = Math.max(1, C.S * 0.002);
      ctx.beginPath(); ctx.moveTo(p[0], p[1] + 2); ctx.lineTo(q[0], q[1] + 2); ctx.stroke();
    }
    // birch bark / board lining texture
    dabs(ctx, r, 900, () => { const u = r(), Z = 0.6 + Math.pow(r(), 2) * 9; const p = P(sg * (1 - u), lerp(EAVE, RIDGE, u), Z); return [p[0], p[1], 1.2 / Z + 0.2]; },
      [T(M, '#4a3220', 0.3), T(M, '#1a100a', 0.3), T(M, '#5a3e28', 0.3)], C.S * 0.03, Math.max(1, C.S * 0.002), Math.atan2(c[1] - b[1], c[0] - b[0]), 0.2, 0.4);
    ctx.restore();
  }
  // rafters (couples) at every bay and between
  const zs = [];
  for (let Z = 0.55; Z < ZFAR; Z *= 1.22) zs.push(Z);
  for (let i = zs.length - 1; i >= 0; i--) {
    const Z = zs[i], d = C.dep(Z), k = C.k(Z), wd = k * 0.07;
    for (const sg of [-1, 1]) {
      const a = P(sg * 1.02, EAVE - 0.05, Z), b = P(0, RIDGE + 0.05, Z);
      ctx.strokeStyle = T(M, '#2c1c10', d); ctx.lineWidth = wd; ctx.lineCap = 'butt';
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      ctx.strokeStyle = rgba(T(M, '#a07040', d), 0.35); ctx.lineWidth = wd * 0.25;
      ctx.beginPath(); ctx.moveTo(a[0], a[1] + wd * 0.35); ctx.lineTo(b[0], b[1] + wd * 0.35); ctx.stroke();
    }
    // tie beam across, at the posts only
    if (POSTS.some((p) => Math.abs(p - Z) / Z < 0.11)) {
      const a = P(-1, EAVE + 0.15, Z), b = P(1, EAVE + 0.15, Z);
      ctx.strokeStyle = T(M, '#24160c', d); ctx.lineWidth = wd * 1.2;
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      ctx.strokeStyle = rgba(T(M, '#b08048', d), 0.3); ctx.lineWidth = wd * 0.3;
      ctx.beginPath(); ctx.moveTo(a[0], a[1] + wd * 0.45); ctx.lineTo(b[0], b[1] + wd * 0.45); ctx.stroke();
      // carved dragon heads at the beam ends
      for (const sg of [-1, 1]) dragonHead(ctx, M, P(sg * POSTX, EAVE + 0.15, Z), sg, k * 0.13, d);
    }
  }
  // smoke holes in the ridge, glowing with outside light
  const I = inOf(M);
  for (const Z of [4.2, 7.2]) {
    const a = P(-0.12, RIDGE - 0.02, Z - 0.3), b = P(0.12, RIDGE - 0.02, Z + 0.3);
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, hw = Math.abs(b[0] - a[0]) / 2 + C.k(Z) * 0.08, hh = Math.abs(b[1] - a[1]) / 2 + 2;
    drawPuff(ctx, I.door, mx, my, hw * 1.4, hh * 1.6, 0.9, 0.6);
    glow(ctx, mx, my, C.k(Z) * 0.5, I.door, 0.35);
  }
}

function dragonHead(ctx, M, p, sg, s, d) {
  ctx.save();
  ctx.translate(p[0], p[1]); ctx.scale(-sg, 1);
  ctx.fillStyle = T(M, '#3a2414', d);
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.3);
  ctx.quadraticCurveTo(s * 0.5, -s * 0.7, s * 0.9, -s * 0.4); // snout
  ctx.lineTo(s * 0.7, -s * 0.15); ctx.lineTo(s * 0.9, 0); // open jaw
  ctx.quadraticCurveTo(s * 0.4, s * 0.1, 0, s * 0.35);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = rgba(T(M, '#c89050', d), 0.6); ellipse(ctx, s * 0.45, -s * 0.38, s * 0.06, s * 0.05); ctx.fill();
  ctx.strokeStyle = rgba(T(M, '#c89050', d), 0.4); ctx.lineWidth = Math.max(0.7, s * 0.04);
  ctx.beginPath(); ctx.moveTo(s * 0.1, -s * 0.2); ctx.quadraticCurveTo(-s * 0.2, -s * 0.6, s * 0.15, -s * 0.75); ctx.stroke();
  ctx.restore();
}

function sideWall(ctx, M, C, r, sg) {
  const { P, S } = C;
  const Z0 = 0.4, Z1 = ZFAR;
  const a = P(sg, 0, Z1), b = P(sg, EAVE, Z1), c = P(sg, EAVE, Z0), d = P(sg, 0, Z0);
  quad(ctx, a, b, c, d);
  ctx.fillStyle = hgrad(ctx, a[0], c[0], [[0, T(M, '#3a2818', 0.8)], [1, T(M, '#5a3e26', 0)]]);
  ctx.fill();
  ctx.save(); ctx.clip();
  // vertical staves with grain
  for (let Z = Z0; Z < Z1; Z += 0.11 * Z * 0.6 + 0.04) {
    const p = P(sg, 0, Z), q = P(sg, EAVE, Z), dd = C.dep(Z);
    ctx.strokeStyle = rgba(T(M, '#120a06', dd), 0.75); ctx.lineWidth = Math.max(0.8, C.k(Z) * 0.008);
    ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke();
  }
  dabs(ctx, r, 1400, () => { const Z = Z0 + Math.pow(r(), 2) * 6, Y = r() * EAVE; const p = P(sg, Y, Z); return [p[0], p[1], 1 / Z + 0.3]; },
    [T(M, '#6a4a2e'), T(M, '#2a1a10'), T(M, '#7a5634')], S * 0.03, Math.max(0.8, S * 0.0018), Math.PI / 2, 0.08, 0.35);
  // woven tapestry frieze high on the wall
  tapestry(ctx, M, C, r, sg);
  ctx.restore();
  // shields hung along the wall, overlapping like on a ship's rail
  const designs = ['quarter', 'spiral', 'cross', 'plain', 'ring', 'quarter', 'spiral'];
  const cols = [['#b02a1e', '#e8d8b0'], ['#2a4a8a', '#e0c050'], ['#2e5a2a', '#e8d8b0'], ['#e0c050', '#7a1a12'], ['#7a1a12', '#1a1a1a'], ['#e8d8b0', '#2a4a8a']];
  let i = 0;
  for (let Z = 9; Z > 0.55; Z -= 0.42 * Math.max(0.6, Z * 0.18)) {
    const dd = C.dep(Z), c = cols[(i + (sg > 0 ? 3 : 0)) % cols.length];
    roundShield(ctx, M, C, sg * 0.985, 0.72, Z, 0.24, c, designs[i % designs.length], dd, sg);
    // spears and axes leaning above some shields
    if (i % 3 === 1) weaponsOnWall(ctx, M, C, sg * 0.98, Z + 0.25, dd);
    i++;
  }
}

function tapestry(ctx, M, C, r, sg) {
  const { P } = C;
  const Y0 = 1.02, Y1 = 1.34;
  const a = P(sg * 0.99, Y1, ZFAR), b = P(sg * 0.99, Y0, ZFAR), c = P(sg * 0.99, Y0, 0.45), d = P(sg * 0.99, Y1, 0.45);
  quad(ctx, a, b, c, d);
  ctx.fillStyle = T(M, '#7a2a1a', 0.05); ctx.fill();
  // borders
  for (const [y, col] of [[Y0 + 0.02, '#d8b060'], [Y1 - 0.02, '#d8b060'], [Y0 + 0.05, '#1e2a4a'], [Y1 - 0.05, '#1e2a4a']]) {
    const p = P(sg * 0.99, y, ZFAR), q = P(sg * 0.99, y, 0.45);
    ctx.strokeStyle = T(M, col); ctx.lineWidth = Math.max(1, C.k(1) * 0.012);
    ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke();
  }
  // procession of horses, riders and ships woven in wool (Oseberg tapestry style)
  for (let Z = 0.6, n = 0; Z < 8; Z += 0.16 * Z + 0.05, n++) {
    const dd = C.dep(Z), k = C.k(Z), p = P(sg * 0.99, (Y0 + Y1) / 2, Z);
    const s = k * 0.12, foreshort = Math.abs(P(sg, 0, Z + 0.1)[0] - P(sg, 0, Z)[0]) / (k * 0.1);
    ctx.save(); ctx.translate(p[0], p[1]); ctx.scale(foreshort * (sg > 0 ? 1 : -1), 1);
    const kind = n % 4;
    ctx.fillStyle = T(M, kind === 2 ? '#e8d090' : kind === 3 ? '#2a3a6a' : '#1e1410', dd);
    if (kind === 2) {
      // ship
      ctx.beginPath(); ctx.moveTo(-s, -s * 0.1); ctx.quadraticCurveTo(0, s * 0.5, s, -s * 0.1); ctx.lineTo(s * 1.1, -s * 0.5); ctx.lineTo(s * 0.8, -s * 0.05); ctx.lineTo(-s * 0.8, -s * 0.05); ctx.lineTo(-s * 1.1, -s * 0.5); ctx.closePath(); ctx.fill();
      ctx.fillRect(-s * 0.03, -s * 0.9, s * 0.06, s * 0.85);
      ctx.fillStyle = T(M, '#b03020', dd); ctx.fillRect(-s * 0.45, -s * 0.85, s * 0.9, s * 0.5);
    } else {
      // horse with rider
      ctx.beginPath();
      ctx.ellipse(0, 0, s * 0.55, s * 0.22, 0, 0, TAU);
      ctx.moveTo(s * 0.4, -s * 0.1); ctx.lineTo(s * 0.75, -s * 0.5); ctx.lineTo(s * 0.9, -s * 0.4); ctx.lineTo(s * 0.55, 0);
      ctx.fill();
      ctx.lineWidth = s * 0.08; ctx.strokeStyle = ctx.fillStyle;
      ctx.beginPath();
      for (const lx of [-0.4, -0.25, 0.3, 0.45]) { ctx.moveTo(s * lx, s * 0.1); ctx.lineTo(s * (lx + 0.05), s * 0.5); }
      ctx.moveTo(-s * 0.5, -s * 0.05); ctx.lineTo(-s * 0.8, s * 0.3);
      ctx.stroke();
      ctx.fillStyle = T(M, '#e8d090', dd); ctx.beginPath(); ctx.ellipse(0, -s * 0.4, s * 0.12, s * 0.22, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(0, -s * 0.7, s * 0.1, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }
}

function roundShield(ctx, M, C, X, Y, Z, R, cols, design, d, sg) {
  const { P } = C;
  const c = P(X, Y, Z), pa = P(X, Y, Z - R), pb = P(X, Y, Z + R);
  const rx = Math.abs(pa[0] - pb[0]) / 2, ry = C.k(Z) * R;
  if (ry < 1.5) return;
  const cxx = (pa[0] + pb[0]) / 2;
  ctx.save();
  ctx.translate(cxx, c[1]); ctx.scale(Math.max(0.05, rx / ry), 1);
  // shadow on the wall
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ellipse(ctx, -sg * ry * 0.12, ry * 0.08, ry * 1.02, ry * 1.02); ctx.fill();
  ctx.beginPath(); ctx.arc(0, 0, ry, 0, TAU);
  ctx.fillStyle = T(M, cols[0], d); ctx.fill();
  ctx.save(); ctx.clip();
  ctx.fillStyle = T(M, cols[1], d);
  if (design === 'quarter') { ctx.fillRect(0, -ry, ry, ry); ctx.fillRect(-ry, 0, ry, ry); }
  else if (design === 'cross') { ctx.fillRect(-ry, -ry * 0.12, ry * 2, ry * 0.24); ctx.fillRect(-ry * 0.12, -ry, ry * 0.24, ry * 2); }
  else if (design === 'spiral') {
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, ry, i * TAU / 4, i * TAU / 4 + 0.5); ctx.quadraticCurveTo(ry * 0.5 * Math.cos(i * TAU / 4 + 1.2), ry * 0.5 * Math.sin(i * TAU / 4 + 1.2), 0, 0); ctx.fill(); }
  } else if (design === 'ring') { ctx.lineWidth = ry * 0.2; ctx.strokeStyle = ctx.fillStyle; ctx.beginPath(); ctx.arc(0, 0, ry * 0.62, 0, TAU); ctx.stroke(); }
  // planks
  ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = Math.max(0.6, ry * 0.02);
  ctx.beginPath(); for (let x = -ry; x < ry; x += ry * 0.3) { ctx.moveTo(x, -ry); ctx.lineTo(x, ry); } ctx.stroke();
  // light from the hearth (from the centre)
  const lg = ctx.createLinearGradient(-sg * ry, 0, sg * ry, 0);
  lg.addColorStop(0, 'rgba(255,190,110,0.25)'); lg.addColorStop(1, 'rgba(0,0,0,0.35)');
  ctx.fillStyle = lg; ctx.fillRect(-ry, -ry, ry * 2, ry * 2);
  ctx.restore();
  // rawhide rim and iron boss
  ctx.strokeStyle = T(M, '#5a3a20', d); ctx.lineWidth = ry * 0.08;
  ctx.beginPath(); ctx.arc(0, 0, ry * 0.96, 0, TAU); ctx.stroke();
  const bg = ctx.createRadialGradient(-sg * ry * 0.06, -ry * 0.06, 0, 0, 0, ry * 0.2);
  bg.addColorStop(0, T(M, '#d8d0c0', d)); bg.addColorStop(0.5, T(M, '#6a6660', d)); bg.addColorStop(1, T(M, '#2a2824', d));
  ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(0, 0, ry * 0.2, 0, TAU); ctx.fill();
  ctx.restore();
}

function weaponsOnWall(ctx, M, C, X, Z, d) {
  const { P } = C;
  const a = P(X, 0.25, Z), b = P(X, 1.3, Z + 0.15);
  const k = C.k(Z);
  ctx.save(); ctx.lineCap = 'round';
  ctx.strokeStyle = T(M, '#6a4a2a', d); ctx.lineWidth = Math.max(1, k * 0.012);
  ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
  // spear head
  ctx.fillStyle = T(M, '#b8b8b0', d);
  ctx.beginPath(); ctx.moveTo(b[0], b[1]); ctx.lineTo(b[0] - k * 0.012, b[1] + k * 0.05); ctx.lineTo(b[0] + k * 0.012, b[1] + k * 0.05); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function floor(ctx, M, C, r) {
  const { P, w, h, S } = C;
  const a = P(-1, 0, ZFAR), b = P(1, 0, ZFAR);
  ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(w * 3, h * 3); ctx.lineTo(-w * 2, h * 3); ctx.closePath();
  ctx.fillStyle = vgrad(ctx, a[1], h, [[0, T(M, '#2a1c12', 0.7)], [0.4, T(M, '#4a3524', 0.15)], [1, T(M, '#3a2818', 0)]]);
  ctx.fill();
  ctx.save(); ctx.clip();
  // packed earth patches and strewn rushes / straw
  for (let i = 0; i < 60; i++) {
    const Z = 1 + Math.pow(r(), 1.5) * 8, X = (r() - 0.5) * 2, p = P(X, 0, Z), k = C.k(Z);
    drawPuff(ctx, i % 2 ? '#000000' : T(M, '#6a5038'), p[0], p[1], k * (0.2 + r() * 0.3), k * 0.05, 0.2);
  }
  dabs(ctx, r, Math.round(w * h / (S * S) * 2600), () => { const Z = 1 + Math.pow(r(), 1.8) * 8, X = (r() - 0.5) * 2.2, p = P(X, 0, Z); return [p[0], p[1], 2 / Z]; },
    [T(M, '#a08050'), T(M, '#7a6038'), T(M, '#c0a060'), T(M, '#2a1c10')], S * 0.007, Math.max(0.6, S * 0.0012), 0, 3.2, 0.35);
  ctx.restore();
}

function hearth(ctx, M, C, r) {
  const { P } = C;
  const X0 = 0.2, Za = 1.65, Zb = 7.6;
  // ember bed
  quad(ctx, P(-X0, 0, Zb), P(X0, 0, Zb), P(X0, 0, Za), P(-X0, 0, Za));
  const p0 = P(0, 0, Zb), p1 = P(0, 0, Za);
  ctx.fillStyle = vgrad(ctx, p0[1], p1[1], [[0, '#3a1206'], [0.5, '#8a2a0a'], [1, '#5a1a08']]);
  ctx.fill();
  ctx.save(); ctx.clip();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 80; i++) {
    const Z = lerp(Za, Zb, Math.pow(r(), 0.7)), X = (r() - 0.5) * X0 * 1.8, p = P(X, 0, Z), k = C.k(Z);
    drawPuff(ctx, r() < 0.5 ? '#ff7a20' : '#ffb040', p[0], p[1], k * 0.06, k * 0.02, 0.35);
  }
  ctx.restore();
  // logs
  for (let i = 0; i < 14; i++) {
    const Z = lerp(Za + 0.2, Zb - 0.3, i / 14), X = (r() - 0.5) * 0.2, k = C.k(Z), p = P(X, 0.03, Z);
    ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate((r() - 0.5) * 0.9);
    ctx.fillStyle = '#1a0e08'; ctx.fillRect(-k * 0.14, -k * 0.025, k * 0.28, k * 0.05);
    ctx.fillStyle = 'rgba(255,120,40,0.7)'; ctx.fillRect(-k * 0.14, k * 0.012, k * 0.28, k * 0.012);
    ctx.restore();
  }
  // kerb stones on both sides and at the end
  for (const sg of [-1, 1]) {
    for (let Z = Za; Z < Zb; Z += 0.07 * Z + 0.02) {
      const k = C.k(Z), p = P(sg * (X0 + 0.03), 0.04, Z), dd = C.dep(Z);
      const s = k * (0.03 + r() * 0.018);
      ctx.fillStyle = T(M, r() < 0.5 ? '#6a6058' : '#4a4440', dd);
      ellipse(ctx, p[0], p[1], s * 1.1, s * 0.7); ctx.fill();
      ctx.fillStyle = rgba('#ffb060', 0.35 * inOf(M).fireA); ellipse(ctx, p[0] - sg * s * 0.3, p[1] - s * 0.2, s * 0.5, s * 0.3); ctx.fill();
    }
  }
  // iron cauldron on a tripod at the near end
  const cp = P(0, 0.32, Za + 0.25), k = C.k(Za + 0.25);
  ctx.strokeStyle = '#141010'; ctx.lineWidth = Math.max(1, k * 0.012);
  ctx.beginPath();
  for (const dx of [-0.2, 0.2]) { const fp = P(dx, 0, Za + 0.25); ctx.moveTo(fp[0], fp[1]); ctx.lineTo(cp[0], cp[1] - k * 0.3); }
  ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cp[0], cp[1] - k * 0.3); ctx.lineTo(cp[0], cp[1] - k * 0.1); ctx.stroke();
  ctx.fillStyle = vgrad(ctx, cp[1] - k * 0.1, cp[1] + k * 0.1, [[0, '#3a3430'], [1, '#0a0808']]);
  ctx.beginPath(); ctx.ellipse(cp[0], cp[1], k * 0.12, k * 0.1, 0, 0, Math.PI); ctx.lineTo(cp[0] - k * 0.12, cp[1]); ctx.fill();
  ctx.fillStyle = '#5a4a3a'; ellipse(ctx, cp[0], cp[1], k * 0.12, k * 0.025); ctx.fill();
}

function bench(ctx, M, C, r, sg, Z, i) {
  // the raised platform (set) between this post and the next one further in
  const { P } = C;
  const Zf = i + 1 < POSTS.length ? POSTS[i + 1] : ZFAR, d = C.dep(Z);
  const Zn = i === 0 ? 0.5 : Z;
  const Xin = sg * 0.66, Xw = sg * 0.99, H = 0.28;
  // front face
  quad(ctx, P(Xin, 0, Zf), P(Xin, H, Zf), P(Xin, H, Zn), P(Xin, 0, Zn));
  ctx.fillStyle = T(M, '#3a2616', d); ctx.fill();
  // top
  quad(ctx, P(Xin, H, Zf), P(Xw, H, Zf), P(Xw, H, Zn), P(Xin, H, Zn));
  ctx.fillStyle = T(M, '#5a3e26', d); ctx.fill();
  // edge plank highlight (lit by the hearth)
  const a = P(Xin, H, Zf), b = P(Xin, H, Zn);
  ctx.strokeStyle = rgba(T(M, '#d89a58', d), 0.6); ctx.lineWidth = Math.max(1, C.k(Zn) * 0.015);
  ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
  // furs and cushions on the bench
  const furs = ['#6a4a30', '#8a7458', '#3a2c22', '#b0a088', '#5a3a28'];
  for (let j = 0; j < 3; j++) {
    const Zm = lerp(Zn, Zf, (j + 0.3 + r() * 0.4) / 3), k = C.k(Zm), p = P(sg * 0.82, H + 0.03, Zm), dd = C.dep(Zm);
    if (Zm < 0.6) continue;
    const col = furs[(r() * furs.length) | 0];
    drawPuff(ctx, T(M, col, dd), p[0], p[1], k * 0.16, k * 0.05, 0.95, 0.7);
    dabs(ctx, r, 30, () => [p[0] + (r() - 0.5) * k * 0.26, p[1] + (r() - 0.5) * k * 0.06], [T(M, shade(col, 0.25), dd), T(M, shade(col, -0.3), dd)], k * 0.02, Math.max(0.6, k * 0.004), Math.PI / 2, 2, 0.7);
  }
}

function post(ctx, M, C, r, X, Z, i) {
  const { P } = C, d = C.dep(Z), k = C.k(Z);
  const top = P(X, RIDGE * 0.85, Z), bot = P(X, 0, Z);
  const wd = k * 0.11;
  const x = bot[0], y0 = top[1], y1 = bot[1];
  if (x + wd < -50 || x - wd > C.w + 50) return;
  const sg = Math.sign(X);
  // cylinder shading: lit from the hearth side (centre)
  const g = ctx.createLinearGradient(x - wd / 2, 0, x + wd / 2, 0);
  const lit = T(M, '#9a6a3c', d), mid = T(M, '#5a3a20', d), dk = T(M, '#1c100a', d);
  if (sg < 0) { g.addColorStop(0, dk); g.addColorStop(0.55, mid); g.addColorStop(0.85, lit); g.addColorStop(1, mid); }
  else { g.addColorStop(0, mid); g.addColorStop(0.15, lit); g.addColorStop(0.45, mid); g.addColorStop(1, dk); }
  ctx.fillStyle = g; ctx.fillRect(x - wd / 2, y0, wd, y1 - y0);
  // stone pad
  ctx.fillStyle = T(M, '#4a4440', d); ellipse(ctx, x, y1, wd * 0.8, wd * 0.2); ctx.fill();
  // carved interlace: two snakes winding around the post
  if (wd > 6) {
    const band0 = lerp(y0, y1, 0.08), band1 = lerp(y0, y1, 0.75);
    const per = wd * 1.6;
    ctx.save();
    ctx.beginPath(); ctx.rect(x - wd / 2, band0, wd, band1 - band0); ctx.clip();
    for (let s = 0; s < 2; s++) {
      const ph = s * Math.PI;
      const path = (off) => {
        ctx.beginPath();
        for (let y = band0; y <= band1; y += Math.max(2, per / 10)) {
          const xx = x + Math.sin((y - band0) / per * TAU + ph) * wd * 0.36 + off;
          y === band0 ? ctx.moveTo(xx, y) : ctx.lineTo(xx, y);
        }
      };
      ctx.lineCap = 'round';
      path(0); ctx.strokeStyle = rgba(T(M, '#120804', d), 0.85); ctx.lineWidth = wd * 0.22; ctx.stroke();
      path(0); ctx.strokeStyle = T(M, s ? '#7a5030' : '#6a4426', d); ctx.lineWidth = wd * 0.15; ctx.stroke();
      path(-sg * wd * 0.03); ctx.strokeStyle = rgba(T(M, '#d0a060', d), 0.45); ctx.lineWidth = wd * 0.04; ctx.stroke();
    }
    // tiny scale/eye dots
    ctx.fillStyle = rgba(T(M, '#0e0602', d), 0.7);
    for (let y = band0 + per * 0.25; y < band1; y += per * 0.5) ctx.fillRect(x - wd * 0.04, y, wd * 0.08, wd * 0.08);
    ctx.restore();
    // collar bands
    for (const yy of [band0, band1]) {
      ctx.fillStyle = T(M, '#2a1a0e', d); ctx.fillRect(x - wd * 0.55, yy - wd * 0.08, wd * 1.1, wd * 0.16);
      ctx.fillStyle = rgba(T(M, '#c08a50', d), 0.5); ctx.fillRect(x - wd * 0.55, yy - wd * 0.08, wd * 1.1, wd * 0.035);
    }
    // carved mask (Borre style) at eye height
    const my = lerp(y0, y1, 0.82);
    ctx.fillStyle = T(M, '#3a2414', d);
    ellipse(ctx, x, my, wd * 0.32, wd * 0.38); ctx.fill();
    ctx.fillStyle = rgba(T(M, '#d8a060', d), 0.55);
    ellipse(ctx, x - wd * 0.12, my - wd * 0.08, wd * 0.06, wd * 0.04); ctx.fill();
    ellipse(ctx, x + wd * 0.12, my - wd * 0.08, wd * 0.06, wd * 0.04); ctx.fill();
    ctx.fillRect(x - wd * 0.03, my - wd * 0.05, wd * 0.06, wd * 0.18);
  }
  // hanging pelt or a mead horn on the near posts
  if (i <= 1) {
    pelt(ctx, M, x - sg * wd * 0.45, P(X, 1.12, Z)[1], k * 0.22, d, r);
  }
  if (i === 0 || i === 2) torch(ctx, M, x - sg * wd * 0.55, P(X, TORCHY, Z)[1], k, d, sg);
  // smoke darkening at the top
  ctx.fillStyle = vgrad(ctx, y0, lerp(y0, y1, 0.4), [[0, rgba(inOf(M).smoke, 0.6)], [1, rgba(inOf(M).smoke, 0)]]);
  ctx.fillRect(x - wd / 2, y0, wd, (y1 - y0) * 0.4);
}

function pelt(ctx, M, x, y, s, d, r) {
  // wolf / bear pelt hanging by a peg
  const col = T(M, '#6a5a48', d), dk = T(M, '#2a221a', d), lt = T(M, '#a89478', d);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x - s * 0.3, y);
  ctx.quadraticCurveTo(x - s * 0.55, y + s * 0.6, x - s * 0.35, y + s * 1.3);
  ctx.lineTo(x - s * 0.2, y + s * 1.45); ctx.lineTo(x - s * 0.05, y + s * 1.3); ctx.lineTo(x + s * 0.1, y + s * 1.5); ctx.lineTo(x + s * 0.25, y + s * 1.3);
  ctx.quadraticCurveTo(x + s * 0.5, y + s * 0.6, x + s * 0.3, y);
  ctx.closePath();
  ctx.fillStyle = vgrad(ctx, y, y + s * 1.5, [[0, lt], [0.5, col], [1, dk]]); ctx.fill();
  ctx.clip();
  dabs(ctx, r, Math.round(s * 4), () => [x + (r() - 0.5) * s, y + r() * s * 1.5], [dk, lt, col], s * 0.08, Math.max(0.6, s * 0.012), Math.PI / 2, 0.5, 0.7);
  ctx.restore();
  ctx.fillStyle = T(M, '#2a1a0e', d); ctx.fillRect(x - s * 0.06, y - s * 0.06, s * 0.12, s * 0.08);
}

function torch(ctx, M, x, y, k, d, sg) {
  // iron bracket and pitch torch (flame is animated)
  ctx.strokeStyle = T(M, '#1a1614', d); ctx.lineWidth = Math.max(1, k * 0.012);
  ctx.beginPath(); ctx.moveTo(x + sg * k * 0.02, y + k * 0.05); ctx.lineTo(x - sg * k * 0.06, y - k * 0.02); ctx.stroke();
  ctx.fillStyle = T(M, '#3a2414', d); ctx.save(); ctx.translate(x - sg * k * 0.06, y - k * 0.02); ctx.rotate(-sg * 0.35);
  ctx.fillRect(-k * 0.012, -k * 0.16, k * 0.024, k * 0.18); ctx.fillStyle = '#1a0e08'; ctx.fillRect(-k * 0.018, -k * 0.18, k * 0.036, k * 0.05);
  ctx.restore();
  glow(ctx, x - sg * k * 0.11, y - k * 0.2, k * 0.5, '#ff9a40', 0.25 * inOf(M).fireA);
}
function torchSpots(C) {
  const out = [];
  for (const i of [0, 2]) {
    const Z = POSTS[i], k = C.k(Z);
    for (const sg of [-1, 1]) {
      const X = sg * POSTX, top = C.P(X, RIDGE * 0.85, Z), bot = C.P(X, 0, Z), wd = k * 0.11;
      const x = bot[0] - sg * wd * 0.55, y = C.P(X, TORCHY, Z)[1];
      out.push([x - sg * k * 0.06 - sg * Math.sin(0.35) * k * 0.17, y - k * 0.02 - k * 0.17, k]);
    }
  }
  return out;
}

function highSeat(ctx, M, C, r) {
  // the jarl's high seat between two carved high-seat pillars, on the right bench
  const { P } = C;
  const Z = 1.6, d = C.dep(Z), k = C.k(Z);
  const base = P(0.84, 0.28, Z);
  if (base[0] - k * 0.4 > C.w) return;
  const x = base[0], y = base[1];
  // pillars
  for (const dz of [-0.28, 0.28]) {
    const p = P(0.7, 0.28, Z + dz), q = P(0.7, 1.25, Z + dz), kk = C.k(Z + dz);
    ctx.fillStyle = hgrad(ctx, p[0] - kk * 0.03, p[0] + kk * 0.03, [[0, T(M, '#d8a060', d)], [0.4, T(M, '#7a4a24', d)], [1, T(M, '#2a160a', d)]]);
    ctx.fillRect(p[0] - kk * 0.03, q[1], kk * 0.06, p[1] - q[1]);
    // god-head finial
    ctx.fillStyle = T(M, '#8a5a2c', d); ellipse(ctx, p[0], q[1] - kk * 0.03, kk * 0.045, kk * 0.06); ctx.fill();
    ctx.fillStyle = rgba(T(M, '#ffd890', d), 0.5); ellipse(ctx, p[0] - kk * 0.01, q[1] - kk * 0.04, kk * 0.012, kk * 0.008); ctx.fill();
  }
  // chair back with carved arch and a bear skin
  ctx.fillStyle = T(M, '#4a2c16', d);
  ctx.beginPath(); ctx.moveTo(x - k * 0.18, y); ctx.lineTo(x - k * 0.18, y - k * 0.6); ctx.quadraticCurveTo(x, y - k * 0.78, x + k * 0.18, y - k * 0.6); ctx.lineTo(x + k * 0.18, y); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = rgba(T(M, '#e0b070', d), 0.5); ctx.lineWidth = Math.max(1, k * 0.01);
  ctx.beginPath(); ctx.moveTo(x - k * 0.14, y - k * 0.58); ctx.quadraticCurveTo(x, y - k * 0.72, x + k * 0.14, y - k * 0.58); ctx.stroke();
  ctx.beginPath(); for (let j = 0; j < 4; j++) { ctx.moveTo(x - k * 0.12 + j * k * 0.08, y - k * 0.5); ctx.quadraticCurveTo(x - k * 0.08 + j * k * 0.08, y - k * 0.4, x - k * 0.12 + j * k * 0.08, y - k * 0.3); } ctx.stroke();
  drawPuff(ctx, T(M, '#3a2a1e', d), x, y - k * 0.22, k * 0.17, k * 0.25, 0.95, 0.7);
  drawPuff(ctx, T(M, '#6a5440', d), x - k * 0.03, y - k * 0.3, k * 0.1, k * 0.14, 0.7, 0.4);
  // seat
  ctx.fillStyle = T(M, '#5a3418', d); ctx.fillRect(x - k * 0.22, y - k * 0.12, k * 0.44, k * 0.06);
  // ornate drinking horn on a stand next to it
  ctx.strokeStyle = T(M, '#e8d8b0', d); ctx.lineWidth = Math.max(1, k * 0.02); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x - k * 0.3, y - k * 0.08); ctx.quadraticCurveTo(x - k * 0.36, y - k * 0.24, x - k * 0.26, y - k * 0.3); ctx.stroke();
  ctx.fillStyle = T(M, '#d8a840', d); ellipse(ctx, x - k * 0.26, y - k * 0.3, k * 0.02, k * 0.012); ctx.fill();
}

function nearTables(ctx, M, C, r) {
  // two long tables close to the viewer, in the aisles, laden with horns and bowls
  const { P } = C;
  for (const sg of [-1, 1]) {
    const X0 = sg * 0.36, X1 = sg * 0.58, Za = 1.05, Zb = 2.0, H = 0.42;
    const d = C.dep(Za);
    // legs
    ctx.fillStyle = T(M, '#24160c', d);
    for (const Z of [Za + 0.05, Zb - 0.05]) for (const X of [X0, X1]) { const p = P(X, 0, Z), q = P(X, H, Z), k = C.k(Z); ctx.fillRect(p[0] - k * 0.015, q[1], k * 0.03, p[1] - q[1]); }
    // top
    quad(ctx, P(X0, H, Zb), P(X1, H, Zb), P(X1, H, Za), P(X0, H, Za));
    ctx.fillStyle = T(M, '#6a4628', d); ctx.fill();
    ctx.save(); ctx.clip();
    dabs(ctx, r, 200, () => { const Z = lerp(Za, Zb, r()); const p = P(lerp(X0, X1, r()), H, Z); return [p[0], p[1]]; }, [T(M, '#8a6038', d), T(M, '#3a2414', d)], C.k(Za) * 0.08, Math.max(0.6, C.k(Za) * 0.003), Math.atan2(P(X0, H, Zb)[1] - P(X0, H, Za)[1], P(X0, H, Zb)[0] - P(X0, H, Za)[0]), 0.05, 0.5);
    ctx.restore();
    // front edge
    const e0 = P(X0, H, Za), e1 = P(X1, H, Za), k0 = C.k(Za);
    ctx.fillStyle = T(M, '#3a2414', d); ctx.fillRect(Math.min(e0[0], e1[0]), e0[1], Math.abs(e1[0] - e0[0]), k0 * 0.04);
    ctx.strokeStyle = rgba(T(M, '#e0a060', d), 0.6); ctx.lineWidth = Math.max(1, k0 * 0.008);
    const s0 = P(X0, H, Za), s1 = P(X0, H, Zb); ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();
    // items
    for (let j = 0; j < 7; j++) {
      const Z = lerp(Za + 0.1, Zb - 0.1, (j + r() * 0.5) / 7), X = lerp(X0, X1, 0.25 + r() * 0.5), p = P(X, H, Z), k = C.k(Z), dd = C.dep(Z);
      const kind = j % 4;
      if (kind === 0) { // drinking horn in a stand
        // horn lying on its side: tapered curve from a gilded rim to a dark tip
        const hx = p[0], hy = p[1] - k * 0.012, L = k * 0.12;
        ctx.fillStyle = vgrad(ctx, hy - L * 0.3, hy + L * 0.1, [[0, T(M, '#f0e4c4', dd)], [1, T(M, '#9a8460', dd)]]);
        ctx.beginPath(); ctx.moveTo(hx - L * 0.5, hy - L * 0.12); ctx.quadraticCurveTo(hx, hy - L * 0.3, hx + L * 0.5, hy - L * 0.32);
        ctx.quadraticCurveTo(hx + L * 0.1, hy - L * 0.05, hx - L * 0.5, hy + L * 0.08); ctx.closePath(); ctx.fill();
        ctx.fillStyle = T(M, '#3a2a1a', dd); ellipse(ctx, hx + L * 0.48, hy - L * 0.31, L * 0.03, L * 0.025); ctx.fill();
        ctx.fillStyle = T(M, '#d8a838', dd); ellipse(ctx, hx - L * 0.5, hy - L * 0.02, L * 0.04, L * 0.1); ctx.fill();
      } else if (kind === 1) { // wooden bowl with stew
        ctx.fillStyle = T(M, '#7a5030', dd); ctx.beginPath(); ctx.ellipse(p[0], p[1] - k * 0.01, k * 0.05, k * 0.03, 0, 0, Math.PI); ctx.fill();
        ctx.fillStyle = T(M, '#8a5a2a', dd); ellipse(ctx, p[0], p[1] - k * 0.012, k * 0.05, k * 0.012); ctx.fill();
      } else if (kind === 2) { // bread and cheese
        ctx.fillStyle = T(M, '#b88448', dd); ellipse(ctx, p[0], p[1] - k * 0.015, k * 0.045, k * 0.02); ctx.fill();
        ctx.fillStyle = rgba(T(M, '#f0c080', dd), 0.5); ellipse(ctx, p[0] - k * 0.01, p[1] - k * 0.025, k * 0.025, k * 0.008); ctx.fill();
      } else { // soapstone lamp with a tiny flame
        ctx.fillStyle = T(M, '#5a5a54', dd); ctx.beginPath(); ctx.ellipse(p[0], p[1], k * 0.03, k * 0.015, 0, 0, Math.PI); ctx.fill();
        glow(ctx, p[0], p[1] - k * 0.02, k * 0.1, '#ffb050', 0.4);
        ctx.fillStyle = '#ffd080'; ellipse(ctx, p[0], p[1] - k * 0.02, k * 0.006, k * 0.014); ctx.fill();
      }
    }
  }
}

function ravens(ctx, M, C, r) {
  // ravens perched on the tie beams, Odin's watchers
  for (const [i, sg] of [[1, -1], [2, 1], [1, 1]]) {
    const Z = POSTS[i], k = C.k(Z), p = C.P(sg * (0.25 + r() * 0.2), EAVE + 0.15, Z);
    const s = k * 0.06;
    ctx.fillStyle = '#0a0608';
    ctx.beginPath();
    ctx.ellipse(p[0], p[1] - s * 0.6, s * 0.5, s * 0.32, -sg * 0.3, 0, TAU);
    ctx.moveTo(p[0] + sg * s * 0.35, p[1] - s * 0.85); ctx.arc(p[0] + sg * s * 0.35, p[1] - s * 0.85, s * 0.2, 0, TAU);
    ctx.moveTo(p[0] + sg * s * 0.5, p[1] - s * 0.9); ctx.lineTo(p[0] + sg * s * 0.8, p[1] - s * 0.8); ctx.lineTo(p[0] + sg * s * 0.5, p[1] - s * 0.75);
    ctx.moveTo(p[0] - sg * s * 0.4, p[1] - s * 0.5); ctx.lineTo(p[0] - sg * s * 0.9, p[1] - s * 0.2); ctx.lineTo(p[0] - sg * s * 0.35, p[1] - s * 0.35);
    ctx.fill();
    ctx.fillStyle = M.id === 'ragnarok' ? '#ffb040' : '#ff3a4a'; ctx.fillRect(p[0] + sg * s * 0.4, p[1] - s * 0.92, s * 0.06, s * 0.06);
  }
}

// ------------------------------------------------------------------ light

function fireLight(ctx, M, C, a) {
  const I = inOf(M), { P, k } = C;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const Z of [2.0, 3.2, 4.8, 6.6]) {
    const p = P(0, 0.4, Z), R = k(Z) * 2.2;
    const g = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], R);
    g.addColorStop(0, `rgba(255,140,50,${0.22 * I.fireA * a})`); g.addColorStop(0.5, `rgba(255,100,30,${0.07 * I.fireA * a})`); g.addColorStop(1, 'rgba(255,80,20,0)');
    ctx.fillStyle = g; ctx.fillRect(p[0] - R, p[1] - R, R * 2, R * 2);
  }
  ctx.restore();
}

function shaftGeom(C) {
  // from the smoke holes and a wind-eye high on the right wall, falling to the left
  const { P } = C;
  return [
    [P(0, RIDGE, 4.2), P(-0.85, 0, 2.6), C.k(4.2) * 0.35, C.k(2.6) * 0.5],
    [P(0, RIDGE, 7.2), P(-0.8, 0, 5.4), C.k(7.2) * 0.35, C.k(5.4) * 0.5],
    [P(1, 1.25, 2.4), P(0.1, 0, 1.75), C.k(2.4) * 0.16, C.k(1.75) * 0.3],
  ];
}
function shafts(ctx, M, C, a) {
  const I = inOf(M);
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (const [t, b, wt, wb] of shaftGeom(C)) {
    shaft(ctx, t[0], t[1], wt, b[0], b[1], wb, I.shaft, I.shaftA * a);
    shaft(ctx, t[0], t[1], wt * 0.5, b[0], b[1], wb * 0.4, I.shaft, I.shaftA * a * 0.8);
    // pool of light on the floor
    drawPuff(ctx, I.shaft, b[0], b[1], wb * 0.9, wb * 0.18, I.shaftA * a * 1.2, 0.4);
  }
  ctx.restore();
}

// ------------------------------------------------------------------ animated layer

function drawAnim(ctx, w, h, t, o = {}) {
  const M = moodOf(o), I = inOf(M), C = cam(w, h), { P, S } = C;
  const storm = M.id === 'storm';
  const wind = storm ? Math.max(0, Math.sin(t * 0.7)) * Math.max(0, Math.sin(t * 1.9 + 1)) : 0; // gusts through the door
  // hearth fire, far to near
  for (let i = 9; i >= 0; i--) {
    const Z = lerp(7.3, 1.85, i / 9), k = C.k(Z), p = P(0, 0.02, Z);
    drawPuff(ctx, '#ff7a20', p[0], p[1] - k * 0.12, k * 0.3, k * 0.2, 0.25 * I.fireA, 0.3);
    fire(ctx, p[0], p[1], k * 0.34, k * (0.42 + 0.12 * Math.sin(t * 1.3 + i)) * (I.fireA * 0.8 + 0.2), t, i * 3.7, { n: 4, wind: wind * 0.8, a: 0.85 });
  }
  // flicker: the light breathing over the hall
  const fl = 0.7 + 0.3 * (Math.sin(t * 7.3) * 0.5 + Math.sin(t * 11.1 + 1) * 0.3 + Math.sin(t * 3.1) * 0.2) - wind * 0.4;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const p = P(0, 0.5, 2.6), R = C.k(2.6) * 1.8;
  ctx.globalAlpha = clamp(0.25 * fl * I.fireA, 0, 1);
  const g = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], R);
  g.addColorStop(0, 'rgba(255,150,60,0.5)'); g.addColorStop(1, 'rgba(255,90,20,0)');
  ctx.fillStyle = g; ctx.fillRect(p[0] - R, p[1] - R, R * 2, R * 2);
  ctx.restore();
  // torches on the posts
  for (const [x, y, k] of torchSpots(C)) {
    if (x < -k || x > w + k) continue;
    fire(ctx, x, y, k * 0.06, k * 0.16, t, x * 0.01, { n: 3, wind: wind, a: 0.95 });
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5 + 0.2 * Math.sin(t * 9 + x);
    glow(ctx, x, y - k * 0.06, k * 0.35, '#ff9a40', 0.25 * I.fireA); ctx.restore();
  }
  // smoke rising from the hearth to the smoke holes
  const smoke = M.id === 'night' ? '#3a3230' : M.id === 'ragnarok' ? '#3a1a12' : M.id === 'boss' ? '#3a1a34' : '#6a5e58';
  for (let i = 0; i < 14; i++) {
    const ph = ((t * 0.06 + hash(i)) % 1);
    const Z = lerp(2.4, 7, hash(i + 4));
    const base = P(0, 0.6, Z), hole = P(0, RIDGE, Z > 5.5 ? 7.2 : 4.2);
    const x = lerp(base[0], hole[0], ph) + Math.sin(t * 0.5 + i * 2) * C.k(Z) * 0.2 * ph + wind * C.k(Z) * 0.6 * ph;
    const y = lerp(base[1], hole[1], ph);
    const s = C.k(Z) * (0.15 + ph * 0.5);
    drawPuff(ctx, smoke, x, y, s, s * 0.7, 0.14 * Math.sin(ph * Math.PI), 0.3);
  }
  // dust motes drifting in the light shafts
  if (I.shaftA > 0.05) {
    ctx.save();
    ctx.fillStyle = rgba(I.shaft, 0.7);
    for (const [tp, b, wt, wb] of shaftGeom(C)) {
      for (let i = 0; i < 26; i++) {
        const u = (hash(i * 1.7 + tp[0]) + t * 0.01 * (0.5 + hash(i))) % 1;
        const v = (hash(i * 2.3) - 0.5) + Math.sin(t * 0.4 + i) * 0.1;
        const x = lerp(tp[0], b[0], u) + v * lerp(wt, wb, u) * 0.8, y = lerp(tp[1], b[1], u) + Math.sin(t * 0.7 + i * 3) * S * 0.004;
        const tw = 0.5 + 0.5 * Math.sin(t * 2 + i * 5);
        ctx.globalAlpha = tw * 0.8;
        const s = S * (0.0015 + hash(i + 7) * 0.002);
        ctx.fillRect(x, y, s, s);
      }
    }
    ctx.restore();
  }
  // lightning or fire-sky flashing through the smoke holes
  if (M.lightning) {
    const f = flash(t, o.seed || 1, storm ? 6 : 9);
    if (f.a > 0) {
      const col = M.lightning === 'violet' ? '#d0a0ff' : M.lightning === 'fire' ? '#ffb060' : '#e0ecff';
      ctx.save(); ctx.globalCompositeOperation = 'screen';
      for (const [tp, b, wt, wb] of shaftGeom(C)) shaft(ctx, tp[0], tp[1], wt * 1.5, b[0], b[1], wb * 1.6, col, 0.35 * f.a);
      ctx.restore();
    }
  }
  // a raven flying under the roof in boss / ragnarok
  if (M.crows) birds(ctx, t, [{ x: w * 0.5, y: h * 0.1, rx: w * 0.35, ry: h * 0.04, sp: 0.35, s: S * 0.03, ph: 0 }], '#0a0608');
}

// ------------------------------------------------------------------ foreground layer

function drawFront(ctx, w, h, t, o = {}) {
  const M = moodOf(o), S = Math.min(w, h);
  if (M.id === 'night' || M.id === 'boss') embers(ctx, w, h, t, { max: 50, rise: 0.7, x0: w * 0.2, x1: w * 0.8 });
  if (M.id === 'ragnarok') {
    embers(ctx, w, h, t, { max: 110, rise: 1 });
    flakes(ctx, w, h, t, { speed: 0.05, size: 0.0025, color: 'rgba(50,30,26,0.55)', max: 120, rect: true });
  }
  if (M.id === 'storm') {
    // wind gust: dust and straw blown in through the door
    const gust = Math.max(0, Math.sin(t * 0.7)) * Math.max(0, Math.sin(t * 1.9 + 1));
    if (gust > 0.05) {
      ctx.save(); ctx.strokeStyle = `rgba(200,180,140,${0.35 * gust})`; ctx.lineWidth = Math.max(1, S * 0.0015);
      ctx.beginPath();
      for (let i = 0; i < 40; i++) {
        const y = h * (0.7 + hash(i) * 0.3), x = ((hash(i * 3) * w + t * S * 0.6) % (w + 100)) - 50;
        ctx.moveTo(x, y); ctx.lineTo(x - S * 0.02 * gust, y + S * 0.003);
      }
      ctx.stroke(); ctx.restore();
    }
    const f = flash(t, o.seed || 1, 6);
    flashOverlay(ctx, w, h, f.a * 0.12, '#c8d8ff');
  }
}

export default {
  id: 'greathall',
  name: { en: 'Mead Hall', sv: 'Mjödhallen' },
  desc: { en: 'The jarl\u2019s great hall by the long fire', sv: 'Jarlens stora hall vid långelden' },
  palette: { bg: '#1e140c', accent: '#e8a04a', ink: '#fbeedd' },
  musicStyle: 'greathall',
  drawBack,
  drawAnim,
  drawFront,
};
