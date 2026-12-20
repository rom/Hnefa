// Hnefa! piece figurines: the three tafl piece kinds drawn as little carved
// and painted Viking characters standing on a turned plinth, seen from a high
// 3/4 top-down angle so that they read on a board square.
//
//   attacker (1) - a raider: conical helmet over a dark hood, bushy beard,
//                  bearded axe, round shield with a whirl in the attacker colours
//   defender (2) - a housecarl of the king's hird: spangenhelm, mail byrnie,
//                  short cape, spear with pennant, quartered round shield
//   king     (3) - the hnefi: circlet crown, fur-trimmed cloak, long braided
//                  beard, sword, gilded shield, bigger plinth with a gold rim
//
// Drawing units: one board square = 100 units, origin = square centre. The
// figure's feet stand at (0, FEET_Y); heads and spears rise into the square
// above, so draw rows from the top down.
//
// Public API
//   drawPiece(ctx, kind, size, theme, st)  draw at the current origin, size = square px
//   paintPiece(ctx, kind, theme, st)       live draw in 100-unit space (films, previews)
//   clearPieceCache()
//   KIND_OF, FEET_Y, ATTACK_HIT, POSES
//
// st (all optional): { t, facing (-1..1, scaleX; |v|<1 while turning), pose, poseT,
//   walkPhase, alpha, quality (0..2), selected, lift (0..1), variant (int),
//   fallDir (-1|1), live (bool: never use the frame cache), blink (bool|undefined) }
// pose: 'idle' | 'walk' | 'attack' | 'hit' | 'fall' | 'cheer' | 'lifted' | 'kneel'
//
// Performance: 'idle', 'cheer' and settled 'kneel' poses are served from
// pre-rendered frames (per kind, variant, theme, pixel size and detail) with
// cross-fading and draw-time breathing/bob, so a 19x19 board of ~70 pieces
// costs ~3 drawImage calls per piece. Other poses are drawn live.

import {
  TAU, clamp, lerp, smooth, easeIn, easeOut, easeInOut, bump, mix, shade, rgba, ellipse, circle, limb,
} from './kit.js';

export const FEET_Y = 13;
export const ATTACK_HIT = 0.5;      // poseT of 'attack' at which the blow lands
export const POSES = ['idle', 'walk', 'attack', 'hit', 'fall', 'cheer', 'lifted', 'kneel'];
export const KIND_OF = { 1: 'att', 2: 'def', 3: 'king', att: 'att', def: 'def', king: 'king', attacker: 'att', defender: 'def' };

const INK = '#1a110b';
const SKINS = ['#e8b48e', '#d89c74', '#efc29e'];
const KING_SCALE = 1.13;
/** drawPiece() draws figurines this much larger than the 100-unit layout (fills the square nicely). */
export const PIECE_SCALE = 1.1;

// ------------------------------------------------------------------ palettes

const palMemo = new WeakMap();
const keyMemo = new WeakMap();

function themeKey(theme) {
  let k = keyMemo.get(theme);
  if (!k) {
    k = JSON.stringify([theme.id, theme.material, theme.att, theme.def, theme.king]);
    keyMemo.set(theme, k);
  }
  return k;
}

function palette(theme, K, v) {
  let m = palMemo.get(theme);
  if (!m) { m = {}; palMemo.set(theme, m); }
  const key = K + v;
  if (m[key]) return m[key];
  const c = theme[K];
  const mat = theme.material || 'wood';
  let p;
  if (K === 'att') {
    const hair = ['#2a1b14', '#8c3c1c', '#4a2c1a'][v % 3];
    p = {
      skin: SKINS[v % 2 ? 1 : 0], hair, hairHi: shade(hair, 0.35),
      tunic: c.cloth, trim: c.trim, trousers: mix(c.body, '#3d3a36', 0.35), wraps: mix(c.cloth, '#c9b48c', 0.6),
      cloak: shade(mix(c.body, c.cloth, 0.22), -0.12), shield: c.shield, shieldB: shade(mix(c.shield, c.body, 0.45), -0.45),
      metal: c.metal, leather: '#4e3420', wood: '#8a6036', eyes: '#3b2a1e', base: c.body, ring: c.trim,
    };
  } else if (K === 'def') {
    const hair = ['#d6ad55', '#7a4a26', '#b9772f'][v % 3];
    p = {
      skin: SKINS[v % 2 ? 2 : 0], hair, hairHi: shade(hair, 0.35),
      tunic: c.cloth, trim: c.trim, trousers: mix(c.trim, '#2c2a28', 0.5), wraps: mix(c.cloth, '#ffffff', 0.25),
      cape: c.trim, mail: c.metal, shield: c.shield, shieldB: mix(c.cloth, '#ffffff', 0.45),
      metal: c.metal, bronze: mix(c.metal, '#c8963e', 0.7), leather: '#5a3b22', wood: '#b08a58', eyes: '#3a6a9a', base: c.body, ring: c.trim,
    };
  } else {
    p = {
      skin: '#ecb994', hair: '#ece2cc', hairHi: '#ffffff',
      tunic: mix(c.body, '#ffffff', 0.1), trim: c.trim, trousers: shade(c.cloth, -0.4), wraps: mix(c.trim, c.body, 0.5),
      cloak: c.cloth, fur: '#f1e8d8', furDark: '#8e8070', crown: c.crown, shield: c.shield, shieldB: shade(c.shield, -0.35),
      metal: c.metal, gold: c.crown, leather: '#4a2e1a', wood: '#7a5230', eyes: '#2f5f8a', base: c.body, ring: c.trim,
    };
  }
  p.mat = mat;
  p.boardCarve = (theme.board && theme.board.carve) || '#2a180c';
  p.accent = (theme.ui && theme.ui.accent) || '#e8b04a';
  return (m[key] = p);
}

// ------------------------------------------------------------------ helpers

function poly(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.closePath();
}
function ink(ctx, lw) { ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke(); }
function lin(ctx, x0, y0, x1, y1, stops) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  for (let i = 0; i < stops.length; i += 2) g.addColorStop(stops[i], stops[i + 1]);
  return g;
}
function rad(ctx, x0, y0, r0, x1, y1, r1, stops) {
  const g = ctx.createRadialGradient(x0, y0, r0, x1, y1, r1);
  for (let i = 0; i < stops.length; i += 2) g.addColorStop(stops[i], stops[i + 1]);
  return g;
}
/** Cloth gradient lit from the upper left across [x0, x1]. */
function cloth(ctx, col, x0, x1, y = 0) { return lin(ctx, x0, y - 4, x1, y + 4, [0, shade(col, 0.22), 0.45, col, 1, shade(col, -0.38)]); }
function metalGrad(ctx, col, x0, y0, x1, y1) {
  return lin(ctx, x0, y0, x1, y1, [0, shade(col, 0.6), 0.3, shade(col, 0.12), 0.55, shade(col, -0.25), 0.8, shade(col, 0.05), 1, shade(col, -0.45)]);
}
/** Woven tablet trim along the current path. */
function trimStroke(ctx, col, w, d) {
  ctx.lineCap = 'butt';
  ctx.lineWidth = w + 1.1; ctx.strokeStyle = shade(col, -0.55); ctx.stroke();
  ctx.lineWidth = w; ctx.strokeStyle = col; ctx.stroke();
  if (d >= 2) {
    ctx.setLineDash([0.9, 1.1]);
    ctx.lineWidth = w * 0.42; ctx.strokeStyle = shade(col, 0.55); ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.lineCap = 'round';
}
function strands(ctx, list, col, lw, alpha = 1) {
  ctx.beginPath();
  for (const s of list) { ctx.moveTo(s[0], s[1]); ctx.quadraticCurveTo(s[2], s[3], s[4], s[5]); }
  ctx.lineWidth = lw; ctx.strokeStyle = alpha < 1 ? rgba(col, alpha) : col; ctx.lineCap = 'round'; ctx.stroke();
}
/** Two-bone IK: elbow/knee position for joint a -> c with lengths l1, l2; side picks the bend. */
function ik(ax, ay, cx, cy, l1, l2, side) {
  let dx = cx - ax, dy = cy - ay;
  let len = Math.hypot(dx, dy) || 0.001;
  const maxL = l1 + l2 - 0.01;
  if (len > maxL) { dx *= maxL / len; dy *= maxL / len; len = maxL; }
  const a = (l1 * l1 - l2 * l2 + len * len) / (2 * len);
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  const ux = dx / len, uy = dy / len;
  return [ax + ux * a - uy * h * side, ay + uy * a + ux * h * side];
}

// ------------------------------------------------------------------ rig

const REST = { att: [17, -29, 0.12], def: [18.5, -27, -0.05], king: [16.5, -30, 0.2] };
const WIND = { att: [8, -53, -1.2], def: [8, -37, 1.3], king: [5, -56, -0.95] };
const STRIKE = { att: [26, -31, 1.95], def: [33, -35, 1.5], king: [27, -33, 2.05] };
const CHEER = { att: [23, -60, 0.35], def: [23, -54, 0.22], king: [23, -61, 0.3] };
const KNEEL = { att: [17, -16, 2.95], def: [17, -18, 0.2], king: [15, -15, Math.PI] };

function newRig() {
  return {
    squat: 0, lean: 0, bodyX: 0, headX: 0, headY: 0, headRot: 0, look: 0.3, lookY: 0, blink: 0, mouth: 0, squint: 0,
    l0x: -5, l0y: 0, l1x: 6, l1y: 0, k0: null, k1: null,
    hx: 17, hy: -29, wa: 0.1, shx: 0, shy: 0, shr: 0, cloak: 0, wind: 0, kneel: 0, brow: 0,
  };
}
function setArm(r, A) { r.hx = A[0]; r.hy = A[1]; r.wa = A[2]; }
function armLerp(r, A, B, k) { r.hx = lerp(A[0], B[0], k); r.hy = lerp(A[1], B[1], k); r.wa = lerp(A[2], B[2], k); }

function idleRig(r, K, u, seed) {
  // u: idle loop phase 0..1 (6 s); small motions only so cached frames cross-fade cleanly
  const s = seed * 1.7;
  const w = u * TAU;
  r.lean = 0.018 * Math.sin(w + s) + 0.008 * Math.sin(w * 2);
  r.bodyX = 0.6 * Math.sin(w + s);
  // glance: forward, look back over the shoulder, return, then at the board
  const g1 = smooth((u - 0.2) / 0.11) - smooth((u - 0.42) / 0.11);
  const g2 = smooth((u - 0.62) / 0.11) - smooth((u - 0.82) / 0.11);
  r.look = 0.35 - 1.2 * g1 + 0.35 * g2;
  r.lookY = 0.5 * g2;
  r.headX = 0.45 * (r.look - 0.35);
  r.headRot = -0.04 * g1 + 0.03 * g2;
  r.headY = 0.4 * g2;
  // shield bump/tap and weapon re-grip
  const tap = bump(clamp((u - 0.5) / 0.1)) + bump(clamp((u - 0.61) / 0.1));
  const A = REST[K];
  r.hx = A[0] - tap * (K === 'def' ? 1 : 2.2) + 0.4 * Math.sin(w * 2 + s);
  r.hy = A[1] - tap * 0.6;
  r.wa = A[2] - tap * 0.12 + 0.04 * Math.sin(w + s);
  r.shx = tap * 1.6; r.shy = -tap * 1.2; r.shr = tap * 0.05;
  r.cloak = 0.5 * Math.sin(w * 2 + s) + 0.3 * Math.sin(w * 3 + 1);
  r.wind = r.cloak;
  r.l0x = -5 + 0.8 * Math.sin(w + s); r.l1x = 6 - 0.5 * Math.sin(w + s);
}

function makeRig(K, st, uIdle) {
  const r = newRig();
  const pose = st.pose || 'idle';
  const k = clamp(st.poseT || 0);
  const seed = (st.variant || 0) + 1;
  setArm(r, REST[K]);
  if (pose === 'idle') { idleRig(r, K, uIdle, seed); return r; }
  if (pose === 'lifted') {
    idleRig(r, K, uIdle, seed);
    r.l0x = -4; r.l0y = 2.5; r.l1x = 4.5; r.l1y = 3.5; r.lookY = 0.7; r.headY = 0.8;
    r.cloak = 0.8 + 0.3 * Math.sin((st.t || 0) * 5);
    r.wind = r.cloak; r.brow = 0.4;
    return r;
  }
  if (pose === 'walk') {
    const ph = st.walkPhase || 0;
    const s = Math.sin(ph), c = Math.cos(ph);
    r.l0x = -1 + 7 * s; r.l0y = -3.2 * Math.max(0, c);
    r.l1x = 2 - 7 * s; r.l1y = -3.2 * Math.max(0, -c);
    r.squat = -1.6 * Math.abs(c) + 0.8;
    r.lean = 0.1;
    r.hx = REST[K][0] + 2.5 * s; r.hy = REST[K][1] - 1 * Math.abs(s); r.wa = REST[K][2] + 0.12 * s;
    r.shx = -2 * s; r.shy = -0.6 * Math.abs(c);
    r.cloak = 1.2 + 0.4 * Math.sin(ph * 2); r.wind = 1.4;
    r.look = 0.8; r.headX = 0.6;
    return r;
  }
  if (pose === 'attack') {
    if (k < 0.35) {
      const e = easeInOut(k / 0.35);
      armLerp(r, REST[K], WIND[K], e);
      r.lean = -0.1 * e; r.bodyX = -2 * e; r.brow = -0.8 * e;
    } else if (k < ATTACK_HIT) {
      const e = easeIn((k - 0.35) / (ATTACK_HIT - 0.35));
      armLerp(r, WIND[K], STRIKE[K], e);
      r.lean = lerp(-0.1, 0.2, e); r.bodyX = lerp(-2, 9, e); r.brow = -1; r.mouth = 0.6 * e;
      r.l1x = 6 + 6 * e;
    } else if (k < 0.66) {
      setArm(r, STRIKE[K]); r.lean = 0.2; r.bodyX = 9; r.brow = -1; r.mouth = 0.7; r.l1x = 12;
    } else {
      const e = easeInOut((k - 0.66) / 0.34);
      armLerp(r, STRIKE[K], REST[K], e);
      r.lean = lerp(0.2, 0, e); r.bodyX = lerp(9, 0, e); r.brow = -1 + e; r.mouth = 0.7 * (1 - e); r.l1x = lerp(12, 6, e);
    }
    r.look = 1; r.headX = 1; r.cloak = 1 + r.lean * 3; r.wind = r.cloak; r.squint = 0.3;
    return r;
  }
  if (pose === 'hit' || pose === 'fall') {
    const kk = pose === 'fall' ? clamp(k / 0.3) : k;
    const b = pose === 'fall' ? easeOut(kk) : bump(kk);
    const shake = Math.sin(kk * 38) * (1 - kk) * 1.2;
    r.lean = -0.24 * b; r.bodyX = -4 * b + shake; r.headX = -1.5 * b; r.headY = 1 * b; r.headRot = -0.2 * b;
    r.shx = 5 * b; r.shy = -7 * b; r.shr = 0.25 * b;
    armLerp(r, REST[K], [REST[K][0] - 3, REST[K][1] - 6, REST[K][2] - 0.5], b);
    r.blink = pose === 'fall' ? 0.85 * b : 0.7 * b; r.mouth = 0.5 * b; r.brow = 0.8 * b;
    r.l0x = -5 - 3 * b; r.l1x = 6 - 1 * b; r.l1y = -2 * b;
    r.cloak = -0.8 * b; r.wind = r.cloak; r.look = -0.4;
    return r;
  }
  if (pose === 'cheer') {
    const t = st.t || 0;
    const e = st.poseT == null ? 1 : easeOutBack(k);
    const hop = Math.abs(Math.sin(t * 7));
    armLerp(r, REST[K], CHEER[K], e);
    r.hy += -2.5 * hop * e; r.wa += 0.12 * Math.sin(t * 7) * e;
    r.shx = -7 * e; r.shy = -9 * e - 2 * hop; r.shr = -0.3 * e;
    r.mouth = (0.6 + 0.4 * hop) * e; r.lookY = -0.8 * e; r.headY = -1 * e; r.headRot = -0.08 * e; r.look = 0.6;
    r.lean = -0.05 * e; r.brow = 0.9 * e; r.squint = 0.4 * e;
    r.l0x = -6 - 1 * e; r.l1x = 7 + 1 * e; r.l0y = -1.5 * hop * e; r.l1y = -1.5 * hop * e;
    r.cloak = 0.8 * Math.sin(t * 7); r.wind = r.cloak;
    return r;
  }
  if (pose === 'kneel') {
    const e = st.poseT == null ? 1 : easeInOut(k);
    const t = st.t || 0;
    r.kneel = e;
    r.squat = 9 * e;
    r.lean = 0.3 * e + 0.015 * Math.sin(t * 1.6);
    r.headY = 2.2 * e; r.headX = 1.2 * e; r.headRot = 0.22 * e; r.lookY = 1 * e; r.look = 0.4;
    r.blink = 0.55 * e; r.brow = 0.7 * e;
    armLerp(r, REST[K], KNEEL[K], e);
    r.shx = -3 * e; r.shy = 15 * e; r.shr = -0.5 * e;
    r.l0x = lerp(-5, -13, e); r.l0y = lerp(0, -1, e); r.k0 = e > 0.01 ? [lerp(-3, -3, e), lerp(-10, -2.2, e)] : null;
    r.l1x = lerp(6, 10, e); r.k1 = e > 0.01 ? [lerp(8, 11, e), lerp(-10, -12 + 9, e) - 5 * e] : null;
    r.cloak = -0.3 * e; r.wind = 0;
    return r;
  }
  idleRig(r, K, uIdle, seed);
  return r;
}
function easeOutBack(t) { const c1 = 1.70158, c3 = c1 + 1; t = clamp(t); return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); }

/** Where the eyes end up in figure space (for the blink overlay of cached frames). */
function eyeSpots(K, r) {
  const hipY = -20 + r.squat;
  const out = [];
  for (const [ex, ey, rx] of [[4.9, -59.6, 2.5], [11.9, -59.6, 2.1]]) {
    // head transform
    let x = ex + r.headX, y = ey + r.headY;
    const px = 2 + r.headX, py = -46 + r.headY;
    const cr = Math.cos(r.headRot), sr = Math.sin(r.headRot);
    let dx = x - px, dy = y - py;
    x = px + dx * cr - dy * sr; y = py + dx * sr + dy * cr;
    // body lean around the hips
    const cl = Math.cos(r.lean), sl = Math.sin(r.lean);
    dx = x; dy = y - hipY;
    x = dx * cl - dy * sl + r.bodyX; y = hipY + dx * sl + dy * cl;
    if (K === 'king') { x *= KING_SCALE; y *= KING_SCALE; }
    out.push(x, y, rx);
  }
  return out;
}

// ------------------------------------------------------------------ plinth (carved base)

function baseDims(K) { return K === 'king' ? { cy: 14, rx: 38.5, ry: 16.5, th: 10 } : { cy: 14, rx: 34.5, ry: 14.8, th: 8.5 }; }

function paintShadow(ctx, K, lift) {
  const { cy, rx, ry, th } = baseDims(K);
  const sc = 1 + lift * 0.25, a = 0.5 - lift * 0.22;
  const x = 4 + lift * 6, y = cy + th + 2 + lift * 4;
  const g = ctx.createRadialGradient(x, y, 0, x, y, rx * 1.2 * sc);
  g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(0.55, `rgba(0,0,0,${a * 0.6})`); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save(); ctx.translate(x, y); ctx.scale(1, (ry * 1.25) / (rx * 1.2)); ctx.translate(-x, -y);
  ctx.fillStyle = g; ctx.fillRect(x - rx * 1.3 * sc, y - rx * 1.3 * sc, rx * 2.6 * sc, rx * 2.6 * sc);
  ctx.restore();
}

function paintBase(ctx, K, P, d, selected) {
  const { cy, rx, ry, th } = baseDims(K);
  const mat = P.mat, col = P.base;
  const lw = d >= 2 ? 1.1 : 1.4;
  const yb = cy + th;
  // --- side band
  ctx.beginPath();
  ctx.moveTo(rx, cy); ctx.lineTo(rx, yb);
  ctx.ellipse(0, yb, rx, ry, 0, 0, Math.PI);
  ctx.lineTo(-rx, cy);
  ctx.ellipse(0, cy, rx, ry, 0, Math.PI, 0, true);
  ctx.closePath();
  const lum = lumOf(col);
  const sideStops = mat === 'iron'
    ? [0, shade(col, 0.5), 0.18, shade(col, 0.1), 0.42, shade(col, -0.3), 0.7, shade(col, 0.25), 1, shade(col, -0.55)]
    : mat === 'ivory' || mat === 'amber' || mat === 'ice'
      ? [0, shade(col, 0.3), 0.3, shade(col, 0.05), 0.75, shade(col, -0.25), 1, shade(col, -0.5)]
      : [0, shade(col, 0.15), 0.35, shade(col, -0.05), 1, shade(col, -0.5)];
  ctx.fillStyle = lin(ctx, -rx, 0, rx, 0, sideStops);
  ctx.globalAlpha *= mat === 'ice' ? 0.92 : 1;
  ctx.fill();
  ctx.globalAlpha /= mat === 'ice' ? 0.92 : 1;
  // carved band on the side: a running chevron / rope pattern
  if (d >= 1) {
    ctx.save(); ctx.clip();
    const groove = lum > 0.55 ? shade(col, -0.45) : shade(col, -0.6);
    const hi = lum > 0.55 ? shade(col, 0.4) : shade(col, 0.3);
    ctx.beginPath();
    const n = d >= 2 ? 22 : 14;
    for (let i = 0; i <= n; i++) {
      const a = Math.PI - (i / n) * Math.PI;
      const x = Math.cos(a) * rx, y0 = cy + Math.sin(a) * ry + 2, y1 = y0 + th - 3.5;
      const x2 = Math.cos(a - Math.PI / n) * rx;
      ctx.moveTo(x, y0); ctx.lineTo(x2, y1);
    }
    ctx.lineWidth = 0.9; ctx.strokeStyle = rgba(groove, 0.75); ctx.stroke();
    ctx.translate(-0.5, 0); ctx.lineWidth = 0.4; ctx.strokeStyle = rgba(hi, 0.4); ctx.stroke();
    ctx.restore();
    // a fine ridge around the middle of the band
    ctx.beginPath(); ctx.ellipse(0, cy + th * 0.5 + 0.5, rx - 0.2, ry, 0, 0.05, Math.PI - 0.05);
    ctx.lineWidth = 0.5; ctx.strokeStyle = rgba(hi, 0.35); ctx.stroke();
  }
  if (mat === 'iron' && d >= 1) {
    ctx.fillStyle = shade(col, 0.45);
    for (let i = 1; i < 8; i++) {
      const a = Math.PI - (i / 8) * Math.PI;
      circle(ctx, Math.cos(a) * rx * 0.98, cy + Math.sin(a) * ry + th * 0.5, 0.9); ctx.fill();
    }
  }
  ctx.beginPath();
  ctx.moveTo(rx, cy); ctx.lineTo(rx, yb);
  ctx.ellipse(0, yb, rx, ry, 0, 0, Math.PI);
  ctx.lineTo(-rx, cy);
  ink(ctx, lw);
  // --- top surface
  ellipse(ctx, 0, cy, rx, ry);
  const topStops = mat === 'iron'
    ? [0, shade(col, 0.55), 0.35, shade(col, 0.1), 0.7, shade(col, -0.15), 1, shade(col, -0.35)]
    : mat === 'amber'
      ? [0, shade(col, 0.5), 0.4, shade(col, 0.15), 1, shade(col, -0.25)]
      : [0, shade(col, 0.28), 0.5, col, 1, shade(col, -0.28)];
  ctx.fillStyle = rad(ctx, -rx * 0.35, cy - ry * 0.5, 1, 0, cy, rx * 1.05, topStops);
  ctx.fill();
  // material texture on the top
  if (d >= 1) {
    ctx.save(); ellipse(ctx, 0, cy, rx, ry); ctx.clip();
    if (mat === 'wood') {
      ctx.beginPath();
      for (let i = -3; i <= 3; i++) ctx.ellipse(-4, cy + 1, rx * (0.35 + Math.abs(i) * 0.2), ry * (0.35 + Math.abs(i) * 0.2), 0.05, Math.PI * 1.1, Math.PI * 1.9);
      ctx.lineWidth = 0.5; ctx.strokeStyle = rgba(shade(col, -0.5), 0.3); ctx.stroke();
    } else if (mat === 'stone') {
      for (let i = 0; i < 26; i++) {
        const a = i * 2.39996, rr = Math.sqrt((i + 0.5) / 26);
        ctx.fillStyle = i % 3 ? rgba(shade(col, -0.4), 0.35) : rgba(shade(col, 0.5), 0.35);
        circle(ctx, Math.cos(a) * rx * rr, cy + Math.sin(a) * ry * rr, 0.45 + (i % 4) * 0.2); ctx.fill();
      }
    } else if (mat === 'amber' || mat === 'ice') {
      ctx.fillStyle = rad(ctx, 6, cy + 3, 0, 6, cy + 3, rx * 0.7, [0, rgba('#ffffff', mat === 'ice' ? 0.25 : 0.35), 1, rgba('#ffffff', 0)]);
      ctx.fillRect(-rx, cy - ry, rx * 2, ry * 2);
      for (let i = 0; i < 5; i++) { circle(ctx, -14 + i * 7, cy + 4 - (i % 2) * 6, 0.7 + (i % 3) * 0.3); ctx.strokeStyle = rgba('#ffffff', 0.5); ctx.lineWidth = 0.4; ctx.stroke(); }
    } else if (mat === 'iron') {
      ctx.beginPath();
      for (let i = -8; i <= 8; i++) { ctx.moveTo(-rx, cy + i * 2); ctx.lineTo(rx, cy + i * 2 - 3); }
      ctx.lineWidth = 0.35; ctx.strokeStyle = rgba('#ffffff', 0.08); ctx.stroke();
    } else if (mat === 'ivory') {
      ctx.beginPath();
      for (let i = 1; i < 4; i++) ctx.ellipse(0, cy, rx * i * 0.24, ry * i * 0.24, 0, 0, TAU);
      ctx.lineWidth = 0.4; ctx.strokeStyle = rgba(shade(col, -0.35), 0.3); ctx.stroke();
    }
    ctx.restore();
  }
  // inlaid side ring (team colour) as a carved groove
  const ringR = 0.86;
  ctx.beginPath(); ctx.ellipse(0, cy, rx * ringR, ry * ringR, 0, 0, TAU);
  ctx.lineWidth = K === 'king' ? 3.4 : 2.8; ctx.strokeStyle = shade(P.ring, -0.55); ctx.stroke();
  ctx.lineWidth = K === 'king' ? 2.4 : 1.9; ctx.strokeStyle = P.ring; ctx.stroke();
  if (d >= 1) {
    ctx.beginPath(); ctx.ellipse(0, cy - 0.3, rx * ringR, ry * ringR, 0, Math.PI * 1.05, Math.PI * 1.65);
    ctx.lineWidth = 0.7; ctx.strokeStyle = rgba(shade(P.ring, 0.6), 0.85); ctx.stroke();
  }
  if (K === 'king') {
    // gold studs around the king's plinth
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      const x = Math.cos(a) * rx * 0.94, y = cy + Math.sin(a) * ry * 0.94;
      circle(ctx, x, y, 1.1); ctx.fillStyle = P.gold; ctx.fill();
      if (d >= 1) { circle(ctx, x - 0.3, y - 0.35, 0.45); ctx.fillStyle = '#fff8d8'; ctx.fill(); }
    }
  }
  // specular crescent
  ctx.save(); ellipse(ctx, 0, cy, rx, ry); ctx.clip();
  ctx.beginPath(); ctx.ellipse(-rx * 0.1, cy + ry * 0.12, rx * 1.02, ry * 1.08, 0, Math.PI * 1.08, Math.PI * 1.62);
  ctx.lineWidth = mat === 'stone' || mat === 'wood' ? 1.6 : 2.4;
  ctx.strokeStyle = rgba('#ffffff', mat === 'stone' ? 0.18 : mat === 'wood' ? 0.25 : 0.5); ctx.stroke();
  ctx.restore();
  ellipse(ctx, 0, cy, rx, ry); ink(ctx, lw);
  if (selected) {
    ellipse(ctx, 0, cy, rx + 1.5, ry + 1.2);
    ctx.lineWidth = 2.2; ctx.strokeStyle = rgba(P.accent, 0.9); ctx.stroke();
  }
}
function lumOf(hex) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
}

// ------------------------------------------------------------------ figure parts

function drawLeg(ctx, P, hx, hy, fx, fy, knee, back, d, lw) {
  const L = 10.6;
  const [kx, ky] = knee || ik(hx, hy, fx, fy - 1.5, L, L, -1);
  const tr = back ? shade(P.trousers, -0.2) : P.trousers;
  const wr = back ? shade(P.wraps, -0.2) : P.wraps;
  // thigh (baggy trousers)
  limb(ctx, hx, hy, kx, ky, 8.6, 6.6, 0.8);
  ctx.fillStyle = cloth(ctx, tr, hx - 4, hx + 5, hy); ctx.fill(); ink(ctx, lw);
  // shin with leg wraps (winingas)
  limb(ctx, kx, ky, fx, fy - 1.6, 6.2, 4.8, 0);
  ctx.fillStyle = cloth(ctx, wr, kx - 3, kx + 3, ky); ctx.fill();
  if (d >= 1) {
    ctx.save(); ctx.clip();
    ctx.beginPath();
    const n = 5;
    for (let i = 1; i <= n; i++) {
      const t = i / (n + 1), x = lerp(kx, fx, t), y = lerp(ky, fy - 1.6, t);
      ctx.moveTo(x - 4, y + 1.6); ctx.lineTo(x + 4, y - 1.6);
    }
    ctx.lineWidth = 0.7; ctx.strokeStyle = rgba(shade(wr, -0.5), 0.8); ctx.stroke();
    ctx.restore();
  }
  limb(ctx, kx, ky, fx, fy - 1.6, 6.2, 4.8, 0); ink(ctx, lw);
  // shoe
  ellipse(ctx, fx + 1.9, fy - 1.5, 5, 2.9, 0.05);
  ctx.fillStyle = lin(ctx, fx - 3, fy - 4, fx + 6, fy + 1, [0, shade(P.leather, 0.3), 1, shade(P.leather, -0.4)]);
  ctx.fill(); ink(ctx, lw);
  if (d >= 1) {
    ellipse(ctx, fx + 0.5, fy - 2.6, 1.8, 0.8); ctx.fillStyle = rgba('#ffffff', 0.25); ctx.fill();
  }
}

function backCloak(ctx, K, P, r, d, lw) {
  const fl = r.cloak, wd = r.wind;
  if (K === 'att') {
    // dark travelling cloak hanging from the shoulders
    ctx.beginPath();
    ctx.moveTo(-11, -47);
    ctx.bezierCurveTo(-18, -40, -21 - wd * 1.5, -26, -22 - wd * 3, -10 + fl * 0.6);
    ctx.quadraticCurveTo(-17 - wd * 2, -7.5 - fl, -12 - wd, -10.5);
    ctx.quadraticCurveTo(-6, -8 + fl * 0.8, 0, -10.5);
    ctx.quadraticCurveTo(8, -8, 15, -12);
    ctx.bezierCurveTo(15, -28, 14, -40, 11, -47);
    ctx.closePath();
    ctx.fillStyle = cloth(ctx, P.cloak, -22, 15, -30); ctx.fill(); ink(ctx, lw);
    if (d >= 1) strands(ctx, [[-13, -38, -17, -24, -18 - wd * 2, -11], [-8, -38, -10, -24, -12, -11], [-15, -30, -19, -20, -20 - wd * 2.5, -11]], shade(P.cloak, -0.45), 0.9);
  } else if (K === 'def') {
    // short cape in the defender colour, flung back on the shield side
    ctx.beginPath();
    ctx.moveTo(-10, -47);
    ctx.bezierCurveTo(-16, -42, -18 - wd * 1.4, -32, -18 - wd * 2.5, -24 + fl * 0.6);
    ctx.quadraticCurveTo(-12, -21 - fl * 0.6, -5, -24);
    ctx.lineTo(12, -30);
    ctx.bezierCurveTo(13, -38, 12, -44, 10, -47);
    ctx.closePath();
    ctx.fillStyle = cloth(ctx, P.cape, -18, 12, -36); ctx.fill(); ink(ctx, lw);
    if (d >= 1) {
      ctx.beginPath(); ctx.moveTo(-18 - wd * 2.5, -24.5 + fl * 0.6); ctx.quadraticCurveTo(-12, -21.5 - fl * 0.6, -5, -24.5);
      trimStroke(ctx, mix(P.cape, '#f0e0b0', 0.55), 1.4, d);
      strands(ctx, [[-11, -40, -14, -32, -15 - wd * 2, -25]], shade(P.cape, -0.45), 0.8);
    }
  } else {
    // the king's long cloak with gold tablet-woven hem
    ctx.beginPath();
    ctx.moveTo(-13, -48);
    ctx.bezierCurveTo(-21, -40, -25 - wd * 1.5, -22, -26 - wd * 2.5, -3 + fl * 0.5);
    ctx.quadraticCurveTo(-19, -0.5 - fl * 0.6, -10, -2.5);
    ctx.quadraticCurveTo(0, -0.5 + fl * 0.5, 10, -2.5);
    ctx.quadraticCurveTo(16, -3, 19, -5);
    ctx.bezierCurveTo(18, -26, 16, -40, 13, -48);
    ctx.closePath();
    ctx.fillStyle = cloth(ctx, P.cloak, -26, 19, -26); ctx.fill(); ink(ctx, lw);
    ctx.beginPath();
    ctx.moveTo(-26 - wd * 2.5, -3.6 + fl * 0.5); ctx.quadraticCurveTo(-19, -1.1 - fl * 0.6, -10, -3.1);
    ctx.quadraticCurveTo(0, -1.1 + fl * 0.5, 10, -3.1); ctx.quadraticCurveTo(16, -3.6, 19, -5.6);
    trimStroke(ctx, P.trim, 2.2, d);
    if (d >= 1) strands(ctx, [[-14, -38, -19, -22, -20 - wd * 2, -4], [-8, -36, -11, -20, -12, -3.5], [-18, -30, -22, -16, -23 - wd * 2.4, -4]], shade(P.cloak, -0.45), 0.9);
  }
}

function torso(ctx, K, P, r, d, lw) {
  const king = K === 'king';
  const sw = king ? 13 : 11.5;
  // tunic
  const tunic = () => {
    ctx.beginPath();
    ctx.moveTo(-sw, -45);
    ctx.bezierCurveTo(-sw - 1.5, -40, -11.5, -32, -11, -28);
    ctx.lineTo(king ? -16 : -15, -13 + (king ? 2 : 0));
    ctx.quadraticCurveTo(1, -8 + (king ? 2 : 0), king ? 17 : 16, -13 + (king ? 2 : 0));
    ctx.lineTo(11.5, -28);
    ctx.bezierCurveTo(12.5, -33, sw + 1.5, -40, sw, -45);
    ctx.quadraticCurveTo(0, -48.5, -sw, -45);
    ctx.closePath();
  };
  tunic();
  ctx.fillStyle = cloth(ctx, P.tunic, -15, 16, -30); ctx.fill();
  if (d >= 1) {
    ctx.save(); ctx.clip();
    strands(ctx, [[-6, -27, -8, -20, -9, -11], [2, -27, 2, -19, 3, -9], [9, -27, 11, -20, 12, -11]], shade(P.tunic, -0.35), 1.1, 0.7);
    strands(ctx, [[-4, -27, -6, -20, -6.5, -11], [5, -27, 6, -19, 7, -10]], shade(P.tunic, 0.35), 0.6, 0.5);
    ctx.restore();
  }
  tunic(); ink(ctx, lw);
  // hem trim
  ctx.beginPath();
  ctx.moveTo(king ? -15.6 : -14.6, -14.5 + (king ? 2 : 0));
  ctx.quadraticCurveTo(1, -9.6 + (king ? 2 : 0), king ? 16.6 : 15.6, -14.5 + (king ? 2 : 0));
  trimStroke(ctx, P.trim, 2.4, d);

  if (K === 'def') {
    // mail byrnie over the tunic
    const byrnie = () => {
      ctx.beginPath();
      ctx.moveTo(-12.2, -45.5);
      ctx.bezierCurveTo(-13.6, -40, -12, -32, -12, -28);
      ctx.lineTo(-14, -18);
      ctx.quadraticCurveTo(1, -13.5, 15, -18);
      ctx.lineTo(12.5, -28);
      ctx.bezierCurveTo(13, -33, 13.8, -40, 12.2, -45.5);
      ctx.quadraticCurveTo(0, -49, -12.2, -45.5);
      ctx.closePath();
    };
    byrnie();
    ctx.fillStyle = lin(ctx, -14, -46, 15, -18, [0, shade(P.mail, 0.35), 0.45, shade(P.mail, -0.05), 1, shade(P.mail, -0.4)]); ctx.fill();
    ctx.save(); ctx.clip();
    if (d >= 2) mailRings(ctx, -15, -50, 16, -12, 1.9, P.mail);
    else if (d >= 1) {
      ctx.beginPath();
      for (let y = -46; y < -14; y += 2.2) { ctx.moveTo(-15, y); ctx.lineTo(16, y + 0.6); }
      ctx.lineWidth = 0.6; ctx.strokeStyle = rgba(shade(P.mail, -0.6), 0.45); ctx.stroke();
    }
    ctx.fillStyle = lin(ctx, -14, 0, 16, 0, [0, rgba('#ffffff', 0.1), 0.5, rgba('#000000', 0), 1, rgba('#000000', 0.22)]);
    ctx.fillRect(-16, -50, 33, 40);
    ctx.restore();
    byrnie(); ink(ctx, lw);
    // zig-zag hem of the mail
    if (d >= 1) {
      ctx.beginPath();
      for (let i = 0; i <= 14; i++) {
        const t = i / 14, x = lerp(-13.6, 14.6, t), y = -18 + Math.sin(t * Math.PI) * 4.2 + (i % 2 ? 1.1 : 0);
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.lineWidth = 0.8; ctx.strokeStyle = shade(P.mail, -0.55); ctx.stroke();
    }
  }
  // belt
  const by = K === 'def' ? -26.5 : -28;
  ctx.beginPath();
  ctx.moveTo(-11.6, by - 1.6); ctx.quadraticCurveTo(1, by + 2.4, 12.4, by - 1.6);
  ctx.lineTo(12.4, by + 1.4); ctx.quadraticCurveTo(1, by + 5.4, -11.6, by + 1.4); ctx.closePath();
  ctx.fillStyle = lin(ctx, 0, by - 2, 0, by + 4, [0, shade(P.leather, 0.25), 1, shade(P.leather, -0.35)]); ctx.fill(); ink(ctx, lw * 0.8);
  if (d >= 1) {
    // belt fittings
    ctx.fillStyle = king ? P.gold : P.metal;
    for (const x of [-7, -2.5]) { circle(ctx, x, by + 1.3 + (x + 11) * 0.06, 0.8); ctx.fill(); }
  }
  // buckle
  ctx.beginPath(); ctx.rect(4, by - 0.4, 3.8, 3.8);
  ctx.fillStyle = king ? P.gold : P.metal; ctx.fill(); ink(ctx, 0.6);
  if (d >= 1) { ctx.beginPath(); ctx.moveTo(5.9, by + 0.3); ctx.lineTo(5.9, by + 2.9); ctx.strokeStyle = INK; ctx.lineWidth = 0.6; ctx.stroke(); }
  if (K === 'att') {
    // belt pouch and seax handle
    ctx.beginPath(); ctx.moveTo(-9.5, by + 2); ctx.quadraticCurveTo(-11, by + 8.5, -6.5, by + 8.5); ctx.quadraticCurveTo(-3.5, by + 8, -4.5, by + 2.6); ctx.closePath();
    ctx.fillStyle = shade(P.leather, 0.15); ctx.fill(); ink(ctx, lw * 0.8);
  }
  if (K === 'def' && d >= 1) {
    // seax across the front
    ctx.save(); ctx.translate(-1, by + 3.4); ctx.rotate(-0.08);
    ctx.beginPath(); ctx.rect(-6, -1, 11, 2.2); ctx.fillStyle = shade(P.leather, -0.1); ctx.fill(); ink(ctx, 0.6);
    ctx.beginPath(); ctx.rect(5, -0.8, 4, 1.8); ctx.fillStyle = '#d8c8a0'; ctx.fill(); ink(ctx, 0.6);
    ctx.restore();
  }
}

function mailRings(ctx, x0, y0, x1, y1, s, col) {
  ctx.beginPath();
  let row = 0;
  for (let y = y0; y < y1; y += s * 0.8, row++) {
    const off = row % 2 ? s / 2 : 0;
    for (let x = x0 + off; x < x1; x += s) { ctx.moveTo(x + s * 0.48, y); ctx.arc(x, y, s * 0.48, 0, Math.PI); }
  }
  ctx.lineWidth = 0.3; ctx.strokeStyle = rgba(shade(col, -0.55), 0.45); ctx.stroke();
  ctx.translate(-0.2, -0.25);
  ctx.lineWidth = 0.26; ctx.strokeStyle = rgba(shade(col, 0.85), 0.65); ctx.stroke();
  ctx.translate(0.2, 0.25);
}

function shoulderGear(ctx, K, P, r, d, lw) {
  if (K === 'att') {
    // hood cowl bunched around the neck
    ctx.beginPath();
    ctx.moveTo(-13, -45.5);
    ctx.quadraticCurveTo(-12, -51, 2, -51.5);
    ctx.quadraticCurveTo(15, -51, 14, -45);
    ctx.quadraticCurveTo(8, -41, 1, -41.5);
    ctx.quadraticCurveTo(-8, -41.5, -13, -45.5);
    ctx.closePath();
    ctx.fillStyle = cloth(ctx, P.cloak, -13, 14, -46); ctx.fill(); ink(ctx, lw);
    if (d >= 1) strands(ctx, [[-8, -48, -4, -44, 1, -43.5], [3, -49, 8, -46, 12, -45.5]], shade(P.cloak, -0.5), 0.8);
    brooch(ctx, 9.5, -44.5, P.metal, d);
  } else if (K === 'def') {
    // cape strap and ring-pin on the weapon shoulder
    brooch(ctx, 9.5, -44, P.bronze, d);
  } else {
    // fur collar (many short strokes)
    ctx.beginPath();
    ctx.moveTo(-15, -45);
    ctx.quadraticCurveTo(-14, -53, 2, -53.5);
    ctx.quadraticCurveTo(17, -53, 16, -45);
    ctx.quadraticCurveTo(9, -39.5, 1, -40);
    ctx.quadraticCurveTo(-9, -40, -15, -45);
    ctx.closePath();
    ctx.fillStyle = rad(ctx, -4, -50, 1, 1, -46, 17, [0, '#ffffff', 0.6, P.fur, 1, shade(P.fur, -0.3)]); ctx.fill();
    if (d >= 1) {
      ctx.save(); ctx.clip();
      const R = (i) => (Math.sin(i * 12.9898) * 43758.5453) % 1;
      ctx.beginPath();
      const n = d >= 2 ? 70 : 34;
      for (let i = 0; i < n; i++) {
        const t = i / n, x = lerp(-15, 16, t) + R(i) * 1.5, y = -46 + Math.sin(t * Math.PI) * 5 - 5 + R(i + 7) * 6;
        ctx.moveTo(x, y); ctx.lineTo(x + 0.6 + R(i + 3) * 0.8, y + 1.8);
      }
      ctx.lineWidth = 0.45; ctx.strokeStyle = rgba(P.furDark, 0.55); ctx.stroke();
      if (d >= 2) {
        ctx.fillStyle = '#2a221c';
        for (let i = 0; i < 6; i++) { const x = -11 + i * 5, y = -45.5 + Math.sin((i / 5) * Math.PI) * 3.4 - 1.5; ellipse(ctx, x, y, 0.5, 1.1, 0.3); ctx.fill(); }
      }
      ctx.restore();
    }
    ctx.beginPath();
    ctx.moveTo(-15, -45); ctx.quadraticCurveTo(-14, -53, 2, -53.5); ctx.quadraticCurveTo(17, -53, 16, -45);
    ctx.quadraticCurveTo(9, -39.5, 1, -40); ctx.quadraticCurveTo(-9, -40, -15, -45); ctx.closePath();
    ink(ctx, lw * 0.8);
    // great gold brooch (trefoil)
    ctx.save(); ctx.translate(10, -43.5);
    for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + (i * TAU) / 3; circle(ctx, Math.cos(a) * 1.6, Math.sin(a) * 1.6, 1.6); ctx.fillStyle = P.gold; ctx.fill(); ink(ctx, 0.5); }
    circle(ctx, 0, 0, 1.1); ctx.fillStyle = '#b8282a'; ctx.fill(); ink(ctx, 0.4);
    if (d >= 1) { circle(ctx, -0.35, -0.35, 0.4); ctx.fillStyle = '#ffffff'; ctx.fill(); }
    ctx.restore();
  }
}
function brooch(ctx, x, y, col, d) {
  ctx.beginPath(); ctx.arc(x, y, 2, 0, TAU);
  ctx.lineWidth = 1.2; ctx.strokeStyle = shade(col, -0.2); ctx.stroke();
  ctx.lineWidth = 0.6; ctx.strokeStyle = shade(col, 0.5); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - 1, y - 3.5); ctx.lineTo(x + 1.4, y + 3.2);
  ctx.lineWidth = 0.8; ctx.strokeStyle = shade(col, 0.2); ctx.stroke();
}

// ------------------------------------------------------------------ head

function head(ctx, K, P, r, d, lw) {
  const hx = 3, hy = -58;
  // behind the head
  if (K === 'att') {
    ellipse(ctx, hx - 1.5, hy + 0.5, 15.2, 15.4);
    ctx.fillStyle = cloth(ctx, P.cloak, -14, 16, hy); ctx.fill(); ink(ctx, lw);
  } else if (K === 'def') {
    // mail aventail at the nape
    const av = () => { ctx.beginPath(); ctx.moveTo(-11.2, -62); ctx.lineTo(-12.5, -49.5); ctx.quadraticCurveTo(-6, -46, 1, -48.5); ctx.lineTo(1, -60); ctx.closePath(); };
    av(); ctx.fillStyle = metalGrad(ctx, P.mail, -13, -60, 2, -48); ctx.fill();
    if (d >= 2) { ctx.save(); ctx.clip(); mailRings(ctx, -14, -62, 2, -46, 1.6, P.mail); ctx.restore(); }
    av(); ink(ctx, lw);
  } else {
    // long flowing hair behind
    ctx.beginPath();
    ctx.moveTo(-9, -66);
    ctx.bezierCurveTo(-16, -60, -16.5 + r.wind, -48, -14 + r.wind * 1.2, -41);
    ctx.quadraticCurveTo(-10, -39.5, -6.5, -43);
    ctx.quadraticCurveTo(-3, -47, 2, -50);
    ctx.lineTo(4, -64);
    ctx.closePath();
    ctx.fillStyle = cloth(ctx, P.hair, -16, 4, -55); ctx.fill(); ink(ctx, lw);
    if (d >= 1) strands(ctx, [[-9, -62, -14, -52, -13 + r.wind, -43], [-6, -62, -10, -52, -9, -44], [-3, -61, -6, -54, -5, -47]], shade(P.hair, -0.35), 0.6);
  }
  // face
  ellipse(ctx, hx, hy, 12.6, 13.4);
  ctx.fillStyle = rad(ctx, hx + 2, hy - 5, 1, hx, hy, 14.5, [0, shade(P.skin, 0.25), 0.55, P.skin, 1, shade(P.skin, -0.3)]);
  ctx.fill(); ink(ctx, lw);
  // ear
  if (K !== 'att') {
    ellipse(ctx, -3.5, hy + 1, 2.2, 3.2, -0.1); ctx.fillStyle = shade(P.skin, -0.08); ctx.fill(); ink(ctx, lw * 0.7);
    if (d >= 1) { ellipse(ctx, -3.3, hy + 1.2, 0.9, 1.6); ctx.fillStyle = shade(P.skin, -0.3); ctx.fill(); }
  }
  // cheeks
  if (d >= 1) {
    ellipse(ctx, 4.6, hy + 3, 3.4, 2.3); ctx.fillStyle = 'rgba(214,92,80,0.3)'; ctx.fill();
    ellipse(ctx, 13.8, hy + 2.6, 1.5, 1.8); ctx.fill();
  }
  // eyes
  const lx = r.look * 0.7, ly = r.lookY * 0.6;
  const shut = clamp(r.blink);
  for (const [ex, ey, sx] of [[4.9, hy - 1.6, 1], [11.9, hy - 1.6, 0.82]]) {
    const rx = 2.35 * sx, ry = 2.75;
    if (shut > 0.6) {
      ctx.beginPath(); ctx.moveTo(ex - rx, ey + 0.3); ctx.quadraticCurveTo(ex, ey + 1.6, ex + rx, ey + 0.3);
      ctx.lineWidth = 0.9; ctx.strokeStyle = INK; ctx.stroke();
      continue;
    }
    ellipse(ctx, ex, ey, rx, ry * (1 - r.squint * 0.4));
    ctx.fillStyle = '#fbf6ee'; ctx.fill();
    ctx.save(); ctx.clip();
    circle(ctx, ex + lx * sx + 0.3, ey + ly + 0.2, 1.55 * sx); ctx.fillStyle = P.eyes; ctx.fill();
    circle(ctx, ex + lx * sx + 0.3, ey + ly + 0.2, 0.85 * sx); ctx.fillStyle = '#0c0806'; ctx.fill();
    circle(ctx, ex + lx * sx - 0.25, ey + ly - 0.5, 0.5 * sx); ctx.fillStyle = '#ffffff'; ctx.fill();
    // upper lid
    if (shut > 0 || r.squint > 0) {
      ctx.fillStyle = shade(P.skin, -0.1);
      ctx.fillRect(ex - rx - 1, ey - ry - 1, rx * 2 + 2, (ry * 2 + 1) * Math.max(shut, r.squint * 0.3) + 0.6);
    }
    ctx.restore();
    ctx.beginPath(); ctx.ellipse(ex, ey, rx, ry * (1 - r.squint * 0.4), 0, Math.PI * 1.05, Math.PI * 1.95);
    ctx.lineWidth = 0.95; ctx.strokeStyle = INK; ctx.stroke();
  }
  // brows
  const browCol = K === 'king' ? '#e8e2d6' : shade(P.hair, -0.15);
  const angry = K === 'att' ? 1 : 0.2;
  const b = r.brow;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(1.8, hy - 5.9 - b * 0.8); ctx.quadraticCurveTo(4.7, hy - 7.2 - b, 7.6, hy - 5.4 + angry * 0.9 - b * 0.4);
  ctx.moveTo(10, hy - 5.4 + angry * 0.9 - b * 0.4); ctx.quadraticCurveTo(12, hy - 6.8 - b, 14, hy - 5.8 - b * 0.6);
  ctx.lineWidth = K === 'king' ? 2.1 : 1.8; ctx.strokeStyle = INK; ctx.stroke();
  ctx.lineWidth = K === 'king' ? 1.4 : 1.1; ctx.strokeStyle = browCol; ctx.stroke();
  // nose
  ctx.beginPath();
  ctx.moveTo(8.4, hy - 3.2); ctx.quadraticCurveTo(14.2, hy + 1.6, 13.3, hy + 2.9); ctx.quadraticCurveTo(11.6, hy + 3.7, 9.6, hy + 2.6);
  ctx.fillStyle = shade(P.skin, -0.05); ctx.fill();
  ctx.lineWidth = 0.8; ctx.strokeStyle = rgba(INK, 0.85); ctx.stroke();
  if (d >= 1) { circle(ctx, 11.2, hy - 0.2, 0.6); ctx.fillStyle = rgba('#ffffff', 0.5); ctx.fill(); }
  // beard + moustache + mouth
  ctx.save(); ctx.translate(-2.2, 0); beard(ctx, K, P, r, d, lw); ctx.restore();
  // headgear
  if (K === 'att') conicalHelm(ctx, P, d, lw);
  else if (K === 'def') spangenhelm(ctx, P, d, lw);
  else crown(ctx, P, d, lw);
}

function beard(ctx, K, P, r, d, lw) {
  const col = P.hair;
  const mo = r.mouth;
  ctx.beginPath();
  if (K === 'att') {
    ctx.moveTo(0.5, -57.5);
    ctx.bezierCurveTo(-1, -50, 1, -43, 5.5, -39.5);
    ctx.quadraticCurveTo(8, -36.5, 10.5, -38.5);
    ctx.quadraticCurveTo(15.5, -43, 16.8, -50);
    ctx.lineTo(16.6, -55);
    ctx.quadraticCurveTo(14.5, -52.5, 12, -53.2);
    ctx.quadraticCurveTo(8.5, -53.8, 6.5, -55.5);
    ctx.quadraticCurveTo(3, -55, 0.5, -57.5);
  } else if (K === 'def') {
    ctx.moveTo(0.8, -57);
    ctx.bezierCurveTo(0, -51, 2.5, -46.5, 6.5, -45);
    ctx.quadraticCurveTo(10, -43.8, 13, -45.2);
    ctx.quadraticCurveTo(16.4, -48, 16.8, -53);
    ctx.lineTo(16.4, -55.2);
    ctx.quadraticCurveTo(14, -52.5, 11.5, -53.4);
    ctx.quadraticCurveTo(8.5, -54, 6.5, -55.6);
    ctx.quadraticCurveTo(3, -55, 0.8, -57);
  } else {
    ctx.moveTo(0, -58);
    ctx.bezierCurveTo(-1.5, -48, 1, -40, 5, -36);
    ctx.quadraticCurveTo(8.5, -31, 11.5, -35.5);
    ctx.quadraticCurveTo(16, -42, 17, -50);
    ctx.lineTo(16.7, -55.4);
    ctx.quadraticCurveTo(14.5, -52.6, 12, -53.3);
    ctx.quadraticCurveTo(8.5, -54, 6.5, -55.7);
    ctx.quadraticCurveTo(3, -55.4, 0, -58);
  }
  ctx.closePath();
  ctx.fillStyle = lin(ctx, 0, -56, 14, -38, [0, shade(col, 0.2), 0.6, col, 1, shade(col, -0.35)]);
  ctx.fill(); ink(ctx, lw);
  if (d >= 1) {
    ctx.save(); ctx.clip();
    const L = K === 'king' ? [[2, -54, 3, -45, 6, -37], [5, -52, 6, -44, 8.5, -35], [8, -51, 9, -43, 10, -36], [11, -51, 12, -44, 12, -37], [14, -52, 14.5, -46, 14, -41], [4, -50, 4, -45, 5, -41]]
      : K === 'att' ? [[2, -54, 2.5, -46, 5.5, -40.5], [5, -52, 6, -45, 8, -38.5], [8.5, -51, 9.5, -45, 10, -39], [12, -51, 13, -46, 13, -41.5], [15, -52, 15.5, -49, 15, -45]]
        : [[3, -53, 4, -49, 6.5, -46], [7, -52, 8, -49, 9.5, -45], [11, -52, 12, -49, 12.8, -46], [14.5, -53, 15, -50, 14.8, -48]];
    strands(ctx, L, shade(col, -0.45), d >= 2 ? 0.55 : 0.7, 0.85);
    if (d >= 2) strands(ctx, L.map((s) => [s[0] + 1, s[1] + 0.5, s[2] + 1, s[3], s[4] + 0.8, s[5] - 1]), shade(col, 0.45), 0.4, 0.7);
    ctx.restore();
  }
  // mouth (open when shouting)
  if (mo > 0.05) {
    ellipse(ctx, 11.6, -50.6 + mo * 0.6, 2.2, 0.6 + mo * 1.9);
    ctx.fillStyle = '#4a1418'; ctx.fill(); ink(ctx, 0.6);
    if (mo > 0.35) { ctx.fillStyle = '#f4ecdc'; ctx.fillRect(10, -51.4, 3.2, 0.7); }
  }
  // moustache
  ctx.beginPath();
  ctx.moveTo(13.6, -54.2);
  ctx.quadraticCurveTo(10, -54.8, 7.6, -50.6 - (K === 'king' ? 1 : 0));
  ctx.quadraticCurveTo(10.8, -51.6, 13.2, -52.4);
  ctx.quadraticCurveTo(15.6, -51.8, 17.2, -50.2);
  ctx.quadraticCurveTo(16.3, -54, 13.6, -54.2);
  ctx.closePath();
  ctx.fillStyle = shade(col, -0.08); ctx.fill(); ink(ctx, lw * 0.7);
  if (K === 'def') {
    // two short braids with bronze rings
    for (const [x, x2] of [[7.6, 7.2], [12.4, 12.8]]) {
      ctx.beginPath();
      for (let i = 0; i < 4; i++) { ellipse(ctx, lerp(x, x2, i / 3), -45 + i * 1.7, 1.3, 1.05); ctx.fillStyle = i % 2 ? shade(col, -0.1) : col; ctx.fill(); ink(ctx, 0.5); }
      ctx.beginPath(); ctx.rect(x2 - 1.2, -40.6, 2.4, 1.4); ctx.fillStyle = P.bronze; ctx.fill(); ink(ctx, 0.5);
    }
  } else if (K === 'king') {
    // gold beard beads on the forked braid
    for (const [x, y] of [[7.4, -38.4], [10.2, -38.6]]) { ctx.beginPath(); ctx.rect(x - 1.1, y, 2.2, 1.7); ctx.fillStyle = P.gold; ctx.fill(); ink(ctx, 0.5); }
  } else if (d >= 1) {
    // one iron bead at the beard tip
    circle(ctx, 8, -38.6, 1); ctx.fillStyle = P.metal; ctx.fill(); ink(ctx, 0.5);
  }
}

function conicalHelm(ctx, P, d, lw) {
  const m = P.metal;
  // hood edge framing the face
  ctx.beginPath(); ctx.moveTo(-11.5, -61); ctx.quadraticCurveTo(-13.5, -52, -9, -45);
  ctx.lineWidth = 3.2; ctx.strokeStyle = shade(P.cloak, 0.1); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-11.5, -60.6);
  ctx.quadraticCurveTo(-10, -73.5, 1, -80.5);
  ctx.quadraticCurveTo(14.5, -73.5, 16.6, -60.6);
  ctx.quadraticCurveTo(3, -64.8, -11.5, -60.6);
  ctx.closePath();
  ctx.fillStyle = metalGrad(ctx, m, -11, -76, 17, -60); ctx.fill(); ink(ctx, lw);
  if (d >= 1) {
    // forged ridge and highlight
    ctx.beginPath(); ctx.moveTo(1, -80); ctx.quadraticCurveTo(5.5, -72, 8.6, -63.4);
    ctx.lineWidth = 0.8; ctx.strokeStyle = rgba(shade(m, -0.6), 0.8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-0.5, -77); ctx.quadraticCurveTo(-6, -71, -8, -64);
    ctx.lineWidth = 1.5; ctx.strokeStyle = rgba('#ffffff', 0.55); ctx.stroke();
  }
  // brow band
  ctx.beginPath();
  ctx.moveTo(-11.8, -60.2); ctx.quadraticCurveTo(3, -64.6, 16.9, -60.2);
  ctx.lineTo(16.6, -62.8); ctx.quadraticCurveTo(3, -67.2, -11.3, -62.8); ctx.closePath();
  ctx.fillStyle = shade(m, -0.25); ctx.fill(); ink(ctx, lw * 0.7);
  if (d >= 1) {
    ctx.fillStyle = shade(m, 0.55);
    for (const x of [-8, -3, 2, 7, 12]) { circle(ctx, x, -61.7 - Math.sin(((x + 12) / 29) * Math.PI) * 2.2, 0.55); ctx.fill(); }
  }
  // nasal guard
  ctx.beginPath(); ctx.moveTo(7.3, -63); ctx.lineTo(10, -63); ctx.lineTo(10.2, -54.6); ctx.quadraticCurveTo(8.8, -53.4, 7.5, -54.6); ctx.closePath();
  ctx.fillStyle = metalGrad(ctx, m, 7.3, -60, 10.4, -56); ctx.fill(); ink(ctx, lw * 0.7);
}

function spangenhelm(ctx, P, d, lw) {
  const m = P.metal, br = P.bronze;
  ctx.beginPath();
  ctx.moveTo(-11.6, -60.8);
  ctx.bezierCurveTo(-12, -76.5, 16, -77.5, 16.8, -60.8);
  ctx.quadraticCurveTo(3, -65, -11.6, -60.8);
  ctx.closePath();
  ctx.fillStyle = metalGrad(ctx, m, -11, -75, 17, -60); ctx.fill(); ink(ctx, lw);
  // bronze bands (spangen) with rivets
  const band = (pts) => {
    ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); ctx.quadraticCurveTo(pts[2], pts[3], pts[4], pts[5]);
    ctx.lineWidth = 2.6; ctx.strokeStyle = shade(br, -0.45); ctx.stroke();
    ctx.lineWidth = 1.8; ctx.strokeStyle = br; ctx.stroke();
    if (d >= 1) { ctx.lineWidth = 0.6; ctx.strokeStyle = rgba(shade(br, 0.6), 0.8); ctx.stroke(); }
  };
  band([2.5, -73.6, 7, -71, 8.7, -63.2]);
  band([2.5, -73.6, -4, -71.5, -7, -62.5]);
  if (d >= 1) {
    ctx.beginPath(); ctx.moveTo(-3, -75); ctx.quadraticCurveTo(-7, -71, -9, -66);
    ctx.lineWidth = 1.3; ctx.strokeStyle = rgba('#ffffff', 0.5); ctx.stroke();
  }
  // brow band
  ctx.beginPath();
  ctx.moveTo(-12, -60.4); ctx.quadraticCurveTo(3, -64.8, 17.1, -60.4);
  ctx.lineTo(16.8, -63.2); ctx.quadraticCurveTo(3, -67.6, -11.5, -63.2); ctx.closePath();
  ctx.fillStyle = lin(ctx, 0, -66, 0, -60, [0, shade(br, 0.35), 1, shade(br, -0.3)]); ctx.fill(); ink(ctx, lw * 0.7);
  if (d >= 1) {
    ctx.fillStyle = shade(br, 0.7);
    for (const x of [-8, -2.5, 3, 8.5, 13.5]) { circle(ctx, x, -61.9 - Math.sin(((x + 12) / 29) * Math.PI) * 2.2, 0.55); ctx.fill(); }
  }
  // top knob
  circle(ctx, 2.6, -74.3, 1.6); ctx.fillStyle = br; ctx.fill(); ink(ctx, lw * 0.6);
  // nasal with eyebrow ridges
  ctx.beginPath(); ctx.moveTo(7.2, -63.5); ctx.lineTo(10.1, -63.5); ctx.lineTo(10.2, -54.8); ctx.quadraticCurveTo(8.8, -53.6, 7.4, -54.8); ctx.closePath();
  ctx.fillStyle = lin(ctx, 7, 0, 10.5, 0, [0, shade(br, 0.4), 1, shade(br, -0.3)]); ctx.fill(); ink(ctx, lw * 0.7);
}

function crown(ctx, P, d, lw) {
  const g = P.gold;
  // hair on top of the head
  ctx.beginPath();
  ctx.moveTo(-10.4, -60.5);
  ctx.quadraticCurveTo(-8, -72.5, 3, -72.3);
  ctx.quadraticCurveTo(13.8, -72, 16, -61.5);
  ctx.quadraticCurveTo(12, -64.6, 8, -63.6);
  ctx.quadraticCurveTo(3, -66, -2, -64.5);
  ctx.quadraticCurveTo(-7, -64, -10.4, -60.5);
  ctx.closePath();
  ctx.fillStyle = lin(ctx, -8, -72, 12, -60, [0, P.hairHi, 0.5, P.hair, 1, shade(P.hair, -0.3)]); ctx.fill(); ink(ctx, lw);
  if (d >= 1) strands(ctx, [[-6, -64, -4, -69, 1, -70.5], [0, -65.5, 3, -69.5, 8, -70], [6, -64.5, 10, -68, 13, -66]], shade(P.hair, -0.35), 0.5);
  // tines (behind the band)
  const tines = [[-8.6, -66.2], [-3, -68.3], [3, -69.2], [9, -68.3], [14.2, -66]];
  for (let i = 0; i < tines.length; i++) {
    const [x, y] = tines[i];
    const h = i === 2 ? 7.5 : 6;
    ctx.beginPath();
    ctx.moveTo(x - 2.2, y + 1); ctx.lineTo(x, y - h + 1.2); ctx.lineTo(x + 2.2, y + 1); ctx.closePath();
    ctx.fillStyle = lin(ctx, x - 2, 0, x + 2, 0, [0, shade(g, 0.4), 1, shade(g, -0.35)]); ctx.fill(); ink(ctx, lw * 0.6);
    circle(ctx, x, y - h + 0.6, 1.3); ctx.fillStyle = shade(g, 0.2); ctx.fill(); ink(ctx, lw * 0.5);
    if (d >= 1) { circle(ctx, x - 0.4, y - h + 0.2, 0.45); ctx.fillStyle = '#fffbe0'; ctx.fill(); }
  }
  // circlet band
  ctx.beginPath();
  ctx.moveTo(-11.2, -61.8); ctx.quadraticCurveTo(3, -67.2, 17, -61.8);
  ctx.lineTo(16.8, -65.6); ctx.quadraticCurveTo(3, -71, -10.9, -65.6); ctx.closePath();
  ctx.fillStyle = lin(ctx, 0, -70, 0, -61, [0, shade(g, 0.55), 0.5, g, 1, shade(g, -0.4)]); ctx.fill(); ink(ctx, lw * 0.8);
  // gems
  const gems = [[-5.5, '#2f6fbf'], [3, '#c0262d'], [11, '#2f8f5f']];
  for (const [x, c] of gems) {
    const y = -63.7 - Math.sin(((x + 11) / 28) * Math.PI) * 2.6;
    ellipse(ctx, x, y, 1.6, 1.3); ctx.fillStyle = c; ctx.fill(); ink(ctx, 0.5);
    if (d >= 1) { circle(ctx, x - 0.5, y - 0.4, 0.45); ctx.fillStyle = '#ffffff'; ctx.fill(); }
  }
  if (d >= 2) {
    ctx.beginPath(); ctx.moveTo(-9, -65.4); ctx.quadraticCurveTo(3, -70.2, 15.5, -65.2);
    ctx.lineWidth = 0.5; ctx.strokeStyle = rgba('#ffffff', 0.7); ctx.stroke();
  }
}

// ------------------------------------------------------------------ shield & weapons

function shield(ctx, K, P, cx, cy, rot, d, lw, scale = 1) {
  const rx = (K === 'king' ? 16.5 : 15.5) * scale, ry = (K === 'king' ? 17.8 : 17) * scale;
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot);
  // thickness (edge seen from the side)
  ellipse(ctx, 1.8, 1, rx, ry);
  ctx.fillStyle = shade(P.wood, -0.35); ctx.fill(); ink(ctx, lw);
  ellipse(ctx, 0, 0, rx, ry);
  ctx.save(); ctx.clip();
  const s = P.shield, b = P.shieldB;
  ctx.fillStyle = s; ctx.fillRect(-rx, -ry, rx * 2, ry * 2);
  if (K === 'att') {
    // painted whirl (four curved arms)
    ctx.fillStyle = b;
    for (let i = 0; i < 4; i++) {
      ctx.save(); ctx.rotate((i * TAU) / 4 + 0.3);
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(rx * 0.55, -ry * 0.1, rx * 1.1, ry * 0.45);
      ctx.lineTo(rx * 1.1, ry * 1.1);
      ctx.quadraticCurveTo(rx * 0.35, ry * 0.55, 0, 0);
      ctx.fill();
      ctx.restore();
    }
  } else if (K === 'def') {
    // quartered, with a thin trim line between quarters
    ctx.fillStyle = b;
    ctx.fillRect(0, -ry, rx, ry); ctx.fillRect(-rx, 0, rx, ry);
    ctx.beginPath(); ctx.moveTo(-rx, 0); ctx.lineTo(rx, 0); ctx.moveTo(0, -ry); ctx.lineTo(0, ry);
    ctx.lineWidth = 1.6; ctx.strokeStyle = shade(s, -0.45); ctx.stroke();
  } else {
    // gilded with a red ring and sun rays
    ctx.fillStyle = rad(ctx, -4, -5, 1, 0, 0, rx, [0, shade(s, 0.45), 0.6, s, 1, shade(s, -0.35)]);
    ctx.fillRect(-rx, -ry, rx * 2, ry * 2);
    ctx.beginPath();
    for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; ctx.moveTo(Math.cos(a) * rx * 0.32, Math.sin(a) * ry * 0.32); ctx.lineTo(Math.cos(a) * rx * 0.62, Math.sin(a) * ry * 0.62); }
    ctx.lineWidth = 0.9; ctx.strokeStyle = rgba(shade(s, -0.55), 0.7); ctx.stroke();
    ellipse(ctx, 0, 0, rx * 0.74, ry * 0.74);
    ctx.lineWidth = 2.4; ctx.strokeStyle = '#9a2026'; ctx.stroke();
    if (d >= 2) {
      // little running knot dots on the red ring
      ctx.setLineDash([0.8, 1.6]); ctx.lineWidth = 0.9; ctx.strokeStyle = shade(s, 0.4); ctx.stroke(); ctx.setLineDash([]);
    }
  }
  if (d >= 1) {
    // planks
    ctx.beginPath();
    for (let i = -2; i <= 2; i++) { const x = i * rx * 0.36 + 0.8; ctx.moveTo(x, -ry); ctx.lineTo(x + 0.6, ry); }
    ctx.lineWidth = 0.45; ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.stroke();
  }
  if (d >= 2) {
    // wear and nicks
    ctx.beginPath();
    ctx.moveTo(-rx * 0.6, ry * 0.2); ctx.lineTo(-rx * 0.45, ry * 0.32);
    ctx.moveTo(rx * 0.3, -ry * 0.6); ctx.lineTo(rx * 0.42, -ry * 0.5);
    ctx.moveTo(rx * 0.5, ry * 0.4); ctx.lineTo(rx * 0.62, ry * 0.36);
    ctx.lineWidth = 0.5; ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.stroke();
  }
  // light & shade
  ctx.fillStyle = rad(ctx, -rx * 0.4, -ry * 0.45, 0, 0, 0, rx * 1.3, [0, 'rgba(255,255,255,0.32)', 0.45, 'rgba(255,255,255,0)', 0.75, 'rgba(0,0,0,0.08)', 1, 'rgba(0,0,0,0.4)']);
  ctx.fillRect(-rx, -ry, rx * 2, ry * 2);
  ctx.restore();
  // rawhide rim with stitching
  ellipse(ctx, 0, 0, rx - 0.9, ry - 0.9);
  ctx.lineWidth = 2.2; ctx.strokeStyle = K === 'king' ? shade(P.gold, -0.2) : '#6b4a2e'; ctx.stroke();
  if (d >= 2) { ctx.setLineDash([0.7, 1.5]); ctx.lineWidth = 0.7; ctx.strokeStyle = K === 'king' ? '#fff3c0' : '#c8a878'; ctx.stroke(); ctx.setLineDash([]); }
  ellipse(ctx, 0, 0, rx, ry); ink(ctx, lw);
  // boss
  const br = rx * 0.27;
  ellipse(ctx, 0.3, 0.3, br * 1.4, br * 1.45); ctx.fillStyle = shade(K === 'king' ? P.gold : P.metal, -0.3); ctx.fill(); ink(ctx, lw * 0.7);
  circle(ctx, 0, 0, br);
  ctx.fillStyle = rad(ctx, -br * 0.4, -br * 0.45, 0.2, 0, 0, br, [0, '#ffffff', 0.25, shade(K === 'king' ? P.gold : P.metal, 0.35), 0.7, K === 'king' ? P.gold : P.metal, 1, shade(K === 'king' ? P.gold : P.metal, -0.5)]);
  ctx.fill(); ink(ctx, lw * 0.7);
  if (d >= 1) {
    ctx.fillStyle = shade(P.metal, 0.4);
    for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.6; circle(ctx, Math.cos(a) * br * 1.22, Math.sin(a) * br * 1.25, 0.55); ctx.fill(); }
  }
  ctx.restore();
}

function axe(ctx, P, d, lw) {
  // haft
  ctx.beginPath(); ctx.moveTo(-1.5, 16); ctx.lineTo(-1.3, -31); ctx.lineTo(1.3, -31); ctx.lineTo(1.5, 16); ctx.closePath();
  ctx.fillStyle = lin(ctx, -1.5, 0, 1.5, 0, [0, shade(P.wood, 0.35), 0.5, P.wood, 1, shade(P.wood, -0.4)]); ctx.fill(); ink(ctx, lw * 0.8);
  if (d >= 1) {
    ctx.beginPath(); ctx.moveTo(-0.3, 14); ctx.lineTo(-0.2, -20); ctx.lineWidth = 0.35; ctx.strokeStyle = rgba(shade(P.wood, -0.5), 0.7); ctx.stroke();
    // leather grip wrap
    ctx.beginPath();
    for (let y = 4; y < 13; y += 1.6) { ctx.moveTo(-1.6, y + 0.6); ctx.lineTo(1.6, y - 0.4); }
    ctx.lineWidth = 0.7; ctx.strokeStyle = P.leather; ctx.stroke();
  }
  // bearded head
  ctx.beginPath();
  ctx.moveTo(1, -31);
  ctx.lineTo(4.5, -31.6);
  ctx.quadraticCurveTo(9, -33.8, 13.8, -37);
  ctx.quadraticCurveTo(16.4, -27.5, 12.8, -15.8);
  ctx.quadraticCurveTo(9, -19.6, 5.4, -22.6);
  ctx.lineTo(1, -23.4);
  ctx.closePath();
  ctx.fillStyle = metalGrad(ctx, P.metal, 2, -36, 15, -17); ctx.fill(); ink(ctx, lw * 0.8);
  // cutting edge bevel
  ctx.beginPath(); ctx.moveTo(13.4, -35.4); ctx.quadraticCurveTo(15.6, -27.4, 12.6, -17.6);
  ctx.lineWidth = 1.2; ctx.strokeStyle = rgba('#ffffff', 0.75); ctx.stroke();
  if (d >= 2) {
    ctx.beginPath(); ctx.moveTo(5.5, -29.5); ctx.quadraticCurveTo(8.5, -28, 9.5, -24);
    ctx.lineWidth = 0.5; ctx.strokeStyle = rgba(shade(P.metal, -0.6), 0.7); ctx.stroke();
  }
  // socket
  ctx.beginPath(); ctx.rect(-2.2, -32.4, 4.4, 9.4);
  ctx.fillStyle = metalGrad(ctx, P.metal, -2, -32, 2, -24); ctx.fill(); ink(ctx, lw * 0.7);
}

function spear(ctx, P, r, d, lw) {
  // ash shaft
  ctx.beginPath(); ctx.moveTo(-1.25, 24); ctx.lineTo(-1.05, -54); ctx.lineTo(1.05, -54); ctx.lineTo(1.25, 24); ctx.closePath();
  ctx.fillStyle = lin(ctx, -1.3, 0, 1.3, 0, [0, shade(P.wood, 0.35), 0.5, P.wood, 1, shade(P.wood, -0.4)]); ctx.fill(); ink(ctx, lw * 0.8);
  // butt spike
  poly(ctx, [-1.3, 24, 1.3, 24, 0, 28]); ctx.fillStyle = P.metal; ctx.fill(); ink(ctx, lw * 0.6);
  // pennant / ribbon below the head
  const w = r.wind || 0;
  ctx.beginPath();
  ctx.moveTo(-0.8, -52.5);
  ctx.quadraticCurveTo(-5, -53 + w * 1.5, -9 - w, -50.5 + w * 2);
  ctx.quadraticCurveTo(-6, -49.5 + w, -0.8, -49.5);
  ctx.closePath();
  ctx.fillStyle = P.trim; ctx.fill(); ink(ctx, lw * 0.6);
  // socket with rings
  poly(ctx, [-1.6, -53.5, 1.6, -53.5, 1.1, -61, -1.1, -61]);
  ctx.fillStyle = metalGrad(ctx, P.metal, -1.6, -60, 1.6, -54); ctx.fill(); ink(ctx, lw * 0.6);
  if (d >= 1) { ctx.beginPath(); ctx.moveTo(-1.5, -55.5); ctx.lineTo(1.5, -55.5); ctx.moveTo(-1.3, -58); ctx.lineTo(1.3, -58); ctx.lineWidth = 0.6; ctx.strokeStyle = P.bronze || P.metal; ctx.stroke(); }
  // leaf blade
  ctx.beginPath();
  ctx.moveTo(0, -79);
  ctx.quadraticCurveTo(3.8, -70, 2.4, -63.2);
  ctx.lineTo(0, -60.6); ctx.lineTo(-2.4, -63.2);
  ctx.quadraticCurveTo(-3.8, -70, 0, -79);
  ctx.closePath();
  ctx.fillStyle = metalGrad(ctx, P.metal, -3, -74, 3, -64); ctx.fill(); ink(ctx, lw * 0.7);
  ctx.beginPath(); ctx.moveTo(0, -77.5); ctx.lineTo(0, -62);
  ctx.lineWidth = 0.6; ctx.strokeStyle = rgba(shade(P.metal, -0.6), 0.8); ctx.stroke();
  if (d >= 1) { ctx.beginPath(); ctx.moveTo(-0.8, -76); ctx.quadraticCurveTo(-2.6, -70, -1.8, -64); ctx.lineWidth = 0.6; ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.stroke(); }
}

function sword(ctx, P, d, lw) {
  // blade
  ctx.beginPath(); ctx.moveTo(-2, -4.2); ctx.lineTo(-1.7, -33.5); ctx.lineTo(0, -38.5); ctx.lineTo(1.7, -33.5); ctx.lineTo(2, -4.2); ctx.closePath();
  ctx.fillStyle = lin(ctx, -2, 0, 2, 0, [0, '#ffffff', 0.35, shade(P.metal, 0.25), 0.5, shade('#a8b0b8', -0.1), 1, '#5a6068']);
  ctx.fill(); ink(ctx, lw * 0.8);
  ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(0, -32);
  ctx.lineWidth = 0.8; ctx.strokeStyle = 'rgba(40,46,54,0.6)'; ctx.stroke();
  if (d >= 2) {
    // pattern-welded shimmer
    ctx.beginPath();
    for (let y = -30; y < -7; y += 2.2) { ctx.moveTo(-0.9, y); ctx.quadraticCurveTo(-0.3, y - 0.8, -0.9, y - 1.6); }
    ctx.lineWidth = 0.3; ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.stroke();
  }
  // guard, grip, pommel
  const g = P.gold || P.metal;
  ctx.beginPath(); ctx.rect(-5.4, -5.4, 10.8, 2.6);
  ctx.fillStyle = lin(ctx, 0, -5.4, 0, -2.8, [0, shade(g, 0.5), 1, shade(g, -0.35)]); ctx.fill(); ink(ctx, lw * 0.7);
  ctx.beginPath(); ctx.rect(-1.3, -2.8, 2.6, 7.2); ctx.fillStyle = P.leather; ctx.fill(); ink(ctx, lw * 0.6);
  if (d >= 1) { ctx.beginPath(); for (let y = -2; y < 4; y += 1.3) { ctx.moveTo(-1.3, y + 0.6); ctx.lineTo(1.3, y); } ctx.lineWidth = 0.45; ctx.strokeStyle = shade(g, -0.2); ctx.stroke(); }
  ctx.beginPath(); ctx.rect(-3.6, 4.2, 7.2, 1.6); ctx.fillStyle = g; ctx.fill(); ink(ctx, lw * 0.6);
  for (const x of [-2.2, 0, 2.2]) { ctx.beginPath(); ctx.arc(x, 5.8, 1.25, Math.PI, 0); ctx.fillStyle = shade(g, 0.15); ctx.fill(); ink(ctx, lw * 0.5); }
}

function weaponArm(ctx, K, P, r, d, lw) {
  const sx = 11.6, sy = -44.2;
  const hx = r.hx, hy = r.hy;
  const [ex, ey] = ik(sx, sy, hx, hy, 10.6, 10.6, 1);
  // weapon (behind the hand)
  ctx.save(); ctx.translate(hx, hy); ctx.rotate(r.wa);
  if (K === 'att') axe(ctx, P, d, lw);
  else if (K === 'def') spear(ctx, P, r, d, lw);
  else sword(ctx, P, d, lw);
  ctx.restore();
  // sleeve
  const sleeve = K === 'def' ? P.mail : P.tunic;
  limb(ctx, sx, sy, ex, ey, 7.2, 6.2, 0);
  ctx.fillStyle = K === 'def' ? metalGrad(ctx, sleeve, sx - 4, sy, ex + 4, ey) : cloth(ctx, sleeve, sx - 4, sx + 5, sy); ctx.fill(); ink(ctx, lw);
  if (K === 'def' && d >= 1) {
    ctx.save(); limb(ctx, sx, sy, ex, ey, 7.2, 6.2, 0); ctx.clip();
    ctx.beginPath();
    for (let i = 1; i < 6; i++) { const t = i / 6, x = lerp(sx, ex, t), y = lerp(sy, ey, t), a = Math.atan2(ey - sy, ex - sx) + Math.PI / 2; ctx.moveTo(x - Math.cos(a) * 4, y - Math.sin(a) * 4); ctx.lineTo(x + Math.cos(a) * 4, y + Math.sin(a) * 4); }
    ctx.lineWidth = 0.5; ctx.setLineDash([0.6, 0.6]); ctx.strokeStyle = rgba(shade(sleeve, -0.6), 0.7); ctx.stroke(); ctx.setLineDash([]);
    ctx.restore();
  }
  limb(ctx, ex, ey, hx, hy, 6, 4.8, 0);
  ctx.fillStyle = cloth(ctx, K === 'def' ? P.tunic : sleeve, ex - 3, ex + 4, ey); ctx.fill(); ink(ctx, lw);
  // arm ring at the wrist
  const wx = lerp(ex, hx, 0.78), wy = lerp(ey, hy, 0.78);
  const ang = Math.atan2(hy - ey, hx - ex);
  ctx.save(); ctx.translate(wx, wy); ctx.rotate(ang);
  ctx.beginPath(); ctx.rect(-1, -2.7, 2, 5.4);
  ctx.fillStyle = K === 'king' ? P.gold : K === 'def' ? P.bronze : '#d8dce2'; ctx.fill(); ink(ctx, lw * 0.5);
  ctx.restore();
  // fist over the grip
  circle(ctx, hx, hy, 3.1);
  ctx.fillStyle = rad(ctx, hx - 1, hy - 1.2, 0.2, hx, hy, 3.4, [0, shade(P.skin, 0.25), 1, shade(P.skin, -0.25)]); ctx.fill(); ink(ctx, lw * 0.85);
  if (d >= 1) {
    ctx.save(); ctx.translate(hx, hy); ctx.rotate(r.wa);
    ctx.beginPath(); ctx.moveTo(-2.4, -1); ctx.lineTo(2.4, -1); ctx.moveTo(-2.3, 0.9); ctx.lineTo(2.3, 0.9);
    ctx.lineWidth = 0.5; ctx.strokeStyle = rgba(INK, 0.6); ctx.stroke();
    ctx.restore();
  }
}

function shieldArm(ctx, K, P, r, d, lw) {
  // upper arm on the shield side (mostly hidden by the shield)
  const sleeve = K === 'def' ? P.mail : P.tunic;
  limb(ctx, -10.5, -44, -14 + r.shx * 0.5, -36 + r.shy * 0.6, 7, 6, -1);
  ctx.fillStyle = K === 'def' ? metalGrad(ctx, sleeve, -15, -44, -9, -36) : cloth(ctx, sleeve, -15, -8, -40); ctx.fill(); ink(ctx, lw);
}

// ------------------------------------------------------------------ figure

function paintFigure(ctx, K, P, r, d) {
  const lw = d >= 2 ? 1.05 : d === 1 ? 1.3 : 1.7;
  ctx.save();
  if (K === 'king') ctx.scale(KING_SCALE, KING_SCALE);
  const hipY = -20 + r.squat;
  const upper = () => { ctx.translate(r.bodyX, hipY); ctx.rotate(r.lean); ctx.translate(0, -hipY); };
  // cloak behind
  ctx.save(); upper(); ctx.translate(0, r.squat * 0.8); backCloak(ctx, K, P, r, d, lw); ctx.restore();
  // legs
  const bx = r.bodyX;
  drawLeg(ctx, P, -4.6 + bx, hipY, r.l0x + bx * 0.5, r.l0y, r.k0 ? [r.k0[0] + bx, r.k0[1]] : null, true, d, lw);
  drawLeg(ctx, P, 4.6 + bx, hipY, r.l1x + bx * 0.5, r.l1y, r.k1 ? [r.k1[0] + bx, r.k1[1]] : null, false, d, lw);
  // upper body
  ctx.save(); upper();
  shieldArm(ctx, K, P, r, d, lw);
  torso(ctx, K, P, r, d, lw);
  shoulderGear(ctx, K, P, r, d, lw);
  ctx.save();
  ctx.translate(2 + r.headX, -46 + r.headY); ctx.rotate(r.headRot); ctx.translate(-2, 46);
  head(ctx, K, P, r, d, lw);
  ctx.restore();
  shield(ctx, K, P, -12.5 + r.shx, -32 + r.shy, -0.12 + r.shr, d, lw);
  weaponArm(ctx, K, P, r, d, lw);
  ctx.restore();
  ctx.restore();
}

// ------------------------------------------------------------------ frame cache

const LOOPS = {
  idle: { L: 6, F: 32, fade: true },
  cheer: { L: 0.9, F: 12, fade: false },
  kneel: { L: 4, F: 6, fade: true },
};
// figure-space extents (feet origin), already including the king's scale
const EXT = {
  att: [-38, -104, 50, 8],
  def: [-38, -136, 44, 10],
  king: [-44, -122, 50, 10],
};
const BASE_EXT = [-44, -6, 50, 40];
const cache = new Map();
const MAX_SETS = 48;
let budgetT = 0, budget = 0;
const BUDGET = 3; // frame renders per ~16 ms (keeps cache-fill spikes small)

function mkCanvas(w, h) {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas'); c.width = w; c.height = h; return c;
}
function touch(key, val) {
  cache.delete(key); cache.set(key, val);
  if (cache.size > MAX_SETS) cache.delete(cache.keys().next().value);
}
export function clearPieceCache() { cache.clear(); }

function detailFor(q, devScale) {
  const bySize = devScale >= 1.05 ? 2 : devScale >= 0.5 ? 1 : 0;
  return Math.max(0, Math.min(q, bySize));
}

function getSet(K, v, theme, P, s, d, loopId) {
  const key = `${K}|${v}|${themeKey(theme)}|${s.toFixed(3)}|${d}|${loopId}`;
  let set = cache.get(key);
  if (!set) {
    const loop = LOOPS[loopId];
    const e = EXT[K];
    const w = Math.ceil((e[2] - e[0]) * s) + 2, h = Math.ceil((e[3] - e[1]) * s) + 2;
    set = { K, v, P, s, d, loop, loopId, w, h, frames: new Array(loop.F).fill(null), eyes: new Array(loop.F).fill(null) };
  }
  touch(key, set);
  return set;
}
function renderFrame(set, i) {
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  if (now - budgetT > 16) { budgetT = now; budget = 0; }
  if (budget >= BUDGET) return false;
  budget++;
  const { K, P, s, d, loop, loopId, w, h } = set;
  const e = EXT[K];
  const c = mkCanvas(w, h);
  const x = c.getContext('2d');
  x.setTransform(s, 0, 0, s, (-e[0]) * s + 1, (-e[1]) * s + 1);
  const u = i / loop.F;
  const st = loopId === 'idle' ? { pose: 'idle', variant: set.v } : loopId === 'cheer' ? { pose: 'cheer', t: u * loop.L, variant: set.v } : { pose: 'kneel', t: u * loop.L, variant: set.v };
  const r = makeRig(K, st, u);
  if (loopId === 'cheer') { r.l0y = 0; r.l1y = 0; } // hop is applied at draw time
  paintFigure(x, K, P, r, d);
  set.frames[i] = c;
  set.eyes[i] = eyeSpots(K, r);
  return true;
}
function frameAt(set, i) {
  if (set.frames[i]) return i;
  if (renderFrame(set, i)) return i;
  // fall back to any rendered frame (frame 0 is forced)
  for (let k = 1; k < set.frames.length; k++) {
    const j = (i - k + set.frames.length) % set.frames.length;
    if (set.frames[j]) return j;
  }
  budget = 0; renderFrame(set, i);
  return i;
}

function getBase(K, theme, P, s, d) {
  const key = `B|${K}|${themeKey(theme)}|${s.toFixed(3)}|${d}`;
  let b = cache.get(key);
  if (!b) {
    const e = BASE_EXT;
    const w = Math.ceil((e[2] - e[0]) * s) + 2, h = Math.ceil((e[3] - e[1]) * s) + 2;
    const c = mkCanvas(w, h), x = c.getContext('2d');
    x.setTransform(s, 0, 0, s, -e[0] * s + 1, -e[1] * s + 1);
    paintBase(x, K, P, d, false);
    const c2 = mkCanvas(w, h), x2 = c2.getContext('2d');
    x2.setTransform(s, 0, 0, s, -e[0] * s + 1, -e[1] * s + 1);
    paintShadow(x2, K, 0);
    b = { base: c, shadow: c2, w, h };
  }
  touch(key, b);
  return b;
}

// ------------------------------------------------------------------ public drawing

const tmpSt = {};

/**
 * Live draw of one piece in 100-unit space (origin = square centre).
 * Use for films, previews and any pose; no caching.
 */
export function paintPiece(ctx, kind, theme, st = tmpSt, detail = 2) {
  const K = KIND_OF[kind];
  if (!K) return;
  const P = palette(theme, K, (st.variant || 0) % 3);
  const pose = st.pose || 'idle';
  const t = st.t || 0;
  const r = makeRig(K, st, ((t / LOOPS.idle.L) % 1 + 1) % 1);
  const lift = st.lift || 0;
  ctx.save();
  if (st.alpha != null && st.alpha < 1) ctx.globalAlpha *= Math.max(0, st.alpha);
  const fall = pose === 'fall' ? fallXform(st) : null;
  if (fall) ctx.globalAlpha *= fall.alpha;
  paintShadowScaled(ctx, K, lift, fall);
  if (fall) applyFall(ctx, fall);
  ctx.translate(0, -lift * 12);
  paintBase(ctx, K, P, detail, !!st.selected);
  ctx.translate(0, FEET_Y);
  const f = st.facing == null ? 1 : st.facing;
  if (f !== 1) ctx.scale(Math.sign(f || 1) * Math.max(0.12, Math.abs(f)), 1);
  if (pose === 'cheer') ctx.translate(0, -Math.abs(Math.sin(t * 7)) * 5);
  paintFigure(ctx, K, P, r, detail);
  ctx.restore();
}

function fallXform(st) {
  const k = clamp(st.poseT || 0);
  const a = easeIn(clamp((k - 0.28) / 0.42));
  const dir = st.fallDir || -(Math.sign(st.facing || 1));
  return { a, dir, alpha: 1 - smooth((k - 0.6) / 0.4) };
}
function applyFall(ctx, fall) {
  const px = fall.dir * 30, py = 24;
  ctx.translate(px, py);
  ctx.rotate(fall.dir * fall.a * 1.42);
  ctx.translate(-px, -py + fall.a * 4);
}
function paintShadowScaled(ctx, K, lift, fall) {
  if (fall) { ctx.save(); ctx.globalAlpha *= 1 - fall.a * 0.6; paintShadow(ctx, K, lift); ctx.restore(); }
  else paintShadow(ctx, K, lift);
}

/**
 * Draw a piece at the current origin (square centre). size = square size in CSS px.
 * kind: 1|2|3 or 'att'|'def'|'king'. theme: see themes.js. st: see the header.
 */
export function drawPiece(ctx, kind, size, theme, st = tmpSt) {
  const K = KIND_OF[kind];
  if (!K || !theme) return;
  const k = (size / 100) * PIECE_SCALE;
  const m = ctx.getTransform();
  const s = Math.hypot(m.a, m.b) * k; // device px per unit
  const q = st.quality == null ? 2 : st.quality;
  const d = detailFor(q, s);
  const pose = st.pose || 'idle';
  const t = st.t || 0;
  const loopId = st.live ? null
    : pose === 'idle' ? 'idle'
      : pose === 'cheer' && st.poseT == null ? 'cheer'
        : pose === 'kneel' && (st.poseT == null || st.poseT >= 1) ? 'kneel' : null;
  ctx.save();
  ctx.scale(k, k);
  if (!loopId) {
    paintPiece(ctx, K, theme, st, d);
    ctx.restore();
    return;
  }
  const v = (st.variant || 0) % 2; // two looks per side keep the frame cache small
  const P = palette(theme, K, v);
  const sq = Math.round(s * 1000) / 1000;
  if (st.alpha != null && st.alpha < 1) ctx.globalAlpha *= Math.max(0, st.alpha);
  const lift = st.lift || 0;
  const B = getBase(K, theme, P, sq, d);
  const e = BASE_EXT;
  const inv = 1 / sq;
  // shadow stays on the floor; the plinth and figure rise when lifted
  if (lift > 0.001) { paintShadow(ctx, K, lift); }
  else ctx.drawImage(B.shadow, e[0] - inv, e[1] - inv, B.w * inv, B.h * inv);
  ctx.translate(0, -lift * 12);
  ctx.drawImage(B.base, e[0] - inv, e[1] - inv, B.w * inv, B.h * inv);
  if (st.selected) { const { cy, rx, ry } = baseDims(K); ellipse(ctx, 0, cy, rx + 1.5, ry + 1.2); ctx.lineWidth = 2.2; ctx.strokeStyle = rgba(P.accent, 0.9); ctx.stroke(); }
  // figure
  const set = getSet(K, v, theme, P, sq, d, loopId);
  const L = set.loop;
  const ph = ((t / L.L) % 1 + 1) % 1;
  const fpos = ph * L.F;
  let i0 = Math.floor(fpos) % L.F;
  const fr = fpos - Math.floor(fpos);
  i0 = frameAt(set, i0);
  ctx.translate(0, FEET_Y);
  // draw-time life: breathing and bob (idle), hop (cheer)
  let bob = 0, br = 0;
  if (loopId === 'idle') { const w = t * TAU / 3.1; bob = Math.sin(w) * 0.45; br = Math.sin(w) * 0.012; }
  else if (loopId === 'cheer') bob = -Math.abs(Math.sin(t * 7)) * 5;
  else { const w = t * TAU / 3.6; br = Math.sin(w) * 0.01; }
  const f = st.facing == null ? 1 : st.facing;
  ctx.scale(Math.sign(f || 1) * Math.max(0.12, Math.abs(f)), 1 + br);
  ctx.translate(0, bob);
  const ex = EXT[K];
  const dx = ex[0] - inv, dy = ex[1] - inv, dw = set.w * inv, dh = set.h * inv;
  ctx.drawImage(set.frames[i0], dx, dy, dw, dh);
  if (L.fade && q > 0 && fr > 0.02) {
    const i1 = (i0 + 1) % L.F;
    if (set.frames[i1] || renderFrame(set, i1)) {
      ctx.globalAlpha *= fr;
      ctx.drawImage(set.frames[i1], dx, dy, dw, dh);
      ctx.globalAlpha /= fr;
    }
  }
  // blink overlay (eyelids) on cached frames
  const blink = st.blink != null ? st.blink : blinkAt(t, v + (K === 'king' ? 7 : K === 'def' ? 3 : 0));
  if (blink && loopId !== 'kneel' && d >= 1) {
    const es = set.eyes[i0];
    if (es) {
      ctx.fillStyle = shade(P.skin, -0.12);
      ctx.strokeStyle = INK; ctx.lineWidth = 0.8;
      for (let j = 0; j < 6; j += 3) {
        ellipse(ctx, es[j], es[j + 1], es[j + 2] * (K === 'king' ? KING_SCALE : 1) + 0.2, 2.6 * (K === 'king' ? KING_SCALE : 1)); ctx.fill();
        ctx.beginPath(); ctx.moveTo(es[j] - es[j + 2], es[j + 1] + 0.6); ctx.quadraticCurveTo(es[j], es[j + 1] + 1.6, es[j] + es[j + 2], es[j + 1] + 0.6); ctx.stroke();
      }
    }
  }
  ctx.restore();
}

function blinkAt(t, seed) {
  const period = 3.7 + (seed % 3) * 0.6;
  const p = ((t + seed * 1.13) % period + period) % period;
  return p < 0.13;
}
