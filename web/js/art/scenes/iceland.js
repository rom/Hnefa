// Scene: Icelandic outdoors. Black lava fields under thick green moss, a
// glacier tongue spilling from an ice cap between snowy peaks, a tall
// waterfall dropping over hanging basalt columns, steaming hot springs with a
// geyser that erupts every few seconds, Icelandic horses grazing, a turf hut
// and a wide, dramatic sky. A distant volcano wakes up for the boss and
// Ragnarök moods.
import { TAU, rng, clamp, lerp, mix, rgba, ellipse, blob, vgrad, glow } from '../kit.js';
import {
  hash, fbm, moodOf, tone, paintSky, sunPos, cloud, streak, cloudDeck, godRays, profile, mountains,
  hazeBand, dabs, grass, drawPuff, plume, rain, flakes, embers, flash, bolt, flashOverlay, birds,
  finish, burningHorizon, auroraShimmer,
} from './_kitB.js';

// ------------------------------------------------------------------ layout

function layout(w, h) {
  const S = Math.min(w, h), U = S / 900;
  const portrait = h > w * 1.1;
  const hz = h * (portrait ? 0.43 : 0.55); // horizon (foot of the far range)
  const gy = h * 0.88;
  const cliffW = Math.max(w * 0.2, S * 0.3);
  const cliffTop = h * (portrait ? 0.12 : 0.2);
  const wfx = cliffW * 0.56; // waterfall x
  const poolY = hz + (gy - hz) * 0.32;
  const gx = w - Math.max(w * 0.17, S * 0.24); // geyser
  const gyy = hz + (gy - hz) * (portrait ? 0.55 : 0.3);
  const hutX = w - Math.max(w * 0.1, S * 0.17), hutY = hz + (gy - hz) * (portrait ? 0.78 : 0.62);
  return { S, U, portrait, hz, gy, cliffW, cliffTop, wfx, poolY, gx, gyy, hutX, hutY };
}

// ------------------------------------------------------------------ static layer

function drawBack(ctx, w, h, o = {}) {
  const M = moodOf(o), r = rng((o.seed || 1) * 7919 + 17);
  const L = layout(w, h), { S, U, hz, gy } = L;
  const sp = sunPos(w, h, M, hz);
  const lx = sp ? (sp.x > w / 2 ? 1 : -1) : 1;

  paintSky(ctx, w, h, M, hz, r);
  sky(ctx, w, h, M, L, r, sp);

  // volcano (far left, behind the cliff), awake for boss/ragnarok
  volcano(ctx, w, h, M, L, r);

  // far range with peaks at both sides
  const farPk = [
    { x: w * 0.04, y: hz - S * 0.3, wl: S * 0.3, wr: S * 0.34, sharp: 1.1 },
    { x: w * 0.12, y: hz - S * 0.22, wl: S * 0.12, wr: S * 0.18, sharp: 1.05 },
    { x: w * 0.3, y: hz - S * 0.19, wl: S * 0.25, wr: S * 0.2, sharp: 1.2 },
    { x: w * 0.43, y: hz - S * 0.12, wl: S * 0.1, wr: S * 0.15 },
    { x: w * 0.55, y: hz - S * 0.14, wl: S * 0.3, wr: S * 0.3 },
    { x: w * 0.7, y: hz - S * 0.24, wl: S * 0.16, wr: S * 0.1, sharp: 1.05 },
    { x: w * 0.78, y: hz - S * 0.33, wl: S * 0.3, wr: S * 0.22, sharp: 1.1 },
    { x: w * 0.88, y: hz - S * 0.25, wl: S * 0.1, wr: S * 0.14 },
    { x: w * 0.97, y: hz - S * 0.27, wl: S * 0.2, wr: S * 0.3 },
  ];
  mountains(ctx, M, profile(farPk, hz + 2, S * 0.045, 3 + r() * 9, S * 0.25), 0, w, hz + 4, {
    r, rock: '#5b6472', rock2: '#7d8794', snow: '#f4f7fb', snowLine: hz - S * 0.16, snowJag: S * 0.06, depth: 0.62, lightX: lx, detail: 0.7,
  });
  hazeBand(ctx, w, hz - S * 0.12, hz + 4, M.haze, 0.5);

  // ice cap on the right
  glacierCap(ctx, w, h, M, L, r, lx);

  // middle hills (dark, mossy)
  const midPk = [
    { x: w * 0.18, y: hz - S * 0.06, wl: S * 0.4, wr: S * 0.3, sharp: 1.8 },
    { x: w * 0.47, y: hz - S * 0.03, wl: S * 0.3, wr: S * 0.4, sharp: 1.8 },
    { x: w * 0.68, y: hz - S * 0.05, wl: S * 0.2, wr: S * 0.12, sharp: 1.6 },
  ];
  mountains(ctx, M, profile(midPk, hz + S * 0.02, S * 0.012, 11 + r() * 5, S * 0.3), 0, w, hz + S * 0.03, {
    r, rock: '#3c4a3a', rock2: '#4b5a3e', depth: 0.35, lightX: lx, shadowA: 0.25, detail: 0.6, rimA: 0.15,
  });
  // dark ridges in front of the ice cap, parted by the outlet glacier
  const tx = w - Math.max(w * 0.16, S * 0.24);
  const capPk = [
    { x: tx - S * 0.2, y: hz - S * 0.1, wl: S * 0.22, wr: S * 0.14, sharp: 1.1 },
    { x: tx - S * 0.09, y: hz - S * 0.08, wl: S * 0.06, wr: S * 0.06, sharp: 1.3 },
    { x: tx + S * 0.12, y: hz - S * 0.09, wl: S * 0.07, wr: S * 0.12, sharp: 1.2 },
    { x: tx + S * 0.3, y: hz - S * 0.12, wl: S * 0.15, wr: S * 0.2, sharp: 1.1 },
  ];
  mountains(ctx, M, profile(capPk, hz + 4, S * 0.012, 91, S * 0.15), tx - S * 0.45, w + S * 0.05, hz + 6, {
    r, rock: '#3e434b', rock2: '#5a626c', snow: '#eef3f8', snowLine: hz - S * 0.07, snowJag: S * 0.02, depth: 0.42, lightX: lx, detail: 0.8,
  });
  glacierTongue(ctx, w, h, M, L, r, lx);
  if (M.burning) { lavaRivers(ctx, w, M, L, r); burningHorizon(ctx, w, hz + S * 0.01, S, r); }

  plain(ctx, w, h, M, L, r);
  geyserField(ctx, w, h, M, L, r);
  cliff(ctx, w, h, M, L, r, lx);
  hut(ctx, M, L, r);
  foreground(ctx, w, h, M, L, r);

  finish(ctx, w, h, M, 0, sp);
}

// ------------------------------------------------------------------ sky

function sky(ctx, w, h, M, L, r, sp) {
  const { S, hz } = L;
  if (M.id === 'storm' || M.id === 'ragnarok') {
    cloudDeck(ctx, w, -S * 0.05, hz * 0.55, M, r, 1);
    cloudDeck(ctx, w, hz * 0.3, hz * 0.85, M, r, 0.7);
  } else if (M.id === 'boss') {
    cloudDeck(ctx, w, -S * 0.05, hz * 0.4, M, r, 0.9);
  }
  if (M.id === 'storm') {
    // rain curtains hanging from the cloud base
    for (let i = 0; i < 7; i++) {
      const x = r() * w, cw = S * (0.08 + r() * 0.2), y0 = hz * (0.35 + r() * 0.2);
      const g = ctx.createLinearGradient(0, y0, 0, hz);
      g.addColorStop(0, rgba(M.cloud.shade, 0.35)); g.addColorStop(1, rgba(M.cloud.shade, 0));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(x - cw / 2, y0); ctx.lineTo(x + cw / 2, y0); ctx.lineTo(x + cw / 2 + S * 0.08, hz); ctx.lineTo(x - cw / 2 + S * 0.08, hz); ctx.closePath(); ctx.fill();
    }
  }
  // towering clouds at the sides, stratus in the middle
  const towers = [
    [w * 0.12, hz * 0.62, S * 0.55, S * 0.26],
    [w * 0.9, hz * 0.55, S * 0.6, S * 0.3],
    [w * 0.38, hz * 0.78, S * 0.5, S * 0.12],
    [w * 0.66, hz * 0.72, S * 0.45, S * 0.14],
  ];
  const lxs = sp ? clamp((sp.x - w / 2) / (w / 2), -1, 1) : 0.3;
  const a = M.id === 'night' ? 0.45 : M.id === 'storm' ? 0.9 : 1;
  for (const [x, y, cw, ch] of towers) cloud(ctx, r, x, y, cw, ch, M, { lx: lxs * 0.8, ly: -0.6, a, depth: 0.15 });
  for (let i = 0; i < 9; i++) {
    streak(ctx, r() * w, hz * (0.25 + r() * 0.65), S * (0.3 + r() * 0.5), S * (0.03 + r() * 0.05), i % 2 ? M.cloud.lit : M.cloud.mid, 0.22 * a);
  }
  // smaller cumulus in the high sky
  for (let i = 0; i < 5; i++) cloud(ctx, r, r() * w, hz * (0.18 + r() * 0.3), S * (0.25 + r() * 0.25), S * (0.05 + r() * 0.04), M, { lx: lxs, a: a * 0.7, depth: 0.3, n: 14 });
  if (sp && (M.id === 'day' || M.id === 'dusk')) {
    godRays(ctx, sp.x, sp.y, S * 1.3, M.sun.glow, M.id === 'dusk' ? 0.07 : 0.05, r, 24, 1.6, Math.PI / 2 + (sp.x > w / 2 ? 0.35 : -0.35));
  }
}

function volcano(ctx, w, h, M, L, r) {
  const { S, hz } = L;
  const vx = Math.min(w * 0.28, L.cliffW * 1.35), top = hz - S * 0.36, half = S * 0.42;
  const active = M.id === 'boss' || M.id === 'ragnarok';
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(vx - half * 1.6, hz + 2);
  ctx.quadraticCurveTo(vx - half * 0.5, hz - S * 0.08, vx - S * 0.05, top);
  ctx.lineTo(vx - S * 0.02, top + S * 0.008); ctx.lineTo(vx + S * 0.02, top + S * 0.006);
  ctx.lineTo(vx + S * 0.05, top + S * 0.002);
  ctx.quadraticCurveTo(vx + half * 0.5, hz - S * 0.08, vx + half * 1.6, hz + 2);
  ctx.closePath();
  ctx.fillStyle = vgrad(ctx, top, hz, [[0, tone(M, '#6a6e7a', 0.75)], [1, tone(M, '#8a929c', 0.85)]]);
  ctx.fill();
  ctx.clip();
  // snow gullies from the rim, irregular
  ctx.fillStyle = rgba(tone(M, '#f0f4f8', 0.6), active ? 0.2 : 0.75);
  ctx.beginPath();
  for (let i = 0; i < 34; i++) {
    const u = (r() - 0.5) * 2, x = vx + u * S * 0.045, y = top + S * 0.006;
    const len = S * (0.02 + Math.pow(r(), 1.5) * 0.14), wd = S * (0.002 + r() * 0.006);
    const ex = x + u * len * 0.9 + (r() - 0.5) * S * 0.02;
    ctx.moveTo(x - wd, y); ctx.quadraticCurveTo(x + u * len * 0.4 - wd, y + len * 0.5, ex, y + len); ctx.quadraticCurveTo(x + u * len * 0.4 + wd, y + len * 0.5, x + wd, y); ctx.closePath();
  }
  ctx.fill();
  ctx.fillStyle = rgba(M.shadow, 0.25);
  ctx.beginPath(); ctx.moveTo(vx, top); ctx.quadraticCurveTo(vx + half * 0.3, hz - S * 0.1, vx + half * 1.6, hz + 2); ctx.lineTo(vx + half * 2, top); ctx.closePath(); ctx.fill();
  if (active) {
    // glowing lava channels
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 5; i++) {
      let x = vx + (r() - 0.5) * S * 0.04, y = top + S * 0.01;
      ctx.beginPath(); ctx.moveTo(x, y);
      const dir = r() < 0.5 ? -1 : 1;
      for (let j = 0; j < 10; j++) { x += dir * S * (0.008 + r() * 0.02); y += S * (0.012 + r() * 0.01); ctx.lineTo(x, y); }
      ctx.strokeStyle = 'rgba(255,110,30,0.75)'; ctx.lineWidth = S * 0.004; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,60,10,0.25)'; ctx.lineWidth = S * 0.014; ctx.stroke();
    }
  }
  ctx.restore();
  if (active) {
    glow(ctx, vx, top, S * 0.25, '#ff5a1a', 0.55);
    // ash plume
    for (let i = 0; i < 26; i++) {
      const t = i / 26;
      drawPuff(ctx, M.id === 'ragnarok' ? '#2a0c08' : '#2a1020', vx + t * t * S * 0.5 + (r() - 0.5) * S * 0.05, top - t * S * 0.35, S * (0.03 + t * 0.1), S * (0.025 + t * 0.07), 0.55);
    }
  } else {
    for (let i = 0; i < 6; i++) drawPuff(ctx, M.cloud.lit, vx + i * i * S * 0.004, top - S * 0.01 - i * S * 0.012, S * (0.015 + i * 0.008), S * (0.012 + i * 0.004), 0.22 - i * 0.025);
  }
}

// ------------------------------------------------------------------ glacier

function glacierCap(ctx, w, h, M, L, r, lx) {
  const { S, hz } = L;
  const x0 = w - Math.max(w * 0.4, S * 0.6), x1 = w + S * 0.05;
  const base = hz - S * 0.03, top = hz - S * 0.2;
  const fn = (x) => { const u = clamp((x - x0) / (x1 - x0)); return lerp(base, top, Math.pow(Math.sin(u * Math.PI * 0.62), 0.8)) + fbm(x / S * 8, 71, 3) * S * 0.004; };
  ctx.save();
  ctx.beginPath(); ctx.moveTo(x0, base + S * 0.02);
  for (let x = x0; x <= x1; x += S * 0.01) ctx.lineTo(x, fn(x));
  ctx.lineTo(x1, base + S * 0.04); ctx.closePath();
  ctx.fillStyle = vgrad(ctx, top, base, [[0, tone(M, '#ffffff', 0.4)], [0.6, tone(M, '#dfe9f2', 0.45)], [1, tone(M, '#a9c2d8', 0.5)]]);
  ctx.fill();
  ctx.clip();
  // soft wind-scoured bands and blue hollows
  for (let i = 0; i < 26; i++) {
    const x = lerp(x0, x1, r()), y = fn(x) + r() * (base - fn(x));
    drawPuff(ctx, tone(M, i % 3 ? '#9cbad6' : '#ffffff', 0.4), x, y, S * (0.04 + r() * 0.08), S * (0.004 + r() * 0.006), 0.35);
  }
  ctx.restore();
  // crest light
  ctx.strokeStyle = rgba(M.light, 0.4); ctx.lineWidth = Math.max(1, S * 0.0015);
  ctx.beginPath(); for (let x = x0 + S * 0.05; x <= x1; x += S * 0.01) ctx.lineTo(x, fn(x) + 0.5); ctx.stroke();
}

function glacierTongue(ctx, w, h, M, L, r, lx) {
  const { S, hz } = L;
  const sx = w - Math.max(w * 0.16, S * 0.24), sy = hz - S * 0.1; // source in the gap
  const ex = w - Math.max(w * 0.21, S * 0.31), ey = hz + S * 0.03; // snout
  const cx = (sx + ex) / 2 + S * 0.04, cy = (sy + ey) / 2;
  const P = (t) => [(1 - t) * (1 - t) * sx + 2 * (1 - t) * t * cx + t * t * ex, (1 - t) * (1 - t) * sy + 2 * (1 - t) * t * cy + t * t * ey];
  const wid = (t) => S * (0.045 + 0.085 * Math.pow(t, 1.3));
  const N = 40;
  const side = (sg, t) => { const p = P(t); return [p[0] + sg * wid(t) + fbm(t * 7 + sg * 5, 33, 3) * S * 0.008, p[1]]; };
  // the ice
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i <= N; i++) { const [x, y] = side(-1, i / N); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
  const a = side(-1, 1), b = side(1, 1);
  ctx.bezierCurveTo(a[0] + S * 0.03, a[1] + S * 0.03, b[0] - S * 0.03, b[1] + S * 0.03, b[0], b[1]);
  for (let i = N; i >= 0; i--) { const [x, y] = side(1, i / N); ctx.lineTo(x, y); }
  ctx.closePath();
  ctx.fillStyle = vgrad(ctx, sy, ey + S * 0.03, [[0, tone(M, '#f6fafd', 0.4)], [0.55, tone(M, '#d2e2ee', 0.3)], [1, tone(M, '#8fb6d0', 0.25)]]);
  ctx.fill();
  ctx.strokeStyle = rgba(tone(M, '#3a3634', 0.3), 0.3); ctx.lineWidth = Math.max(1, S * 0.002); ctx.stroke();
  ctx.clip();
  // shaded flank
  for (let i = 0; i <= 12; i++) {
    const t = i / 12, p = P(t), wd = wid(t);
    drawPuff(ctx, tone(M, '#4f86b8', 0.25), p[0] - lx * wd * 0.8, p[1], wd * 0.7, wd * 0.5, 0.35);
  }
  // ogives: faint bands bowed downstream
  ctx.lineCap = 'round';
  for (let i = 3; i < 30; i++) {
    const t = i / 30, p = P(t), wd = wid(t);
    ctx.strokeStyle = rgba(tone(M, i % 2 ? '#8fb2d0' : '#ffffff', 0.25), 0.22);
    ctx.lineWidth = Math.max(0.8, wd * 0.06);
    ctx.beginPath(); ctx.moveTo(p[0] - wd, p[1] - wd * 0.04); ctx.quadraticCurveTo(p[0], p[1] + wd * 0.12, p[0] + wd, p[1] - wd * 0.04); ctx.stroke();
  }
  // crevasse fields: short horizontal dark-blue slits, densest at the icefall
  for (let i = 0; i < 160; i++) {
    const t = Math.pow(r(), 0.8), p = P(t), wd = wid(t);
    const u = (r() - 0.5) * 1.9, len = wd * (0.06 + r() * 0.16);
    const x = p[0] + u * wd, y = p[1] + (r() - 0.5) * S * 0.004 + u * u * wd * -0.04;
    ctx.strokeStyle = rgba(tone(M, '#1f4f80', 0.2), 0.35 + r() * 0.4);
    ctx.lineWidth = Math.max(0.6, S * (0.0008 + r() * 0.0016));
    ctx.beginPath(); ctx.moveTo(x - len / 2, y); ctx.quadraticCurveTo(x, y + len * 0.08, x + len / 2, y - len * 0.02); ctx.stroke();
  }
  // a single dark medial moraine
  ctx.beginPath();
  for (let i = 0; i <= N; i++) { const t = i / N, p = P(t), wd = wid(t); const x = p[0] - 0.25 * wd + fbm(t * 6, 77, 2) * S * 0.004; i ? ctx.lineTo(x, p[1]) : ctx.moveTo(x, p[1]); }
  ctx.strokeStyle = rgba(tone(M, '#2a2626', 0.3), 0.4); ctx.lineWidth = Math.max(1, S * 0.003); ctx.stroke();
  // dirty snout
  ctx.fillStyle = vgrad(ctx, ey - S * 0.03, ey + S * 0.03, [[0, 'rgba(60,54,50,0)'], [1, rgba(tone(M, '#3a3430', 0.25), 0.85)]]);
  ctx.fillRect(ex - S * 0.2, ey - S * 0.03, S * 0.4, S * 0.07);
  ctx.restore();
  // meltwater lagoon with icebergs
  const wB = wid(1);
  ellipse(ctx, ex, ey + S * 0.018, wB * 1.3, S * 0.014);
  ctx.fillStyle = vgrad(ctx, ey + S * 0.004, ey + S * 0.032, [[0, tone(M, '#6fb4c8', 0.3)], [1, tone(M, '#2a5c74', 0.3)]]);
  ctx.fill();
  ctx.fillStyle = rgba(M.light, 0.25); ellipse(ctx, ex, ey + S * 0.012, wB, S * 0.002); ctx.fill();
  for (let i = 0; i < 10; i++) {
    const bx = ex + (r() - 0.5) * wB * 2.2, by = ey + S * 0.018 + (r() - 0.5) * S * 0.012, bs = S * (0.003 + r() * 0.008);
    ctx.fillStyle = tone(M, i % 2 ? '#f0f8fc' : '#9fd6ea', 0.25);
    ctx.beginPath(); ctx.moveTo(bx - bs, by); ctx.lineTo(bx - bs * 0.4, by - bs * 0.8); ctx.lineTo(bx + bs * 0.5, by - bs * 0.6); ctx.lineTo(bx + bs, by); ctx.closePath(); ctx.fill();
  }
}

function lavaRivers(ctx, w, M, L, r) {
  const { S, hz } = L;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 4; i++) {
    let x = r() * w, y = hz - S * 0.05;
    ctx.beginPath(); ctx.moveTo(x, y);
    for (let j = 0; j < 12; j++) { x += (r() - 0.5) * S * 0.04; y += S * 0.006; ctx.lineTo(x, y); }
    ctx.strokeStyle = 'rgba(255,90,20,0.5)'; ctx.lineWidth = S * 0.006; ctx.stroke();
  }
  ctx.restore();
}

// ------------------------------------------------------------------ lava plain

const LAVA = '#1d1c20', MOSS = ['#5f7a33', '#7d9640', '#9fb255', '#c4c86e', '#4a6228'];

function plain(ctx, w, h, M, L, r) {
  const { S, hz, gy } = L;
  const sp = sunPos(w, h, M, hz);
  const lxs = sp ? clamp((sp.x - w / 2) / (w / 2), -1, 1) : 0.3;
  // base ground
  ctx.fillStyle = vgrad(ctx, hz, h, [[0, tone(M, '#56653e', 0.5)], [0.25, tone(M, '#435230', 0.25)], [1, tone(M, '#2a3320', 0)]]);
  ctx.fillRect(0, hz, w, h - hz);
  // river from the waterfall pool meandering towards the lagoon
  river(ctx, w, h, M, L, r);
  // rows of soft moss cushions over lava, far to near
  const rows = 34;
  for (let k = 0; k < rows; k++) {
    const t = Math.pow(k / rows, 1.6);
    const y = lerp(hz + S * 0.012, gy + S * 0.04, t);
    const sz = lerp(S * 0.007, S * 0.05, t);
    const dq = Math.round((1 - t) * 6) / 10; // quantised depth (sprite reuse)
    const sh = tone(M, '#1d2414', dq), md = tone(M, MOSS[(k % 3)], dq), lt = tone(M, MOSS[3], dq), li = tone(M, '#d4d48a', dq);
    const n = Math.round(w / sz * 0.85);
    for (let i = 0; i < n; i++) {
      const x = (i + r()) * w / n, yy = y + (r() - 0.5) * sz * 0.8, s = sz * (0.6 + r() * 0.9);
      drawPuff(ctx, sh, x, yy + s * 0.12, s * 1.15, s * 0.5, 0.85, 0.55);
      drawPuff(ctx, r() < 0.3 ? tone(M, MOSS[4], dq) : md, x, yy - s * 0.08, s, s * 0.42, 0.95, 0.65);
      drawPuff(ctx, lt, x + lxs * s * (0.1 + r() * 0.3), yy - s * (0.15 + r() * 0.15), s * (0.35 + r() * 0.4), s * (0.12 + r() * 0.1), 0.45, 0.3);
      if (r() < 0.15) drawPuff(ctx, li, x + lxs * s * 0.3, yy - s * 0.26, s * 0.3, s * 0.1, 0.5, 0.3);
    }
    // black lava teeth poking through
    if (t > 0.08) {
      for (let i = 0; i < n * 0.03; i++) lavaRock(ctx, r() * w, y + (r() - 0.5) * sz, sz * (0.2 + r() * 0.35), M, dq, r);
    }
  }
  // fine texture on the nearer half
  const y0 = lerp(hz, gy, 0.35);
  dabs(ctx, r, Math.round(w * (gy - y0) / (S * S) * 9000), () => { const y = lerp(y0, gy + S * 0.04, r()); return [r() * w, y, 0.4 + (y - y0) / (gy - y0)]; },
    [tone(M, '#a8b864', 0.05), tone(M, '#7e9644', 0.05), tone(M, '#2e3a1c', 0.05), tone(M, '#5d7434', 0.05)], S * 0.005, Math.max(0.7, S * 0.002), -Math.PI / 2, 0.8, 0.45);
  // drifting cloud shadows and sunlit patches
  if (M.id !== 'night') {
    for (let i = 0; i < 7; i++) {
      const y = lerp(hz + S * 0.02, gy, Math.pow(r(), 1.3)), k = (y - hz) / (gy - hz);
      drawPuff(ctx, i % 3 ? '#0e1408' : M.light, r() * w, y, S * (0.15 + r() * 0.3) * (0.4 + k), S * (0.02 + r() * 0.03) * (0.4 + k), i % 3 ? 0.28 : 0.12, 0.4);
    }
  }
  // aerial haze over the far plain
  hazeBand(ctx, w, hz - S * 0.01, lerp(hz, gy, 0.35), M.haze, 0.35);
}

function lavaRock(ctx, x, y, s, M, d, r) {
  ctx.beginPath();
  ctx.moveTo(x - s, y);
  const k = 5 + (r() * 3 | 0);
  for (let i = 1; i < k; i++) ctx.lineTo(x - s + (2 * s * i) / k + (r() - 0.5) * s * 0.3, y - s * (0.2 + r() * 0.35) * Math.sin(Math.PI * i / k));
  ctx.lineTo(x + s, y); ctx.closePath();
  ctx.fillStyle = tone(M, '#151417', d); ctx.fill();
  ctx.fillStyle = rgba(tone(M, '#4a4a54', d), 0.6);
  ctx.beginPath(); ctx.moveTo(x - s * 0.2, y - s * 0.5); ctx.lineTo(x + s * 0.3, y - s * 0.55); ctx.lineTo(x + s * 0.1, y - s * 0.2); ctx.closePath(); ctx.fill();
}

/** Near boulder: black lava with a moss cushion and texture. */
function hummock(ctx, x, y, s, M, d, r, t) {
  const pts = [];
  const n = 8;
  for (let i = 0; i < n; i++) {
    const a = Math.PI + (i / (n - 1)) * Math.PI;
    pts.push([x + Math.cos(a) * s * (0.85 + r() * 0.35), y + Math.sin(a) * s * (0.5 + r() * 0.3)]);
  }
  pts.push([x + s * 0.8, y + s * 0.2], [x - s * 0.8, y + s * 0.2]);
  blob(ctx, pts, 0.55);
  ctx.fillStyle = tone(M, LAVA, d);
  ctx.fill();
  ctx.save();
  ctx.clip();
  // moss cushion: soft layered puffs on the top
  const md = tone(M, MOSS[(r() * 3) | 0], d), lt = tone(M, MOSS[3], d), sh = tone(M, '#26301a', d);
  for (let i = 0; i < 9; i++) {
    const px = x + (r() - 0.5) * s * 1.6, py = y - s * (0.2 + r() * 0.45), ps = s * (0.3 + r() * 0.4);
    drawPuff(ctx, sh, px, py + ps * 0.3, ps * 1.1, ps * 0.6, 0.6, 0.6);
    drawPuff(ctx, md, px, py, ps, ps * 0.55, 0.95, 0.7);
    drawPuff(ctx, lt, px + ps * 0.2, py - ps * 0.25, ps * 0.55, ps * 0.28, 0.65, 0.3);
  }
  if (s > 8) {
    const cols = [tone(M, MOSS[3], d), tone(M, MOSS[2], d), tone(M, MOSS[4], d), tone(M, '#d8d890', d)];
    const S2 = Math.max(s, 1);
    dabs(ctx, r, Math.round(S2 * 2.5), () => [x + (r() - 0.5) * s * 1.8, y - r() * s * 0.8], cols, Math.min(s * 0.05, 7), Math.max(0.8, Math.min(s * 0.03, 2.2)), -Math.PI / 2, 3, 0.7);
    // bare lava showing at the bottom
    ctx.fillStyle = vgrad(ctx, y - s * 0.1, y + s * 0.2, [[0, rgba(tone(M, LAVA, d), 0)], [1, rgba(tone(M, LAVA, d), 0.9)]]);
    ctx.fillRect(x - s * 1.3, y - s * 0.1, s * 2.6, s * 0.4);
  }
  ctx.restore();
}

function river(ctx, w, h, M, L, r) {
  const { S, hz, gy } = L;
  const pts = [];
  const x0 = L.wfx, y0 = L.poolY, x1 = w - Math.max(w * 0.2, S * 0.3), y1 = hz + S * 0.05;
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    pts.push([lerp(x0, x1, t) + Math.sin(t * 9) * S * 0.04 * (1 - t), lerp(y0, y1, Math.pow(t, 0.6))]);
  }
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const [wd, c, a] of [[0.024, '#2b3a3c', 1], [0.016, M.water[1], 1], [0.009, M.water[0], 0.9], [0.003, M.light, 0.35]]) {
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) {
      const t = i / 24;
      ctx.lineTo(pts[i][0], pts[i][1]);
    }
    ctx.strokeStyle = rgba(tone(M, c, 0.2), a);
    ctx.lineWidth = S * wd * 0.7;
    ctx.stroke();
  }
  ctx.restore();
}

// ------------------------------------------------------------------ geyser field

function geyserField(ctx, w, h, M, L, r) {
  const { S, gx, gyy } = L;
  const sc = S * 0.11;
  // silica sinter apron, stained with sulphur
  for (let i = 0; i < 26; i++) {
    const a = r() * TAU, d = Math.sqrt(r());
    drawPuff(ctx, tone(M, i % 4 === 0 ? '#c8913c' : i % 4 === 1 ? '#a89c84' : '#d8d2c0', 0.3), gx + Math.cos(a) * d * sc * 1.7, gyy + Math.sin(a) * d * sc * 0.3, sc * (0.35 + r() * 0.4), sc * (0.1 + r() * 0.1), 0.75, 0.6);
  }
  dabs(ctx, r, 140, () => { const a = r() * TAU, d = Math.sqrt(r()); return [gx + Math.cos(a) * d * sc * 1.8, gyy + Math.sin(a) * d * sc * 0.32]; }, [tone(M, '#d29a3a', 0.25), tone(M, '#b86a2a', 0.25), tone(M, '#eee8da', 0.25), tone(M, '#7a7060', 0.25)], sc * 0.06, Math.max(0.7, sc * 0.02), 0, 0.4, 0.55);
  // pools: turquoise hot springs
  const pools = [[gx - sc * 1.1, gyy + sc * 0.08, 0.55], [gx + sc * 0.95, gyy + sc * 0.12, 0.42], [gx + sc * 0.1, gyy + sc * 0.22, 0.3]];
  for (const [px, py, s] of pools) {
    ellipse(ctx, px, py, sc * s, sc * s * 0.24);
    ctx.fillStyle = tone(M, '#e8e4d8', 0.2); ctx.fill();
    ellipse(ctx, px, py, sc * s * 0.86, sc * s * 0.19);
    const g = ctx.createRadialGradient(px, py, 0, px, py, sc * s);
    g.addColorStop(0, tone(M, '#1c7fa0', 0.1)); g.addColorStop(0.5, tone(M, '#2fb6c4', 0.15)); g.addColorStop(1, tone(M, '#9ae2dc', 0.15));
    ctx.fillStyle = g; ctx.fill();
    ctx.fillStyle = rgba(M.light, 0.25); ellipse(ctx, px - sc * s * 0.2, py - sc * s * 0.06, sc * s * 0.4, sc * s * 0.03); ctx.fill();
  }
  // the geyser vent: a low mound with a dark bore
  ellipse(ctx, gx, gyy - sc * 0.02, sc * 0.35, sc * 0.1);
  ctx.fillStyle = tone(M, '#d8d2c2', 0.2); ctx.fill();
  ellipse(ctx, gx, gyy - sc * 0.03, sc * 0.16, sc * 0.045);
  ctx.fillStyle = tone(M, '#2a8ea8', 0.1); ctx.fill();
}

// ------------------------------------------------------------------ waterfall cliff

function cliff(ctx, w, h, M, L, r, lx) {
  const { S, hz, cliffW, cliffTop, wfx, poolY } = L;
  const baseY = poolY + S * 0.02;
  // outline of the cliff block (left side), with an alcove for the fall
  const edge = [];
  edge.push([-10, cliffTop - S * 0.02]);
  for (let x = 0; x <= cliffW; x += S * 0.02) edge.push([x, cliffTop + fbm(x / S * 5, 51, 3) * S * 0.015 + Math.pow(x / cliffW, 3) * S * 0.04]);
  const rightX = cliffW + S * 0.06;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-10, baseY + S * 0.05);
  for (const p of edge) ctx.lineTo(p[0], p[1]);
  ctx.quadraticCurveTo(cliffW + S * 0.03, cliffTop + S * 0.12, rightX, baseY);
  ctx.lineTo(-10, baseY);
  ctx.closePath();
  ctx.fillStyle = vgrad(ctx, cliffTop, baseY, [[0, tone(M, '#2b2c31', 0.1)], [1, tone(M, '#18181c', 0.12)]]);
  ctx.fill();
  ctx.clip();
  // basalt columns: vertical prisms with lit and shaded faces
  const cw = S * 0.018;
  const lit = tone(M, '#4a4c55', 0.08), mid = tone(M, '#2e3036', 0.08), dk = tone(M, '#111114', 0.08);
  for (let x = -cw; x < rightX + cw; x += cw * (0.8 + r() * 0.5)) {
    const top = cliffTop + S * 0.02 + r() * S * 0.03;
    const nearFall = Math.abs(x - wfx) < S * 0.12;
    const bot = nearFall ? top + S * (0.06 + r() * 0.1) : baseY + S * 0.1; // hanging columns in the alcove
    const ww = cw * (0.85 + r() * 0.3);
    ctx.fillStyle = mid; ctx.fillRect(x, top, ww, bot - top);
    ctx.fillStyle = lx > 0 ? lit : dk; ctx.fillRect(x + (lx > 0 ? ww * 0.55 : 0), top, ww * 0.45, bot - top);
    ctx.fillStyle = rgba(lx > 0 ? '#000000' : M.light, 0.25); ctx.fillRect(x + (lx > 0 ? 0 : ww * 0.6), top, ww * 0.12, bot - top);
    // joints (horizontal cracks)
    ctx.fillStyle = rgba('#000000', 0.45);
    for (let y = top + r() * S * 0.05; y < bot; y += S * (0.03 + r() * 0.06)) ctx.fillRect(x, y, ww, Math.max(1, S * 0.0018));
    if (nearFall) {
      // hexagonal underside of a hanging column
      ctx.fillStyle = tone(M, '#5a5c64', 0.1);
      ctx.beginPath(); ctx.moveTo(x, bot); ctx.lineTo(x + ww * 0.25, bot + ww * 0.25); ctx.lineTo(x + ww * 0.75, bot + ww * 0.25); ctx.lineTo(x + ww, bot); ctx.closePath(); ctx.fill();
    }
  }
  // dark alcove behind the fall
  const g = ctx.createRadialGradient(wfx, (cliffTop + baseY) / 2 + S * 0.05, 0, wfx, (cliffTop + baseY) / 2, S * 0.2);
  g.addColorStop(0, 'rgba(0,0,0,0.65)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(wfx - S * 0.25, cliffTop, S * 0.5, baseY - cliffTop + S * 0.1);
  // moss patches on ledges and wet streaks below the rim
  for (let i = 0; i < 40; i++) {
    const x = r() * rightX, y = cliffTop + Math.pow(r(), 1.5) * (baseY - cliffTop);
    if (Math.abs(x - wfx) < S * 0.06) continue;
    drawPuff(ctx, tone(M, i % 2 ? '#4d6a2a' : '#6f8c3a', 0.1), x, y, S * (0.015 + r() * 0.03), S * (0.003 + r() * 0.005), 0.35, 0.3);
  }
  ctx.fillStyle = vgrad(ctx, cliffTop, cliffTop + S * 0.12, [[0, rgba(tone(M, '#3c5a24', 0.1), 0.6)], [1, 'rgba(0,0,0,0)']]);
  ctx.fillRect(0, cliffTop, rightX, S * 0.12);
  ctx.restore();
  // mossy top edge with grass
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-10, cliffTop - S * 0.06);
  for (const p of edge) ctx.lineTo(p[0], p[1] - S * 0.008);
  for (let i = edge.length - 1; i >= 0; i--) ctx.lineTo(edge[i][0], edge[i][1] + S * 0.018 + hash(i) * S * 0.015);
  ctx.closePath();
  ctx.fillStyle = tone(M, '#5d7a34', 0.12); ctx.fill();
  ctx.restore();
  grass(ctx, r, 0, cliffW, (x) => cliffTop + fbm(x / S * 5, 51, 3) * S * 0.015 + Math.pow(x / cliffW, 3) * S * 0.04 - S * 0.006, S * 0.02, [tone(M, '#7c9a40', 0.12), tone(M, '#a8b858', 0.12), tone(M, '#4c6a28', 0.12)], 0.8);
  // static waterfall body (animated streaks drawn on top)
  ctx.save();
  const fw = S * 0.028, top = cliffTop + S * 0.012;
  ctx.beginPath();
  ctx.moveTo(wfx - fw * 0.5, top);
  ctx.lineTo(wfx + fw * 0.5, top);
  ctx.lineTo(wfx + fw * 0.8, poolY);
  ctx.lineTo(wfx - fw * 0.8, poolY);
  ctx.closePath();
  ctx.fillStyle = hgradFall(ctx, wfx, fw, M);
  ctx.fill();
  ctx.restore();
  // plunge pool
  ellipse(ctx, wfx, poolY + S * 0.012, S * 0.09, S * 0.022);
  ctx.fillStyle = vgrad(ctx, poolY - S * 0.01, poolY + S * 0.035, [[0, tone(M, '#4e8ea0', 0.1)], [1, tone(M, '#1b3a48', 0.1)]]);
  ctx.fill();
  for (let i = 0; i < 6; i++) drawPuff(ctx, tone(M, '#ffffff', 0.1), wfx + (r() - 0.5) * S * 0.08, poolY - r() * S * 0.03, S * 0.04, S * 0.025, 0.25);
  // boulders around the pool
  // mossy talus along the foot of the cliff
  const md = tone(M, MOSS[1], 0.1), sh = tone(M, '#1d2414', 0.1), lt = tone(M, MOSS[3], 0.1);
  for (let k = 0; k < 4; k++) {
    for (let x = -S * 0.02; x < rightX + S * 0.12; x += S * 0.018) {
      if (k < 2 && Math.abs(x - wfx) < S * 0.1) continue;
      const y = baseY - S * 0.012 + k * S * 0.012 + r() * S * 0.008, s2 = S * (0.014 + r() * 0.012);
      drawPuff(ctx, sh, x, y + s2 * 0.2, s2 * 1.2, s2 * 0.55, 0.9, 0.55);
      drawPuff(ctx, md, x, y - s2 * 0.1, s2, s2 * 0.45, 0.95, 0.65);
      drawPuff(ctx, lt, x + s2 * 0.2, y - s2 * 0.25, s2 * 0.5, s2 * 0.18, 0.55, 0.35);
    }
  }
  for (let i = 0; i < 9; i++) {
    const bx = wfx + (r() - 0.5) * S * 0.26, by = poolY + S * 0.035 + r() * S * 0.02, bs = S * (0.01 + r() * 0.018);
    hummock(ctx, bx, by, bs, M, 0.1, r, 0.5);
  }
}
function hgradFall(ctx, x, fw, M) {
  const g = ctx.createLinearGradient(x - fw, 0, x + fw, 0);
  g.addColorStop(0, rgba(tone(M, '#b8d4e0', 0.05), 0.5));
  g.addColorStop(0.35, rgba(tone(M, '#ffffff', 0.05), 0.95));
  g.addColorStop(0.7, rgba(tone(M, '#dfeef4', 0.05), 0.9));
  g.addColorStop(1, rgba(tone(M, '#8fb0c0', 0.05), 0.5));
  return g;
}

// ------------------------------------------------------------------ turf hut

function hut(ctx, M, L, r) {
  const { S, hutX: x, hutY: y } = L;
  const s = S * 0.17;
  ctx.save();
  // ground shadow
  ellipse(ctx, x, y + s * 0.04, s * 0.9, s * 0.12); ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fill();
  // turf walls (side), herringbone strips
  const wl = x - s * 0.75, wr = x + s * 0.55, wt = y - s * 0.32;
  ctx.beginPath(); ctx.moveTo(wl, y); ctx.lineTo(wl + s * 0.04, wt); ctx.lineTo(wr, wt); ctx.lineTo(wr, y); ctx.closePath();
  ctx.fillStyle = tone(M, '#5a4a32', 0.15); ctx.fill();
  ctx.save(); ctx.clip();
  ctx.strokeStyle = rgba(tone(M, '#2e2418', 0.15), 0.8); ctx.lineWidth = Math.max(0.8, s * 0.012);
  for (let row = 0; row < 4; row++) {
    const yy = wt + (y - wt) * (row + 0.5) / 4, dir = row % 2 ? 1 : -1;
    ctx.beginPath();
    for (let xx = wl; xx < wr; xx += s * 0.06) { ctx.moveTo(xx, yy - s * 0.035); ctx.lineTo(xx + dir * s * 0.04, yy + s * 0.035); }
    ctx.stroke();
  }
  ctx.fillStyle = rgba('#000000', 0.25); ctx.fillRect(wl, wt, wr - wl, s * 0.05);
  ctx.restore();
  // roof: rounded turf mound with grass
  ctx.beginPath();
  ctx.moveTo(wl - s * 0.08, wt + s * 0.04);
  ctx.bezierCurveTo(wl - s * 0.02, wt - s * 0.34, wr - s * 0.1, wt - s * 0.36, wr + s * 0.05, wt + s * 0.02);
  ctx.closePath();
  ctx.fillStyle = vgrad(ctx, wt - s * 0.3, wt, [[0, tone(M, '#8fa64a', 0.12)], [1, tone(M, '#4f6a2a', 0.15)]]);
  ctx.fill();
  dabs(ctx, r, 120, () => [lerp(wl, wr, r()), wt - s * 0.25 * r()], [tone(M, '#b4c262', 0.12), tone(M, '#6f8a38', 0.12), tone(M, '#c9b860', 0.12)], s * 0.03, Math.max(0.8, s * 0.01), -Math.PI / 2, 1.2, 0.9);
  // gable front: tarred planks, door, small window
  const gx0 = wr - s * 0.04, gx1 = wr + s * 0.34, ridge = wt - s * 0.3;
  ctx.beginPath(); ctx.moveTo(gx0, y); ctx.lineTo(gx0, wt); ctx.lineTo((gx0 + gx1) / 2, ridge); ctx.lineTo(gx1, wt); ctx.lineTo(gx1, y); ctx.closePath();
  ctx.fillStyle = tone(M, '#4a3828', 0.12); ctx.fill();
  ctx.save(); ctx.clip();
  ctx.strokeStyle = rgba(tone(M, '#1e150e', 0.1), 0.9); ctx.lineWidth = Math.max(0.6, s * 0.008);
  ctx.beginPath(); for (let xx = gx0; xx < gx1; xx += s * 0.045) { ctx.moveTo(xx, ridge); ctx.lineTo(xx, y); } ctx.stroke();
  ctx.fillStyle = rgba(M.light, 0.12); ctx.fillRect(gx0, ridge, (gx1 - gx0) * 0.3, y - ridge);
  ctx.restore();
  // barge boards crossing at the top
  ctx.strokeStyle = tone(M, '#2a1d12', 0.1); ctx.lineWidth = s * 0.03; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(gx0 - s * 0.02, wt + s * 0.02); ctx.lineTo((gx0 + gx1) / 2 + s * 0.04, ridge - s * 0.04); ctx.moveTo(gx1 + s * 0.02, wt + s * 0.02); ctx.lineTo((gx0 + gx1) / 2 - s * 0.04, ridge - s * 0.04); ctx.stroke();
  // door
  const dx = (gx0 + gx1) / 2;
  ctx.fillStyle = tone(M, '#1a120c', 0.1);
  ctx.beginPath(); ctx.moveTo(dx - s * 0.06, y); ctx.lineTo(dx - s * 0.06, y - s * 0.17); ctx.quadraticCurveTo(dx, y - s * 0.21, dx + s * 0.06, y - s * 0.17); ctx.lineTo(dx + s * 0.06, y); ctx.fill();
  // window (glows at night)
  const night = M.fire > 1;
  ctx.fillStyle = night ? '#ffb24a' : tone(M, '#141010', 0.1);
  ctx.fillRect(dx - s * 0.025, wt - s * 0.12, s * 0.05, s * 0.04);
  if (night) { glow(ctx, dx, wt - s * 0.1, s * 0.25, '#ff9a30', 0.35); glow(ctx, dx, y - s * 0.05, s * 0.3, '#ff9a30', 0.15); }
  // wood pile and a stone wall
  for (let i = 0; i < 5; i++) {
    ellipse(ctx, wl + s * 0.1 + i * s * 0.05, y - s * 0.03 - (i % 2) * s * 0.03, s * 0.03, s * 0.025);
    ctx.fillStyle = tone(M, i % 2 ? '#8a6a44' : '#6a5034', 0.12); ctx.fill();
  }
  ctx.restore();
}

// ------------------------------------------------------------------ foreground

function foreground(ctx, w, h, M, L, r) {
  const { S, gy } = L;
  // ground strip where the characters stand
  ctx.save();
  ctx.beginPath(); ctx.moveTo(0, gy - S * 0.02);
  for (let x = 0; x <= w; x += S * 0.02) ctx.lineTo(x, gy - S * 0.015 + fbm(x / S * 4, 61, 3) * S * 0.012);
  ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath();
  ctx.fillStyle = vgrad(ctx, gy - S * 0.03, h, [[0, tone(M, '#4f6a2c', 0)], [0.5, tone(M, '#36481e', 0)], [1, tone(M, '#1e2614', 0)]]);
  ctx.fill();
  ctx.clip();
  for (let i = 0; i < w / S * 30; i++) drawPuff(ctx, tone(M, i % 2 ? '#5f7c32' : '#2c3a18', 0), r() * w, gy + r() * (h - gy), S * (0.05 + r() * 0.08), S * (0.01 + r() * 0.015), 0.5, 0.5);
  dabs(ctx, r, Math.round(w * (h - gy) / (S * S) * 26000), () => [r() * w, gy - S * 0.02 + r() * (h - gy + S * 0.02)], [tone(M, '#6f8a3a', 0), tone(M, '#93a64e', 0), tone(M, '#34461c', 0), tone(M, '#4e6a2a', 0), tone(M, '#b0b060', 0)], S * 0.01, Math.max(0.8, S * 0.0022), -Math.PI / 2, 0.9, 0.75);
  ctx.restore();
  grass(ctx, r, 0, w, (x) => gy - S * 0.012 + fbm(x / S * 4, 61, 3) * S * 0.012, S * 0.022, [tone(M, '#7a9442', 0), tone(M, '#a8ae5e', 0), tone(M, '#4e6a28', 0), tone(M, '#b8a456', 0)], 1.4);
  // big mossy boulders at the corners (frame)
  const corner = (x, y, s) => {
    hummock(ctx, x, y, s, M, 0, r, 1);
    hummock(ctx, x + s * 0.7, y + s * 0.25, s * 0.6, M, 0, r, 1);
  };
  corner(-S * 0.02, h * 0.99, S * 0.16);
  corner(w + S * 0.03, h * 1.0, S * 0.18);
  corner(w * 0.22, h * 1.03, S * 0.07);
  corner(w * 0.8, h * 1.03, S * 0.08);
  // cotton grass and arctic thyme
  for (let i = 0; i < Math.round(w / S * 40); i++) {
    const x = r() * w, y = gy + r() * (h - gy) * 0.9, s = S * (0.0025 + r() * 0.003) * (0.6 + (y - gy) / (h - gy));
    ctx.strokeStyle = tone(M, '#6a7a3a', 0); ctx.lineWidth = Math.max(0.6, s * 0.3);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + s, y - s * 3, x + s * 0.5, y - s * 5); ctx.stroke();
    if (i % 3) { ctx.fillStyle = tone(M, '#f4f2ea', 0); ellipse(ctx, x + s * 0.5, y - s * 5.4, s * 0.9, s * 0.8); ctx.fill(); }
    else { ctx.fillStyle = tone(M, '#b05aa0', 0); ellipse(ctx, x, y - s * 0.4, s * 1.2, s * 0.6); ctx.fill(); }
  }
}

// ------------------------------------------------------------------ horses (animated)

const COATS = [
  { body: '#8a4a24', mane: '#e8d4a0', leg: '#5a2e16' }, // chestnut, flaxen mane
  { body: '#2a2420', mane: '#141010', leg: '#181412' }, // black
  { body: '#c9a66a', mane: '#3a2a1c', leg: '#3a2a1c' }, // dun
  { body: '#d8d4cc', mane: '#f2efe8', leg: '#a8a49c' }, // grey
  { body: '#6a4a34', mane: '#2a1c12', leg: '#2a1c12' }, // bay
];

function horse(ctx, x, y, s, dir, coat, M, t, ph, graze) {
  ctx.save();
  ctx.translate(x, y); ctx.scale(dir * s, s);
  const body = tone(M, coat.body), dark = tone(M, mix(coat.body, '#000000', 0.4)), lit = tone(M, mix(coat.body, '#ffffff', 0.25));
  const mane = tone(M, coat.mane), leg = tone(M, coat.leg);
  // grazing cycle: head lowered, occasionally lifted
  const cyc = (t * 0.12 + ph) % 1;
  const lift = graze ? clamp(Math.sin(cyc * TAU) * 3 - 2.2) : 1;
  const nod = Math.sin(t * 1.7 + ph * 9) * 0.02;
  const swish = Math.sin(t * 2.3 + ph * 5) * 0.12 + Math.sin(t * 5.1 + ph) * 0.04;
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ellipse(ctx, 0, 0.01, 0.75, 0.06); ctx.fill();
  // far legs
  ctx.fillStyle = mix(leg, '#000000', 0.25);
  legPath(ctx, -0.38, -0.46, -0.34, 0, 0.09); legPath(ctx, 0.36, -0.46, 0.42, 0, 0.085);
  // tail
  ctx.fillStyle = mane;
  ctx.beginPath(); ctx.moveTo(-0.58, -0.66);
  ctx.bezierCurveTo(-0.78, -0.6, -0.72 + swish, -0.25, -0.66 + swish * 1.6, -0.05);
  ctx.lineTo(-0.56 + swish * 1.4, -0.06);
  ctx.bezierCurveTo(-0.6 + swish, -0.3, -0.62, -0.5, -0.52, -0.6); ctx.closePath(); ctx.fill();
  // body (barrel), stocky
  ctx.beginPath();
  ctx.moveTo(-0.6, -0.62);
  ctx.bezierCurveTo(-0.62, -0.82, -0.4, -0.86, -0.15, -0.8);
  ctx.bezierCurveTo(0.1, -0.84, 0.35, -0.86, 0.48, -0.78);
  ctx.bezierCurveTo(0.6, -0.7, 0.58, -0.52, 0.5, -0.44);
  ctx.bezierCurveTo(0.3, -0.38, -0.2, -0.36, -0.42, -0.42);
  ctx.bezierCurveTo(-0.56, -0.44, -0.62, -0.5, -0.6, -0.62);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, -0.86, 0, -0.38);
  g.addColorStop(0, lit); g.addColorStop(0.45, body); g.addColorStop(1, dark);
  ctx.fillStyle = g; ctx.fill();
  // near legs with shaggy fetlocks
  ctx.fillStyle = leg;
  legPath(ctx, -0.45, -0.48, -0.47, 0, 0.1); legPath(ctx, 0.42, -0.48, 0.34, 0, 0.095);
  ctx.fillStyle = tone(M, '#1a1412');
  for (const hx of [-0.47, 0.34, -0.34, 0.42]) { ctx.fillRect(hx - 0.05, -0.035, 0.1, 0.035); }
  // neck + head
  const hx = lerp(0.82, 0.72, lift), hy = lerp(-0.12, -1.12, lift) + nod;
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0.3, -0.82);
  ctx.quadraticCurveTo(lerp(0.62, 0.5, lift), lerp(-0.85, -1.05, lift), hx - 0.06, hy - 0.06);
  ctx.lineTo(hx + 0.08, hy + 0.06);
  ctx.quadraticCurveTo(lerp(0.72, 0.68, lift), lerp(-0.55, -0.8, lift), 0.55, -0.5);
  ctx.closePath(); ctx.fill();
  // head: angled down to graze, forward when lifted
  ctx.save(); ctx.translate(hx, hy); ctx.rotate(lerp(1.25, 0.55, lift));
  ctx.beginPath(); ctx.moveTo(-0.08, -0.06);
  ctx.bezierCurveTo(0.05, -0.1, 0.25, -0.08, 0.3, -0.02);
  ctx.bezierCurveTo(0.33, 0.04, 0.3, 0.08, 0.22, 0.08);
  ctx.bezierCurveTo(0.12, 0.08, 0.02, 0.1, -0.08, 0.08); ctx.closePath();
  ctx.fillStyle = body; ctx.fill();
  ctx.fillStyle = dark; ellipse(ctx, 0.27, 0.03, 0.04, 0.04); ctx.fill();
  ctx.fillStyle = '#0c0a08'; ellipse(ctx, 0.04, -0.04, 0.018, 0.014); ctx.fill();
  // ears
  ctx.fillStyle = dark; ctx.beginPath(); ctx.moveTo(-0.06, -0.06); ctx.lineTo(-0.1, -0.15); ctx.lineTo(-0.01, -0.08); ctx.fill();
  // forelock
  ctx.fillStyle = mane; ctx.beginPath(); ctx.moveTo(-0.08, -0.08); ctx.quadraticCurveTo(0.04, -0.12, 0.1, -0.02); ctx.quadraticCurveTo(0.02, -0.04, -0.06, 0.0); ctx.fill();
  ctx.restore();
  // thick mane along the neck
  ctx.fillStyle = mane;
  ctx.beginPath();
  ctx.moveTo(0.26, -0.84);
  ctx.quadraticCurveTo(lerp(0.6, 0.46, lift), lerp(-0.92, -1.12, lift), hx - 0.1, hy - 0.08);
  ctx.quadraticCurveTo(lerp(0.66, 0.58, lift), lerp(-0.7, -0.92, lift), 0.36, -0.7 + Math.sin(t * 2 + ph) * 0.01);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = mix(mane, '#000000', 0.3); ctx.lineWidth = 0.012;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) { const u = i / 6; const mx = lerp(0.3, hx - 0.08, u), my = lerp(-0.82, hy - 0.06, u); ctx.moveTo(mx, my); ctx.lineTo(mx + 0.05, my + 0.08); }
  ctx.stroke();
  ctx.restore();
}
function legPath(ctx, x0, y0, x1, y1, wd) {
  ctx.beginPath();
  ctx.moveTo(x0 - wd / 2, y0);
  ctx.quadraticCurveTo(x0 + wd * 0.2, (y0 + y1) / 2, x1 - wd * 0.35, y1 - 0.03);
  ctx.lineTo(x1 + wd * 0.4, y1 - 0.03);
  ctx.quadraticCurveTo(x0 + wd * 0.8, (y0 + y1) / 2, x0 + wd / 2, y0);
  ctx.closePath(); ctx.fill();
}

function horseList(w, h, L) {
  const { S, hz, gy, portrait } = L;
  const yA = portrait ? h * 0.82 : hz + (gy - hz) * 0.55, yB = portrait ? h * 0.8 : hz + (gy - hz) * 0.42;
  return [
    { x: Math.max(w * 0.06, S * 0.1), y: yA + S * 0.02, s: S * 0.08, dir: 1, c: 0, ph: 0.1, g: true },
    { x: Math.max(w * 0.16, S * 0.28), y: yA - S * 0.01, s: S * 0.07, dir: -1, c: 3, ph: 0.55, g: true },
    { x: Math.max(w * 0.23, S * 0.38), y: yB, s: S * 0.05, dir: 1, c: 2, ph: 0.3, g: true },
    { x: w - Math.max(w * 0.12, S * 0.2), y: portrait ? h * 0.84 : hz + (gy - hz) * 0.75, s: S * 0.075, dir: -1, c: 1, ph: 0.8, g: true },
    { x: w - Math.max(w * 0.27, S * 0.4), y: yB - S * 0.01, s: S * 0.045, dir: 1, c: 4, ph: 0.65, g: false },
  ];
}

// ------------------------------------------------------------------ animated layer

function drawAnim(ctx, w, h, t, o = {}) {
  const M = moodOf(o), L = layout(w, h), { S, hz, gy } = L;
  if (M.aurora) auroraShimmer(ctx, w, hz, t, 1);
  // lightning far away
  if (M.lightning) {
    const f = flash(t, o.seed || 1, M.id === 'storm' ? 6 : 9);
    if (f.a > 0) bolt(ctx, w * (0.15 + 0.7 * hash(f.k)), 0, hz * (0.7 + 0.3 * hash(f.k + 1)), f.k, f.a, M.lightning === 'violet' ? '#e0b0ff' : M.lightning === 'fire' ? '#ffd090' : '#eef4ff', S);
  }
  // volcano glow pulse and lava fountain
  if (M.id === 'boss' || M.id === 'ragnarok') {
    const vx = Math.min(w * 0.28, L.cliffW * 1.35), top = hz - S * 0.36;
    const p = 0.6 + 0.4 * Math.sin(t * 2.1) * Math.sin(t * 0.7);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    glow(ctx, vx, top, S * 0.14, '#ff6a20', 0.35 * p);
    ctx.fillStyle = 'rgba(255,170,60,0.9)';
    for (let i = 0; i < 24; i++) {
      const ph = (t * 0.6 + hash(i)) % 1, a = (hash(i + 3) - 0.5) * 1.4;
      const x = vx + Math.sin(a) * ph * S * 0.08, y = top - Math.sin(ph * Math.PI) * S * (0.05 + hash(i + 7) * 0.06);
      ctx.fillRect(x, y, S * 0.003, S * 0.003);
    }
    ctx.restore();
  }
  waterfallAnim(ctx, M, L, t);
  geyserAnim(ctx, M, L, t);
  // smoke from the hut
  const s = S * 0.17;
  plume(ctx, L.hutX - s * 0.2, L.hutY - s * 0.6, t, { n: 9, life: 7, rise: S * 0.2, wind: 0.6 + M.wind, s0: S * 0.012, s1: S * 0.05, color: M.id === 'night' ? '#3a4050' : '#b8b4ae', a: 0.35 });
  // horses
  for (const hs of horseList(w, h, L)) horse(ctx, hs.x, hs.y, hs.s, hs.dir, COATS[hs.c], M, t, hs.ph, hs.g);
  // birds: ravens/crows for boss and ragnarok, a pair of gulls otherwise
  if (M.crows) {
    birds(ctx, t, [
      { x: w * 0.12, y: hz * 0.4, rx: S * 0.12, ry: S * 0.04, sp: 0.5, s: S * 0.02, ph: 0 },
      { x: w * 0.15, y: hz * 0.32, rx: S * 0.1, ry: S * 0.05, sp: 0.62, s: S * 0.016, ph: 2 },
      { x: w * 0.86, y: hz * 0.3, rx: S * 0.14, ry: S * 0.04, sp: 0.45, s: S * 0.022, ph: 1 },
      { x: w * 0.9, y: hz * 0.45, rx: S * 0.09, ry: S * 0.03, sp: 0.7, s: S * 0.014, ph: 4 },
      { x: w * 0.82, y: hz * 0.22, rx: S * 0.1, ry: S * 0.04, sp: 0.55, s: S * 0.012, ph: 3 },
    ], '#120a10');
  } else if (M.id === 'day' || M.id === 'dusk') {
    birds(ctx, t, [
      { x: w * 0.85, y: hz * 0.42, rx: S * 0.08, ry: S * 0.02, sp: 0.3, s: S * 0.012, ph: 0 },
      { x: w * 0.88, y: hz * 0.47, rx: S * 0.07, ry: S * 0.02, sp: 0.33, s: S * 0.01, ph: 1.2 },
    ], rgba(tone(M, '#e8ecf0', 0.2), 0.85), 'eagle');
  }
}

function waterfallAnim(ctx, M, L, t) {
  const { S, cliffTop, wfx, poolY } = L;
  const top = cliffTop + S * 0.012, fw = S * 0.028;
  ctx.save();
  ctx.lineCap = 'round';
  const white = tone(M, '#ffffff', 0.05);
  for (let i = 0; i < 9; i++) {
    const u = (i / 8 - 0.5);
    ctx.setLineDash([S * (0.02 + hash(i) * 0.04), S * (0.015 + hash(i + 3) * 0.03)]);
    ctx.lineDashOffset = -t * S * (0.5 + hash(i + 5) * 0.3);
    ctx.strokeStyle = rgba(i % 3 ? white : tone(M, '#a8c8d8', 0.05), 0.5);
    ctx.lineWidth = S * (0.002 + hash(i + 1) * 0.003);
    ctx.beginPath(); ctx.moveTo(wfx + u * fw, top); ctx.lineTo(wfx + u * fw * 1.6, poolY); ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.restore();
  // spray at the base
  for (let i = 0; i < 7; i++) {
    const ph = (t * 0.35 + i / 7) % 1;
    drawPuff(ctx, tone(M, '#ffffff', 0.1), wfx + (hash(i) - 0.5) * S * 0.08 + ph * S * 0.02, poolY - ph * S * 0.08, S * (0.025 + ph * 0.04), S * (0.02 + ph * 0.03), 0.3 * (1 - ph));
  }
}

function geyserAnim(ctx, M, L, t) {
  const { S, gx, gyy } = L;
  const sc = S * 0.11;
  const steamC = M.id === 'night' ? '#6a7a90' : M.id === 'ragnarok' ? '#c06040' : tone(M, '#f2f4f6', 0.05);
  // constant steam from the pools
  plume(ctx, gx - sc * 1.1, gyy, t, { n: 7, life: 6, rise: S * 0.16, wind: 0.4 + M.wind * 0.6, s0: sc * 0.25, s1: sc * 0.8, color: steamC, a: 0.3, seed: 0.1 });
  plume(ctx, gx + sc * 0.95, gyy + sc * 0.1, t, { n: 6, life: 5, rise: S * 0.12, wind: 0.4 + M.wind * 0.6, s0: sc * 0.2, s1: sc * 0.6, color: steamC, a: 0.28, seed: 0.5 });
  // eruption cycle (Strokkur style): bulge, jet, collapse
  const P = 11, ph = (t % P) / P * P; // seconds into cycle
  const start = 6.5;
  const e = ph - start;
  if (e > -0.6 && e < 0) {
    // turquoise dome bulging up
    const b = 1 + e / 0.6;
    ellipse(ctx, gx, gyy - sc * 0.03 - b * sc * 0.08, sc * 0.18 * (0.6 + b * 0.4), sc * 0.1 * b);
    ctx.fillStyle = rgba(tone(M, '#5fd8e8', 0.05), 0.9); ctx.fill();
  } else if (e >= 0 && e < 4) {
    const rise = e < 0.5 ? e / 0.5 : 1;
    const fall = e < 1.2 ? 0 : clamp((e - 1.2) / 2.8);
    const H = S * 0.38 * rise * (1 - fall * 0.85);
    const water = tone(M, '#eef6f8', 0.05);
    // jet column
    ctx.save();
    ctx.globalAlpha = 0.85 * (1 - fall);
    ctx.fillStyle = vgrad(ctx, gyy - H, gyy, [[0, rgba(water, 0.2)], [0.3, rgba(water, 0.9)], [1, rgba(water, 1)]]);
    ctx.beginPath(); ctx.moveTo(gx - sc * 0.08, gyy);
    ctx.quadraticCurveTo(gx - sc * 0.12, gyy - H * 0.6, gx - sc * 0.25, gyy - H);
    ctx.quadraticCurveTo(gx, gyy - H * 1.08, gx + sc * 0.25, gyy - H);
    ctx.quadraticCurveTo(gx + sc * 0.12, gyy - H * 0.6, gx + sc * 0.08, gyy);
    ctx.closePath(); ctx.fill();
    ctx.restore();
    // steam billows from the jet
    for (let i = 0; i < 12; i++) {
      const u = i / 12;
      const yy = gyy - H * (0.3 + u * 0.8) - fall * S * 0.1 * u;
      drawPuff(ctx, steamC, gx + (hash(i) - 0.5) * sc * 0.6 + e * S * 0.01 * u * (1 + M.wind), yy, sc * (0.3 + u * 0.7 + fall), sc * (0.25 + u * 0.5 + fall * 0.6), 0.45 * (1 - fall * 0.6));
    }
    // droplets falling back
    ctx.fillStyle = rgba(water, 0.8);
    for (let i = 0; i < 30; i++) {
      const a = (hash(i * 2) - 0.5) * 1.2, v = 0.5 + hash(i * 3);
      const tt = clamp(e - 0.3 - hash(i) * 0.5, 0, 3);
      const x = gx + Math.sin(a) * tt * sc * 1.2 * v, y = gyy - H * 0.9 + tt * tt * S * 0.05 - tt * S * 0.02;
      if (y < gyy && tt > 0) ctx.fillRect(x, y, S * 0.002, S * 0.004);
    }
  }
  // idle steam from the vent
  plume(ctx, gx, gyy - sc * 0.03, t, { n: 5, life: 4, rise: S * 0.08, wind: 0.5, s0: sc * 0.12, s1: sc * 0.4, color: steamC, a: 0.3, seed: 0.3 });
}

// ------------------------------------------------------------------ foreground layer

function drawFront(ctx, w, h, t, o = {}) {
  const M = moodOf(o), S = Math.min(w, h);
  if (M.id === 'storm') {
    rain(ctx, w, h, t, { angle: 0.35, speed: 1.3, color: 'rgba(210,222,235,0.3)', max: 420 });
    flakes(ctx, w, h, t, { speed: 0.3, wind: 0.1, size: 0.0018, color: 'rgba(240,245,255,0.6)', max: 240 });
    const f = flash(t, o.seed || 1, 6);
    flashOverlay(ctx, w, h, f.a * 0.35);
  } else if (M.id === 'ragnarok') {
    flakes(ctx, w, h, t, { speed: 0.06, wind: 0.02, size: 0.003, color: 'rgba(60,40,36,0.7)', max: 260, rect: true });
    embers(ctx, w, h, t, { max: 110, rise: 0.9 });
  } else if (M.id === 'boss') {
    embers(ctx, w, h, t, { max: 40, rise: 0.6 });
    const f = flash(t, o.seed || 1, 9);
    flashOverlay(ctx, w, h, f.a * 0.18, '#c080ff');
  } else if (M.id === 'night') {
    // occasional snowflakes in the night air
    flakes(ctx, w, h, t, { speed: 0.04, size: 0.0022, color: 'rgba(220,230,255,0.45)', max: 70 });
  }
  // low drifting ground mist at the edges
  if (M.id !== 'ragnarok') {
    const gy = h * 0.88;
    for (let i = 0; i < 4; i++) {
      const x = ((t * S * 0.01 * (1 + i * 0.3) + hash(i) * w) % (w + S)) - S * 0.5;
      drawPuff(ctx, M.haze, x, gy + S * 0.02, S * 0.4, S * 0.04, M.id === 'storm' ? 0.18 : 0.1);
    }
  }
}

export default {
  id: 'iceland',
  name: { en: 'Iceland', sv: 'Island' },
  desc: { en: 'Lava fields, moss, glaciers and geysers', sv: 'Lavafält, mossa, glaciärer och gejsrar' },
  palette: { bg: '#1e2a2a', accent: '#7fc8c0', ink: '#f2f6f4' },
  musicStyle: 'iceland',
  drawBack,
  drawAnim,
  drawFront,
};
