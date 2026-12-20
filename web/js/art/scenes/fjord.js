// Scene: a Scandinavian fjord. Sheer cliffs plunge into still, dark water that
// mirrors them; spruce, pine and birch cling to the slopes; a thin ribbon of a
// waterfall falls the whole height of the western wall; snow-capped mountains
// close the fjord far away. On the near shore stand a turf-roofed boathouse and
// a wooden jetty with a small boat. Animated: shimmering water, drifting mist,
// the waterfall, the boat bobbing, sea eagles circling.
import { TAU, rng, clamp, lerp, mix, rgba, ellipse, vgrad, glow } from '../kit.js';
import {
  hash, fbm, moodOf, tone, dprOf, paintSky, sunPos, cloud, streak, cloudDeck, godRays, profile, mountains,
  hazeBand, dabs, grass, conifer, birch, drawPuff, plume, rain, flakes, embers, flash, bolt, flashOverlay,
  birds, finish, burningHorizon, auroraShimmer,
} from './_kitB.js';

// ------------------------------------------------------------------ layout

function layout(w, h) {
  const S = Math.min(w, h);
  const portrait = h > w * 1.1;
  const hz = h * (portrait ? 0.4 : 0.5);
  const gy = h * 0.88;
  const shore = gy - S * 0.035; // waterline at the near beach
  const wide = Math.max(w, S * 1.0);
  // cliff layers: k = 0 far .. 2 near; x positions measured from each side
  const edge = (k) => Math.max(w * [0.36, 0.25, 0.13][k], S * [0.42, 0.3, 0.16][k]);
  const wfx = edge(1) * 0.55; // waterfall on the middle left wall
  const bhX = w - Math.max(w * 0.13, S * 0.2), bhY = lerp(hz, shore, 0.52);
  return { S, portrait, hz, gy, shore, wide, edge, wfx, bhX, bhY };
}

// ------------------------------------------------------------------ cliffs

/** Build the outline of a cliff wall on side sg (-1 left, +1 right). */
function cliffPoly(w, L, k, sg, r) {
  const { S, hz } = L;
  const ex = L.edge(k);
  const outerTop = [hz - S * 0.3, hz - S * 0.48, -S * 0.02][k];
  const edgeTop = [hz - S * 0.12, hz - S * 0.26, hz - S * 0.3][k];
  const water = [hz + S * 0.008, hz + S * 0.03, hz + S * 0.075][k];
  const X = (x) => (sg < 0 ? x : w - x);
  const pts = [];
  pts.push([X(-S * 0.05), water]);
  pts.push([X(-S * 0.05), outerTop]);
  // ridge sloping towards the fjord
  const n = 18;
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    const x = lerp(0, ex - S * 0.02, t);
    const y = lerp(outerTop, edgeTop, Math.pow(t, 1.6)) + fbm(t * 4 + k * 7 + sg, 13 + k, 3) * S * 0.03;
    pts.push([X(x), y]);
  }
  // the steep face down to the water, with a couple of bulges
  const m = 14;
  for (let i = 1; i <= m; i++) {
    const t = i / m;
    const x = ex - S * 0.02 + Math.sin(t * Math.PI) * S * 0.02 + fbm(t * 5 + k * 3 + sg * 2, 27 + k, 3) * S * 0.025 + t * t * S * 0.05;
    pts.push([X(x), lerp(edgeTop, water, t)]);
  }
  return { pts, water, edgeTop, outerTop, ex, X };
}

function polyPath(ctx, pts) {
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
}

function paintCliff(ctx, w, h, M, L, k, sg, r, lx) {
  const { S } = L;
  const d = [0.6, 0.36, 0.08][k];
  const C = cliffPoly(w, L, k, sg, r);
  const { pts, water, edgeTop, outerTop, ex, X } = C;
  ctx.save();
  polyPath(ctx, pts);
  ctx.fillStyle = vgrad(ctx, outerTop, water, [[0, tone(M, '#5d5a56', d)], [0.5, tone(M, '#4a4844', d)], [1, tone(M, '#2c2b2a', d)]]);
  ctx.fill();
  ctx.clip();
  // lit / shaded halves of the face
  const faceX = X(ex);
  const lit = (sg < 0) === (lx > 0); // the left wall faces right: lit when light comes from the right
  const g = ctx.createLinearGradient(X(ex - S * 0.25), 0, faceX, 0);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, lit ? rgba(M.light, 0.18) : rgba(M.shadow, 0.35));
  ctx.fillStyle = g; ctx.fillRect(0, outerTop - 10, w, water - outerTop + 20);
  // vertical striations and joints (granite / gneiss)
  const span = Math.abs(faceX - X(0));
  const cols = [tone(M, '#22211f', d), tone(M, '#7a766e', d), tone(M, '#3a3835', d), tone(M, '#8c887e', d)];
  // broad colour patches: warm rock, cool rock, rust stains
  const area = span * (water - outerTop) / (S * S);
  for (let i = 0; i < area * 90; i++) {
    const x = X(r() * (ex + S * 0.04)), y = lerp(outerTop, water, r());
    const c = ['#7a7266', '#4a4e56', '#6a5a4a', '#8a8478', '#3a3a3a'][(r() * 5) | 0];
    drawPuff(ctx, tone(M, c, d), x, y, S * (0.02 + r() * 0.05), S * (0.03 + r() * 0.07), 0.35, 0.5);
  }
  // fine vertical cracks
  dabs(ctx, r, Math.round(area * (k === 2 ? 900 : 600)), () => [X(r() * (ex + S * 0.04)), lerp(outerTop, water, r())],
    cols, (water - edgeTop) * 0.035, Math.max(0.6, S * 0.0012 * (1.4 - d)), Math.PI / 2, 0.15, 0.35);
  // green cloak of birch scrub and moss on the gentler upper slope
  for (let i = 0; i < area * 70; i++) {
    const u = Math.pow(r(), 0.7), x = X(u * ex * 0.85);
    const ridgeY = lerp(outerTop, edgeTop, Math.pow(u, 1.6));
    const y = ridgeY + r() * (water - ridgeY) * (0.35 - u * 0.25);
    const c = ['#3e5a2c', '#5a7434', '#2c4426', '#6e8440'][(r() * 4) | 0];
    drawPuff(ctx, tone(M, c, d), x, y, S * (0.01 + r() * 0.03), S * (0.006 + r() * 0.012), 0.7, 0.55);
  }
  // horizontal ledges
  ctx.strokeStyle = rgba(tone(M, '#151413', d), 0.5); ctx.lineCap = 'round';
  for (let i = 0; i < 26; i++) {
    const y = lerp(edgeTop, water, r()), x = X(ex * (0.4 + r() * 0.6)), len = S * (0.02 + r() * 0.06);
    ctx.lineWidth = Math.max(0.8, S * 0.002);
    ctx.beginPath(); ctx.moveTo(x - len / 2, y); ctx.quadraticCurveTo(x, y + len * 0.08, x + len / 2, y + len * 0.04); ctx.stroke();
  }
  // wet streaks and lichen
  for (let i = 0; i < 18; i++) {
    const x = X(ex * (0.5 + r() * 0.5)), y = lerp(edgeTop, water, r() * 0.7);
    drawPuff(ctx, i % 3 ? '#0c0c0c' : tone(M, '#7c8a5a', d), x, y + S * 0.04, S * 0.006, S * 0.06, 0.25, 0.5);
  }
  // dark base where the rock meets the water
  ctx.fillStyle = vgrad(ctx, water - S * 0.05, water, [[0, 'rgba(0,0,0,0)'], [1, rgba(tone(M, '#101010', d), 0.6)]]);
  ctx.fillRect(0, water - S * 0.05, w, S * 0.05);
  ctx.restore();
  // forest along the ridge and on the upper slope
  const trees = [];
  const ridgeN = pts.length - 15;
  const scale = [0.018, 0.03, 0.06][k] * S;
  for (let i = 2; i < ridgeN; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
    const cnt = Math.max(1, Math.round(Math.abs(x1 - x0) / (scale * 0.18)));
    for (let j = 0; j < cnt; j++) {
      const t = r(), x = lerp(x0, x1, t), y = lerp(y0, y1, t);
      trees.push([x, y + scale * (0.15 + r() * 1.6), scale * (0.5 + r() * 0.7)]);
    }
  }
  // trees on ledges of the face
  for (let i = 0; i < [6, 8, 6][k]; i++) {
    const t = 0.1 + r() * 0.5, x = X(ex * (0.75 + r() * 0.25)), y = lerp(edgeTop, water, t);
    trees.push([x, y, scale * (0.4 + r() * 0.4)]);
  }
  trees.sort((a, b) => a[1] - b[1]);
  for (const [x, y, s] of trees) {
    if (r() < 0.18 && k > 0) birch(ctx, x, y, s * 0.9, M, d, r, { lx });
    else conifer(ctx, x, y, s, M, d, r, { lx, snow: M.id === 'storm' && k < 2 });
  }
  return C;
}

/** Mirror a painted cliff polygon about its waterline. */
function reflectPoly(ctx, w, C, a) {
  const { pts, water } = C;
  let top = water;
  for (const p of pts) top = Math.min(top, p[1]);
  const hh = water - top;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(pts[0][0], 2 * water - pts[0][1]);
  for (const p of pts) ctx.lineTo(p[0], 2 * water - p[1]);
  ctx.closePath();
  ctx.clip();
  mirror(ctx, w, water, hh + 30, a);
  ctx.restore();
}

/** Flip the painted band [y0-hh, y0] below y0, sliced with a slight ripple. */
let snap = null;
function mirror(ctx, w, y0, hh, a) {
  const dpr = dprOf(ctx), src = ctx.canvas;
  const sy0 = Math.max(0, Math.floor((y0 - hh) * dpr)), sh = Math.round(y0 * dpr) - sy0;
  if (sh <= 1) return;
  // snapshot the band once (reading the canvas being drawn on is slow)
  if (!snap) snap = document.createElement('canvas');
  if (snap.width !== src.width || snap.height < sh) { snap.width = src.width; snap.height = sh; }
  const sx = snap.getContext('2d');
  sx.setTransform(1, 0, 0, 1, 0, 0);
  sx.clearRect(0, 0, snap.width, sh);
  sx.drawImage(src, 0, sy0, src.width, sh, 0, 0, src.width, sh);
  ctx.save();
  ctx.globalAlpha = a;
  ctx.translate(0, y0 * 2); ctx.scale(1, -1);
  const slices = Math.max(8, Math.round(hh / 7));
  const step = sh / slices;
  for (let i = 0; i < slices; i++) {
    const sy = i * step;
    const dist = 1 - sy / sh; // 1 far .. 0 at the waterline
    const off = Math.sin(i * 1.9) * dist * 3 * dpr;
    ctx.drawImage(snap, Math.max(0, off), sy, src.width - Math.abs(off), step + 1, Math.max(0, -off) / dpr, (sy0 + sy) / dpr, (src.width - Math.abs(off)) / dpr, step / dpr + 0.6);
  }
  ctx.restore();
}

// ------------------------------------------------------------------ static layer

function drawBack(ctx, w, h, o = {}) {
  const M = moodOf(o), r = rng((o.seed || 1) * 6271 + 3);
  const L = layout(w, h), { S, hz, gy, shore } = L;
  const sp = sunPos(w, h, M, hz);
  const lx = sp ? (sp.x > w / 2 ? 1 : -1) : 1;

  paintSky(ctx, w, h, M, hz, r);
  sky(ctx, w, h, M, L, r, sp);

  // far mountains closing the fjord
  const pk = [
    { x: w * 0.5 - S * 0.25, y: hz - S * 0.17, wl: S * 0.2, wr: S * 0.14, sharp: 1.1 },
    { x: w * 0.5 + S * 0.02, y: hz - S * 0.24, wl: S * 0.16, wr: S * 0.2, sharp: 1.05 },
    { x: w * 0.5 + S * 0.3, y: hz - S * 0.16, wl: S * 0.16, wr: S * 0.2, sharp: 1.15 },
    { x: w * 0.5 - S * 0.5, y: hz - S * 0.12, wl: S * 0.2, wr: S * 0.2 },
    { x: w * 0.5 + S * 0.55, y: hz - S * 0.13, wl: S * 0.2, wr: S * 0.2 },
  ];
  mountains(ctx, M, profile(pk, hz + 2, S * 0.03, 5 + r() * 9, S * 0.22), 0, w, hz + 1, {
    r, rock: '#5e6878', rock2: '#7a8696', snow: '#f4f7fb', snowLine: hz - S * 0.13, snowJag: S * 0.04, depth: 0.7, lightX: lx, detail: 0.6,
  });
  hazeBand(ctx, w, hz - S * 0.08, hz + 1, M.haze, 0.45);
  if (M.burning) burningHorizon(ctx, w, hz, S, r);

  // water body and the mirrored sky + far range
  ctx.fillStyle = vgrad(ctx, hz, h, [[0, tone(M, M.water[0])], [1, tone(M, M.water[1])]]);
  ctx.fillRect(0, hz, w, h - hz);
  mirror(ctx, w, hz, Math.min(hz, h - hz), 0.75);
  waterTint(ctx, w, h, M, L, hz, r);

  // cliff walls, far to near, each mirrored in the water
  for (let k = 0; k < 3; k++) {
    for (const sg of [-1, 1]) {
      if (k === 2 && sg > 0) continue; // the near right side is the shore with the boathouse
      const C = paintCliff(ctx, w, h, M, L, k, sg, r, lx);
      reflectPoly(ctx, w, C, 0.62);
      // darken + soften the reflection
      ctx.save();
      ctx.beginPath(); ctx.moveTo(C.pts[0][0], C.water);
      for (const p of C.pts) ctx.lineTo(p[0], 2 * C.water - p[1]);
      ctx.closePath(); ctx.clip();
      ctx.fillStyle = rgba(tone(M, M.water[1]), 0.35); ctx.fillRect(0, C.water, w, h - C.water);
      ctx.restore();
    }
    if (k === 1) {
      // mist lying on the water between the walls
      for (let i = 0; i < 10; i++) drawPuff(ctx, M.haze, r() * w, hz + S * (0.01 + r() * 0.04), S * (0.15 + r() * 0.25), S * (0.012 + r() * 0.015), 0.35);
    }
  }
  // the waterfall ribbon on the middle left wall
  waterfallStatic(ctx, M, L, r);
  rightShore(ctx, w, h, M, L, r, lx);
  ripples(ctx, w, h, M, L, r);
  foreground(ctx, w, h, M, L, r, lx);
  finish(ctx, w, h, M, 0, sp);
}

function sky(ctx, w, h, M, L, r, sp) {
  const { S, hz } = L;
  if (M.id === 'storm' || M.id === 'ragnarok') { cloudDeck(ctx, w, -S * 0.05, hz * 0.6, M, r, 1); cloudDeck(ctx, w, hz * 0.35, hz * 0.9, M, r, 0.6); }
  else if (M.id === 'boss') cloudDeck(ctx, w, -S * 0.05, hz * 0.45, M, r, 0.85);
  const lxs = sp ? clamp((sp.x - w / 2) / (w / 2), -1, 1) : 0.3;
  const a = M.id === 'night' ? 0.4 : M.id === 'storm' ? 0.85 : 1;
  cloud(ctx, r, w * 0.5, hz * 0.62, S * 0.7, S * 0.16, M, { lx: lxs, a, depth: 0.25 });
  cloud(ctx, r, w * 0.08, hz * 0.3, S * 0.45, S * 0.14, M, { lx: lxs, a, depth: 0.1 });
  cloud(ctx, r, w * 0.92, hz * 0.25, S * 0.5, S * 0.15, M, { lx: lxs, a, depth: 0.1 });
  for (let i = 0; i < 7; i++) streak(ctx, r() * w, hz * (0.2 + r() * 0.7), S * (0.3 + r() * 0.5), S * (0.025 + r() * 0.04), i % 2 ? M.cloud.lit : M.cloud.mid, 0.2 * a);
  if (sp && (M.id === 'day' || M.id === 'dusk')) godRays(ctx, sp.x, sp.y, S * 1.2, M.sun.glow, M.id === 'dusk' ? 0.07 : 0.045, r, 22, 1.4, Math.PI / 2 + (sp.x > w / 2 ? 0.3 : -0.3));
}

function waterTint(ctx, w, h, M, L, y0, r) {
  const { S } = L;
  ctx.fillStyle = vgrad(ctx, y0, h, [[0, rgba(tone(M, M.water[0]), 0.25)], [0.4, rgba(tone(M, M.water[1]), 0.35)], [1, rgba(tone(M, M.water[1]), 0.7)]]);
  ctx.fillRect(0, y0, w, h - y0);
  // bright line at the far waterline
  ctx.fillStyle = rgba(M.light, 0.18); ctx.fillRect(0, y0, w, Math.max(1, S * 0.0015));
}

function ripples(ctx, w, h, M, L, r) {
  const { S, hz, shore } = L;
  ctx.save();
  ctx.lineCap = 'round';
  const lite = rgba(M.id === 'night' ? '#9fb8e0' : M.light, M.id === 'night' ? 0.15 : 0.22), dark = rgba(tone(M, '#0a1218'), 0.25);
  for (let pass = 0; pass < 2; pass++) {
    ctx.strokeStyle = pass ? lite : dark;
    ctx.beginPath();
    for (let i = 0; i < 260; i++) {
      const t = Math.pow(r(), 1.2), y = lerp(hz + 2, shore, t), len = S * (0.006 + t * 0.05) * (0.3 + r());
      const x = r() * w;
      ctx.moveTo(x - len / 2, y); ctx.lineTo(x + len / 2, y);
    }
    ctx.lineWidth = Math.max(0.6, S * 0.0012);
    ctx.stroke();
  }
  ctx.restore();
}

function waterfallStatic(ctx, M, L, r) {
  const { S, hz } = L;
  const x = L.wfx, top = hz - S * 0.36, bot = hz + S * 0.03;
  ctx.save();
  ctx.strokeStyle = rgba(tone(M, '#e8f0f4', 0.3), 0.55); ctx.lineCap = 'round';
  ctx.lineWidth = S * 0.006;
  ctx.beginPath(); ctx.moveTo(x, top);
  for (let i = 1; i <= 12; i++) { const t = i / 12; ctx.lineTo(x + Math.sin(t * 5) * S * 0.004 + t * S * 0.012, lerp(top, bot, t)); }
  ctx.stroke();
  // notch in the rim where the stream leaves
  ctx.fillStyle = rgba(tone(M, '#ffffff', 0.3), 0.4); ellipse(ctx, x, top, S * 0.008, S * 0.004); ctx.fill();
  ctx.restore();
}

// ------------------------------------------------------------------ boathouse shore

function rightShore(ctx, w, h, M, L, r, lx) {
  const { S, hz, shore, bhX, bhY } = L;
  // a lower forested headland on the right, coming down to a grassy shore
  const x0 = w - Math.max(w * 0.3, S * 0.42);
  const top = hz - S * 0.2;
  const fn = (x) => {
    const u = clamp((x - x0) / (w - x0));
    return lerp(bhY + S * 0.02, top, Math.pow(u, 0.7)) + fbm(x / S * 6, 81, 3) * S * 0.012;
  };
  ctx.save();
  ctx.beginPath(); ctx.moveTo(x0 - S * 0.05, bhY + S * 0.035);
  for (let x = x0 - S * 0.05; x <= w + 5; x += S * 0.01) ctx.lineTo(x, fn(x));
  ctx.lineTo(w + 5, bhY + S * 0.035); ctx.closePath();
  ctx.fillStyle = vgrad(ctx, top, bhY, [[0, tone(M, '#2d4230', 0.15)], [1, tone(M, '#3f5a32', 0.1)]]);
  ctx.fill();
  ctx.restore();
  // reflection of the headland
  const C = { pts: [], water: bhY + S * 0.035 };
  C.pts.push([x0 - S * 0.05, C.water]);
  for (let x = x0 - S * 0.05; x <= w + 5; x += S * 0.02) C.pts.push([x, fn(x) - S * 0.04]);
  C.pts.push([w + 5, C.water]);
  // forest on the headland
  const trees = [];
  for (let i = 0; i < 120; i++) {
    const x = lerp(x0, w + S * 0.02, Math.pow(r(), 0.8)), y = fn(x) + r() * (bhY - fn(x)) * 0.8;
    if (Math.abs(x - bhX) < S * 0.12 && y > bhY - S * 0.1) continue;
    trees.push([x, y + S * 0.01, S * (0.035 + r() * 0.04) * (0.6 + (y - top) / (bhY - top) * 0.6)]);
  }
  trees.sort((a, b) => a[1] - b[1]);
  for (const [x, y, s] of trees) { if (r() < 0.3) birch(ctx, x, y, s, M, 0.05, r, { lx }); else conifer(ctx, x, y, s, M, 0.05, r, { lx }); }
  reflectPoly(ctx, w, C, 0.55);
  // grassy bank
  grass(ctx, r, x0, w, () => bhY + S * 0.03, S * 0.02, [tone(M, '#6a8a3a', 0.05), tone(M, '#93a654', 0.05), tone(M, '#3e5424', 0.05)], 0.8);
  boathouse(ctx, M, L, r);
  jetty(ctx, M, L, r);
}

function boathouse(ctx, M, L, r) {
  const { S, bhX: x, bhY: y } = L;
  const s = S * 0.15;
  const d = 0.05;
  ctx.save();
  // stone footing
  ctx.fillStyle = tone(M, '#4a4a48', d);
  ctx.fillRect(x - s * 0.5, y - s * 0.06, s * 1.1, s * 0.09);
  for (let i = 0; i < 14; i++) { ctx.fillStyle = tone(M, i % 2 ? '#6a6a66' : '#3a3a38', d); ellipse(ctx, x - s * 0.48 + i * s * 0.08, y - s * 0.02 + (i % 2) * s * 0.02, s * 0.045, s * 0.025); ctx.fill(); }
  // side wall: horizontal logs
  const wl = x - s * 0.1, wr = x + s * 0.6, wt = y - s * 0.38;
  ctx.fillStyle = tone(M, '#5a3e26', d); ctx.fillRect(wl, wt, wr - wl, y - s * 0.05 - wt);
  ctx.strokeStyle = rgba(tone(M, '#24170c', d), 0.8); ctx.lineWidth = Math.max(0.6, s * 0.01);
  ctx.beginPath(); for (let yy = wt + s * 0.04; yy < y - s * 0.05; yy += s * 0.045) { ctx.moveTo(wl, yy); ctx.lineTo(wr, yy); } ctx.stroke();
  // gable end facing the water (left)
  const gx0 = x - s * 0.5, gx1 = wl + s * 0.02, ridge = wt - s * 0.34;
  ctx.beginPath(); ctx.moveTo(gx0, y - s * 0.05); ctx.lineTo(gx0, wt); ctx.lineTo((gx0 + gx1) / 2, ridge); ctx.lineTo(gx1, wt); ctx.lineTo(gx1, y - s * 0.05); ctx.closePath();
  ctx.fillStyle = tone(M, '#6a4a2e', d); ctx.fill();
  ctx.save(); ctx.clip();
  ctx.strokeStyle = rgba(tone(M, '#2a1a0e', d), 0.85);
  ctx.beginPath(); for (let xx = gx0; xx < gx1; xx += s * 0.04) { ctx.moveTo(xx, ridge); ctx.lineTo(xx, y); } ctx.stroke();
  ctx.fillStyle = rgba(M.light, lx(M) > 0 ? 0 : 0.12); ctx.fillRect(gx0, ridge, gx1 - gx0, y - ridge);
  ctx.restore();
  // open boat door, dark inside with the prow of a boat
  const dx = (gx0 + gx1) / 2;
  ctx.fillStyle = tone(M, '#0e0906', d);
  ctx.beginPath(); ctx.moveTo(dx - s * 0.14, y - s * 0.05); ctx.lineTo(dx - s * 0.14, wt + s * 0.02); ctx.lineTo(dx, wt - s * 0.1); ctx.lineTo(dx + s * 0.14, wt + s * 0.02); ctx.lineTo(dx + s * 0.14, y - s * 0.05); ctx.closePath(); ctx.fill();
  ctx.fillStyle = tone(M, '#4a3020', d);
  ctx.beginPath(); ctx.moveTo(dx - s * 0.08, y - s * 0.06); ctx.quadraticCurveTo(dx - s * 0.1, y - s * 0.2, dx - s * 0.02, y - s * 0.28); ctx.lineTo(dx + s * 0.02, y - s * 0.26); ctx.quadraticCurveTo(dx - s * 0.04, y - s * 0.18, dx + s * 0.08, y - s * 0.06); ctx.closePath(); ctx.fill();
  // roof: steep, birch bark and turf, sweeping over the side
  ctx.beginPath();
  ctx.moveTo(gx0 - s * 0.06, wt + s * 0.03); ctx.lineTo((gx0 + gx1) / 2, ridge - s * 0.04); ctx.lineTo((gx0 + gx1) / 2 + (wr - wl) + s * 0.04, ridge - s * 0.04); ctx.lineTo(wr + s * 0.06, wt + s * 0.03); ctx.closePath();
  ctx.fillStyle = vgrad(ctx, ridge, wt, [[0, tone(M, '#7e9a46', d)], [1, tone(M, '#4c6628', d)]]);
  ctx.fill();
  dabs(ctx, r, 160, () => [lerp(gx0, wr, r()), lerp(ridge, wt, r())], [tone(M, '#a8b860', d), tone(M, '#5f7a30', d), tone(M, '#d0c070', d)], s * 0.03, Math.max(0.7, s * 0.012), -Math.PI / 2, 1.2, 0.9);
  // carved barge boards with dragon-head finials
  ctx.strokeStyle = tone(M, '#2a1a0c', d); ctx.lineWidth = s * 0.035; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(gx0 - s * 0.06, wt + s * 0.04); ctx.lineTo((gx0 + gx1) / 2, ridge - s * 0.05); ctx.lineTo(gx1 + s * 0.06, wt + s * 0.04); ctx.stroke();
  ctx.lineWidth = s * 0.02;
  ctx.beginPath(); ctx.moveTo((gx0 + gx1) / 2, ridge - s * 0.05); ctx.quadraticCurveTo((gx0 + gx1) / 2 - s * 0.06, ridge - s * 0.16, (gx0 + gx1) / 2 - s * 0.12, ridge - s * 0.13); ctx.stroke();
  // lantern at night
  if (M.fire > 1) { ctx.fillStyle = '#ffc060'; ctx.fillRect(gx0 - s * 0.02, wt + s * 0.04, s * 0.03, s * 0.04); glow(ctx, gx0, wt + s * 0.06, s * 0.5, '#ff9a30', 0.35); }
  ctx.restore();
}
const lx = (M) => (M.sun && M.sun.x > 0.5 ? 1 : -1);

function jettyGeom(L) {
  const { S, bhX, bhY } = L;
  const s = S * 0.15;
  const y = bhY + S * 0.02;
  return { x0: bhX - s * 0.55, x1: bhX - s * 0.55 - S * 0.2, y, s };
}

function jetty(ctx, M, L, r) {
  const { S } = L;
  const { x0, x1, y, s } = jettyGeom(L);
  const d = 0.04;
  // posts with reflections
  for (let i = 0; i <= 5; i++) {
    const x = lerp(x0, x1, i / 5);
    ctx.fillStyle = tone(M, '#2a1e14', d); ctx.fillRect(x - S * 0.002, y - S * 0.004, S * 0.004, S * 0.02);
    ctx.fillStyle = rgba(tone(M, '#2a1e14', d), 0.4); ctx.fillRect(x - S * 0.002, y + S * 0.016, S * 0.004, S * 0.02);
  }
  // deck planks
  ctx.fillStyle = tone(M, '#6a5038', d);
  ctx.beginPath(); ctx.moveTo(x0, y - S * 0.008); ctx.lineTo(x1, y - S * 0.006); ctx.lineTo(x1, y); ctx.lineTo(x0, y + S * 0.002); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = rgba(tone(M, '#2a1e14', d), 0.7); ctx.lineWidth = Math.max(0.6, S * 0.0008);
  ctx.beginPath(); for (let i = 0; i < 30; i++) { const x = lerp(x0, x1, i / 30); ctx.moveTo(x, y - S * 0.008); ctx.lineTo(x, y + S * 0.001); } ctx.stroke();
  ctx.fillStyle = rgba(M.light, 0.25); ctx.fillRect(x1, y - S * 0.008, x0 - x1, Math.max(0.8, S * 0.0012));
  // a coil of rope, a barrel
  ctx.fillStyle = tone(M, '#5a4430', d); ellipse(ctx, x0 - S * 0.03, y - S * 0.012, S * 0.008, S * 0.006); ctx.fill();
  ctx.fillStyle = tone(M, '#8a6a44', d); ctx.fillRect(x0 - S * 0.06, y - S * 0.022, S * 0.01, S * 0.015);
}

// ------------------------------------------------------------------ foreground

function foreground(ctx, w, h, M, L, r, lx) {
  const { S, shore, gy } = L;
  // pebble beach
  const bfn = (x) => shore + fbm(x / S * 3, 91, 3) * S * 0.01;
  ctx.save();
  ctx.beginPath(); ctx.moveTo(0, bfn(0));
  for (let x = 0; x <= w; x += S * 0.02) ctx.lineTo(x, bfn(x));
  ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath();
  ctx.fillStyle = vgrad(ctx, shore, h, [[0, tone(M, '#6e6658', 0)], [0.25, tone(M, '#544c40', 0)], [1, tone(M, '#2c2822', 0)]]);
  ctx.fill();
  ctx.clip();
  // wet dark band at the water's edge
  ctx.fillStyle = vgrad(ctx, shore - S * 0.005, shore + S * 0.02, [[0, rgba(tone(M, '#1a1a1a', 0), 0.6)], [1, 'rgba(0,0,0,0)']]);
  ctx.fillRect(0, shore - S * 0.01, w, S * 0.03);
  // pebbles
  const n = Math.round(w * (h - shore) / (S * S) * 5000);
  const cols = ['#8a8274', '#6a6458', '#a09888', '#4e4a42', '#7a6a58', '#b0a898'].map((c) => tone(M, c, 0));
  for (let i = 0; i < n; i++) {
    const y = lerp(shore, h, Math.pow(r(), 0.9)), k = (y - shore) / (h - shore), x = r() * w;
    const s = S * (0.002 + Math.pow(r(), 2) * 0.008) * (0.4 + k * 1.4);
    ctx.globalAlpha = 0.45 + r() * 0.45;
    ctx.fillStyle = cols[(r() * cols.length) | 0];
    ellipse(ctx, x, y, s, s * 0.6); ctx.fill();
    ctx.globalAlpha = 1;
    if (s > 4 && r() < 0.5) { ctx.fillStyle = rgba(M.light, 0.1); ellipse(ctx, x - s * 0.2, y - s * 0.25, s * 0.5, s * 0.2); ctx.fill(); }
  }
  // soft value variation over the beach
  for (let i = 0; i < 30; i++) drawPuff(ctx, i % 2 ? '#000000' : tone(M, '#8a8070', 0), r() * w, lerp(shore, h, r()), S * (0.08 + r() * 0.15), S * (0.02 + r() * 0.03), 0.18, 0.4);
  // seaweed wrack line
  dabs(ctx, r, Math.round(w / 3), () => [r() * w, shore + S * (0.006 + r() * 0.01)], [tone(M, '#3a3a1c', 0), tone(M, '#5a4a20', 0)], S * 0.008, Math.max(0.8, S * 0.002), 0, 1.5, 0.8);
  ctx.restore();
  // grass and boulders at the edges, birches framing the sides
  const side = (x0, x1) => grass(ctx, r, x0, x1, () => gy + S * 0.05 + r() * (h - gy), S * 0.04, [tone(M, '#6a8a3a', 0), tone(M, '#9aa850', 0), tone(M, '#3c5420', 0)], 1.2);
  side(0, Math.max(w * 0.12, S * 0.15));
  side(w - Math.max(w * 0.12, S * 0.15), w);
  boulder(ctx, -S * 0.02, h - S * 0.01, S * 0.13, M, r);
  boulder(ctx, w + S * 0.03, h + S * 0.01, S * 0.15, M, r);
  boulder(ctx, w * 0.2, h + S * 0.02, S * 0.05, M, r);
  conifer(ctx, S * 0.02, h + S * 0.02, S * 0.95, M, 0, r, { lx, wide: 0.42 });
  birch(ctx, S * 0.13, h - S * 0.01, S * 0.36, M, 0, r, { lx, bend: 0.06 });
  birch(ctx, w - S * 0.12, h - S * 0.005, S * 0.3, M, 0, r, { lx, bend: -0.05 });
  conifer(ctx, w - S * 0.03, h + S * 0.02, S * 0.75, M, 0, r, { lx, wide: 0.4 });
}

function boulder(ctx, x, y, s, M, r) {
  ctx.beginPath();
  ctx.moveTo(x - s, y);
  ctx.bezierCurveTo(x - s, y - s * 0.7, x - s * 0.3, y - s * 0.9, x + s * 0.2, y - s * 0.8);
  ctx.bezierCurveTo(x + s * 0.8, y - s * 0.7, x + s, y - s * 0.3, x + s, y);
  ctx.closePath();
  ctx.fillStyle = vgrad(ctx, y - s, y, [[0, tone(M, '#7a766c')], [1, tone(M, '#2c2a26')]]);
  ctx.fill();
  ctx.save(); ctx.clip();
  for (let i = 0; i < 10; i++) drawPuff(ctx, tone(M, i % 2 ? '#8a9a5a' : '#b0aa80'), x + (r() - 0.5) * s * 1.6, y - s * (0.4 + r() * 0.5), s * (0.1 + r() * 0.2), s * (0.05 + r() * 0.08), 0.5);
  dabs(ctx, r, 80, () => [x + (r() - 0.5) * s * 2, y - r() * s], [tone(M, '#4a4640'), tone(M, '#9a9488')], Math.min(s * 0.06, 6), Math.max(0.7, Math.min(2, s * 0.01)), 0.3, 1, 0.5);
  ctx.restore();
}

// ------------------------------------------------------------------ animated layer

function drawAnim(ctx, w, h, t, o = {}) {
  const M = moodOf(o), L = layout(w, h), { S, hz, shore } = L;
  if (M.aurora) auroraShimmer(ctx, w, hz, t, 0.9);
  if (M.lightning) {
    const f = flash(t, o.seed || 1, M.id === 'storm' ? 6 : 9);
    if (f.a > 0) bolt(ctx, w * (0.25 + 0.5 * hash(f.k)), 0, hz * (0.8 + 0.2 * hash(f.k + 1)), f.k, f.a, M.lightning === 'violet' ? '#e0b0ff' : M.lightning === 'fire' ? '#ffd090' : '#eef4ff', S);
  }
  // water glints drifting sideways
  ctx.save();
  const sp = sunPos(w, h, M, hz);
  ctx.strokeStyle = rgba(M.id === 'night' ? '#cfe0ff' : M.light, M.id === 'night' ? 0.3 : 0.35);
  ctx.lineWidth = Math.max(0.8, S * 0.0016); ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i < 90; i++) {
    const tt = Math.pow(hash(i * 1.3), 1.3), y = lerp(hz + 3, shore - 2, tt);
    const len = S * (0.008 + tt * 0.04);
    const ph = Math.sin(t * (0.8 + hash(i) * 1.5) + i);
    if (ph < 0.2) continue;
    const x = ((hash(i * 7.7) * w + t * S * 0.006 * (1 + hash(i))) % (w + len)) - len / 2;
    ctx.moveTo(x - len * ph / 2, y); ctx.lineTo(x + len * ph / 2, y);
  }
  ctx.stroke();
  // sun / moon glitter path
  if (sp) {
    ctx.strokeStyle = rgba(M.sun.glow, 0.55);
    ctx.beginPath();
    for (let i = 0; i < 40; i++) {
      const tt = hash(i * 3.3), y = lerp(hz + 2, shore, Math.pow(tt, 1.2));
      const spread = S * (0.01 + tt * 0.08);
      const x = sp.x + (hash(i * 5.1) - 0.5) * spread * 2 + Math.sin(t * 2 + i) * S * 0.004;
      const len = S * (0.006 + tt * 0.025) * (0.5 + 0.5 * Math.sin(t * 3 + i * 2));
      ctx.moveTo(x - len, y); ctx.lineTo(x + len, y);
    }
    ctx.stroke();
  }
  ctx.restore();
  // waterfall ribbon
  const x = L.wfx, top = hz - S * 0.36, bot = hz + S * 0.03;
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    ctx.setLineDash([S * 0.02, S * 0.03]);
    ctx.lineDashOffset = -t * S * (0.25 + i * 0.07);
    ctx.strokeStyle = rgba(tone(M, '#ffffff', 0.2), 0.55);
    ctx.lineWidth = S * (0.002 + i * 0.001);
    ctx.beginPath(); ctx.moveTo(x + (i - 1) * S * 0.0015, top);
    for (let j = 1; j <= 12; j++) { const u = j / 12; ctx.lineTo(x + Math.sin(u * 5) * S * 0.004 + u * S * 0.012 + (i - 1) * S * 0.002, lerp(top, bot, u)); }
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.restore();
  for (let i = 0; i < 4; i++) { const ph = (t * 0.3 + i / 4) % 1; drawPuff(ctx, tone(M, '#ffffff', 0.3), x + S * 0.012 + (hash(i) - 0.5) * S * 0.02, bot - ph * S * 0.03, S * (0.012 + ph * 0.02), S * (0.008 + ph * 0.01), 0.35 * (1 - ph)); }
  // boat bobbing at the jetty end
  boat(ctx, M, L, t);
  // mist drifting over the water
  for (let i = 0; i < 5; i++) {
    const sp2 = S * 0.012 * (0.6 + hash(i)), span = w + S * 0.8;
    const mx = ((hash(i * 9) * span + t * sp2) % span) - S * 0.4;
    drawPuff(ctx, M.haze, mx, hz + S * (0.02 + hash(i + 2) * 0.05), S * (0.2 + hash(i) * 0.15), S * 0.018, 0.22);
  }
  // sea eagles (or crows)
  if (M.crows) {
    birds(ctx, t, [
      { x: w * 0.15, y: hz * 0.35, rx: S * 0.1, ry: S * 0.04, sp: 0.6, s: S * 0.02, ph: 0 },
      { x: w * 0.85, y: hz * 0.3, rx: S * 0.12, ry: S * 0.04, sp: 0.5, s: S * 0.022, ph: 1.5 },
      { x: w * 0.8, y: hz * 0.45, rx: S * 0.08, ry: S * 0.03, sp: 0.7, s: S * 0.016, ph: 3 },
      { x: w * 0.2, y: hz * 0.5, rx: S * 0.08, ry: S * 0.03, sp: 0.66, s: S * 0.014, ph: 4 },
    ], '#120a10');
  } else {
    const ec = M.id === 'night' ? '#0a0e16' : rgba(tone(M, '#2a2018'), 0.95);
    birds(ctx, t, [
      { x: w * 0.82, y: hz * 0.38, rx: S * 0.12, ry: S * 0.035, sp: 0.22, s: S * 0.035, ph: 0 },
      { x: w * 0.18, y: hz * 0.28, rx: S * 0.09, ry: S * 0.03, sp: -0.18, s: S * 0.025, ph: 2 },
    ], ec, 'eagle');
  }
}

function boat(ctx, M, L, t) {
  const { S } = L;
  const { x1, y } = jettyGeom(L);
  const bx = x1 + S * 0.035, by = y + S * 0.006 + Math.sin(t * 1.3) * S * 0.0025;
  const rot = Math.sin(t * 1.1 + 1) * 0.03;
  const s = S * 0.09;
  ctx.save();
  // reflection
  ctx.save(); ctx.translate(bx, by + s * 0.12); ctx.scale(1, -0.6); ctx.rotate(-rot); ctx.globalAlpha = 0.3; hull(ctx, s, M); ctx.restore();
  ctx.translate(bx, by); ctx.rotate(rot);
  hull(ctx, s, M);
  ctx.restore();
  // mooring rope
  ctx.strokeStyle = rgba(tone(M, '#3a2a1a'), 0.8); ctx.lineWidth = Math.max(0.7, S * 0.0012);
  ctx.beginPath(); ctx.moveTo(x1 + S * 0.002, y - S * 0.006); ctx.quadraticCurveTo(x1 + S * 0.01, by + S * 0.004, bx - s * 0.42, by - s * 0.12); ctx.stroke();
  // rings on the water
  const ph = (t * 0.5) % 1;
  ctx.strokeStyle = rgba(M.light, 0.25 * (1 - ph)); ctx.lineWidth = 1;
  ellipse(ctx, bx, by + s * 0.05, s * (0.6 + ph * 0.4), s * (0.06 + ph * 0.04)); ctx.stroke();
}
function hull(ctx, s, M) {
  // færing: double-ended, clinker built, raised stems
  ctx.beginPath();
  ctx.moveTo(-s * 0.55, -s * 0.2);
  ctx.quadraticCurveTo(-s * 0.4, s * 0.05, 0, s * 0.06);
  ctx.quadraticCurveTo(s * 0.4, s * 0.05, s * 0.55, -s * 0.2);
  ctx.lineTo(s * 0.48, -s * 0.12);
  ctx.quadraticCurveTo(0, -s * 0.06, -s * 0.48, -s * 0.12);
  ctx.closePath();
  ctx.fillStyle = vgrad(ctx, -s * 0.2, s * 0.06, [[0, tone(M, '#8a6440')], [1, tone(M, '#3a2616')]]);
  ctx.fill();
  ctx.strokeStyle = rgba(tone(M, '#24160a'), 0.8); ctx.lineWidth = Math.max(0.6, s * 0.012);
  for (let i = 1; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(-s * 0.5, -s * 0.12 + i * s * 0.05); ctx.quadraticCurveTo(0, -s * 0.03 + i * s * 0.04, s * 0.5, -s * 0.12 + i * s * 0.05); ctx.stroke(); }
  // oars resting inside
  ctx.strokeStyle = tone(M, '#b08a5a'); ctx.lineWidth = Math.max(0.7, s * 0.015);
  ctx.beginPath(); ctx.moveTo(-s * 0.3, -s * 0.14); ctx.lineTo(s * 0.35, -s * 0.18); ctx.stroke();
}

// ------------------------------------------------------------------ foreground layer

function drawFront(ctx, w, h, t, o = {}) {
  const M = moodOf(o);
  if (M.id === 'storm') {
    rain(ctx, w, h, t, { angle: 0.2, speed: 1.5, color: 'rgba(200,215,230,0.32)', max: 480 });
    flashOverlay(ctx, w, h, flash(t, o.seed || 1, 6).a * 0.32);
  } else if (M.id === 'ragnarok') {
    flakes(ctx, w, h, t, { speed: 0.06, wind: 0.02, size: 0.003, color: 'rgba(60,40,36,0.7)', max: 240, rect: true });
    embers(ctx, w, h, t, { max: 100, rise: 0.9 });
  } else if (M.id === 'boss') {
    embers(ctx, w, h, t, { max: 36, rise: 0.6 });
    flashOverlay(ctx, w, h, flash(t, o.seed || 1, 9).a * 0.16, '#c080ff');
  } else if (M.id === 'night') {
    // fireflies? no: a few drifting snowflakes in the cold night
    flakes(ctx, w, h, t, { speed: 0.035, size: 0.002, color: 'rgba(220,230,255,0.4)', max: 60 });
  }
}

export default {
  id: 'fjord',
  name: { en: 'Fjord', sv: 'Fjorden' },
  desc: { en: 'Sheer cliffs, still water and a boathouse by the shore', sv: 'Branta klippor, stilla vatten och ett båthus vid stranden' },
  palette: { bg: '#18242c', accent: '#8fc4d8', ink: '#f0f6f8' },
  musicStyle: 'fjord',
  drawBack,
  drawAnim,
  drawFront,
};
