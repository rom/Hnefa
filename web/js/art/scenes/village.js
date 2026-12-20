// Scene: a Viking village in a green valley. Turf-roofed longhouses with
// carved gable boards and smoking roof holes, a smithy with a glowing forge,
// wattle fences, sheep, goats and hens, a painted rune stone, racks of drying
// fish, birches, and blue hills and mountains behind.
import {
  TAU, rng, clamp, lerp, noise1, mix, shade, rgba, ellipse, circle,
  pal, tone, qf, sky, cloudscape, rays, ridgePts, fillRidge, ridgeY, mist, strokes, pine, birch,
  bird, smoke, mountains, flames, sparks, lightPool, glowDot, grade, moodAnim, moodFront, paintify,
  offscreen, storeLayers, getLayers, auroraLayer, figure,
} from './_kitA.js';

function layout(w, h) {
  const D = Math.min(w, h * 1.2), port = w < h;
  return {
    D, U: D / 1000, port,
    hy: h * (port ? 0.5 : 0.52),
    gy: h * 0.88,
    meadow: h * (port ? 0.6 : 0.62),
  };
}
const key = (w, h, o) => `village|${w}x${h}|${o.mood}|${o.seed}|${o.quality}`;

// ------------------------------------------------------------------ props

/**
 * Longhouse in 3/4 view. x = left corner of the gable face, gy = ground, gw = gable width,
 * wh = wall height, rh = roof height, dx/dy = depth of the long wall, side +1 (long wall to the right) or -1.
 */
function house(ctx, P, R, o) {
  const { gw, wh, rh, dx, dy, side = 1, d = 0, lit = 0.5 } = o;
  let { x, gy } = o;
  ctx.save();
  if (side < 0) { ctx.translate(x + gw, 0); ctx.scale(-1, 1); x = 0; }
  const k = 0.86; // far end shrink
  const FL = [x, gy], FR = [x + gw, gy], FLt = [x, gy - wh], FRt = [x + gw, gy - wh], A = [x + gw / 2, gy - wh - rh];
  const BRb = [x + gw + dx, gy - dy], BRt = [x + gw + dx, gy - dy - wh * k], BA = [x + gw / 2 + dx, gy - dy - (wh + rh) * k];
  const ov = gw * 0.1;
  const wall = tone('#6a5a48', P, d, lit * 0.6), wallD = tone('#3a3026', P, d), wallL = tone('#9a8466', P, d, lit);
  const side_lit = side > 0 ? 0.15 : 0.9; // the long wall faces away from (side>0) or toward the light
  // shadow on the ground
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.moveTo(FL[0] - gw * 0.1, FL[1]); ctx.lineTo(BRb[0] + gw * 0.4, BRb[1] + 2); ctx.lineTo(FR[0] + gw * 0.5, FR[1] + gw * 0.08); ctx.lineTo(FL[0] - gw * 0.05, FL[1] + gw * 0.06); ctx.closePath(); ctx.fill();
  // long side wall (bowed, receding)
  ctx.beginPath(); ctx.moveTo(FR[0], FR[1]); ctx.quadraticCurveTo((FR[0] + BRb[0]) / 2, (FR[1] + BRb[1]) / 2 + gw * 0.03, BRb[0], BRb[1]);
  ctx.lineTo(BRt[0], BRt[1]); ctx.quadraticCurveTo((FRt[0] + BRt[0]) / 2, (FRt[1] + BRt[1]) / 2 + gw * 0.02, FRt[0], FRt[1]); ctx.closePath();
  ctx.fillStyle = tone('#5e4e3e', P, d, lit * side_lit); ctx.fill();
  ctx.save(); ctx.clip();
  // vertical staves in perspective
  ctx.lineWidth = Math.max(0.6, gw * 0.006);
  for (let i = 0; i <= 26; i++) {
    const f = i / 26, fx = lerp(FR[0], BRb[0], Math.pow(f, 0.85)), fy = lerp(FR[1], BRb[1], f), ty = lerp(FRt[1], BRt[1], f);
    ctx.strokeStyle = rgba(wallD, 0.8); ctx.beginPath(); ctx.moveTo(fx, fy + 4); ctx.lineTo(fx, ty - 4); ctx.stroke();
    if (i % 2) { ctx.strokeStyle = rgba(wallL, 0.25); ctx.beginPath(); ctx.moveTo(fx + 1.2, fy); ctx.lineTo(fx + 1.2, ty); ctx.stroke(); }
  }
  // eave shadow under the roof
  const es = ctx.createLinearGradient(0, FRt[1], 0, FRt[1] + wh * 0.5);
  es.addColorStop(0, 'rgba(0,0,0,0.55)'); es.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = es; ctx.fillRect(FR[0], BRt[1] - wh, dx + 4, wh * 1.6);
  ctx.restore();
  // stone footing along the long wall
  ctx.fillStyle = tone('#7a7670', P, d, lit * 0.5);
  for (let i = 0; i < 18; i++) {
    const f = (i + 0.5) / 18, fx = lerp(FR[0], BRb[0], f), fy = lerp(FR[1], BRb[1], f) + gw * 0.02 * (1 - f);
    ellipse(ctx, fx, fy, gw * 0.05 * (1 - f * 0.4), gw * 0.022 * (1 - f * 0.4)); ctx.fill();
  }
  // a small side door with a warm glow at night
  const sdf = 0.55, sdx = lerp(FR[0], BRb[0], sdf), sdy = lerp(FR[1], BRb[1], sdf), sdh = wh * 0.62 * (1 - sdf * 0.14);
  ctx.fillStyle = P.fire > 0.6 ? tone('#ffb050', { ...P, amb: [1, 1, 1] }, 0) : tone('#1a120c', P, d);
  ctx.beginPath(); ctx.moveTo(sdx, sdy); ctx.lineTo(sdx + gw * 0.13, sdy - gw * 0.01); ctx.lineTo(sdx + gw * 0.13, sdy - sdh); ctx.lineTo(sdx, sdy - sdh); ctx.closePath(); ctx.fill();

  // roof plane over the long wall (turf)
  const eF = [FRt[0] + ov * 0.9, FRt[1] + ov * 0.55], eB = [BRt[0] + ov * 0.8, BRt[1] + ov * 0.45];
  const rA = [A[0], A[1] - gw * 0.02], rB = [BA[0], BA[1] - gw * 0.02];
  ctx.beginPath(); ctx.moveTo(rA[0], rA[1]);
  ctx.quadraticCurveTo((rA[0] + rB[0]) / 2, (rA[1] + rB[1]) / 2 + rh * 0.12, rB[0], rB[1]);
  ctx.lineTo(eB[0], eB[1]);
  ctx.quadraticCurveTo((eF[0] + eB[0]) / 2, (eF[1] + eB[1]) / 2 + rh * 0.06, eF[0], eF[1]);
  ctx.closePath();
  const tg = ctx.createLinearGradient(0, rA[1], 0, eF[1]);
  tg.addColorStop(0, tone('#7a9a44', P, d, lit * 1.1)); tg.addColorStop(0.6, tone('#5a7a30', P, d, lit * 0.6)); tg.addColorStop(1, tone('#3a5222', P, d));
  ctx.fillStyle = tg; ctx.fill();
  ctx.save(); ctx.clip();
  turf(ctx, Math.min(rA[0], eF[0]) - 5, Math.min(rB[1], rA[1]) - 5, Math.max(eB[0], rB[0]) - Math.min(rA[0], eF[0]) + 10, eF[1] - Math.min(rB[1], rA[1]) + 10, P, R, d, lit, gw);
  // ridge highlight and soft shading toward the eave
  ctx.restore();
  // hanging turf fringe along the eave
  ctx.strokeStyle = tone('#3e5a24', P, d); ctx.lineWidth = Math.max(0.6, gw * 0.006);
  ctx.beginPath();
  for (let i = 0; i < 60; i++) {
    const f = i / 60, fx = lerp(eF[0], eB[0], f), fy = lerp(eF[1], eB[1], f) + Math.sin(f * Math.PI) * rh * 0.06 * 0;
    const l = gw * (0.015 + R() * 0.035) * (1 - f * 0.4);
    ctx.moveTo(fx, fy - 1); ctx.lineTo(fx + (R() - 0.5) * l * 0.4, fy + l);
  }
  ctx.stroke();

  // gable face
  ctx.beginPath(); ctx.moveTo(FL[0], FL[1]); ctx.lineTo(FR[0], FR[1]); ctx.lineTo(FRt[0], FRt[1]); ctx.lineTo(A[0], A[1]); ctx.lineTo(FLt[0], FLt[1]); ctx.closePath();
  const gg = ctx.createLinearGradient(FL[0], 0, FR[0], 0);
  gg.addColorStop(0, tone('#7a6650', P, d, lit * (side > 0 ? 1.1 : 0.3))); gg.addColorStop(1, wall);
  ctx.fillStyle = gg; ctx.fill();
  ctx.save(); ctx.clip();
  ctx.lineWidth = Math.max(0.6, gw * 0.008);
  for (let i = 0; i <= 14; i++) {
    const fx = lerp(FL[0], FR[0], i / 14);
    ctx.strokeStyle = rgba(wallD, 0.75); ctx.beginPath(); ctx.moveTo(fx, FL[1]); ctx.lineTo(fx, A[1]); ctx.stroke();
    ctx.strokeStyle = rgba(wallL, 0.3); ctx.beginPath(); ctx.moveTo(fx + 1.5, FL[1]); ctx.lineTo(fx + 1.5, A[1]); ctx.stroke();
  }
  strokes(ctx, FL[0], A[1], gw, wh + rh, R, [rgba(wallD, 1), rgba(wallL, 1)], 160, gw * 0.05, Math.PI / 2, Math.max(0.5, gw * 0.003), 0.1, 0.35);
  const gs = ctx.createLinearGradient(0, FLt[1] - rh, 0, FLt[1] + wh * 0.3);
  gs.addColorStop(0, 'rgba(0,0,0,0.5)'); gs.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gs; ctx.fillRect(FL[0], A[1], gw, rh + wh * 0.3);
  ctx.restore();
  // door with carved frame
  const dw = gw * 0.2, dh = wh * 0.78, dxp = x + gw / 2 - dw / 2;
  ctx.fillStyle = tone('#2a1e14', P, d);
  ctx.fillRect(dxp - gw * 0.03, gy - dh - gw * 0.04, dw + gw * 0.06, dh + gw * 0.04);
  ctx.fillStyle = P.fire > 0.6 ? '#ffb45a' : tone('#140c08', P, d);
  ctx.beginPath(); ctx.moveTo(dxp, gy); ctx.lineTo(dxp, gy - dh + dw * 0.3); ctx.quadraticCurveTo(dxp + dw / 2, gy - dh - dw * 0.1, dxp + dw, gy - dh + dw * 0.3); ctx.lineTo(dxp + dw, gy); ctx.closePath(); ctx.fill();
  if (P.fire > 0.6) {
    const ig = ctx.createLinearGradient(0, gy - dh, 0, gy);
    ig.addColorStop(0, 'rgba(120,40,10,0.7)'); ig.addColorStop(1, 'rgba(255,200,120,0)');
    ctx.fillStyle = ig; ctx.fill();
    // a figure inside the door, silhouetted
    figure(ctx, dxp + dw * 0.6, gy, dh * 0.8, { col: '#3a1a0a', cloak: false });
  } else {
    // planked door ajar
    ctx.fillStyle = tone('#5a4030', P, d, lit * 0.5);
    ctx.beginPath(); ctx.moveTo(dxp, gy); ctx.lineTo(dxp, gy - dh + dw * 0.3); ctx.lineTo(dxp + dw * 0.45, gy - dh + dw * 0.2); ctx.lineTo(dxp + dw * 0.45, gy + gw * 0.01); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = tone('#2a1e14', P, d); ctx.lineWidth = Math.max(0.6, gw * 0.004);
    ctx.beginPath(); for (let i = 1; i < 4; i++) { const fx = dxp + dw * 0.45 * i / 4; ctx.moveTo(fx, gy); ctx.lineTo(fx, gy - dh + dw * 0.25); } ctx.stroke();
  }
  // carved lintel interlace
  ctx.strokeStyle = tone('#b0905a', P, d, lit); ctx.lineWidth = Math.max(0.8, gw * 0.006);
  ctx.beginPath();
  for (let i = 0; i < 5; i++) { const cx = dxp - gw * 0.02 + (dw + gw * 0.04) * (i + 0.5) / 5; ctx.moveTo(cx - gw * 0.02, gy - dh - gw * 0.025); ctx.quadraticCurveTo(cx, gy - dh - gw * 0.05, cx + gw * 0.02, gy - dh - gw * 0.025); }
  ctx.stroke();
  // turf edge on the gable (thick, with soil and birch-bark layer)
  const edge = (a, b) => {
    const nx = b[0] - a[0], ny = b[1] - a[1], l = Math.hypot(nx, ny);
    const px = -ny / l, py = nx / l, th = gw * 0.07;
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(b[0] + px * th * Math.sign(py || 1), b[1] - Math.abs(py) * th); ctx.lineTo(a[0], a[1] - th); ctx.closePath();
  };
  const fl = [FLt[0] - ov * 0.9, FLt[1] + ov * 0.55], fr = [FRt[0] + ov * 0.9, FRt[1] + ov * 0.55];
  [[A, fl], [A, fr]].forEach(([a, b]) => {
    ctx.beginPath();
    const th = gw * 0.07;
    ctx.moveTo(a[0], a[1] - th * 0.4); ctx.lineTo(b[0], b[1] - th * 0.6); ctx.lineTo(b[0], b[1] + th * 0.35); ctx.lineTo(a[0], a[1] + th * 0.5); ctx.closePath();
    ctx.fillStyle = tone('#3a2a1c', P, d); ctx.fill();
    ctx.beginPath(); ctx.moveTo(a[0], a[1] - th * 0.4); ctx.lineTo(b[0], b[1] - th * 0.6); ctx.lineTo(b[0], b[1] - th * 0.15); ctx.lineTo(a[0], a[1] + th * 0.05); ctx.closePath();
    ctx.fillStyle = tone('#6a8a36', P, d, lit); ctx.fill();
    // grass tufts on the edge
    ctx.strokeStyle = tone('#8aa84a', P, d, lit); ctx.lineWidth = Math.max(0.6, gw * 0.005);
    ctx.beginPath();
    for (let i = 0; i < 26; i++) { const f = i / 26, ex = lerp(a[0], b[0], f), ey = lerp(a[1], b[1], f) - th * 0.5; ctx.moveTo(ex, ey); ctx.lineTo(ex + (R() - 0.5) * gw * 0.03, ey - gw * (0.01 + R() * 0.03)); }
    ctx.stroke();
    // bark layer line
    ctx.strokeStyle = tone('#c8b89a', P, d, lit); ctx.lineWidth = Math.max(0.6, gw * 0.006);
    ctx.beginPath(); ctx.moveTo(a[0], a[1] + th * 0.3); ctx.lineTo(b[0], b[1] + th * 0.2); ctx.stroke();
  });
  void edge;
  // crossed carved barge boards following the gable edges, crossing at the apex, ending in dragon heads
  const ext = rh * 0.42;
  ctx.lineCap = 'round';
  [[fl, 1], [fr, -1]].forEach(([e, s1]) => {
    const vx = A[0] - e[0], vy = A[1] - e[1], l = Math.hypot(vx, vy), ux = vx / l, uy = vy / l;
    const ax = e[0] + ux * l * 0.15, ay = e[1] + uy * l * 0.15 - gw * 0.04, bx = A[0] + ux * ext, by = A[1] + uy * ext - gw * 0.04;
    ctx.strokeStyle = tone('#2a1c10', P, d); ctx.lineWidth = gw * 0.045;
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
    ctx.strokeStyle = tone('#9a7244', P, d, lit); ctx.lineWidth = gw * 0.022;
    ctx.beginPath(); ctx.moveTo(ax, ay - gw * 0.006); ctx.lineTo(bx, by - gw * 0.006); ctx.stroke();
    // notched carving along the board
    ctx.strokeStyle = tone('#2a1c10', P, d); ctx.lineWidth = Math.max(0.6, gw * 0.004);
    ctx.beginPath(); for (let i = 1; i < 10; i++) { const f = i / 10; const cx = lerp(ax, bx, f), cy = lerp(ay, by, f); ctx.moveTo(cx - uy * gw * 0.012, cy + ux * gw * 0.012); ctx.lineTo(cx + uy * gw * 0.012, cy - ux * gw * 0.012); } ctx.stroke();
    // dragon head curling outward at the tip
    ctx.save(); ctx.translate(bx, by); ctx.rotate(Math.atan2(uy, ux) + (s1 > 0 ? 0 : Math.PI)); ctx.scale(gw / 260, (s1 > 0 ? 1 : -1) * gw / 260);
    if (s1 < 0) ctx.scale(-1, -1);
    ctx.fillStyle = tone('#6a4a2c', P, d, lit); ctx.strokeStyle = tone('#1e140c', P, d); ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-10, 8); ctx.bezierCurveTo(4, -6, 18, -14, 34, -10); ctx.lineTo(46, -2); ctx.lineTo(34, 0); ctx.lineTo(42, 8); ctx.lineTo(28, 6);
    ctx.bezierCurveTo(16, 6, 6, 12, -6, 16); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(14, -10); ctx.bezierCurveTo(8, -26, -8, -26, -6, -14); ctx.stroke();
    circle(ctx, 26, -4, 3); ctx.fillStyle = tone('#e0b048', P, d, lit); ctx.fill();
    ctx.restore();
  });
  ctx.restore();
  // return the roof-hole position for the smoke plume
  const sf = 0.35;
  return { smoke: side > 0 ? [lerp(A[0], BA[0], sf), lerp(A[1], BA[1], sf) + rh * 0.05] : [o.x + gw - (lerp(A[0], BA[0], sf) - 0), lerp(A[1], BA[1], sf) + rh * 0.05], door: [o.x + gw / 2, gy], A };
}

function turf(ctx, x, y, wd, ht, P, R, d, lit, gw) {
  const n = Math.round(wd * ht / (gw * gw) * 900);
  strokes(ctx, x, y, wd, ht, R, [tone('#9ab858', P, d, lit * 1.4), tone('#4a6a28', P, d), tone('#6e8e3a', P, d, lit)], Math.min(2600, n), gw * 0.025, Math.PI / 2 - 0.3, Math.max(0.6, gw * 0.006), 0.6, 0.55);
  // moss patches, flowers, a bare patch
  for (let i = 0; i < 10; i++) { ctx.fillStyle = rgba(tone(R() < 0.5 ? '#8a7a3a' : '#3e5a22', P, d), 0.35); ellipse(ctx, x + R() * wd, y + R() * ht, gw * (0.05 + R() * 0.08), gw * 0.02, R()); ctx.fill(); }
  const fc = ['#f4e070', '#ffffff', '#e8a0c0', '#a0b0ff'];
  for (let i = 0; i < Math.min(220, n / 10); i++) { ctx.fillStyle = tone(fc[i % 4], P, d, lit); ctx.fillRect(x + R() * wd, y + R() * ht, Math.max(1, gw * 0.007), Math.max(1, gw * 0.007)); }
}

function smithy(ctx, P, R, x, gy, s, lit, d = 0) {
  // open lean-to shed facing left; x = right post, s = scale (width)
  const post = tone('#4a3420', P, d), postL = tone('#8a6440', P, d, lit);
  const hgt = s * 0.55;
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ellipse(ctx, x - s * 0.45, gy + s * 0.02, s * 0.6, s * 0.06); ctx.fill();
  // back wall (dark inside)
  ctx.fillStyle = tone('#2a1e16', P, d);
  ctx.beginPath(); ctx.moveTo(x - s * 0.95, gy - s * 0.02); ctx.lineTo(x - s * 0.95, gy - hgt * 0.95); ctx.lineTo(x, gy - hgt * 1.15); ctx.lineTo(x, gy); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = rgba(tone('#5a4030', P, d), 0.6); ctx.lineWidth = Math.max(0.6, s * 0.004);
  ctx.beginPath(); for (let i = 0; i < 12; i++) { const fx = lerp(x - s * 0.95, x, i / 12); ctx.moveTo(fx, gy); ctx.lineTo(fx, gy - hgt * lerp(0.95, 1.15, i / 12)); } ctx.stroke();
  // tools hanging on the wall
  ctx.strokeStyle = tone('#5a5a5c', P, d, lit); ctx.lineWidth = Math.max(1, s * 0.008);
  for (let i = 0; i < 5; i++) { const tx = x - s * (0.25 + i * 0.07), ty = gy - hgt * 0.85; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx + s * 0.01, ty + s * (0.1 + (i % 2) * 0.05)); ctx.stroke(); }
  // forge: stone hearth with glowing coals
  const fx = x - s * 0.7, fy = gy;
  ctx.fillStyle = tone('#6a6662', P, d, lit * 0.5);
  ctx.beginPath(); ctx.moveTo(fx - s * 0.17, fy); ctx.lineTo(fx - s * 0.15, fy - s * 0.18); ctx.lineTo(fx + s * 0.15, fy - s * 0.18); ctx.lineTo(fx + s * 0.17, fy); ctx.closePath(); ctx.fill();
  for (let i = 0; i < 16; i++) { ctx.fillStyle = tone(R() < 0.5 ? '#8a8680' : '#4a4642', P, d, lit * 0.4); ellipse(ctx, fx + (R() - 0.5) * s * 0.3, fy - R() * s * 0.17, s * 0.03, s * 0.02); ctx.fill(); }
  ctx.fillStyle = '#ff7a20'; ellipse(ctx, fx, fy - s * 0.18, s * 0.12, s * 0.025); ctx.fill();
  ctx.fillStyle = '#ffd080'; ellipse(ctx, fx, fy - s * 0.185, s * 0.06, s * 0.012); ctx.fill();
  // chimney hood
  ctx.fillStyle = tone('#4a4440', P, d);
  ctx.beginPath(); ctx.moveTo(fx - s * 0.1, fy - s * 0.36); ctx.lineTo(fx + s * 0.1, fy - s * 0.36); ctx.lineTo(fx + s * 0.04, gy - hgt * 1.25); ctx.lineTo(fx - s * 0.04, gy - hgt * 1.25); ctx.closePath(); ctx.fill();
  // bellows
  ctx.fillStyle = tone('#6a4a30', P, d, lit);
  ctx.beginPath(); ctx.moveTo(fx - s * 0.17, fy - s * 0.12); ctx.lineTo(fx - s * 0.34, fy - s * 0.2); ctx.lineTo(fx - s * 0.34, fy - s * 0.04); ctx.closePath(); ctx.fill();
  // anvil on a stump
  const ax = x - s * 0.35;
  ctx.fillStyle = tone('#5a4028', P, d, lit); ctx.fillRect(ax - s * 0.05, gy - s * 0.12, s * 0.1, s * 0.12);
  ctx.fillStyle = tone('#3a3a3e', P, d, lit * 0.6);
  ctx.beginPath(); ctx.moveTo(ax - s * 0.08, gy - s * 0.12); ctx.lineTo(ax + s * 0.06, gy - s * 0.12); ctx.lineTo(ax + s * 0.1, gy - s * 0.15); ctx.lineTo(ax - s * 0.1, gy - s * 0.155); ctx.closePath(); ctx.fill();
  // roof: planks and turf, sloping down to the left
  ctx.fillStyle = tone('#5a7a30', P, d, lit);
  ctx.beginPath(); ctx.moveTo(x + s * 0.08, gy - hgt * 1.2); ctx.lineTo(x - s * 1.05, gy - hgt * 0.9); ctx.lineTo(x - s * 1.05, gy - hgt * 0.82); ctx.lineTo(x + s * 0.08, gy - hgt * 1.1); ctx.closePath(); ctx.fill();
  ctx.save(); ctx.clip();
  strokes(ctx, x - s * 1.1, gy - hgt * 1.25, s * 1.2, hgt * 0.45, R, [tone('#9ab858', P, d, lit), tone('#3e5a22', P, d)], 300, s * 0.02, -Math.PI / 2, Math.max(0.6, s * 0.004), 0.6, 0.6);
  ctx.restore();
  ctx.fillStyle = tone('#3a2a1c', P, d); ctx.fillRect(x - s * 1.05, gy - hgt * 0.84, s * 1.13, Math.max(1, s * 0.012));
  // posts
  [x, x - s * 0.95].forEach((px, i) => {
    ctx.fillStyle = post; ctx.fillRect(px - s * 0.02, gy - hgt * (i ? 0.88 : 1.15), s * 0.04, hgt * (i ? 0.88 : 1.15));
    ctx.fillStyle = postL; ctx.fillRect(px - s * 0.02, gy - hgt * (i ? 0.88 : 1.15), s * 0.012, hgt * (i ? 0.88 : 1.15));
  });
  return { forge: [fx, fy - s * 0.19], chim: [fx, gy - hgt * 1.25], anvil: [ax, gy - s * 0.155], s };
}

function sheepBody(ctx, x, y, s, P, R, d, lit, dir) {
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ellipse(ctx, x, y + s * 0.02, s * 0.5, s * 0.08); ctx.fill();
  ctx.strokeStyle = tone('#2a2420', P, d); ctx.lineWidth = Math.max(1, s * 0.06); ctx.lineCap = 'round';
  ctx.beginPath(); [-0.25, -0.12, 0.15, 0.27].forEach((f) => { ctx.moveTo(x + f * s, y - s * 0.2); ctx.lineTo(x + f * s, y); }); ctx.stroke();
  const wool = tone('#ece4d0', P, d, lit), woolD = tone('#a89c88', P, d);
  ellipse(ctx, x, y - s * 0.32, s * 0.42, s * 0.2); ctx.fillStyle = woolD; ctx.fill();
  for (let i = 0; i < 14; i++) {
    const a = R() * TAU, rr = Math.sqrt(R());
    const px = x + Math.cos(a) * rr * s * 0.36, py = y - s * 0.34 + Math.sin(a) * rr * s * 0.15 - s * 0.03;
    circle(ctx, px, py, s * (0.08 + R() * 0.05)); ctx.fillStyle = Math.sin(a) < 0 ? wool : mix(wool, woolD, 0.5); ctx.fill();
  }
  return [x + dir * s * 0.4, y - s * 0.36];
}
function sheepHead(ctx, hx, hy, s, P, d, lit, dir, graze) {
  ctx.save(); ctx.translate(hx, hy); ctx.scale(dir, 1); ctx.rotate(graze * 0.9);
  ctx.fillStyle = tone('#2e2620', P, d, lit * 0.4);
  ellipse(ctx, s * 0.1, s * 0.02, s * 0.12, s * 0.07, 0.4); ctx.fill();
  ellipse(ctx, 0, -s * 0.04, s * 0.06, s * 0.03, -0.5); ctx.fill();
  ctx.fillStyle = tone('#ece4d0', P, d, lit); circle(ctx, -s * 0.02, -s * 0.07, s * 0.06); ctx.fill();
  ctx.restore();
}
function goat(ctx, x, y, s, P, d, lit, dir, t) {
  ctx.save(); ctx.translate(x, y); ctx.scale(dir, 1);
  const c = tone('#6a5240', P, d, lit), cd = tone('#3a2a20', P, d);
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ellipse(ctx, 0, s * 0.02, s * 0.45, s * 0.07); ctx.fill();
  ctx.strokeStyle = cd; ctx.lineWidth = Math.max(1, s * 0.05); ctx.lineCap = 'round';
  ctx.beginPath(); [-0.25, -0.15, 0.18, 0.28].forEach((f) => { ctx.moveTo(f * s, -s * 0.25); ctx.lineTo(f * s, 0); }); ctx.stroke();
  ellipse(ctx, 0, -s * 0.33, s * 0.36, s * 0.14); ctx.fillStyle = c; ctx.fill();
  ctx.fillStyle = tone('#e8e0d0', P, d, lit); ellipse(ctx, -s * 0.1, -s * 0.36, s * 0.14, s * 0.08); ctx.fill();
  // head and neck with horns and beard
  const nod = Math.sin(t * 1.3) * 0.15 + (Math.sin(t * 0.4) > 0.6 ? 0.5 : 0);
  ctx.translate(s * 0.3, -s * 0.42); ctx.rotate(nod);
  ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(-s * 0.05, s * 0.06); ctx.lineTo(s * 0.08, -s * 0.12); ctx.lineTo(s * 0.2, -s * 0.06); ctx.lineTo(s * 0.06, s * 0.1); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = cd; ctx.lineWidth = Math.max(1, s * 0.03);
  ctx.beginPath(); ctx.moveTo(s * 0.08, -s * 0.12); ctx.quadraticCurveTo(s * 0.0, -s * 0.24, -s * 0.06, -s * 0.2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(s * 0.17, -s * 0.04); ctx.lineTo(s * 0.16, s * 0.04); ctx.stroke();
  ctx.restore();
}
function hen(ctx, x, y, s, P, d, lit, dir, peck) {
  ctx.save(); ctx.translate(x, y); ctx.scale(dir, 1);
  const c = tone('#a05a2a', P, d, lit);
  ctx.strokeStyle = tone('#c8902a', P, d); ctx.lineWidth = Math.max(0.6, s * 0.06);
  ctx.beginPath(); ctx.moveTo(-s * 0.05, -s * 0.2); ctx.lineTo(-s * 0.05, 0); ctx.moveTo(s * 0.06, -s * 0.2); ctx.lineTo(s * 0.06, 0); ctx.stroke();
  ellipse(ctx, 0, -s * 0.32, s * 0.28, s * 0.18, -0.2); ctx.fillStyle = c; ctx.fill();
  ctx.fillStyle = tone('#2a1a10', P, d); ctx.beginPath(); ctx.moveTo(-s * 0.22, -s * 0.36); ctx.lineTo(-s * 0.42, -s * 0.6); ctx.lineTo(-s * 0.3, -s * 0.3); ctx.fill();
  const hx = s * 0.22 + peck * s * 0.12, hy = -s * 0.5 + peck * s * 0.35;
  circle(ctx, hx, hy, s * 0.1); ctx.fillStyle = c; ctx.fill();
  ctx.fillStyle = '#d02a1a'; ellipse(ctx, hx, hy - s * 0.1, s * 0.05, s * 0.04); ctx.fill();
  ctx.fillStyle = '#e0b030'; ctx.beginPath(); ctx.moveTo(hx + s * 0.08, hy - s * 0.02); ctx.lineTo(hx + s * 0.18, hy + s * 0.02); ctx.lineTo(hx + s * 0.08, hy + s * 0.04); ctx.fill();
  ctx.restore();
}

function fence(ctx, pts, P, R, d, lit, s) {
  // wattle fence: stakes with woven withies
  const post = tone('#4e3a26', P, d), wit = tone('#8a6a44', P, d, lit), witD = tone('#3a2a1a', P, d);
  ctx.lineCap = 'round';
  for (let row = 0; row < 4; row++) {
    ctx.beginPath();
    pts.forEach(([x, y, hh], i) => { const yy = y - hh * (0.2 + row * 0.2) + (i % 2 === row % 2 ? -1 : 1) * hh * 0.03; i ? ctx.lineTo(x, yy) : ctx.moveTo(x, yy); });
    ctx.strokeStyle = witD; ctx.lineWidth = Math.max(1, s * 0.012); ctx.stroke();
    ctx.strokeStyle = wit; ctx.lineWidth = Math.max(0.6, s * 0.006); ctx.stroke();
  }
  pts.forEach(([x, y, hh]) => {
    ctx.strokeStyle = post; ctx.lineWidth = Math.max(1, s * 0.012);
    ctx.beginPath(); ctx.moveTo(x, y + 1); ctx.lineTo(x + (R() - 0.5) * hh * 0.08, y - hh * 0.95); ctx.stroke();
  });
}

function fishRack(ctx, x, y, s, P, R, d, lit) {
  const pole = tone('#5a4430', P, d, lit * 0.5);
  ctx.strokeStyle = pole; ctx.lineWidth = Math.max(1, s * 0.02); ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - s * 0.5, y); ctx.lineTo(x - s * 0.42, y - s * 0.55); ctx.lineTo(x - s * 0.34, y);
  ctx.moveTo(x + s * 0.34, y); ctx.lineTo(x + s * 0.42, y - s * 0.55); ctx.lineTo(x + s * 0.5, y);
  ctx.moveTo(x - s * 0.48, y - s * 0.52); ctx.lineTo(x + s * 0.48, y - s * 0.54);
  ctx.moveTo(x - s * 0.46, y - s * 0.3); ctx.lineTo(x + s * 0.46, y - s * 0.31);
  ctx.stroke();
  // hanging stockfish in pairs
  const fishC = tone('#b8ac94', P, d, lit), fishD = tone('#6a604e', P, d);
  for (const by of [0.53, 0.3]) {
    for (let i = 0; i < 9; i++) {
      const fx = x - s * 0.4 + (i / 8) * s * 0.8, fy = y - s * by;
      for (const sd of [-1, 1]) {
        ctx.save(); ctx.translate(fx + sd * s * 0.012, fy); ctx.rotate(sd * 0.06);
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(s * 0.018, s * 0.08, 0, s * 0.17); ctx.lineTo(-s * 0.012, s * 0.2); ctx.lineTo(s * 0.012, s * 0.2);
        ctx.lineTo(0, s * 0.17); ctx.quadraticCurveTo(-s * 0.018, s * 0.08, 0, 0); ctx.closePath();
        ctx.fillStyle = sd < 0 ? fishD : fishC; ctx.fill();
        ctx.restore();
      }
    }
  }
}

function runeStone(ctx, x, y, s, P, R, lit) {
  // tall granite slab with a red serpent band and runes
  const stone = tone('#8a8680', P, 0, lit), stoneD = tone('#4a4844', P), stoneL = tone('#c4beb4', P, 0, lit * 1.3);
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ellipse(ctx, x + s * 0.1, y, s * 0.55, s * 0.07); ctx.fill();
  const outline = () => {
    ctx.beginPath(); ctx.moveTo(x - s * 0.3, y + s * 0.02);
    ctx.bezierCurveTo(x - s * 0.36, y - s * 0.5, x - s * 0.32, y - s * 0.95, x - s * 0.08, y - s * 1.08);
    ctx.bezierCurveTo(x + s * 0.12, y - s * 1.14, x + s * 0.3, y - s * 0.9, x + s * 0.32, y - s * 0.6);
    ctx.bezierCurveTo(x + s * 0.34, y - s * 0.3, x + s * 0.3, y - s * 0.1, x + s * 0.3, y + s * 0.02); ctx.closePath();
  };
  outline();
  const g = ctx.createLinearGradient(x - s * 0.35, 0, x + s * 0.35, 0);
  g.addColorStop(0, stoneL); g.addColorStop(0.5, stone); g.addColorStop(1, stoneD);
  ctx.fillStyle = g; ctx.fill();
  ctx.save(); ctx.clip();
  // granite speckle and lichen
  for (let i = 0; i < 260; i++) { ctx.fillStyle = rgba(R() < 0.5 ? '#2a2826' : '#e8e2d8', 0.25); ctx.fillRect(x - s * 0.4 + R() * s * 0.8, y - s * 1.15 + R() * s * 1.2, Math.max(1, s * 0.006), Math.max(1, s * 0.006)); }
  for (let i = 0; i < 9; i++) { ctx.fillStyle = rgba(tone(R() < 0.5 ? '#c8c060' : '#8a9a6a', P), 0.5); ellipse(ctx, x - s * 0.3 + R() * s * 0.6, y - s * R() * 1.1, s * (0.03 + R() * 0.05), s * (0.02 + R() * 0.03), R()); ctx.fill(); }
  // serpent band following the outline of the stone, head at the lower left, tail at the lower right
  const band = [];
  for (let i = 0; i <= 60; i++) {
    const tt = i / 60, a = Math.PI * 0.62 + tt * Math.PI * 1.76;
    const rx = s * 0.24, ry = s * 0.48;
    band.push([x - s * 0.01 + Math.cos(a) * rx * (1 + 0.08 * Math.sin(a * 2)), y - s * 0.5 + Math.sin(a) * ry * (Math.sin(a) < 0 ? 1.08 : 1)]);
  }
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); band.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
  ctx.strokeStyle = tone('#2a1a14', P); ctx.lineWidth = s * 0.085; ctx.stroke();
  ctx.strokeStyle = tone('#b03222', P, 0, lit); ctx.lineWidth = s * 0.06; ctx.stroke();
  // runes inside the band
  ctx.strokeStyle = tone('#1a0e0a', P); ctx.lineWidth = Math.max(0.8, s * 0.007);
  ctx.beginPath();
  for (let i = 3; i < 56; i += 2) {
    const [px, py] = band[i], [qx, qy] = band[i + 1];
    const a = Math.atan2(qy - py, qx - px), nx = -Math.sin(a), ny = Math.cos(a), r = s * 0.02;
    ctx.moveTo(px - nx * r, py - ny * r); ctx.lineTo(px + nx * r, py + ny * r);
    const tp = (i * 7) % 5, cx = Math.cos(a) * r * 0.8, cy = Math.sin(a) * r * 0.8;
    if (tp === 0) { ctx.moveTo(px + nx * r, py + ny * r); ctx.lineTo(px + nx * r * 0.2 + cx, py + ny * r * 0.2 + cy); }
    if (tp === 1) { ctx.moveTo(px, py); ctx.lineTo(px + nx * r + cx, py + ny * r + cy); ctx.moveTo(px, py); ctx.lineTo(px - nx * r + cx, py - ny * r + cy); }
    if (tp === 2) { ctx.moveTo(px + nx * r * 0.5, py + ny * r * 0.5); ctx.lineTo(px - nx * r * 0.5 + cx, py - ny * r * 0.5 + cy); }
    if (tp === 3) { ctx.moveTo(px - nx * r, py - ny * r); ctx.lineTo(px + cx, py + cy); }
  }
  ctx.stroke();
  // serpent head with eye, and a curled tail
  const hd = band[0], tl = band[60];
  ctx.fillStyle = tone('#b03222', P, 0, lit); ctx.strokeStyle = tone('#2a1a14', P); ctx.lineWidth = Math.max(1, s * 0.01);
  ellipse(ctx, hd[0] + s * 0.02, hd[1] + s * 0.05, s * 0.065, s * 0.04, 0.9); ctx.fill(); ctx.stroke();
  circle(ctx, hd[0] + s * 0.03, hd[1] + s * 0.04, s * 0.01); ctx.fillStyle = tone('#1a0e0a', P); ctx.fill();
  ctx.beginPath(); ctx.arc(tl[0] - s * 0.03, tl[1] + s * 0.03, s * 0.035, -1, 3.5); ctx.strokeStyle = tone('#b03222', P, 0, lit); ctx.lineWidth = s * 0.025; ctx.stroke();
  // interlaced triquetra knot in the field
  ctx.save(); ctx.translate(x - s * 0.01, y - s * 0.55);
  for (const [col, wdt] of [[tone('#1a1414', P), s * 0.045], [tone('#2a4a7a', P, 0, lit), s * 0.026]]) {
    ctx.strokeStyle = col; ctx.lineWidth = wdt;
    for (let i = 0; i < 3; i++) {
      ctx.save(); ctx.rotate(i * TAU / 3);
      ctx.beginPath(); ctx.moveTo(0, s * 0.02); ctx.bezierCurveTo(s * 0.12, -s * 0.06, s * 0.06, -s * 0.2, 0, -s * 0.14); ctx.bezierCurveTo(-s * 0.06, -s * 0.2, -s * 0.12, -s * 0.06, 0, s * 0.02); ctx.stroke();
      ctx.restore();
    }
    ctx.beginPath(); ctx.arc(0, -s * 0.0, s * 0.09, 0, TAU); ctx.stroke();
  }
  ctx.restore();
  // light from the sun side
  const lg = ctx.createLinearGradient(x - s * 0.35, 0, x + s * 0.35, 0);
  lg.addColorStop(0, rgba(P.light, 0.25 * P.lightAmt)); lg.addColorStop(0.5, 'rgba(0,0,0,0)'); lg.addColorStop(1, 'rgba(0,0,0,0.35)');
  ctx.fillStyle = lg; ctx.fillRect(x - s * 0.4, y - s * 1.2, s * 0.8, s * 1.25);
  ctx.restore();
  ctx.strokeStyle = tone('#2a2826', P); ctx.lineWidth = Math.max(1, s * 0.008); outline(); ctx.stroke();
  // grass at the foot
  grassTufts(ctx, x - s * 0.4, y + s * 0.02, s * 0.8, s * 0.1, P, rng(31), 0, lit, s * 0.12, 60);
}

function grassTufts(ctx, x, y, wd, ht, P, R, d, lit, len, n) {
  const cols = [tone('#4a6a22', P, d), tone('#6e8e34', P, d, lit), tone('#8aa448', P, d, lit), tone('#2e4418', P, d)];
  ctx.lineCap = 'round';
  for (const c of cols) {
    ctx.strokeStyle = c; ctx.lineWidth = Math.max(0.7, len * 0.06);
    ctx.beginPath();
    for (let i = 0; i < n / 4; i++) {
      const bx = x + R() * wd, by = y + R() * ht, l = len * (0.4 + R() * 0.8), a = -Math.PI / 2 + (R() - 0.5) * 0.9;
      ctx.moveTo(bx, by); ctx.quadraticCurveTo(bx + Math.cos(a) * l * 0.5, by + Math.sin(a) * l * 0.6, bx + Math.cos(a) * l + (R() - 0.5) * l * 0.3, by + Math.sin(a) * l);
    }
    ctx.stroke();
  }
}

// ------------------------------------------------------------------ composition

function plan(w, h, L) {
  const { D, gy, meadow, port } = L;
  const big = { x: port ? -D * 0.18 : Math.min(-D * 0.02, w * 0.02 - D * 0.04), gy: h * (port ? 0.8 : 0.78), gw: D * 0.3, wh: D * 0.13, rh: D * 0.17, dx: D * 0.36, dy: D * 0.1, side: 1 };
  const back = { x: w - D * (port ? 0.3 : 0.52), gy: meadow + h * 0.035, gw: D * 0.15, wh: D * 0.065, rh: D * 0.09, dx: D * 0.2, dy: D * 0.05, side: -1, d: 0.25 };
  const smith = { x: w - D * (port ? 0.0 : 0.02), gy: meadow + h * (port ? 0.13 : 0.12), s: D * 0.25 };
  const far = [[0.32, 0.024, 1], [0.42, 0.02, -1], [0.6, 0.022, 1], [0.7, 0.018, -1]].map(([u, sz, sd]) => ({
    x: w * u, gy: meadow - h * 0.004, gw: D * sz * 2.2, wh: D * sz, rh: D * sz * 1.3, dx: D * sz * 3, dy: D * sz * 0.6, side: sd, d: 0.45,
  }));
  return { big, back, smith, far, gy };
}

function drawScene(ctx, w, h, P, R, L, o, out) {
  const { D, hy, meadow, gy, U } = L;
  const lit = P.mood === 'night' ? 0.15 : 0.6;
  const sun = sky(ctx, w, h, P, hy + D * 0.05, R, { sunX: P.mood === 'night' ? 0.78 : P.mood === 'dusk' ? 0.2 : 0.22, sunY: 0.28 });
  cloudscape(ctx, w, hy, P, R, sun, U);
  if (sun && P.mood === 'dusk') rays(ctx, sun.x, sun.y, h * 0.9, P.sun.glow, 0.08, R, 10, 1.2, Math.PI * 0.4);
  // far mountains with snow
  mountains(ctx, w, h, hy - D * 0.02, D * 0.17, D * 0.35, (o.seed || 1) + 2, P, R, { d: 0.62, rock: '#6a7488', snow: 0.3, sunLeft: true });
  mist(ctx, w, hy + D * 0.02, D * 0.05, P.fog, 0.5);
  // mid hills with spruce forest
  const m2 = ridgePts(w, hy + D * 0.05, D * 0.07, D * 0.2, (o.seed || 1) + 5, 5);
  fillRidge(ctx, m2, h, tone('#3e5a3a', P, 0.42));
  for (let i = 0; i < m2.length; i += 1) {
    const [x, y] = m2[i];
    for (let k = 0; k < 2; k++) if (R() < 0.8) pine(ctx, x + R() * 6, y + D * (0.005 + R() * 0.03), D * (0.02 + R() * 0.025), tone(R() < 0.5 ? '#2a4030' : '#34503a', P, 0.4), R, tone('#5a7a50', P, 0.4, lit));
  }
  mist(ctx, w, hy + D * 0.09, D * 0.035, P.fog, 0.35);
  // the valley meadow
  const m3 = ridgePts(w, meadow, D * 0.02, D * 0.4, (o.seed || 1) + 8, 3);
  fillRidge(ctx, m3, h, (() => {
    const g = ctx.createLinearGradient(0, meadow - D * 0.02, 0, h);
    g.addColorStop(0, tone('#7a9a48', P, 0.25, lit)); g.addColorStop(0.35, tone('#5e7e34', P, 0.1, lit * 0.8)); g.addColorStop(1, tone('#3e5a24', P));
    return g;
  })());
  // meadow texture
  ctx.save(); ctx.beginPath(); ctx.rect(0, meadow - D * 0.03, w, h); ctx.clip();
  for (let r = 0; r < 40 * qf(o); r++) {
    const f = r / (40 * qf(o)), y = lerp(meadow, h, Math.pow(f, 1.4));
    strokes(ctx, 0, y, w, (h - meadow) / 30, R, [tone('#9ab858', P, 0.2 * (1 - f), lit), tone('#3a5420', P, 0.2 * (1 - f))], Math.round(w / 6 * (0.3 + f)), D * 0.012 * (0.3 + f * 2), -Math.PI / 2, Math.max(0.5, D * 0.002 * (0.3 + f)), 0.7, 0.4);
  }
  // wildflowers
  const fc = ['#f4e070', '#ffffff', '#e070a0', '#8090ff', '#ffb040'];
  for (let i = 0; i < 900 * qf(o); i++) {
    const f = Math.pow(R(), 0.8), y = lerp(meadow, h, f);
    ctx.fillStyle = tone(fc[i % 5], P, 0.2 * (1 - f), lit);
    const s = Math.max(0.8, D * 0.004 * (0.3 + f * 1.4));
    ctx.fillRect(R() * w, y, s, s);
  }
  ctx.restore();
  // birch groves on the meadow edge
  [[0.18, 0.75], [0.26, 0.6], [0.8, 0.7], [0.87, 0.55]].forEach(([u, k]) => birch(ctx, w * u + (R() - 0.5) * D * 0.03, meadow + D * 0.005, D * 0.14 * k, P, R, 0.35));
  // far houses in the valley with smoke positions
  const pl = plan(w, h, L);
  pl.far.forEach((f) => { const r = house(ctx, P, R, { ...f, lit }); out.smokes.push([...r.smoke, D * 0.008, 0.45]); if (P.fire > 0.6) out.windows.push([f.x + f.gw / 2, f.gy, D * 0.05]); });
  // the path winding from the foreground into the village
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(w * 0.36, h + 2); ctx.bezierCurveTo(w * 0.42, h * 0.82, w * 0.62, h * 0.74, w * 0.52, meadow + D * 0.01);
  ctx.lineTo(w * 0.535, meadow + D * 0.01); ctx.bezierCurveTo(w * 0.68, h * 0.74, w * 0.56, h * 0.84, w * 0.68, h + 2); ctx.closePath();
  const pg = ctx.createLinearGradient(0, meadow, 0, h);
  pg.addColorStop(0, tone('#9a8a66', P, 0.25, lit)); pg.addColorStop(1, tone('#6a5a40', P, 0, lit * 0.6));
  ctx.fillStyle = pg; ctx.globalAlpha = 0.85; ctx.fill(); ctx.clip();
  strokes(ctx, 0, meadow, w, h - meadow, R, [tone('#4a3c2a', P), tone('#b8a47e', P, 0, lit)], 800, D * 0.02, 0.1, Math.max(0.6, D * 0.002), 0.3, 0.4);
  ctx.restore();
  // fences
  const fpts = [];
  for (let i = 0; i <= 16; i++) { const f = i / 16; fpts.push([lerp(w * 0.2, w * 0.4, f), lerp(meadow + h * 0.11, meadow + h * 0.06, f) + Math.sin(f * 3) * D * 0.01, D * 0.045 * (1 - f * 0.3)]); }
  fence(ctx, fpts, P, R, 0.1, lit, D);
  const fpts2 = [];
  for (let i = 0; i <= 12; i++) { const f = i / 12; fpts2.push([lerp(w * 0.62, w * 0.78, f), lerp(meadow + h * 0.05, meadow + h * 0.09, f), D * 0.04 * (0.75 + f * 0.25)]); }
  fence(ctx, fpts2, P, R, 0.15, lit, D);
  // the back longhouse on the right
  const rb = house(ctx, P, R, { ...pl.back, lit });
  out.smokes.push([...rb.smoke, D * 0.014, 0.6]);
  if (P.fire > 0.6) out.windows.push([pl.back.x + pl.back.gw / 2, pl.back.gy, D * 0.09]);
  // fish rack on the left meadow
  fishRack(ctx, w * (L.port ? 0.3 : 0.27), meadow + h * 0.13, D * 0.16, P, R, 0.05, lit);
  // sheep grazing (bodies; heads animate)
  const flock = [[0.12, 0.17, 1], [0.2, 0.15, -1], [0.33, 0.2, 1], [0.7, 0.14, -1], [0.76, 0.18, 1]];
  flock.forEach(([u, v, dir], i) => {
    if (L.port && u > 0.3 && u < 0.7) return;
    const x = w * u, y = meadow + h * v * 0.9, s = D * (0.035 + v * 0.12);
    const hp = sheepBody(ctx, x, y, s, P, R, 0.1, lit, dir);
    out.sheep.push([hp[0], hp[1], s, dir, i]);
  });
  // woodpile beside the big house
  const pl2 = pl.big;
  woodpile(ctx, pl2.x + pl2.gw + pl2.dx * 0.35, pl2.gy - pl2.dy * 0.3 + D * 0.01, D * 0.1, P, R, lit);
  // smithy (right) and its goat
  const sm = smithy(ctx, P, R, pl.smith.x, pl.smith.gy, pl.smith.s, lit);
  out.forge = sm;
  out.goats.push([pl.smith.x - pl.smith.s * 0.25, pl.smith.gy + D * 0.03, D * 0.06, -1]);
  // the big longhouse in front at the left
  const rbig = house(ctx, P, R, { ...pl.big, lit });
  out.smokes.push([...rbig.smoke, D * 0.02, 0.7]);
  out.door = rbig.door;
  if (P.fire > 0.6) out.windows.push([rbig.door[0], rbig.door[1], D * 0.16]);
  // torches by the door at night
  if (P.fire > 0.6) out.torches.push([pl.big.x + pl.big.gw + D * 0.03, pl.big.gy, D * 0.09]);
  // foreground: birch at the left edge, rune stone at the right, hens
  birch(ctx, L.port ? D * 0.06 : D * 0.05, h * 1.02, D * 0.75, P, R, 0, 0.08);
  runeStone(ctx, w - D * (L.port ? 0.13 : 0.3), h * 0.975, D * 0.25, P, R, lit);
  out.hens = [[w * 0.2, h * 0.905, D * 0.04, 1], [w * 0.26, h * 0.93, D * 0.045, -1], [w - D * 0.1, h * 0.92, D * 0.042, 1]];
  // foreground grass and stones
  grassTufts(ctx, 0, h * 0.9, w * 0.3, h * 0.1, P, R, 0, lit, D * 0.05, 500);
  grassTufts(ctx, w * 0.7, h * 0.92, w * 0.3, h * 0.08, P, R, 0, lit, D * 0.05, 400);
  for (let i = 0; i < 8; i++) {
    const x = R() < 0.5 ? R() * w * 0.3 : w * 0.7 + R() * w * 0.3, y = h * (0.92 + R() * 0.07), s = D * (0.01 + R() * 0.02);
    ellipse(ctx, x, y, s * 1.4, s * 0.8); ctx.fillStyle = tone('#7a7670', P, 0, lit); ctx.fill();
    ellipse(ctx, x - s * 0.3, y - s * 0.3, s * 0.6, s * 0.3); ctx.fillStyle = tone('#b0aaa0', P, 0, lit); ctx.fill();
  }
  out.sunPos = sun;
}

function woodpile(ctx, x, y, s, P, R, lit) {
  for (let r = 0; r < 4; r++) for (let i = 0; i < 6 - r; i++) {
    const lx = x + (i + r * 0.5) * s * 0.17, ly = y - r * s * 0.15;
    circle(ctx, lx, ly, s * 0.085); ctx.fillStyle = tone('#5a3e26', P); ctx.fill();
    circle(ctx, lx, ly, s * 0.065); ctx.fillStyle = tone('#c8a070', P, 0, lit); ctx.fill();
    ctx.strokeStyle = tone('#8a6a44', P); ctx.lineWidth = 0.8; circle(ctx, lx, ly, s * 0.035); ctx.stroke();
  }
}

// ------------------------------------------------------------------ module

export default {
  id: 'village',
  name: { en: 'The Village', sv: 'Byn' },
  palette: { bg: '#24301e', accent: '#e0b048', ink: '#f6f0e0' },
  musicStyle: 'village',

  drawBack(ctx, w, h, o = {}) {
    const P = pal(o.mood), L = layout(w, h), seed = (o.seed || 1) * 4241 + 3;
    const out = { smokes: [], windows: [], torches: [], sheep: [], goats: [], hens: [], forge: null };
    drawScene(ctx, w, h, P, rng(seed), L, o, out);
    if (o.quality !== 0) paintify(ctx, w, h, rng(seed + 1), { alpha: 0.5 });
    // warm light from doors at night
    for (const [x, y, r] of out.windows) lightPool(ctx, x, y, r * 2.2, '#ffa040', 0.35, 0.4);
    grade(ctx, w, h, P);
    storeLayers(key(w, h, o), { out, L, aur: P.mood === 'night' ? auroraLayer(ctx, w, L.hy, seed + 5, L.U) : null });
  },

  drawAnim(ctx, w, h, t, o = {}) {
    const P = pal(o.mood), lay = getLayers(key(w, h, o));
    if (!lay) return;
    const { out, L } = lay, D = L.D;
    const lit = P.mood === 'night' ? 0.15 : 0.6;
    moodAnim(ctx, w, h, t, P, L.U, L.hy, o.seed || 1, { crowX: 0.75, aur: lay.aur });
    // smoke from the roof holes and the forge
    const smokeC = P.mood === 'night' ? '#4a5060' : P.mood === 'ragnarok' ? '#2a1410' : P.mood === 'boss' ? '#3a2430' : '#c8c4bc';
    const wind = P.mood === 'storm' ? 1.6 : 0.4;
    out.smokes.forEach(([x, y, s, a], i) => smoke(ctx, x, y, t, s, smokeC, 9, wind, a * 0.8, 0.06, i));
    if (out.forge) {
      const [fx, fy] = out.forge.forge, s = out.forge.s;
      smoke(ctx, out.forge.chim[0], out.forge.chim[1], t, D * 0.012, P.mood === 'night' ? '#3a3840' : '#8a8680', 8, wind, 0.6, 0.09, 9);
      // forge glow and coals
      const fl = 0.75 + 0.25 * noise1(t * 6, 1);
      lightPool(ctx, fx, fy, s * 0.6, '#ff8a30', 0.35 * fl, 0.7);
      flames(ctx, fx, fy, s * 0.035, t, 3, 0.9);
      // the smith hammering
      const ph = (t * 1.4) % 1, up = ph < 0.6 ? Math.sin(ph / 0.6 * Math.PI / 2) : 1 - (ph - 0.6) / 0.4;
      const [ax, ay] = out.forge.anvil;
      const fx2 = ax + s * 0.14;
      figure(ctx, fx2, out.forge.anvil[1] + s * 0.155, s * 0.36, { dir: -1, col: tone('#2a1e18', P), cloak: false });
      ctx.save(); ctx.strokeStyle = tone('#2a1e18', P); ctx.lineCap = 'round'; ctx.lineWidth = s * 0.02;
      const sh = [fx2 - s * 0.03, ay - s * 0.22], hx = sh[0] - s * 0.1, hy = sh[1] - s * 0.04 - up * s * 0.12;
      ctx.beginPath(); ctx.moveTo(sh[0], sh[1]); ctx.lineTo(hx, hy); ctx.stroke();
      ctx.lineWidth = s * 0.018; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx - s * 0.02, hy - s * 0.03); ctx.stroke();
      ctx.restore();
      if (ph < 0.15) sparks(ctx, ax, ay, s * 0.06, t, 14, 5, '#ffd080', 3);
      sparks(ctx, fx, fy, s * 0.04, t, 8, 2, '#ffb050', 5);
    }
    // sheep heads, goats, hens
    out.sheep.forEach(([x, y, s, dir, i]) => {
      const graze = clamp(Math.sin(t * 0.3 + i * 1.7) * 2) * (0.6 + 0.1 * Math.sin(t * 6 + i));
      sheepHead(ctx, x, y + graze * s * 0.1, s, P, 0.1, lit, dir, graze);
    });
    out.goats.forEach(([x, y, s, dir]) => goat(ctx, x, y, s, P, 0.05, lit, dir, t));
    out.hens.forEach(([x, y, s, dir], i) => {
      const walk = Math.sin(t * 0.25 + i * 2) * s * 1.5;
      const peck = Math.max(0, Math.sin(t * 5 + i * 1.3)) * (Math.sin(t * 0.7 + i) > 0 ? 1 : 0);
      hen(ctx, x + walk, y, s, P, 0, lit, Math.cos(t * 0.25 + i * 2) > 0 ? dir : -dir, peck);
    });
    // torch flames at night
    out.torches.forEach(([x, y, s], i) => {
      ctx.strokeStyle = tone('#3a2818', P); ctx.lineWidth = s * 0.08;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - s); ctx.stroke();
      lightPool(ctx, x, y, s * 3, '#ff9a40', 0.25 * (0.85 + 0.15 * noise1(t * 7, i)), 0.35);
      flames(ctx, x, y - s, s * 0.12, t, i + 4);
      sparks(ctx, x, y - s * 1.1, s * 0.12, t, 6, i, '#ffc070', 5);
    });
    // swallows / birds
    if (P.mood === 'day' || P.mood === 'dusk' || P.mood === 'storm') {
      for (let i = 0; i < 5; i++) {
        const x = ((i * 0.31 + t * 0.03 * (1 + i % 2)) % 1.2 - 0.1) * w, y = L.hy * (0.3 + 0.12 * i) + Math.sin(t * 1.3 + i) * D * 0.03;
        bird(ctx, x, y, D * 0.012, Math.sin(t * 8 + i * 2), 'crow', 1, P.mood === 'dusk' ? '#2a1a20' : '#1e2228');
      }
    }
    // swaying grass in the foreground corners
    const sw = Math.sin(t * 1.1) * 0.5 + noise1(t * 0.8, 5) * 0.5 + (P.mood === 'storm' ? 1.2 : 0);
    ctx.lineCap = 'round';
    const gc = [tone('#5a7a2a', P, 0, lit), tone('#9ab84e', P, 0, lit * 1.4)];
    for (let k = 0; k < 2; k++) {
      ctx.strokeStyle = gc[k]; ctx.lineWidth = Math.max(1, D * 0.004);
      ctx.beginPath();
      for (let i = 0; i < 30; i++) {
        const u = ((i * 0.618) % 1), x = u < 0.5 ? u * w * 0.5 : w - (u - 0.5) * w * 0.5, y = h * (0.97 + ((i * 0.37) % 1) * 0.04);
        const l = D * (0.05 + ((i * 0.71) % 1) * 0.06) * (k ? 0.8 : 1), bend = sw * l * 0.35 * (0.6 + ((i * 0.43) % 1) * 0.6);
        ctx.moveTo(x, y); ctx.quadraticCurveTo(x + bend * 0.3, y - l * 0.6, x + bend, y - l);
      }
      ctx.stroke();
    }
  },

  drawFront(ctx, w, h, t, o = {}) {
    const P = pal(o.mood), L = layout(w, h);
    moodFront(ctx, w, h, t, P, L.U, o, { wind: 0.35 });
  },
};
