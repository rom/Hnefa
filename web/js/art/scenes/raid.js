// Scene: a raid party landing on a pebble beach. Longships with dragon stems
// are run up on the shingle, warriors wade ashore through the shallows with
// shields and spears, a raven banner snaps in the wind, and a lone stone tower
// stands on the headland above the cliffs (untouched: this is a landing, not a
// sack). Surf rolls in and out; crows wheel over the cliffs.
import {
  TAU, rng, clamp, lerp, noise1, mix, shade, rgba, ellipse, circle,
  pal, tone, qf, sky, cloudscape, rays, ridgePts, fillRidge, ridgeY, mist, strokes, pine, glitter,
  bird, longship, shield, smoke, flames, sparks, lightPool, glowDot, grade, moodAnim, moodFront, paintify,
  storeLayers, getLayers, auroraLayer, figure, mountains,
} from './_kitA.js';

function layout(w, h) {
  const D = Math.min(w, h * 1.2), port = w < h;
  const hy = h * (port ? 0.46 : 0.48);
  const shoreY = (x) => h * (port ? 0.76 : 0.75) + Math.sin(x / w * 3.2 + 0.6) * h * 0.018 + (x / w) * h * 0.02;
  return { D, U: D / 1000, port, hy, shoreY, gy: h * 0.88 };
}
const key = (w, h, o) => `raid|${w}x${h}|${o.mood}|${o.seed}|${o.quality}`;

// ------------------------------------------------------------------ headland

function headland(ctx, w, h, P, R, L, lit, out) {
  const { D, hy, port } = L;
  const x0 = port ? w * 0.58 : w * 0.66; // where the cliffs start
  const top = (x) => hy - D * 0.12 - Math.min(1, (x - x0) / (D * 0.12)) * D * 0.05 + noise1(x / (D * 0.05), 4) * D * 0.012;
  const foot = hy + D * 0.06;
  // far cliff mass (hazy)
  ctx.beginPath(); ctx.moveTo(x0 - D * 0.05, foot);
  for (let x = x0 - D * 0.05; x <= w + 10; x += 4) {
    const y = x < x0 ? lerp(foot, top(x0), clamp((x - x0 + D * 0.05) / (D * 0.05)) ** 0.6) : top(x);
    ctx.lineTo(x, y);
  }
  ctx.lineTo(w + 10, foot); ctx.closePath();
  const cg = ctx.createLinearGradient(x0, 0, w, 0);
  cg.addColorStop(0, tone('#8a8478', P, 0.25, lit)); cg.addColorStop(0.4, tone('#6a665e', P, 0.2, lit * 0.6)); cg.addColorStop(1, tone('#3e3c38', P, 0.15));
  ctx.fillStyle = cg; ctx.fill();
  ctx.save(); ctx.clip();
  // vertical strata and lit rock faces
  for (let x = x0 - D * 0.05; x < w; x += D * (0.006 + R() * 0.012)) {
    const yt = Math.max(top(Math.max(x, x0)), hy - D * 0.2), len = (foot - yt) * (0.4 + R() * 0.6);
    const litFace = R() < 0.45;
    ctx.strokeStyle = litFace ? tone('#b8ae98', P, 0.2, lit * 1.3) : tone('#2e2c2a', P, 0.15);
    ctx.globalAlpha = litFace ? 0.5 : 0.55;
    ctx.lineWidth = Math.max(1, D * (0.002 + R() * 0.006));
    ctx.beginPath(); ctx.moveTo(x, yt + R() * D * 0.02); ctx.lineTo(x + (R() - 0.5) * D * 0.01, yt + len); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // horizontal ledges with guano streaks
  for (let i = 0; i < 9; i++) {
    const y = lerp(hy - D * 0.1, foot - D * 0.01, R()), x = x0 + R() * (w - x0), l = D * (0.04 + R() * 0.1);
    ctx.strokeStyle = tone('#d8d2c0', P, 0.2, lit); ctx.globalAlpha = 0.35; ctx.lineWidth = Math.max(1, D * 0.002);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + l, y + D * 0.003); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // shadow at the cliff foot and wet dark band
  const fg = ctx.createLinearGradient(0, foot - D * 0.05, 0, foot);
  fg.addColorStop(0, 'rgba(0,0,0,0)'); fg.addColorStop(1, 'rgba(10,10,14,0.5)');
  ctx.fillStyle = fg; ctx.fillRect(x0 - D * 0.06, foot - D * 0.05, w, D * 0.05);
  ctx.restore();
  // grassy top
  ctx.beginPath(); ctx.moveTo(x0 - D * 0.01, top(x0) + D * 0.01);
  for (let x = x0; x <= w + 10; x += 4) ctx.lineTo(x, top(x) - D * 0.004);
  for (let x = w + 10; x >= x0; x -= 4) ctx.lineTo(x, top(x) + D * (0.008 + 0.006 * Math.abs(noise1(x * 0.05, 2))));
  ctx.closePath(); ctx.fillStyle = tone('#5a7a3a', P, 0.2, lit); ctx.fill();
  strokes(ctx, x0, top(x0) - D * 0.03, w - x0, D * 0.04, R, [tone('#7a9a48', P, 0.2, lit), tone('#3a5228', P, 0.2)], 400, D * 0.008, -Math.PI / 2, Math.max(0.6, D * 0.0015), 0.8, 0.5);
  // sea stacks
  for (let i = 0; i < 2; i++) {
    const sx = x0 - D * (0.06 + i * 0.05), sh = D * (0.07 - i * 0.025);
    ctx.beginPath(); ctx.moveTo(sx - D * 0.02, foot); ctx.lineTo(sx - D * 0.012, foot - sh); ctx.quadraticCurveTo(sx, foot - sh * 1.1, sx + D * 0.012, foot - sh * 0.95); ctx.lineTo(sx + D * 0.02, foot); ctx.closePath();
    ctx.fillStyle = tone('#5a5650', P, 0.3 + i * 0.1, lit * 0.6); ctx.fill();
    out.foam.push([sx, foot, D * 0.03]);
  }
  out.foam.push([x0 + D * 0.05, foot, D * 0.06], [x0 + D * 0.2, foot, D * 0.05], [w - D * 0.05, foot, D * 0.06]);
  // the stone tower on the headland
  const tx = port ? w - D * 0.18 : w - D * 0.25, ty = top(tx) + D * 0.004, th = D * 0.2, tw = D * 0.04;
  tower(ctx, tx, ty, th, tw, P, R, lit, out);
  // a few buildings (low stone church and huts) beside the tower
  ctx.fillStyle = tone('#8a8476', P, 0.2, lit);
  ctx.fillRect(tx - tw * 3.4, ty - tw * 0.9, tw * 2.2, tw * 0.9);
  ctx.beginPath(); ctx.moveTo(tx - tw * 3.5, ty - tw * 0.9); ctx.lineTo(tx - tw * 2.3, ty - tw * 1.7); ctx.lineTo(tx - tw * 1.1, ty - tw * 0.9); ctx.closePath();
  ctx.fillStyle = tone('#4a4038', P, 0.2); ctx.fill();
  ctx.fillStyle = tone('#2a2420', P, 0.2); ctx.fillRect(tx - tw * 2.5, ty - tw * 0.55, tw * 0.3, tw * 0.55);
  return { x0, top, foot };
}

function tower(ctx, x, y, th, tw, P, R, lit, out) {
  // Irish-style round tower with a conical cap
  const g = ctx.createLinearGradient(x - tw, 0, x + tw, 0);
  g.addColorStop(0, tone('#c8c0ae', P, 0.15, lit * 1.4)); g.addColorStop(0.45, tone('#9a9282', P, 0.15, lit)); g.addColorStop(1, tone('#4a463e', P, 0.15));
  ctx.beginPath(); ctx.moveTo(x - tw, y); ctx.lineTo(x - tw * 0.82, y - th); ctx.lineTo(x + tw * 0.82, y - th); ctx.lineTo(x + tw, y); ctx.closePath();
  ctx.fillStyle = g; ctx.fill();
  ctx.save(); ctx.clip();
  // masonry courses
  ctx.strokeStyle = rgba(tone('#3a362e', P, 0.15), 0.45); ctx.lineWidth = Math.max(0.5, tw * 0.03);
  for (let yy = y; yy > y - th; yy -= tw * 0.16) {
    ctx.beginPath(); ctx.moveTo(x - tw, yy); ctx.quadraticCurveTo(x, yy + tw * 0.06, x + tw, yy); ctx.stroke();
    for (let k = 0; k < 4; k++) { const bx = x - tw + R() * tw * 2; ctx.beginPath(); ctx.moveTo(bx, yy); ctx.lineTo(bx, yy - tw * 0.16); ctx.stroke(); }
  }
  ctx.restore();
  // windows (a warm one at night) and door high up
  const lights = P.fire > 0.6;
  [[0.85, 0.12], [0.55, 0.1], [0.3, 0.13]].forEach(([f, s], i) => {
    ctx.fillStyle = lights && i === 0 ? '#ffc060' : tone('#1a1612', P, 0.15);
    ctx.beginPath(); ctx.moveTo(x - tw * s, y - th * f + tw * 0.25); ctx.lineTo(x - tw * s, y - th * f); ctx.lineTo(x, y - th * f - tw * 0.12); ctx.lineTo(x + tw * s, y - th * f); ctx.lineTo(x + tw * s, y - th * f + tw * 0.25); ctx.closePath(); ctx.fill();
    if (lights && i === 0) out.window = [x, y - th * f + tw * 0.1, tw];
  });
  // conical cap
  ctx.beginPath(); ctx.moveTo(x - tw * 0.92, y - th); ctx.lineTo(x, y - th - tw * 1.9); ctx.lineTo(x + tw * 0.92, y - th); ctx.closePath();
  const cg = ctx.createLinearGradient(x - tw, 0, x + tw, 0);
  cg.addColorStop(0, tone('#a09886', P, 0.15, lit * 1.3)); cg.addColorStop(1, tone('#3a362e', P, 0.15));
  ctx.fillStyle = cg; ctx.fill();
  ctx.fillStyle = tone('#2a2622', P, 0.15); ctx.fillRect(x - tw * 0.9, y - th - tw * 0.05, tw * 1.8, tw * 0.1);
  // a small cross on top
  ctx.strokeStyle = tone('#3a362e', P, 0.15); ctx.lineWidth = Math.max(1, tw * 0.08);
  ctx.beginPath(); ctx.moveTo(x, y - th - tw * 1.9); ctx.lineTo(x, y - th - tw * 2.4); ctx.moveTo(x - tw * 0.18, y - th - tw * 2.2); ctx.lineTo(x + tw * 0.18, y - th - tw * 2.2); ctx.stroke();
  out.tower = [x, y - th - tw, th];
}

// ------------------------------------------------------------------ beach

function beach(ctx, w, h, P, R, L, o, lit) {
  const { D, shoreY } = L;
  // wet sand strip at the waterline then shingle
  ctx.beginPath(); ctx.moveTo(-5, h + 5);
  for (let x = -5; x <= w + 5; x += 6) ctx.lineTo(x, shoreY(x) - D * 0.008);
  ctx.lineTo(w + 5, h + 5); ctx.closePath();
  const g = ctx.createLinearGradient(0, h * 0.72, 0, h);
  g.addColorStop(0, tone('#6a6458', P, 0.1, lit * 0.6)); g.addColorStop(0.1, tone('#8a8270', P, 0, lit)); g.addColorStop(1, tone('#5a5248', P));
  ctx.fillStyle = g; ctx.fill();
  ctx.save(); ctx.clip();
  // wet sheen near the water (reflecting the sky)
  ctx.beginPath(); for (let x = -5; x <= w + 5; x += 6) ctx.lineTo(x, shoreY(x) + D * 0.03 + Math.sin(x * 0.02) * D * 0.006);
  ctx.lineTo(w + 5, 0); ctx.lineTo(-5, 0); ctx.closePath();
  ctx.fillStyle = rgba(P.sky[P.sky.length - 1][1], 0.28); ctx.fill();
  // pebbles, smaller in the distance, bigger near
  const n = Math.round(5200 * qf(o) * Math.min(2.5, w * h / 1.3e6));
  const cols = ['#8a847a', '#a8a090', '#6a645c', '#b8b0a0', '#7a6a5a', '#5a5a5e', '#c8c0b0', '#8a7a6a'];
  for (let i = 0; i < n; i++) {
    const x = R() * w, f = Math.pow(R(), 0.75), y = lerp(shoreY(x), h + D * 0.02, f);
    const s = D * (0.003 + f * f * 0.016) * (0.6 + R() * 0.8);
    const c = cols[(i * 7 + Math.floor(R() * 8)) % cols.length];
    ellipse(ctx, x, y, s * 1.3, s * 0.75, (R() - 0.5) * 0.6);
    ctx.fillStyle = tone(shade(c, -0.35), P); ctx.fill();
    ellipse(ctx, x - s * 0.15, y - s * 0.12, s * 1.1, s * 0.55, (R() - 0.5) * 0.6);
    ctx.fillStyle = tone(c, P, 0, lit); ctx.fill();
    if (s > 2.5) { ellipse(ctx, x - s * 0.45, y - s * 0.32, s * 0.35, s * 0.15); ctx.fillStyle = rgba(tone('#ffffff', P, 0, lit), 0.35); ctx.fill(); }
  }
  // seaweed and driftwood
  for (let i = 0; i < 14; i++) {
    const x = R() * w, y = shoreY(x) + D * (0.02 + R() * 0.06);
    ctx.strokeStyle = tone(R() < 0.5 ? '#3a4a1e' : '#5a4a1e', P); ctx.lineWidth = Math.max(1, D * 0.004); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, y); for (let k = 0; k < 4; k++) ctx.quadraticCurveTo(x + (k + 0.5) * D * 0.012, y + (R() - 0.5) * D * 0.01, x + (k + 1) * D * 0.012, y + (R() - 0.5) * D * 0.006); ctx.stroke();
  }
  for (let i = 0; i < 3; i++) {
    const x = (i === 0 ? 0.08 : i === 1 ? 0.6 : 0.93) * w, y = h * (0.86 + R() * 0.08), l = D * (0.08 + R() * 0.08);
    ctx.save(); ctx.translate(x, y); ctx.rotate((R() - 0.5) * 0.5);
    ctx.fillStyle = tone('#a89a84', P, 0, lit); ellipse(ctx, 0, 0, l, D * 0.008); ctx.fill();
    ctx.strokeStyle = tone('#6a5e4e', P); ctx.lineWidth = Math.max(0.6, D * 0.0015);
    ctx.beginPath(); ctx.moveTo(-l * 0.8, 0); ctx.lineTo(l * 0.8, -D * 0.002); ctx.moveTo(-l * 0.6, D * 0.003); ctx.lineTo(l * 0.5, D * 0.003); ctx.stroke();
    ctx.restore();
  }
  // shadow vignette along the bottom
  const bg = ctx.createLinearGradient(0, h * 0.9, 0, h);
  bg.addColorStop(0, 'rgba(0,0,0,0)'); bg.addColorStop(1, 'rgba(0,0,0,0.3)');
  ctx.fillStyle = bg; ctx.fillRect(0, h * 0.9, w, h * 0.1);
  ctx.restore();
}

function sea(ctx, w, h, P, R, L, o, sun, lit) {
  const { D, hy, shoreY } = L;
  const g = ctx.createLinearGradient(0, hy, 0, h * 0.8);
  g.addColorStop(0, mix(P.sea[0], P.haze, 0.45)); g.addColorStop(0.2, P.sea[0]); g.addColorStop(0.7, P.sea[1]);
  g.addColorStop(1, mix(P.sea[1], tone('#5a8a7a', P), 0.5));
  ctx.fillStyle = g; ctx.fillRect(0, hy, w, h - hy);
  // shallow turquoise over sand near the shore
  ctx.beginPath(); ctx.moveTo(-5, h);
  for (let x = -5; x <= w + 5; x += 6) ctx.lineTo(x, shoreY(x) - D * 0.07 - Math.sin(x * 0.006) * D * 0.02);
  ctx.lineTo(w + 5, h); ctx.closePath();
  const sg = ctx.createLinearGradient(0, h * 0.62, 0, h * 0.78);
  sg.addColorStop(0, rgba(tone('#4a9a90', P), 0)); sg.addColorStop(1, rgba(tone('#8ac0a8', P, 0, lit), 0.55));
  ctx.fillStyle = sg; ctx.fill();
  // wave rows
  const rows = Math.round(55 * qf(o));
  ctx.lineCap = 'round';
  for (let r = 0; r < rows; r++) {
    const f = Math.pow(r / rows, 1.8), y = hy + f * (h * 0.78 - hy) + 1, sc = 0.05 + f * 0.9;
    const n = Math.round(w / (D * 0.05 * sc + 3)), len = D * 0.045 * sc, th = Math.max(0.6, D * 0.004 * sc);
    ctx.strokeStyle = rgba(shade(P.sea[2], -0.2), 0.3); ctx.lineWidth = th;
    ctx.beginPath();
    for (let i = 0; i < n; i++) { const x = (i + R()) * (w / n); ctx.moveTo(x - len * 0.5, y + th); ctx.quadraticCurveTo(x, y - th * 0.3, x + len * 0.5, y + th); }
    ctx.stroke();
    ctx.strokeStyle = rgba(P.seaHi, 0.18 + f * 0.2); ctx.lineWidth = th * 0.7;
    ctx.beginPath();
    for (let i = 0; i < n * 0.6; i++) { const x = R() * w; ctx.moveTo(x - len * 0.3, y - th); ctx.quadraticCurveTo(x, y - th * 1.8, x + len * 0.3, y - th * 0.8); }
    ctx.stroke();
  }
  if (sun) glitter(ctx, sun.x, hy + 1, h * 0.75, D * 0.1, P.mood === 'night' ? '#cfe0ff' : P.sun.glow, R, Math.round(700 * qf(o)), P.mood === 'day' ? 0.45 : 0.8);
  mist(ctx, w, hy, D * 0.015, P.fog, 0.6);
}

// ------------------------------------------------------------------ banner

function ravenBanner(ctx, x, y, s, t, P, wind) {
  // pole
  const pole = tone('#4a3420', P), lit = P.mood === 'night' ? 0.2 : 0.6;
  ctx.strokeStyle = pole; ctx.lineWidth = s * 0.025; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + s * 0.02, y - s); ctx.stroke();
  ctx.strokeStyle = tone('#a07848', P, 0, lit); ctx.lineWidth = s * 0.008;
  ctx.beginPath(); ctx.moveTo(x - s * 0.006, y); ctx.lineTo(x + s * 0.014, y - s); ctx.stroke();
  // spear point
  ctx.fillStyle = tone('#b0b0b4', P, 0, lit);
  ctx.beginPath(); ctx.moveTo(x + s * 0.02, y - s * 1.1); ctx.lineTo(x + s * 0.035, y - s * 1.0); ctx.lineTo(x + s * 0.005, y - s * 1.0); ctx.closePath(); ctx.fill();
  // cloth: triangular with a rounded fly edge, flapping
  ctx.save(); ctx.translate(x, 0); ctx.scale(-1, 1); ctx.translate(-x, 0);
  const px = x + s * 0.02, py = y - s * 0.98, len = s * 0.55, hgt = s * 0.36;
  const wave = (u, v) => {
    const a = Math.sin(u * 5 - t * 6 * wind + v * 0.8) * s * 0.03 * u + Math.sin(u * 9 - t * 9) * s * 0.008 * u;
    return [px + u * len * (1 - 0.06 * Math.sin(t * 3)), py + v * hgt * (1 - u * 0.55) + u * u * s * 0.06 + a];
  };
  const pts = [];
  for (let i = 0; i <= 16; i++) pts.push(wave(i / 16, 0));
  for (let i = 0; i <= 10; i++) { const a = -Math.PI / 2 + (i / 10) * Math.PI; const u = 1 - 0.02 + Math.cos(a) * 0.05; pts.push(wave(u, 0.5 + Math.sin(a) * 0.5)); }
  for (let i = 16; i >= 0; i--) pts.push(wave(i / 16, 1));
  ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath();
  ctx.fillStyle = tone('#ece2c8', P, 0, lit); ctx.fill();
  ctx.save(); ctx.clip();
  // folds shading
  for (let i = 0; i < 8; i++) {
    const u = i / 8, a = Math.sin(u * 5 - t * 6 * wind);
    const [qx, qy] = wave(u, 0);
    ctx.fillStyle = a > 0 ? 'rgba(255,255,255,0.12)' : 'rgba(40,30,20,0.18)';
    ctx.fillRect(qx, qy - s * 0.05, len / 8 + 1, hgt + s * 0.1);
  }
  // the raven, following the cloth
  const [cx, cy] = wave(0.42, 0.42);
  const [cx2, cy2] = wave(0.5, 0.42);
  ctx.translate(cx, cy); ctx.rotate(Math.atan2(cy2 - cy, cx2 - cx) * 0.8); ctx.scale(s / 400, s / 400);
  ctx.fillStyle = tone('#121014', P);
  // body with a heavy beak and a wedge tail
  ctx.beginPath();
  ctx.moveTo(-62, 24); ctx.lineTo(-54, 4);
  ctx.bezierCurveTo(-34, -2, -6, -8, 18, -12);
  ctx.bezierCurveTo(24, -22, 38, -24, 44, -16);
  ctx.lineTo(62, -10); ctx.lineTo(44, -6);
  ctx.bezierCurveTo(40, 2, 30, 8, 22, 10);
  ctx.bezierCurveTo(10, 18, -6, 20, -18, 16);
  ctx.lineTo(-10, 30); ctx.lineTo(-4, 30); ctx.lineTo(-12, 16);
  ctx.bezierCurveTo(-28, 18, -40, 22, -48, 26); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = tone('#121014', P); ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(-6, 16); ctx.lineTo(-2, 32); ctx.moveTo(2, 15); ctx.lineTo(6, 31); ctx.stroke();
  // raised wings with fingered primaries
  const wing = (sx, sy, tx, ty) => {
    ctx.beginPath(); ctx.moveTo(sx + 10, sy);
    ctx.bezierCurveTo(sx + 6, sy - 30, tx + 26, ty + 10, tx, ty);
    const fx = tx, fy = ty;
    for (let k = 0; k < 5; k++) {
      ctx.lineTo(fx - 6 - k * 4, fy + 10 + k * 10);
      ctx.lineTo(fx - 2 - k * 2, fy + 14 + k * 11);
    }
    ctx.bezierCurveTo(sx - 30, sy - 14, sx - 22, sy - 4, sx - 14, sy + 2); ctx.closePath(); ctx.fill();
  };
  wing(4, -8, -14, -84);
  ctx.fillStyle = tone('#26222a', P);
  wing(-10, -4, -40, -66);
  circle(ctx, 40, -12, 2.6); ctx.fillStyle = tone('#e8c060', P, 0, lit); ctx.fill();
  ctx.restore();
  // red fringe along the fly edge
  ctx.strokeStyle = tone('#b02a1c', P, 0, lit); ctx.lineWidth = Math.max(1, s * 0.012);
  ctx.beginPath();
  for (let i = 0; i <= 10; i++) {
    const a = -Math.PI / 2 + (i / 10) * Math.PI, u = 1 - 0.02 + Math.cos(a) * 0.05;
    const [qx, qy] = wave(u, 0.5 + Math.sin(a) * 0.5);
    ctx.moveTo(qx, qy); ctx.lineTo(qx + s * 0.025 + Math.sin(t * 8 + i) * s * 0.006, qy + s * 0.012);
  }
  ctx.stroke();
  ctx.strokeStyle = tone('#2a1a10', P); ctx.lineWidth = Math.max(0.8, s * 0.004);
  ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath(); ctx.stroke();
  ctx.restore();
}

// ------------------------------------------------------------------ composition

function ships(w, h, L) {
  const { D, shoreY, port } = L;
  const a = { x: port ? w * 0.05 : w * 0.1, L: D * (port ? 0.75 : 0.62), dir: 1 };
  a.y = shoreY(a.x + a.L * 0.3) + D * 0.004;
  const b = { x: port ? w * 0.55 : w * 0.42, L: D * 0.3, dir: 1, d: 0.25 };
  b.y = shoreY(b.x) - D * 0.1;
  const c = { x: port ? w * 0.3 : w * 0.28, L: D * 0.16, dir: 1, d: 0.5, sail: 1 };
  c.y = L.hy + D * 0.03;
  return { a, b, c };
}

function drawScene(ctx, w, h, P, R, L, o, out) {
  const { D, hy, shoreY } = L;
  const lit = P.mood === 'night' ? 0.15 : 0.6;
  const sun = sky(ctx, w, h, P, hy, R, { sunX: P.mood === 'dusk' ? 0.42 : P.mood === 'night' ? 0.34 : 0.3, sunY: 0.3 });
  cloudscape(ctx, w, hy, P, R, sun, L.U);
  if (sun && P.mood === 'dusk') rays(ctx, sun.x, sun.y, h, P.sun.glow, 0.08, R, 9, 1.3, Math.PI / 2);
  // far coast at the left
  mountains(ctx, w, h, hy, D * 0.05, D * 0.2, (o.seed || 1) + 12, P, R, { d: 0.75, rock: '#6a7480', snow: 0.6, bottom: hy + 1, haze: 0.7 });
  sea(ctx, w, h, P, R, L, o, sun, lit);
  const hl = headland(ctx, w, h, P, R, L, lit, out);
  const S = ships(w, h, L);
  // the arriving ship under sail far out
  longship(ctx, S.c.x, S.c.y, S.c.L, P, R, { d: S.c.d, dir: 1, sail: 1, stripes: 2, belly: 8 });
  // ship in the shallows (reflection + hull)
  ctx.save(); ctx.globalAlpha = 0.25; ctx.translate(0, S.b.y * 2 + S.b.L * 0.03); ctx.scale(1, -0.6);
  longship(ctx, S.b.x, S.b.y, S.b.L, P, rng(3), { d: S.b.d + 0.1, dir: 1, sail: 0, stripes: 1 }); ctx.restore();
  longship(ctx, S.b.x, S.b.y, S.b.L, P, R, { d: S.b.d, dir: 1, sail: 0, stripes: 1, oars: false, head: true, rimLit: lit });
  ctx.fillStyle = rgba(P.foam, 0.4);
  for (let i = 0; i < 10; i++) { ellipse(ctx, S.b.x + (R() - 0.5) * S.b.L, S.b.y + S.b.L * 0.012, S.b.L * (0.04 + R() * 0.06), S.b.L * 0.006); ctx.fill(); }
  out.surfY = shoreY;
  beach(ctx, w, h, P, R, L, o, lit);
  // the big ship drawn up onto the shingle, a gangplank and rope
  ctx.save();
  ctx.translate(S.a.x, S.a.y); ctx.rotate(-0.06); ctx.translate(-S.a.x, -S.a.y);
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ellipse(ctx, S.a.x + S.a.L * 0.05, S.a.y + S.a.L * 0.04, S.a.L * 0.55, S.a.L * 0.04); ctx.fill();
  longship(ctx, S.a.x, S.a.y, S.a.L, P, R, { d: 0, dir: 1, sail: 0, stripes: 0, beached: true, head: true, rimLit: lit, vane: true });
  ctx.restore();
  out.hull = S.a;
  ctx.strokeStyle = tone('#3a2a1a', P); ctx.lineWidth = Math.max(1, D * 0.003);
  ctx.beginPath(); ctx.moveTo(S.a.x + S.a.L * 0.48, S.a.y - S.a.L * 0.1); ctx.quadraticCurveTo(S.a.x + S.a.L * 0.6, S.a.y, S.a.x + S.a.L * 0.68, S.a.y + D * 0.04); ctx.stroke();
  ctx.fillStyle = tone('#5a4a3a', P, 0, lit); ctx.beginPath(); ctx.ellipse(S.a.x + S.a.L * 0.68, S.a.y + D * 0.045, D * 0.012, D * 0.006, 0, 0, TAU); ctx.fill();
  // shields and spears piled on the beach (left of centre)
  const px = Math.min(S.a.x + S.a.L * 0.5, w * 0.24), py = h * 0.94;
  if (!L.port) {
    for (let i = 0; i < 4; i++) shield(ctx, px + i * D * 0.035, py - (i % 2) * D * 0.01, D * 0.03, ['#b02a20', '#2a4a7a', '#e0b648', '#2a6a3a'][i], '#e8d6a8', ['half', 'quarter', 'swirl', 'cross'][i], P, 0, lit);
  }
  // a beach fire at night / storm / boss (lit in drawAnim)
  if (P.fire > 0.6) out.fires.push([w * (L.port ? 0.8 : 0.72), h * 0.86, D * 0.03]);
  // the raven banner pole base stones
  out.banner = [w - D * (L.port ? 0.06 : 0.08), h * 0.95, D * (L.port ? 0.5 : 0.48)];
  ctx.fillStyle = tone('#6a645a', P, 0, lit);
  for (let i = 0; i < 5; i++) { ellipse(ctx, out.banner[0] + (i - 2) * D * 0.012, out.banner[1] + D * 0.004, D * 0.012, D * 0.007); ctx.fill(); }
  out.hl = hl; out.ships = S; out.sun = sun;
}

// warriors: [u along path 0..1, lane, speed, kind]
function warriors(ctx, w, h, t, P, L, out) {
  const { D, shoreY } = L;
  const S = out.ships;
  const col = tone('#1a1418', P);
  const rimC = P.mood === 'night' ? null : rgba(P.light, 0.8);
  const n = 9;
  for (let i = 0; i < n; i++) {
    const sp = 0.012 + (i % 3) * 0.003;
    const u = ((i / n) + t * sp) % 1;
    // path from the ship in the shallows to the beach (wading), then up the beach to the right
    const sx = S.b.x + (i % 3 - 1) * D * 0.04 + S.b.L * 0.1, sy = S.b.y + D * 0.01;
    const ex = w * (L.port ? 0.7 : 0.66) + (i % 3) * D * 0.03, ey = shoreY(ex) + D * 0.05 + (i % 2) * D * 0.02;
    const x = lerp(sx, ex, u), y = lerp(sy, ey, Math.pow(u, 0.9));
    const sh = shoreY(x);
    const scale = D * (0.05 + (y - sy) / (h - sy) * 0.06);
    const wade = clamp((sh - y) / (D * 0.05)) * 0.55;
    const fade = Math.min(1, u * 8, (1 - u) * 8);
    ctx.save(); ctx.globalAlpha = fade;
    if (wade > 0.02) { ctx.beginPath(); ctx.rect(x - scale, y - scale * 2, scale * 2, scale * 2 - scale * wade); ctx.clip(); }
    figure(ctx, x, y, scale, { phase: t * 5 + i * 1.3, dir: 1, col, shield: ['#8a2a20', '#2a3a5a', '#7a6a2a'][i % 3], spear: i % 2 === 0, axe: i % 3 === 1, banner: false, rim: rimC, rimSide: -1 });
    ctx.restore();
    if (wade > 0.02) {
      ctx.globalAlpha = fade * 0.7;
      ctx.strokeStyle = rgba(P.foam, 0.8); ctx.lineWidth = Math.max(1, scale * 0.03);
      const wy = y - scale * wade;
      ellipse(ctx, x, wy, scale * 0.22 + Math.sin(t * 4 + i) * scale * 0.02, scale * 0.04); ctx.stroke();
      ellipse(ctx, x - scale * 0.1, wy + scale * 0.02, scale * 0.35, scale * 0.06); ctx.globalAlpha = fade * 0.3; ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.globalAlpha = 1;
  }
  // distant file climbing toward the headland
  const hl = out.hl;
  for (let i = 0; i < 6; i++) {
    const u = ((i / 6) + t * 0.008) % 1;
    const x = lerp(hl.x0 - D * 0.2, hl.x0 + D * 0.02, u), y = lerp(shoreY(hl.x0 - D * 0.2) - D * 0.005, hl.foot + D * 0.01, u);
    ctx.globalAlpha = Math.min(1, u * 6, (1 - u) * 6) * 0.85;
    figure(ctx, x, y, D * 0.028, { phase: t * 5 + i, col: tone('#2a2428', P, 0.3), spear: i % 2 === 0, shield: true });
  }
  ctx.globalAlpha = 1;
}

function hullPath(ctx, a) {
  // approximate outline of the beached ship (matches the transform used in drawScene)
  ctx.save();
  ctx.translate(a.x, a.y); ctx.rotate(-0.06); ctx.scale(a.L / 100, a.L / 100);
  ctx.moveTo(-58, -12); ctx.lineTo(-50, -34); ctx.lineTo(58, -40); ctx.lineTo(58, -10); ctx.lineTo(44, 6); ctx.quadraticCurveTo(0, 14, -44, 6); ctx.closePath();
  ctx.restore();
}

function surf(ctx, w, h, t, P, L, out) {
  const { D, shoreY } = L;
  const adv = Math.sin(t * 0.55) * D * 0.018, adv2 = Math.sin(t * 0.55 - 1.4) * D * 0.018;
  // foam sheet (not over the beached ship)
  ctx.save();
  if (out.hull) { ctx.beginPath(); ctx.rect(-10, -10, w + 20, h + 20); hullPath(ctx, out.hull); ctx.clip('evenodd'); }
  ctx.beginPath();
  for (let x = -10; x <= w + 10; x += 12) ctx.lineTo(x, shoreY(x) - D * 0.01 + adv + Math.sin(x * 0.03 + t) * D * 0.003);
  for (let x = w + 10; x >= -10; x -= 12) ctx.lineTo(x, shoreY(x) - D * 0.022 + adv * 0.7 + Math.sin(x * 0.02 - t * 0.7) * D * 0.004);
  ctx.closePath();
  ctx.fillStyle = rgba(P.foam, 0.35 + 0.15 * Math.sin(t * 0.55)); ctx.fill();
  // lacy foam edge
  ctx.strokeStyle = rgba(P.foam, 0.85); ctx.lineWidth = Math.max(1, D * 0.003);
  ctx.beginPath();
  for (let x = -10; x <= w + 10; x += 10) { const y = shoreY(x) - D * 0.01 + adv + Math.sin(x * 0.05 + t * 1.3) * D * 0.003; x < 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
  ctx.stroke();
  // second breaker further out
  ctx.strokeStyle = rgba(P.foam, 0.55); ctx.lineWidth = Math.max(1, D * 0.004);
  ctx.beginPath();
  for (let x = -10; x <= w + 10; x += 14) { const y = shoreY(x) - D * 0.05 + adv2 * 1.4 + Math.sin(x * 0.02 + t * 0.8) * D * 0.004; x < 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
  ctx.stroke();
  // foam around the cliff foot and stacks
  out.foam.forEach(([x, y, r], i) => {
    const a = 0.4 + 0.3 * Math.sin(t * 0.9 + i * 2);
    ctx.fillStyle = rgba(P.foam, a * 0.6);
    ellipse(ctx, x, y, r * (0.8 + 0.2 * Math.sin(t + i)), r * 0.1); ctx.fill();
    if (Math.sin(t * 0.9 + i * 2) > 0.85) { ctx.fillStyle = rgba(P.foam, 0.5); for (let k = 0; k < 6; k++) { circle(ctx, x + (k - 3) * r * 0.15, y - r * 0.2 * Math.sin(k + t * 3) - r * 0.1, r * 0.04); ctx.fill(); } }
  });
  ctx.restore();
}

export default {
  id: 'raid',
  name: { en: 'The Landing', sv: 'Landstigningen' },
  palette: { bg: '#26303a', accent: '#c8a050', ink: '#f2ece0' },
  musicStyle: 'raid',

  drawBack(ctx, w, h, o = {}) {
    const P = pal(o.mood), L = layout(w, h), seed = (o.seed || 1) * 6151 + 5;
    const out = { foam: [], fires: [], window: null };
    drawScene(ctx, w, h, P, rng(seed), L, o, out);
    if (o.quality !== 0) { paintify(ctx, w, h, rng(seed + 2), { alpha: 0.3, size: 2.4, density: 140 }); paintify(ctx, w, h, rng(seed + 1), { alpha: 0.5 }); }
    if (out.window) lightPool(ctx, out.window[0], out.window[1], out.window[2] * 3, '#ffb050', 0.5, 1);
    grade(ctx, w, h, P);
    storeLayers(key(w, h, o), { out, L, aur: P.mood === 'night' ? auroraLayer(ctx, w, L.hy, seed + 5, L.U) : null });
  },

  drawAnim(ctx, w, h, t, o = {}) {
    const P = pal(o.mood), lay = getLayers(key(w, h, o));
    if (!lay) return;
    const { out, L } = lay, D = L.D;
    moodAnim(ctx, w, h, t, P, L.U, L.hy, o.seed || 1, { crowX: 0.82, aur: lay.aur });
    // crows wheeling over the cliffs (in every mood; many more in boss)
    if (P.mood !== 'boss') {
      for (let i = 0; i < 5; i++) {
        const a = t * (0.3 + i * 0.05) + i * 1.3, cx = out.hl.x0 + D * 0.2, cy = L.hy - D * 0.22;
        bird(ctx, cx + Math.cos(a) * D * (0.1 + i * 0.02), cy + Math.sin(a) * D * 0.03, D * 0.012, Math.sin(t * 8 + i * 2), 'crow', Math.sin(a) > 0 ? -1 : 1, tone('#141016', P, 0.2));
      }
    }
    // gulls over the sea by day
    if (P.mood === 'day' || P.mood === 'dusk') {
      for (let i = 0; i < 4; i++) {
        const x = ((i * 0.29 + t * 0.012) % 1.2 - 0.1) * w, y = L.hy * (0.45 + i * 0.1) + Math.sin(t * 0.7 + i) * D * 0.02;
        bird(ctx, x, y, D * 0.013, Math.sin(t * 5 + i * 2) * 0.6, 'gull', 1);
      }
    }
    surf(ctx, w, h, t, P, L, out);
    // beach fires
    out.fires.forEach(([x, y, s], i) => {
      lightPool(ctx, x, y, s * 9, '#ff9030', 0.3 * (0.85 + 0.15 * noise1(t * 6, i)), 0.35);
      ctx.fillStyle = tone('#2a1a10', P); ellipse(ctx, x, y, s * 1.2, s * 0.3); ctx.fill();
      flames(ctx, x, y, s, t, i + 2);
      sparks(ctx, x, y - s, s, t, 10, i, '#ffc070', 7);
      smoke(ctx, x, y - s * 2, t, s * 0.6, '#3a3030', 7, 0.5, 0.4, 0.08, i);
    });
    warriors(ctx, w, h, t, P, L, out);
    // torch on the tower at night
    if (out.window) {
      const [x, y, s] = out.window;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const g = glowDot('#ffb050'); if (g) { ctx.globalAlpha = 0.35 + 0.1 * noise1(t * 5, 3); ctx.drawImage(g, x - s * 2, y - s * 2, s * 4, s * 4); }
      ctx.restore();
    }
    const [bx, by, bs] = out.banner;
    ravenBanner(ctx, bx, by, bs, t, P, P.mood === 'storm' ? 1.6 : 1);
  },

  drawFront(ctx, w, h, t, o = {}) {
    const P = pal(o.mood), L = layout(w, h);
    moodFront(ctx, w, h, t, P, L.U, o, { wind: 0.4 });
  },
};
