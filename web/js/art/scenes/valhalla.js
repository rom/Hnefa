// Scene: Valhalla, the hall of the slain, high above the clouds. We stand under
// its golden roof of shields laid on spear-shaft rafters, between colossal
// carved pillars. Beyond the colonnade a sea of clouds glows below, the rainbow
// bridge Bifröst arcs up to the hall, branches of the world tree Yggdrasil
// reach across the sky, valkyries ride winged horses in the distance and the
// einherjar feast along the long tables. For 'ragnarok' (the megaboss) the sky
// burns, the bridge cracks and the shadow of Fenrir rises from the clouds.
import { TAU, rng, clamp, lerp, mix, shade, rgba, ellipse, vgrad, hgrad, glow } from '../kit.js';
import {
  hash, fbm, moodOf, tone, paintSky, sunPos, cloud, cloudDeck, godRays, drawPuff, dabs, conifer,
  rain, flakes, embers, flash, bolt, flashOverlay, birds, finish, auroraShimmer,
} from './_kitB.js';

// Valhalla's own sky: the day sky is gilded.
const GOLD = {
  day: { sky: [[0, '#3a6ab0'], [0.45, '#8fb4d8'], [0.8, '#f4dca0'], [1, '#ffeec0']], glow: '#fff0b0', sea: ['#fff4d8', '#e8c890', '#a88a6a'] },
  dusk: { sky: [[0, '#2a2458'], [0.4, '#8a4a78'], [0.75, '#f0905a'], [1, '#ffd890']], glow: '#ffb060', sea: ['#ffd8a0', '#d88a70', '#5a3a5a'] },
  night: { sky: [[0, '#030616'], [0.5, '#0c1838'], [1, '#2a3a5a']], glow: '#8fb0e8', sea: ['#7a8ab0', '#34405e', '#141a30'] },
  storm: { sky: [[0, '#1a1e28'], [0.5, '#3a4250'], [1, '#6a7078']], glow: '#c8d4e0', sea: ['#9aa0a8', '#5a6068', '#2a2e36'] },
  boss: { sky: [[0, '#14041c'], [0.45, '#4a1040'], [0.8, '#a8283c'], [1, '#e86040']], glow: '#ff5a4a', sea: ['#e87068', '#8a2a4a', '#2a0a24'] },
  ragnarok: { sky: [[0, '#180202'], [0.35, '#5c0c04'], [0.7, '#c8380a'], [1, '#ffb040']], glow: '#ff7a1a', sea: ['#ffa040', '#a83a10', '#3a0804'] },
};

function layout(w, h) {
  const S = Math.min(w, h);
  const portrait = h > w * 1.1;
  const hz = h * (portrait ? 0.5 : 0.58); // horizon of the cloud sea
  const ey = h * (portrait ? 0.17 : 0.2); // eave line
  const fy = h * (portrait ? 0.62 : 0.74); // floor edge (colonnade base)
  const gy = h * 0.88;
  const f = Math.max(w * 0.6, h * 0.85), Ze = 6;
  const Yr = ((hz - ey) * Ze) / f; // roof height above the eye
  const E = ((fy - hz) * Ze) / f; // eye height above the floor
  const P = (X, Y, Z) => [w / 2 + (X * f) / Z, hz - (Y * f) / Z];
  const k = (Z) => f / Z;
  return { S, portrait, hz, ey, fy, gy, f, Ze, Yr, E, P, k };
}

// ------------------------------------------------------------------ static layer

function drawBack(ctx, w, h, o = {}) {
  const M = moodOf(o), G = GOLD[M.id] || GOLD.day, r = rng((o.seed || 1) * 3301 + 77);
  const L = layout(w, h), { S, hz, ey, fy } = L;
  const M2 = { ...M, sky: G.sky, sun: M.sun ? { ...M.sun, y: M.id === 'dusk' ? 0.85 : M.sun.y + 0.15, x: M.id === 'day' ? 0.5 : M.sun.x } : null };
  if (M.id === 'day') M2.sun.glow = '#fff0b0';
  const sp = sunPos(w, h, M2, hz);

  // ---- the sky beyond the colonnade
  paintSky(ctx, w, h, M2, hz, r);
  if (M.id === 'storm' || M.id === 'ragnarok' || M.id === 'boss') cloudDeck(ctx, w, -S * 0.05, hz * 0.55, M, r, M.id === 'boss' ? 0.8 : 1);
  for (let i = 0; i < 6; i++) cloud(ctx, r, r() * w, hz * (0.3 + r() * 0.5), S * (0.3 + r() * 0.3), S * (0.07 + r() * 0.05), { ...M, cloud: { lit: G.sea[0], mid: G.sea[1], shade: G.sea[2] } }, { lx: 0, ly: -1, a: 0.7, depth: 0.2 });
  if (sp && M.id !== 'night') godRays(ctx, sp.x, sp.y, S * 1.4, G.glow, M.id === 'storm' ? 0.03 : 0.08, r, 26, TAU, Math.PI / 2);
  if (M.id === 'ragnarok') fenrir(ctx, w, h, M, L, r);
  bifrost(ctx, w, h, M, L, r);
  cloudSea(ctx, w, h, M, G, L, r);
  yggdrasil(ctx, w, h, M, G, L, r);

  // ---- the hall
  floor(ctx, w, h, M, G, L, r);
  feast(ctx, w, h, M, G, L, r);
  colonnade(ctx, w, h, M, G, L, r);
  roof(ctx, w, h, M, G, L, r);
  nearPillars(ctx, w, h, M, G, L, r);
  finish(ctx, w, h, M, 0.05, null);
}

// ------------------------------------------------------------------ sky elements

function cloudSea(ctx, w, h, M, G, L, r) {
  const { S, hz, fy } = L;
  // flat glowing sea of cloud tops below the horizon
  ctx.fillStyle = vgrad(ctx, hz - 2, fy + S * 0.1, [[0, G.sea[0]], [0.35, G.sea[1]], [1, G.sea[2]]]);
  ctx.fillRect(0, hz - 1, w, fy - hz + S * 0.2);
  // rows of billows, growing towards us
  for (let row = 0; row < 14; row++) {
    const t = row / 13, y = lerp(hz, fy + S * 0.05, Math.pow(t, 1.4)), s = S * lerp(0.012, 0.09, t);
    const n = Math.ceil(w / (s * 1.4)) + 2;
    for (let i = 0; i < n; i++) {
      const x = (i + r() - 0.5) * s * 1.4, yy = y + (r() - 0.5) * s * 0.4;
      drawPuff(ctx, G.sea[2], x, yy + s * 0.25, s * 1.2, s * 0.45, 0.45, 0.4);
      drawPuff(ctx, G.sea[1], x, yy, s, s * 0.45, 0.7, 0.5);
      drawPuff(ctx, G.sea[0], x - s * 0.1, yy - s * 0.18, s * 0.7, s * 0.26, 0.65, 0.3);
    }
  }
  // haze at the horizon
  const g = ctx.createLinearGradient(0, hz - S * 0.06, 0, hz + S * 0.05);
  g.addColorStop(0, rgba(G.glow, 0)); g.addColorStop(0.5, rgba(G.glow, 0.45)); g.addColorStop(1, rgba(G.glow, 0));
  ctx.fillStyle = g; ctx.fillRect(0, hz - S * 0.06, w, S * 0.11);
  if (M.burning) {
    // the world below is burning: red glow through gaps in the clouds
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 26; i++) drawPuff(ctx, '#ff4a10', r() * w, lerp(hz, fy, r()), S * (0.05 + r() * 0.1), S * (0.01 + r() * 0.02), 0.35, 0.4);
    ctx.restore();
  }
}

function bifrost(ctx, w, h, M, L, r) {
  const { S, hz, fy } = L;
  // a great arc rising from the far clouds on the left to the hall on the right
  const cx = w * 0.5 + S * 0.1, cy = hz + S * 0.9, R = S * 1.15;
  const a0 = Math.PI * 1.04, a1 = Math.PI * 1.78;
  const bands = ['#ff4a4a', '#ff9a3a', '#ffe060', '#5ad070', '#4aa8ff', '#7a5adf'];
  const bw = S * 0.012;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const alpha = M.id === 'night' ? 0.45 : M.id === 'storm' ? 0.35 : 0.7;
  ctx.lineCap = 'butt';
  // glow under
  ctx.strokeStyle = rgba('#ffffff', alpha * 0.25); ctx.lineWidth = bw * 9;
  ctx.beginPath(); ctx.arc(cx, cy, R - bw * 2.5, a0, a1); ctx.stroke();
  bands.forEach((c, i) => {
    ctx.strokeStyle = rgba(c, alpha);
    ctx.lineWidth = bw * 1.1;
    ctx.beginPath(); ctx.arc(cx, cy, R - i * bw, a0, a1); ctx.stroke();
  });
  ctx.restore();
  if (M.burning) {
    // cracked and burning in Ragnarök
    ctx.save();
    ctx.strokeStyle = 'rgba(30,4,0,0.9)'; ctx.lineWidth = S * 0.004;
    for (let i = 0; i < 5; i++) {
      const a = lerp(a0, a1, 0.2 + i * 0.15 + r() * 0.05);
      ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * (R + bw), cy + Math.sin(a) * (R + bw));
      ctx.lineTo(cx + Math.cos(a + 0.01) * (R - bw * 3), cy + Math.sin(a + 0.01) * (R - bw * 3));
      ctx.lineTo(cx + Math.cos(a - 0.005) * (R - bw * 6), cy + Math.sin(a - 0.005) * (R - bw * 6)); ctx.stroke();
    }
    for (let i = 0; i < 12; i++) { const a = lerp(a0, a1, r()); drawPuff(ctx, '#ff6a10', cx + Math.cos(a) * (R - bw * 2.5), cy + Math.sin(a) * (R - bw * 2.5), S * 0.03, S * 0.02, 0.5); }
    ctx.restore();
  }
}

function fenrir(ctx, w, h, M, L, r) {
  // the vast shadow of the wolf rising behind the clouds on the right
  const { S, hz } = L;
  const x = w * 0.5 + Math.max(w * 0.28, S * 0.3), y = hz + S * 0.02, s = S * 0.5;
  ctx.save();
  ctx.translate(x, 0); ctx.scale(-1, 1); ctx.translate(-x, 0); // facing the hall
  ctx.fillStyle = 'rgba(18,2,2,0.9)';
  ctx.shadowColor = 'rgba(255,120,30,0.9)'; ctx.shadowBlur = S * 0.03;
  ctx.beginPath();
  ctx.moveTo(x - s * 0.9, y);
  ctx.quadraticCurveTo(x - s * 0.7, y - s * 0.55, x - s * 0.35, y - s * 0.7); // back of the neck
  ctx.lineTo(x - s * 0.3, y - s * 0.95); ctx.lineTo(x - s * 0.18, y - s * 0.75); // ear
  ctx.lineTo(x - s * 0.08, y - s * 0.98); ctx.lineTo(x + s * 0.02, y - s * 0.74); // ear
  ctx.quadraticCurveTo(x + s * 0.2, y - s * 0.7, x + s * 0.55, y - s * 0.48); // brow and snout
  ctx.lineTo(x + s * 0.62, y - s * 0.4);
  ctx.lineTo(x + s * 0.4, y - s * 0.32); // open maw
  ctx.lineTo(x + s * 0.58, y - s * 0.22);
  ctx.quadraticCurveTo(x + s * 0.2, y - s * 0.2, x + s * 0.1, y - s * 0.05);
  ctx.quadraticCurveTo(x + s * 0.3, y, x + s * 0.6, y);
  ctx.closePath(); ctx.fill();
  ctx.shadowBlur = 0;
  // ragged fur edge
  ctx.strokeStyle = 'rgba(18,2,2,0.8)'; ctx.lineWidth = S * 0.004; ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i < 30; i++) { const t = i / 30, px = lerp(x - s * 0.88, x - s * 0.36, t), py = y - Math.sin(t * Math.PI * 0.5) * s * 0.68; ctx.moveTo(px, py); ctx.lineTo(px - s * 0.04, py - s * 0.03); }
  ctx.stroke();
  // burning eyes
  glow(ctx, x + s * 0.12, y - s * 0.6, s * 0.12, '#ffcc40', 0.8);
  ctx.fillStyle = '#fff0a0'; ellipse(ctx, x + s * 0.12, y - s * 0.6, s * 0.025, s * 0.012, -0.2); ctx.fill();
  ctx.restore();
}

function yggdrasil(ctx, w, h, M, G, L, r) {
  // gnarled branches of the world tree reaching in from both sides
  const { S, hz, ey } = L;
  const bark = tone(M, '#4a3a2c'), barkL = tone(M, '#8a7458'), leaf = [tone(M, '#3a6a2a'), tone(M, '#6a9a3a'), tone(M, '#a8c050'), tone(M, '#e8d870')];
  for (const sg of [-1, 1]) {
    const x0 = sg < 0 ? -S * 0.05 : w + S * 0.05, y0 = ey + (hz - ey) * 0.25;
    const branch = (x, y, ang, len, wd, depth) => {
      let px = x, py = y, a = ang;
      const pts = [[px, py]];
      for (let i = 0; i < 8; i++) { a += (r() - 0.5) * 0.4; px += Math.cos(a) * len / 8; py += Math.sin(a) * len / 8; pts.push([px, py]); }
      // tapered limb
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) { const t = i / (pts.length - 1), ww = lerp(wd, wd * 0.25, t); const [qx, qy] = pts[i]; i ? ctx.lineTo(qx, qy - ww / 2) : ctx.moveTo(qx, qy - ww / 2); }
      for (let i = pts.length - 1; i >= 0; i--) { const t = i / (pts.length - 1), ww = lerp(wd, wd * 0.25, t); const [qx, qy] = pts[i]; ctx.lineTo(qx, qy + ww / 2); }
      ctx.closePath();
      ctx.fillStyle = vgrad(ctx, y - wd, y + wd, [[0, barkL], [0.4, bark], [1, shade(bark, -0.4)]]); ctx.fill();
      // bark furrows
      ctx.strokeStyle = rgba(shade(bark, -0.5), 0.5); ctx.lineWidth = Math.max(0.6, wd * 0.05);
      ctx.beginPath(); for (let i = 1; i < pts.length; i++) { ctx.moveTo(pts[i - 1][0], pts[i - 1][1] + (r() - 0.5) * wd * 0.4); ctx.lineTo(pts[i][0], pts[i][1] + (r() - 0.5) * wd * 0.3); } ctx.stroke();
      if (depth > 0) {
        for (let j = 0; j < 2; j++) { const q = pts[3 + ((r() * 4) | 0)]; branch(q[0], q[1], a + (r() - 0.5) * 1.6, len * 0.55, wd * 0.45, depth - 1); }
      }
      // leaf clusters at the tips: ash leaves, glowing at the edges
      const tip = pts[pts.length - 1];
      for (let j = 0; j < 4 + depth * 2; j++) {
        const lx = tip[0] + (r() - 0.5) * len * 0.4, ly = tip[1] + (r() - 0.5) * len * 0.25, ls = S * (0.02 + r() * 0.03);
        drawPuff(ctx, leaf[0], lx, ly + ls * 0.2, ls * 1.3, ls * 0.8, 0.85, 0.55);
        drawPuff(ctx, leaf[1], lx, ly, ls, ls * 0.6, 0.8, 0.5);
        drawPuff(ctx, leaf[2], lx + ls * 0.2, ly - ls * 0.25, ls * 0.6, ls * 0.35, 0.6, 0.35);
      }
      for (let j = 0; j < 30 + depth * 20; j++) {
        const lx = tip[0] + (r() - 0.5) * len * 0.5, ly = tip[1] + (r() - 0.5) * len * 0.3, ls = S * (0.003 + r() * 0.004);
        ctx.fillStyle = leaf[(r() * 4) | 0]; ellipse(ctx, lx, ly, ls * 1.6, ls, r() * TAU); ctx.fill();
      }
    };
    branch(x0, y0, sg < 0 ? -0.25 : Math.PI + 0.25, S * 0.55, S * 0.07, 2);
    branch(x0, y0 + S * 0.12, sg < 0 ? 0.1 : Math.PI - 0.1, S * 0.4, S * 0.045, 1);
  }
}

// ------------------------------------------------------------------ the hall

function floor(ctx, w, h, M, G, L, r) {
  const { S, fy } = L;
  // polished golden floor, reflecting the bright sky
  ctx.fillStyle = vgrad(ctx, fy, h, [[0, tone(M, '#e8c070')], [0.15, tone(M, '#a8803e')], [1, tone(M, '#4a3418')]]);
  ctx.fillRect(0, fy, w, h - fy);
  // board joints running towards the edge
  const { P, Ze, E } = L;
  ctx.strokeStyle = rgba(tone(M, '#2a1a08'), 0.45); ctx.lineWidth = Math.max(0.8, S * 0.0015);
  ctx.beginPath();
  for (let X = -12; X <= 12; X += 0.6) { const a = P(X, -E, Ze), b = P(X, -E, 0.6); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); }
  ctx.stroke();
  // reflection of the sky glow and the colonnade openings
  ctx.save(); ctx.globalCompositeOperation = 'screen';
  const g = ctx.createLinearGradient(0, fy, 0, h);
  g.addColorStop(0, rgba(G.glow, 0.45)); g.addColorStop(1, rgba(G.glow, 0));
  ctx.fillStyle = g; ctx.fillRect(0, fy, w, h - fy);
  ctx.restore();
  // long reflections of the colonnade pillars on the polished floor
  const k = L.k(Ze);
  for (let X = -16; X <= 16; X += 1.8) {
    const b = P(X, -E, Ze);
    if (b[0] < -k || b[0] > w + k) continue;
    const g2 = ctx.createLinearGradient(0, fy, 0, fy + (h - fy) * 0.7);
    g2.addColorStop(0, rgba(tone(M, '#ffe6a0'), 0.35)); g2.addColorStop(1, rgba(tone(M, '#ffe6a0'), 0));
    ctx.fillStyle = g2;
    const bb = P(X, -E, 1.2);
    ctx.beginPath(); ctx.moveTo(b[0] - k * 0.16, fy); ctx.lineTo(b[0] + k * 0.16, fy); ctx.lineTo(bb[0] + k * 0.3, h); ctx.lineTo(bb[0] - k * 0.3, h); ctx.closePath(); ctx.fill();
  }
  // inlaid knotwork bands across the floor
  ctx.strokeStyle = rgba(tone(M, '#ffd070'), 0.25); ctx.lineWidth = Math.max(1, S * 0.003);
  for (const Z of [4, 2.5, 1.6]) { const a = P(-20, -E, Z), b2 = P(20, -E, Z); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b2[0], b2[1]); ctx.stroke(); }
  // edge of the floor: carved golden kerb
  ctx.fillStyle = tone(M, '#5a3c14'); ctx.fillRect(0, fy - S * 0.004, w, S * 0.012);
  ctx.fillStyle = rgba(tone(M, '#ffe0a0'), 0.8); ctx.fillRect(0, fy - S * 0.004, w, Math.max(1, S * 0.002));
}

function feast(ctx, w, h, M, G, L, r) {
  // einherjar feasting at long tables on both sides, dark against the glow
  const { S, P, Ze, E } = L;
  const sil = M.id === 'night' ? '#0a0a14' : tone(M, '#2a1a10');
  const rim = rgba(G.glow, 0.5);
  for (const sg of [-1, 1]) {
    const X = sg * 3.0, H = 0.42; // table top height above the floor
    // the long table, receding towards the colonnade
    const t0 = P(X - 0.3, -E + H, Ze - 0.5), t1 = P(X + 0.3, -E + H, Ze - 0.5), t2 = P(X + 0.3, -E + H, 2.9), t3 = P(X - 0.3, -E + H, 2.9);
    ctx.fillStyle = sil;
    ctx.beginPath(); ctx.moveTo(t0[0], t0[1]); ctx.lineTo(t1[0], t1[1]); ctx.lineTo(t2[0], t2[1]); ctx.lineTo(t3[0], t3[1]); ctx.closePath(); ctx.fill();
    const f0 = P(X - sg * 0.3, -E + H - 0.06, Ze - 0.5), f1 = P(X - sg * 0.3, -E + H - 0.06, 2.9);
    ctx.beginPath(); ctx.moveTo(t0[0], t0[1]); ctx.lineTo(t3[0], t3[1]); ctx.lineTo(f1[0], f1[1]); ctx.lineTo(f0[0], f0[1]); ctx.fill();
    // warriors seated on both sides of the table, far to near
    const seats = [];
    for (let Z = Ze - 0.7; Z > 3.0; Z -= 0.28 + Z * 0.04) for (const side of [-1, 1]) seats.push([Z, side]);
    seats.sort((a, b) => b[0] - a[0]);
    for (const [Z, side] of seats) {
      const k = L.k(Z), base = P(X + side * 0.42, -E, Z);
      if (base[0] < -k || base[0] > w + k) continue;
      const stand = hash(Z * 13 + side * 3 + sg) > 0.7;
      warrior(ctx, base[0], base[1], k, stand, side * -sg, sil, rim, hash(Z * 7 + side));
    }
    // horns, platters and candles on the table catching the light
    for (let Z = Ze - 0.8; Z > 3.0; Z -= 0.35) {
      const p = P(X + (hash(Z) - 0.5) * 0.3, -E + H, Z), k = L.k(Z);
      ctx.fillStyle = rgba(G.glow, 0.7); ellipse(ctx, p[0], p[1], k * 0.03, k * 0.008); ctx.fill();
    }
  }
}

function warrior(ctx, x, y, k, stand, face, sil, rim, v) {
  // silhouette of an einherjar warrior: seated or standing with a raised horn
  const hgt = k * (stand ? 0.95 : 0.66), sw = k * 0.2;
  const hy = y - hgt; // top of the head
  ctx.fillStyle = sil;
  ctx.beginPath();
  // torso: broad shoulders tapering to the waist / bench
  ctx.moveTo(x - sw, hy + hgt * 0.3);
  ctx.quadraticCurveTo(x - sw * 1.1, hy + hgt * 0.22, x - sw * 0.6, hy + hgt * 0.2);
  ctx.lineTo(x + sw * 0.6, hy + hgt * 0.2);
  ctx.quadraticCurveTo(x + sw * 1.1, hy + hgt * 0.22, x + sw, hy + hgt * 0.3);
  ctx.lineTo(x + sw * 0.8, y - (stand ? hgt * 0.45 : 0)); ctx.lineTo(x - sw * 0.8, y - (stand ? hgt * 0.45 : 0)); ctx.closePath();
  ctx.fill();
  if (stand) { ctx.fillRect(x - sw * 0.6, y - hgt * 0.47, sw * 0.45, hgt * 0.47); ctx.fillRect(x + sw * 0.15, y - hgt * 0.47, sw * 0.45, hgt * 0.47); }
  // head with spangenhelm and beard
  ctx.beginPath(); ctx.arc(x, hy + hgt * 0.1, sw * 0.42, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x - sw * 0.45, hy + hgt * 0.08); ctx.quadraticCurveTo(x, hy - sw * 0.5, x + sw * 0.45, hy + hgt * 0.08); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x + face * sw * 0.1, hy + hgt * 0.14); ctx.lineTo(x + face * sw * 0.45, hy + hgt * 0.3); ctx.lineTo(x - face * sw * 0.1, hy + hgt * 0.24); ctx.fill();
  // round shield slung on the back
  if (v > 0.5) { ctx.beginPath(); ctx.ellipse(x - face * sw * 0.7, hy + hgt * 0.45, sw * 0.25, sw * 0.6, 0, 0, TAU); ctx.fill(); }
  // arm raising a horn, or resting on the table
  ctx.strokeStyle = sil; ctx.lineCap = 'round'; ctx.lineWidth = sw * 0.32;
  ctx.beginPath();
  if (stand || v > 0.75) {
    ctx.moveTo(x + face * sw * 0.7, hy + hgt * 0.28); ctx.lineTo(x + face * sw * 1.2, hy - sw * 0.1);
    ctx.stroke();
    ctx.lineWidth = sw * 0.22; ctx.beginPath(); ctx.moveTo(x + face * sw * 1.2, hy - sw * 0.1); ctx.quadraticCurveTo(x + face * sw * 1.8, hy - sw * 0.2, x + face * sw * 1.6, hy - sw * 0.8);
  } else { ctx.moveTo(x + face * sw * 0.7, hy + hgt * 0.3); ctx.lineTo(x + face * sw * 1.3, hy + hgt * 0.5); }
  ctx.stroke();
  // rim light from the golden sky
  ctx.strokeStyle = rim; ctx.lineWidth = Math.max(0.6, sw * 0.08);
  ctx.beginPath(); ctx.arc(x, hy + hgt * 0.1, sw * 0.42, -Math.PI * 0.9, -Math.PI * 0.1); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - sw, hy + hgt * 0.3); ctx.quadraticCurveTo(x - sw * 1.1, hy + hgt * 0.22, x - sw * 0.6, hy + hgt * 0.2); ctx.lineTo(x + sw * 0.6, hy + hgt * 0.2); ctx.stroke();
}

function colonnade(ctx, w, h, M, G, L, r) {
  // the outer row of pillars along the floor edge
  const { S, P, Ze, E, Yr } = L;
  const k = L.k(Ze);
  for (let X = -16; X <= 16; X += 1.8) {
    const b = P(X, -E, Ze), t = P(X, Yr, Ze);
    if (b[0] < -k || b[0] > w + k) continue;
    pillar(ctx, M, G, b[0], t[1], b[1], k * 0.32, r, 0.25, X);
  }
}

function pillar(ctx, M, G, x, y0, y1, wd, r, d, X) {
  const gold = tone(M, '#c8962c', d), lit = tone(M, '#ffe6a0', d), dk = tone(M, '#4a2c08', d);
  const sg = X > 0 ? -1 : 1; // lit from the centre (the bright opening)
  const g = ctx.createLinearGradient(x - wd / 2, 0, x + wd / 2, 0);
  if (sg > 0) { g.addColorStop(0, dk); g.addColorStop(0.5, gold); g.addColorStop(0.85, lit); g.addColorStop(1, gold); }
  else { g.addColorStop(0, gold); g.addColorStop(0.15, lit); g.addColorStop(0.5, gold); g.addColorStop(1, dk); }
  ctx.fillStyle = g; ctx.fillRect(x - wd / 2, y0, wd, y1 - y0);
  // fluting / carved bands
  if (wd > 8) {
    ctx.strokeStyle = rgba(dk, 0.45); ctx.lineWidth = Math.max(0.6, wd * 0.02);
    ctx.beginPath(); for (let i = 1; i < 6; i++) { const xx = x - wd / 2 + (wd * i) / 6; ctx.moveTo(xx, y0); ctx.lineTo(xx, y1); } ctx.stroke();
    // spiral band of runes / interlace
    const per = wd * 2.2;
    ctx.save(); ctx.beginPath(); ctx.rect(x - wd / 2, y0, wd, y1 - y0); ctx.clip();
    for (let s = 0; s < 2; s++) {
      ctx.beginPath();
      for (let y = y0; y <= y1; y += Math.max(2, per / 12)) { const xx = x + Math.sin((y - y0) / per * TAU + s * Math.PI) * wd * 0.42; y === y0 ? ctx.moveTo(xx, y) : ctx.lineTo(xx, y); }
      ctx.strokeStyle = rgba(dk, 0.6); ctx.lineWidth = wd * 0.09; ctx.stroke();
      ctx.strokeStyle = rgba(lit, 0.45); ctx.lineWidth = wd * 0.03; ctx.stroke();
    }
    ctx.restore();
    // capital and base
    for (const [yy, dir] of [[y0, 1], [y1, -1]]) {
      ctx.fillStyle = vgrad(ctx, yy - wd * 0.2, yy + wd * 0.2, [[0, lit], [1, dk]]);
      ctx.fillRect(x - wd * 0.7, dir > 0 ? yy : yy - wd * 0.22, wd * 1.4, wd * 0.22);
    }
  }
}

function roof(ctx, w, h, M, G, L, r) {
  // underside of the roof: overlapping golden shields on spear-shaft rafters
  const { S, P, Ze, Yr, ey } = L;
  ctx.save();
  ctx.beginPath(); ctx.rect(0, -10, w, ey + 10); ctx.clip();
  ctx.fillStyle = vgrad(ctx, 0, ey, [[0, tone(M, '#3a2408')], [1, tone(M, '#6a4614')]]);
  ctx.fillRect(0, 0, w, ey);
  // shields: rows from the eave (far) towards us
  const zs = [];
  for (let Z = Ze; Z > 0.35; Z *= 0.86) zs.push(Z);
  const golds = ['#d8a838', '#c89028', '#e8c050', '#b88020'];
  for (const Z of zs) {
    const k = L.k(Z), R = 0.34;
    const off = (zs.indexOf(Z) % 2) * 0.35;
    const y = P(0, Yr, Z)[1];
    if (y < -k * R) break;
    for (let X = -30 + off; X <= 30; X += 0.7) {
      const c = P(X, Yr, Z);
      if (c[0] < -k || c[0] > w + k) continue;
      const pa = P(X, Yr, Z + R * 0.6), pb = P(X, Yr, Z - R * 0.6);
      const rx = k * R, ry = Math.abs(pb[1] - pa[1]) / 2;
      const cy = (pa[1] + pb[1]) / 2;
      const d = clamp((Z - 1) / 10) * 0.3;
      const base = tone(M, golds[(hash(X * 3 + Z * 7) * 4) | 0], d);
      const gg = ctx.createRadialGradient(c[0] - rx * 0.2, cy + ry * 0.4, rx * 0.05, c[0], cy, rx);
      gg.addColorStop(0, shade(base, 0.45)); gg.addColorStop(0.6, base); gg.addColorStop(1, shade(base, -0.5));
      ctx.fillStyle = gg; ellipse(ctx, c[0], cy, rx, ry); ctx.fill();
      ctx.strokeStyle = rgba(shade(base, -0.6), 0.8); ctx.lineWidth = Math.max(0.6, rx * 0.05); ctx.stroke();
      // boss
      ctx.fillStyle = shade(base, 0.6); ellipse(ctx, c[0], cy, rx * 0.18, ry * 0.18); ctx.fill();
      if (rx > 20) { ctx.strokeStyle = rgba(shade(base, -0.4), 0.5); ctx.lineWidth = rx * 0.02; ellipse(ctx, c[0], cy, rx * 0.7, ry * 0.7); ctx.stroke(); }
    }
  }
  // spear shafts as rafters, radiating towards us from the eave
  for (let X = -30; X <= 30; X += 1.4) {
    const a = P(X + 0.35, Yr - 0.02, Ze), b = P(X + 0.35, Yr - 0.02, 0.3);
    if (Math.max(a[0], b[0]) < 0 || Math.min(a[0], b[0]) > w) continue;
    const g = ctx.createLinearGradient(a[0], a[1], b[0], b[1]);
    g.addColorStop(0, tone(M, '#5a3a18')); g.addColorStop(1, tone(M, '#8a5a28'));
    ctx.strokeStyle = g; ctx.lineWidth = S * 0.012; ctx.lineCap = 'butt';
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    ctx.strokeStyle = rgba(tone(M, '#ffd890'), 0.4); ctx.lineWidth = S * 0.003;
    ctx.beginPath(); ctx.moveTo(a[0] + 1, a[1]); ctx.lineTo(b[0] + 3, b[1]); ctx.stroke();
    // spearhead at the eave
    ctx.fillStyle = tone(M, '#e8e4d8');
    const sx = a[0], sy = a[1], k = L.k(Ze);
    ctx.beginPath(); ctx.moveTo(sx, sy + k * 0.12); ctx.lineTo(sx - k * 0.04, sy); ctx.lineTo(sx + k * 0.04, sy); ctx.closePath(); ctx.fill();
  }
  // glow on the underside from the bright opening
  ctx.globalCompositeOperation = 'screen';
  ctx.fillStyle = vgrad(ctx, ey - S * 0.15, ey, [[0, rgba(G.glow, 0)], [1, rgba(G.glow, 0.35)]]);
  ctx.fillRect(0, ey - S * 0.15, w, S * 0.15);
  ctx.restore();
  // eave beam with carved dragon-scale frieze
  ctx.fillStyle = vgrad(ctx, ey - S * 0.012, ey + S * 0.025, [[0, tone(M, '#ffe0a0')], [0.3, tone(M, '#c08a2c')], [1, tone(M, '#4a2c08')]]);
  ctx.fillRect(0, ey - S * 0.012, w, S * 0.037);
  ctx.fillStyle = rgba(tone(M, '#3a2008'), 0.6);
  for (let x = 0; x < w; x += S * 0.03) { ctx.beginPath(); ctx.arc(x, ey + S * 0.02, S * 0.012, Math.PI, 0); ctx.fill(); }
}

function nearPillars(ctx, w, h, M, G, L, r) {
  // two colossal pillars framing the view, with hanging banners
  const { S, gy } = L;
  const wd = Math.max(S * 0.13, w * 0.07);
  for (const sg of [-1, 1]) {
    const x = sg < 0 ? Math.max(wd * 0.45, w * 0.06) : w - Math.max(wd * 0.45, w * 0.06);
    pillar(ctx, M, G, x, -5, h + 5, wd, r, 0, -sg);
    // golden ring bands
    for (const yy of [h * 0.12, h * 0.62]) {
      ctx.fillStyle = vgrad(ctx, yy - wd * 0.08, yy + wd * 0.08, [[0, tone(M, '#fff0c0')], [0.5, tone(M, '#d8a030')], [1, tone(M, '#5a3408')]]);
      ctx.fillRect(x - wd * 0.56, yy - wd * 0.08, wd * 1.12, wd * 0.16);
    }
    // a valknut banner (three interlocked triangles) on cloth
    const bx = x + sg * -wd * 0.1, by = h * 0.18, bw = wd * 0.8, bh = wd * 1.6;
    ctx.fillStyle = vgrad(ctx, by, by + bh, [[0, tone(M, '#8a1a1a')], [1, tone(M, '#4a0808')]]);
    ctx.beginPath(); ctx.moveTo(bx - bw / 2, by); ctx.lineTo(bx + bw / 2, by); ctx.lineTo(bx + bw / 2, by + bh); ctx.lineTo(bx, by + bh * 0.85); ctx.lineTo(bx - bw / 2, by + bh); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = tone(M, '#e8c050'); ctx.lineWidth = Math.max(1, bw * 0.04);
    ctx.stroke();
    const cx = bx, cy = by + bh * 0.42, s = bw * 0.22;
    ctx.lineWidth = Math.max(1, bw * 0.035);
    for (let i = 0; i < 3; i++) {
      const ox = Math.cos(-Math.PI / 2 + i * TAU / 3) * s * 0.4, oy = Math.sin(-Math.PI / 2 + i * TAU / 3) * s * 0.4;
      ctx.beginPath();
      for (let j = 0; j < 3; j++) { const a = -Math.PI / 2 + j * TAU / 3 + Math.PI; const px = cx + ox + Math.cos(a) * s, py = cy + oy + Math.sin(a) * s; j ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
      ctx.closePath(); ctx.stroke();
    }
  }
}

// ------------------------------------------------------------------ animated layer

function valkyrie(ctx, x, y, s, dir, t, ph, col, wingCol) {
  // a winged horse with its rider, galloping through the air
  const flap = Math.sin(t * 4 + ph);
  ctx.save();
  ctx.translate(x, y); ctx.scale(dir * s, s);
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.ellipse(0, 0, 0.5, 0.18, -0.08, 0, TAU); // body
  ctx.moveTo(0.35, -0.05); ctx.quadraticCurveTo(0.55, -0.35, 0.65, -0.42); ctx.lineTo(0.85, -0.32); ctx.lineTo(0.62, -0.22); ctx.quadraticCurveTo(0.5, -0.05, 0.4, 0.08); // neck + head
  ctx.fill();
  // legs tucked in gallop
  ctx.strokeStyle = col; ctx.lineWidth = 0.06; ctx.lineCap = 'round';
  const g = Math.sin(t * 6 + ph) * 0.3;
  ctx.beginPath();
  ctx.moveTo(0.3, 0.1); ctx.lineTo(0.5 + g * 0.3, 0.3); ctx.moveTo(0.2, 0.12); ctx.lineTo(0.4 - g * 0.2, 0.32);
  ctx.moveTo(-0.3, 0.1); ctx.lineTo(-0.55 - g * 0.2, 0.28); ctx.moveTo(-0.4, 0.08); ctx.lineTo(-0.6 + g * 0.2, 0.22);
  ctx.moveTo(-0.48, -0.02); ctx.quadraticCurveTo(-0.75, 0.05, -0.85, 0.25); // tail
  ctx.stroke();
  // rider with spear and streaming hair
  ctx.beginPath(); ctx.ellipse(0.05, -0.32, 0.09, 0.18, 0.2, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(0.08, -0.55, 0.07, 0, TAU); ctx.fill();
  ctx.lineWidth = 0.03; ctx.beginPath(); ctx.moveTo(-0.25, -0.1); ctx.lineTo(0.75, -0.75); ctx.stroke();
  ctx.lineWidth = 0.05; ctx.beginPath(); ctx.moveTo(0.04, -0.55); ctx.quadraticCurveTo(-0.15, -0.55 + flap * 0.03, -0.3, -0.48); ctx.stroke();
  // wings
  ctx.fillStyle = wingCol;
  for (const side of [0, 1]) {
    const lift = side ? flap : flap * 0.8;
    ctx.beginPath(); ctx.moveTo(-0.05, -0.12);
    ctx.quadraticCurveTo(-0.2, -0.5 - lift * 0.4, -0.55 - side * 0.1, -0.8 - lift * 0.5);
    ctx.lineTo(-0.45, -0.62 - lift * 0.35); ctx.lineTo(-0.5, -0.5 - lift * 0.25); ctx.lineTo(-0.38, -0.38 - lift * 0.15);
    ctx.quadraticCurveTo(-0.25, -0.12, 0.15, -0.1); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

function drawAnim(ctx, w, h, t, o = {}) {
  const M = moodOf(o), G = GOLD[M.id] || GOLD.day, L = layout(w, h), { S, hz, ey, fy } = L;
  if (M.aurora) auroraShimmer(ctx, w, hz, t, 0.6);
  // slowly turning rays of golden light from the horizon
  if (M.id !== 'night' && M.id !== 'storm') {
    ctx.save(); ctx.globalCompositeOperation = 'screen';
    const cx = w * (M.id === 'day' ? 0.5 : 0.75), cy = hz;
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI / 2 + Math.sin(t * 0.05 + i * 1.3) * 1.1, wd = 0.035 + hash(i) * 0.04, len = S * 1.2;
      ctx.fillStyle = rgba(G.glow, 0.05 + 0.03 * Math.sin(t * 0.3 + i));
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a - wd) * len, cy + Math.sin(a - wd) * len); ctx.lineTo(cx + Math.cos(a + wd) * len, cy + Math.sin(a + wd) * len); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  // lightning: Thor's storm, violet boss flashes, fire in Ragnarök
  if (M.lightning) {
    const f = flash(t, o.seed || 1, M.id === 'storm' ? 5 : 8);
    if (f.a > 0) bolt(ctx, w * (0.2 + 0.6 * hash(f.k)), ey, hz, f.k, f.a, M.lightning === 'violet' ? '#e0b0ff' : M.lightning === 'fire' ? '#ffd090' : '#eef4ff', S);
  }
  // drifting cloud wisps over the cloud sea
  for (let i = 0; i < 5; i++) {
    const span = w + S * 0.6, x = ((hash(i * 5) * span + t * S * 0.008 * (1 + hash(i))) % span) - S * 0.3;
    drawPuff(ctx, G.sea[0], x, lerp(hz, fy, 0.2 + hash(i + 3) * 0.5), S * (0.12 + hash(i) * 0.1), S * 0.015, 0.25);
  }
  // valkyries riding in the distance
  const vcol = M.id === 'night' ? '#1a2238' : rgba(tone(M, '#3a2a30'), 0.85);
  const wcol = M.id === 'night' ? '#4a5a80' : rgba(tone(M, '#f4ecd8'), 0.9);
  for (let i = 0; i < 4; i++) {
    const sp = 0.03 + hash(i) * 0.02, span = w + S * 0.5;
    const dir = i % 2 ? -1 : 1;
    let x = ((hash(i * 7) * span + t * S * sp) % span) - S * 0.25;
    if (dir < 0) x = w - x;
    const y = ey + (hz - ey) * (0.25 + hash(i + 2) * 0.45) + Math.sin(t * 0.8 + i) * S * 0.01;
    valkyrie(ctx, x, y, S * (0.035 + hash(i + 5) * 0.025), dir, t, i * 1.7, vcol, wcol);
  }
  // Fenrir's eyes pulse
  if (M.burning) {
    const x = w * 0.5 + Math.max(w * 0.28, S * 0.3), s = S * 0.5, y = hz + S * 0.02;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    glow(ctx, x - s * 0.12, y - s * 0.6, s * 0.08, '#ffdd60', 0.4 + 0.3 * Math.sin(t * 2));
    ctx.restore();
  }
  // glints running over the golden shields and pillars
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 14; i++) {
    const ph = (t * 0.25 + hash(i)) % 1;
    if (ph > 0.15) continue;
    const a = Math.sin(ph / 0.15 * Math.PI);
    const x = hash(i * 3) * w, y = i % 3 ? hash(i * 5) * ey * 0.95 : lerp(0, h, hash(i * 9));
    const s = S * 0.015 * a;
    ctx.fillStyle = `rgba(255,245,200,${0.9 * a})`;
    ctx.beginPath(); ctx.moveTo(x - s, y); ctx.lineTo(x, y - s * 0.15); ctx.lineTo(x + s, y); ctx.lineTo(x, y + s * 0.15); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x, y - s); ctx.lineTo(x + s * 0.15, y); ctx.lineTo(x, y + s); ctx.lineTo(x - s * 0.15, y); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  // brazier flames along the feast tables
  const { P, E } = L;
  for (const sg of [-1, 1]) for (const Z of [2.4, 3.6]) {
    const p = P(sg * 1.5, -E + 0.5, Z), k = L.k(Z);
    if (p[0] < -k || p[0] > w + k) continue;
    fireLite(ctx, p[0], p[1], k * 0.14, k * 0.3, t, Z * 3 + sg);
  }
  if (M.crows) birds(ctx, t, [
    { x: w * 0.3, y: ey + (hz - ey) * 0.3, rx: S * 0.12, ry: S * 0.03, sp: 0.5, s: S * 0.025, ph: 0 },
    { x: w * 0.7, y: ey + (hz - ey) * 0.4, rx: S * 0.1, ry: S * 0.04, sp: 0.6, s: S * 0.022, ph: 2 },
  ], '#0a0608');
}
function fireLite(ctx, x, y, fw, fh, t, seed) {
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const [c, sc] of [['rgba(255,110,30,0.7)', 1], ['rgba(255,200,80,0.8)', 0.6]]) {
    ctx.fillStyle = c; ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const u = (i - 1) * 0.3, hh = fh * sc * (0.6 + 0.4 * Math.sin(t * 7 + seed + i * 2));
      ctx.moveTo(x + u * fw - fw * 0.3, y); ctx.quadraticCurveTo(x + u * fw, y - hh * 0.6, x + u * fw + Math.sin(t * 5 + i) * fw * 0.2, y - hh); ctx.quadraticCurveTo(x + u * fw + fw * 0.2, y - hh * 0.5, x + u * fw + fw * 0.3, y);
    }
    ctx.fill();
  }
  ctx.restore();
}

function drawFront(ctx, w, h, t, o = {}) {
  const M = moodOf(o);
  if (M.id === 'storm') {
    rain(ctx, w, h, t, { angle: 0.15, speed: 1.6, color: 'rgba(210,220,240,0.25)', max: 360 });
    flashOverlay(ctx, w, h, flash(t, o.seed || 1, 5).a * 0.35);
  } else if (M.id === 'ragnarok') {
    embers(ctx, w, h, t, { max: 130, rise: 1 });
    flakes(ctx, w, h, t, { speed: 0.05, size: 0.003, color: 'rgba(50,30,26,0.6)', max: 200, rect: true });
  } else if (M.id === 'boss') {
    embers(ctx, w, h, t, { max: 40, rise: 0.7 });
    flashOverlay(ctx, w, h, flash(t, o.seed || 1, 8).a * 0.15, '#c080ff');
  } else {
    // drifting golden motes in the hall air
    const S = Math.min(w, h);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 40; i++) {
      const x = (hash(i * 3) * w + Math.sin(t * 0.3 + i) * S * 0.03 + t * S * 0.004) % w, y = (hash(i * 7) * h - t * S * 0.006 * (0.5 + hash(i)) + h * 10) % h;
      ctx.fillStyle = `rgba(255,230,160,${0.35 + 0.35 * Math.sin(t * 2 + i)})`;
      ctx.fillRect(x, y, S * 0.002, S * 0.002);
    }
    ctx.restore();
  }
}

export default {
  id: 'valhalla',
  name: { en: 'Valhalla', sv: 'Valhall' },
  desc: { en: 'The golden hall of the slain above the clouds', sv: 'De stupades gyllene hall ovan molnen' },
  palette: { bg: '#2a1e0c', accent: '#f0c050', ink: '#fff6e0' },
  musicStyle: 'valhalla',
  drawBack,
  drawAnim,
  drawFront,
};
