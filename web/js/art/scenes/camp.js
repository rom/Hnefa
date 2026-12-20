// Scene: a Viking tent camp at the edge of a spruce forest. A-frame tents of
// striped wool with crossed gable boards carved as dragon and horse heads,
// camp fires with a cauldron on a tripod and a spit, people around the fires,
// tethered horses, weapon racks and stacks of shields.
import {
  TAU, rng, clamp, lerp, noise1, mix, shade, rgba, ellipse, circle,
  pal, tone, qf, sky, cloudscape, rays, ridgePts, fillRidge, ridgeY, mist, strokes, pine, birch,
  bird, shield, smoke, flames, sparks, lightPool, glowDot, grade, moodAnim, moodFront, paintify,
  storeLayers, getLayers, auroraLayer, figure, mountains,
} from './_kitA.js';

function layout(w, h) {
  const D = Math.min(w, h * 1.2), port = w < h;
  return { D, U: D / 1000, port, hy: h * (port ? 0.5 : 0.52), edge: h * (port ? 0.6 : 0.6), gy: h * 0.88 };
}
const key = (w, h, o) => `camp|${w}x${h}|${o.mood}|${o.seed}|${o.quality}`;

const CLOTH = [['#a8301e', '#e6d2a6'], ['#2e4a72', '#e6d2a6'], ['#c08a2a', '#5a2a1a'], ['#6a2a4a', '#e6d2a6'], ['#3a5a32', '#d8c08a']];

// ------------------------------------------------------------------ tent

/**
 * A-frame tent in 3/4 view. x = left foot of the front, gy = ground, tw = front width, th = height,
 * dx/dy = depth vector of the long side, side = +1 (long side to the right) / -1.
 */
function tent(ctx, P, R, o, out) {
  const { tw, th, dx, dy, side = 1, d = 0, lit = 0.5, cloth = 0 } = o;
  let { x } = o;
  const gy = o.gy;
  ctx.save();
  if (side < 0) { ctx.translate(x + tw, 0); ctx.scale(-1, 1); x = 0; }
  const k = 0.88;
  const FL = [x, gy], FR = [x + tw, gy], A = [x + tw / 2, gy - th];
  const BR = [x + tw + dx, gy - dy], BA = [x + tw / 2 + dx, gy - dy - th * k], BL = [x + dx, gy - dy];
  const [cA, cB] = CLOTH[cloth % CLOTH.length];
  const wood = tone('#5a3e26', P, d, lit), woodL = tone('#a07a4a', P, d, lit * 1.3), ink = tone('#1e140c', P, d);
  // ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.moveTo(FL[0] - tw * 0.08, gy + tw * 0.02); ctx.lineTo(FR[0] + tw * 0.15, gy + tw * 0.05); ctx.lineTo(BR[0] + tw * 0.3, BR[1] + tw * 0.02); ctx.lineTo(BL[0], BL[1]); ctx.closePath(); ctx.fill();
  // far slope edge glimpsed behind the ridge (the other side) is hidden; draw the long side slope
  const sideLit = side > 0 ? 0.2 : 1;
  ctx.beginPath(); ctx.moveTo(A[0], A[1]);
  ctx.quadraticCurveTo((A[0] + BA[0]) / 2, (A[1] + BA[1]) / 2 + th * 0.03, BA[0], BA[1]);
  ctx.lineTo(BR[0], BR[1]);
  ctx.quadraticCurveTo((FR[0] + BR[0]) / 2, (FR[1] + BR[1]) / 2 + th * 0.02, FR[0], FR[1]);
  ctx.closePath();
  ctx.fillStyle = tone(cB, P, d, lit * sideLit); ctx.fill();
  ctx.save(); ctx.clip();
  // vertical stripes from the ridge down to the foot
  const n = 9;
  for (let i = 0; i < n; i += 2) {
    const f0 = i / n, f1 = (i + 1) / n;
    const r0 = [lerp(A[0], BA[0], f0), lerp(A[1], BA[1], f0)], r1 = [lerp(A[0], BA[0], f1), lerp(A[1], BA[1], f1)];
    const e0 = [lerp(FR[0], BR[0], f0), lerp(FR[1], BR[1], f0)], e1 = [lerp(FR[0], BR[0], f1), lerp(FR[1], BR[1], f1)];
    ctx.beginPath(); ctx.moveTo(r0[0], r0[1] - 4); ctx.lineTo(r1[0], r1[1] - 4); ctx.lineTo(e1[0], e1[1] + 6); ctx.lineTo(e0[0], e0[1] + 6); ctx.closePath();
    ctx.fillStyle = tone(cA, P, d, lit * sideLit); ctx.fill();
  }
  // sag shading between the frames and a light gradient down the slope
  for (let i = 1; i < 4; i++) {
    const f = i / 4, r = [lerp(A[0], BA[0], f), lerp(A[1], BA[1], f)], e = [lerp(FR[0], BR[0], f), lerp(FR[1], BR[1], f)];
    ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = tw * 0.03;
    ctx.beginPath(); ctx.moveTo(r[0], r[1]); ctx.lineTo(e[0], e[1]); ctx.stroke();
  }
  const sg = ctx.createLinearGradient(0, A[1], 0, gy);
  sg.addColorStop(0, 'rgba(255,240,220,0.12)'); sg.addColorStop(1, 'rgba(0,0,0,0.35)');
  ctx.fillStyle = sg; ctx.fillRect(Math.min(A[0], FR[0]) - 5, Math.min(BA[1], A[1]) - 5, dx + tw, th + dy + 10);
  strokes(ctx, Math.min(A[0], FR[0]), Math.min(BA[1], A[1]), dx + tw, th + dy, R, ['rgba(0,0,0,0.5)', 'rgba(255,240,220,0.5)'], 220, tw * 0.06, Math.atan2(FR[1] - A[1], FR[0] - A[0]), Math.max(0.5, tw * 0.004), 0.2, 0.25);
  ctx.restore();
  // hem and guy ropes with pegs
  ctx.strokeStyle = tone('#3a2a1a', P, d); ctx.lineWidth = Math.max(0.6, tw * 0.008);
  ctx.beginPath();
  for (let i = 1; i < 4; i++) {
    const f = i / 4, e = [lerp(FR[0], BR[0], f), lerp(FR[1], BR[1], f)], r = [lerp(A[0], BA[0], f), lerp(A[1], BA[1], f)];
    const m = [lerp(r[0], e[0], 0.55), lerp(r[1], e[1], 0.55)];
    const peg = [e[0] + tw * 0.12, e[1] + tw * 0.04];
    ctx.moveTo(m[0], m[1]); ctx.lineTo(peg[0], peg[1]);
  }
  ctx.stroke();
  // front triangle: dark interior with the door flaps tied back
  ctx.beginPath(); ctx.moveTo(FL[0], FL[1]); ctx.lineTo(A[0], A[1]); ctx.lineTo(FR[0], FR[1]); ctx.closePath();
  ctx.fillStyle = tone(cB, P, d, lit * (side > 0 ? 1 : 0.4)); ctx.fill();
  ctx.save(); ctx.clip();
  for (let i = 0; i < 6; i += 2) { ctx.fillStyle = tone(cA, P, d, lit * (side > 0 ? 1 : 0.4)); ctx.fillRect(x + tw * i / 6, A[1], tw / 6, th); }
  ctx.restore();
  // opening
  const oT = [A[0], A[1] + th * 0.12];
  ctx.beginPath(); ctx.moveTo(oT[0], oT[1]); ctx.quadraticCurveTo(A[0] - tw * 0.14, gy - th * 0.35, A[0] - tw * 0.22, gy);
  ctx.lineTo(A[0] + tw * 0.22, gy); ctx.quadraticCurveTo(A[0] + tw * 0.14, gy - th * 0.35, oT[0], oT[1]); ctx.closePath();
  const night = P.fire > 0.6 && o.glow !== false;
  if (night) {
    const ig = ctx.createLinearGradient(0, oT[1], 0, gy);
    ig.addColorStop(0, '#5a2a10'); ig.addColorStop(1, '#ffa450');
    ctx.fillStyle = ig;
  } else ctx.fillStyle = tone('#140c08', P, d);
  ctx.fill();
  if (night) out.glows.push([side < 0 ? o.x + tw - (A[0] - 0) : A[0], gy, tw * 0.7]);
  // tied-back flaps
  [[-1], [1]].forEach(([s]) => {
    ctx.beginPath(); ctx.moveTo(oT[0], oT[1]); ctx.quadraticCurveTo(A[0] + s * tw * 0.2, gy - th * 0.45, A[0] + s * tw * 0.34, gy);
    ctx.lineTo(A[0] + s * tw * 0.22, gy); ctx.quadraticCurveTo(A[0] + s * tw * 0.12, gy - th * 0.35, oT[0], oT[1]); ctx.closePath();
    ctx.fillStyle = tone(s < 0 ? cA : cB, P, d, lit * 0.6); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fill();
    ctx.strokeStyle = tone('#3a2a1a', P, d); ctx.lineWidth = Math.max(0.8, tw * 0.012);
    ctx.beginPath(); ctx.moveTo(A[0] + s * tw * 0.2, gy - th * 0.4); ctx.lineTo(A[0] + s * tw * 0.27, gy - th * 0.34); ctx.stroke();
  });
  // crossed carved gable boards (Gokstad style) ending in animal heads
  const ext = th * 0.36;
  [[FL, 1], [FR, -1]].forEach(([e, s1], idx) => {
    const vx = A[0] - e[0], vy = A[1] - e[1], l = Math.hypot(vx, vy), ux = vx / l, uy = vy / l;
    const bx = A[0] + ux * ext, by = A[1] + uy * ext;
    ctx.lineCap = 'round';
    ctx.strokeStyle = ink; ctx.lineWidth = tw * 0.07;
    ctx.beginPath(); ctx.moveTo(e[0] - ux * tw * 0.02, e[1] + tw * 0.01); ctx.lineTo(bx, by); ctx.stroke();
    ctx.strokeStyle = wood; ctx.lineWidth = tw * 0.05;
    ctx.beginPath(); ctx.moveTo(e[0], e[1]); ctx.lineTo(bx, by); ctx.stroke();
    ctx.strokeStyle = woodL; ctx.lineWidth = tw * 0.015;
    ctx.beginPath(); ctx.moveTo(e[0] - uy * tw * 0.012, e[1] + ux * tw * 0.012); ctx.lineTo(bx - uy * tw * 0.012, by + ux * tw * 0.012); ctx.stroke();
    // interlace notches
    ctx.strokeStyle = ink; ctx.lineWidth = Math.max(0.5, tw * 0.006);
    ctx.beginPath();
    for (let i = 1; i < 12; i++) { const f = i / 12, cx = lerp(e[0], bx, f), cy = lerp(e[1], by, f); ctx.moveTo(cx - uy * tw * 0.02 + ux * tw * 0.01, cy + ux * tw * 0.02 + uy * tw * 0.01); ctx.lineTo(cx + uy * tw * 0.02 - ux * tw * 0.01, cy - ux * tw * 0.02 - uy * tw * 0.01); }
    ctx.stroke();
    animalHead(ctx, bx, by, tw / 300, Math.atan2(uy, ux), s1, idx === 0 ? 'dragon' : 'horse', P, d, lit);
  });
  // ridge pole end
  ctx.fillStyle = wood; circle(ctx, A[0], A[1] + th * 0.02, tw * 0.03); ctx.fill();
  ctx.restore();
}

function animalHead(ctx, x, y, s, ang, s1, kind, P, d, lit) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(ang); ctx.scale(s, s);
  // local +x continues the board; the head turns outward (s1 picks the side)
  ctx.rotate(-0.9 * s1);
  if (s1 < 0) ctx.scale(1, -1);
  const wood = tone('#6a4a2c', P, d, lit), ink = tone('#1e140c', P, d), paint = tone('#b0301e', P, d, lit), gold = tone('#d8a440', P, d, lit);
  ctx.lineWidth = 3; ctx.strokeStyle = ink; ctx.fillStyle = wood;
  if (kind === 'dragon') {
    ctx.beginPath(); ctx.moveTo(-8, -10); ctx.bezierCurveTo(8, -22, 30, -26, 46, -20); ctx.lineTo(62, -12); ctx.lineTo(48, -8); ctx.lineTo(58, 2); ctx.lineTo(40, 0);
    ctx.bezierCurveTo(26, 4, 10, 10, -8, 10); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(16, -20); ctx.bezierCurveTo(6, -40, -14, -40, -10, -24); ctx.stroke();
    ctx.fillStyle = paint; ctx.beginPath(); ctx.moveTo(4, -6); ctx.quadraticCurveTo(20, -14, 34, -10); ctx.quadraticCurveTo(20, -4, 4, -6); ctx.fill();
    circle(ctx, 34, -14, 3.2); ctx.fillStyle = gold; ctx.fill();
    ctx.fillStyle = tone('#efe2c0', P, d, lit);
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(44 + i * 4, -8); ctx.lineTo(46 + i * 4, -3); ctx.lineTo(48 + i * 4, -8); ctx.fill(); }
  } else {
    // horse head with mane
    ctx.beginPath(); ctx.moveTo(-8, -12); ctx.bezierCurveTo(6, -30, 24, -34, 34, -28); ctx.bezierCurveTo(46, -22, 58, -14, 60, -6);
    ctx.bezierCurveTo(60, 2, 50, 4, 40, 0); ctx.bezierCurveTo(28, -4, 16, 4, -8, 12); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(24, -32); ctx.lineTo(22, -44); ctx.lineTo(30, -33); ctx.fillStyle = wood; ctx.fill(); ctx.stroke();
    ctx.strokeStyle = paint; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-4, -16); ctx.bezierCurveTo(6, -30, 16, -34, 24, -32); ctx.stroke();
    circle(ctx, 36, -18, 3); ctx.fillStyle = gold; ctx.fill();
    circle(ctx, 56, -6, 2); ctx.fillStyle = ink; ctx.fill();
  }
  ctx.restore();
}

// ------------------------------------------------------------------ props

function horseBody(ctx, x, y, s, P, R, d, lit, coat, dir) {
  ctx.save(); ctx.translate(x, y); ctx.scale(dir * s / 100, s / 100);
  const c = tone(coat, P, d, lit), cd = tone(shade(coat, -0.45), P, d), cl = tone(shade(coat, 0.3), P, d, lit * 1.3);
  const hoof = tone('#1a1410', P, d);
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ellipse(ctx, 0, 2, 62, 6); ctx.fill();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // legs: forearm/gaskin taper to the knee/hock, thin cannon, fetlock, hoof
  const leg = (hx, hy, kx, ky, fx, fy, col, wTop) => {
    ctx.strokeStyle = col;
    ctx.lineWidth = wTop; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(kx, ky); ctx.stroke();
    ctx.lineWidth = wTop * 0.5; ctx.beginPath(); ctx.moveTo(kx, ky); ctx.lineTo(fx, fy - 4); ctx.stroke();
    ctx.fillStyle = hoof; ctx.beginPath(); ctx.moveTo(fx - 3.5, fy - 4); ctx.lineTo(fx + 4.5, fy - 4); ctx.lineTo(fx + 5, fy); ctx.lineTo(fx - 4, fy); ctx.closePath(); ctx.fill();
  };
  leg(-34, -50, -38, -24, -35, 0, cd, 11);   // far hind
  leg(30, -48, 31, -24, 34, 0, cd, 9);       // far fore
  // body barrel, chest, neck and head
  ctx.beginPath();
  ctx.moveTo(-48, -58);
  ctx.bezierCurveTo(-46, -70, -30, -74, -12, -70);  // croup to back
  ctx.bezierCurveTo(6, -66, 20, -70, 30, -70);       // back to withers
  ctx.bezierCurveTo(40, -76, 50, -92, 58, -102);     // crest of the neck
  ctx.bezierCurveTo(62, -108, 70, -110, 74, -104);   // poll
  ctx.lineTo(77, -112); ctx.lineTo(79, -102);         // ear
  ctx.bezierCurveTo(86, -92, 92, -80, 93, -73);      // face
  ctx.bezierCurveTo(93, -67, 86, -66, 81, -69);      // muzzle
  ctx.bezierCurveTo(74, -74, 68, -76, 62, -72);      // jaw
  ctx.bezierCurveTo(56, -62, 48, -50, 42, -44);      // throat to chest
  ctx.bezierCurveTo(38, -36, 30, -36, 22, -38);      // chest to elbow
  ctx.bezierCurveTo(4, -34, -18, -34, -32, -40);     // belly
  ctx.bezierCurveTo(-46, -42, -52, -50, -48, -58);   // stifle to buttock
  ctx.closePath();
  const g = ctx.createLinearGradient(0, -76, 0, -34);
  g.addColorStop(0, cl); g.addColorStop(0.45, c); g.addColorStop(1, cd);
  ctx.fillStyle = g; ctx.fill();
  ctx.save(); ctx.clip();
  // muscle shading: shoulder, hindquarter, neck
  const sh = (cx, cy, rx, ry, a) => { const rg = ctx.createRadialGradient(cx - rx * 0.3, cy - ry * 0.3, 1, cx, cy, rx); rg.addColorStop(0, rgba(cl, a)); rg.addColorStop(1, rgba(cl, 0)); ctx.fillStyle = rg; ctx.fillRect(cx - rx, cy - ry * 1.4, rx * 2, ry * 2.8); };
  sh(-30, -60, 20, 14, 0.6); sh(30, -60, 16, 14, 0.5); sh(54, -84, 12, 10, 0.4);
  ctx.strokeStyle = rgba(cd, 0.6); ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(22, -40); ctx.quadraticCurveTo(18, -56, 30, -68); ctx.moveTo(-26, -42); ctx.quadraticCurveTo(-18, -56, -34, -68); ctx.stroke();
  ctx.restore();
  // near legs
  leg(-30, -46, -28, -22, -30, 0, c, 12);
  leg(26, -44, 24, -22, 22, 0, c, 10);
  // mane and forelock
  ctx.strokeStyle = tone('#1a1410', P, d); ctx.lineWidth = 2.6;
  ctx.beginPath(); for (let i = 0; i < 14; i++) { const f = i / 14, mx = lerp(30, 72, f), my = lerp(-70, -106, f) - Math.sin(f * Math.PI) * 6; ctx.moveTo(mx, my); ctx.quadraticCurveTo(mx - 6, my + 6, mx - 4 - R() * 4, my + 12 + R() * 4); } ctx.stroke();
  // eye, nostril, bridle
  circle(ctx, 79, -94, 2); ctx.fillStyle = '#0a0806'; ctx.fill();
  circle(ctx, 88, -72, 1.4); ctx.fill();
  ctx.strokeStyle = tone('#5a3a1a', P, d); ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(72, -102); ctx.lineTo(82, -74); ctx.moveTo(77, -84); ctx.lineTo(90, -82); ctx.stroke();
  // halter rope to the tether line
  ctx.strokeStyle = tone('#3a2a1a', P, d); ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(82, -74); ctx.quadraticCurveTo(96, -70, 104, -86); ctx.stroke();
  // saddle blanket for one
  if (coat === '#7a4a2a') { ctx.fillStyle = tone('#2e4a72', P, d, lit); ctx.fillRect(-14, -72, 30, 22); ctx.fillStyle = tone('#d8a440', P, d, lit); ctx.fillRect(-14, -54, 30, 3); }
  ctx.restore();
  return [x - dir * s * 0.47, y - s * 0.58];
}
function horseTail(ctx, tx, ty, s, t, P, d, dir, i) {
  const sw = Math.sin(t * 1.6 + i * 2) * 0.5 + (Math.sin(t * 0.4 + i) > 0.85 ? Math.sin(t * 12) * 0.6 : 0);
  ctx.strokeStyle = tone('#1a1410', P, d); ctx.lineCap = 'round';
  for (let k = 0; k < 5; k++) {
    ctx.lineWidth = Math.max(1, s * (0.035 - k * 0.005));
    ctx.beginPath(); ctx.moveTo(tx, ty);
    const ex = tx - dir * s * (0.08 + sw * 0.12) + (k - 2) * s * 0.01, ey = ty + s * 0.42;
    ctx.quadraticCurveTo(tx - dir * s * 0.1, ty + s * 0.12, ex, ey); ctx.stroke();
  }
}

function weaponRack(ctx, x, y, s, P, R, lit) {
  const wood = tone('#5a3e26', P, 0, lit);
  ctx.strokeStyle = wood; ctx.lineCap = 'round'; ctx.lineWidth = Math.max(1, s * 0.025);
  ctx.beginPath(); ctx.moveTo(x - s * 0.4, y); ctx.lineTo(x - s * 0.38, y - s * 0.45); ctx.moveTo(x + s * 0.4, y); ctx.lineTo(x + s * 0.38, y - s * 0.45);
  ctx.moveTo(x - s * 0.44, y - s * 0.42); ctx.lineTo(x + s * 0.44, y - s * 0.42); ctx.stroke();
  // spears and axes leaning on the rail
  for (let i = 0; i < 7; i++) {
    const bx = x - s * 0.35 + i * s * 0.11, top = y - s * (0.75 + (i % 2) * 0.12), lean = s * 0.06;
    ctx.strokeStyle = tone('#7a5a3a', P, 0, lit); ctx.lineWidth = Math.max(1, s * 0.012);
    ctx.beginPath(); ctx.moveTo(bx - lean, y + s * 0.02); ctx.lineTo(bx + lean * 0.5, top); ctx.stroke();
    ctx.fillStyle = tone('#b8b8bc', P, 0, lit * 1.3);
    if (i % 3 === 1) { ctx.beginPath(); ctx.moveTo(bx + lean * 0.5, top); ctx.quadraticCurveTo(bx + lean * 0.5 + s * 0.08, top - s * 0.02, bx + lean * 0.5 + s * 0.07, top + s * 0.08); ctx.lineTo(bx + lean * 0.5, top + s * 0.04); ctx.closePath(); ctx.fill(); }
    else { ctx.beginPath(); ctx.moveTo(bx + lean * 0.55, top - s * 0.12); ctx.lineTo(bx + lean * 0.5 + s * 0.015, top); ctx.lineTo(bx + lean * 0.5 - s * 0.015, top); ctx.closePath(); ctx.fill(); }
  }
}

function shieldStack(ctx, x, y, s, P, R, lit) {
  const cols = [['#b02a20', '#e8d6a8', 'quarter'], ['#2a4a7a', '#e8d6a8', 'half'], ['#e0b648', '#22324e', 'swirl'], ['#2a6a3a', '#e8d6a8', 'cross'], ['#7a2a5a', '#e0b648', 'ring']];
  for (let i = 0; i < 5; i++) {
    const c = cols[(i * 3) % 5];
    ctx.save(); ctx.translate(x + i * s * 0.22, y - s * 0.48); ctx.scale(0.55 + i * 0.02, 1);
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ellipse(ctx, s * 0.1, s * 0.47, s * 0.5, s * 0.06); ctx.fill();
    shield(ctx, 0, 0, s * 0.48, c[0], c[1], c[2], P, 0, lit);
    ctx.restore();
  }
}

function cauldronFire(ctx, x, y, s, P, lit) {
  // tripod and cauldron hanging over the fire (flames are animated)
  const ink = tone('#1a1412', P);
  ctx.strokeStyle = tone('#4a3420', P, 0, lit * 0.6); ctx.lineCap = 'round'; ctx.lineWidth = Math.max(1, s * 0.05);
  ctx.beginPath(); ctx.moveTo(x - s * 1.4, y + s * 0.1); ctx.lineTo(x, y - s * 2.6); ctx.lineTo(x + s * 1.4, y + s * 0.1); ctx.moveTo(x, y - s * 2.6); ctx.lineTo(x + s * 0.3, y + s * 0.2); ctx.stroke();
  ctx.strokeStyle = ink; ctx.lineWidth = Math.max(1, s * 0.03);
  ctx.beginPath(); ctx.moveTo(x, y - s * 2.6); ctx.lineTo(x, y - s * 1.55); ctx.stroke();
  // cauldron
  ctx.fillStyle = ink;
  ctx.beginPath(); ctx.moveTo(x - s * 0.62, y - s * 1.35); ctx.quadraticCurveTo(x - s * 0.66, y - s * 0.55, x, y - s * 0.5); ctx.quadraticCurveTo(x + s * 0.66, y - s * 0.55, x + s * 0.62, y - s * 1.35); ctx.closePath(); ctx.fill();
  ellipse(ctx, x, y - s * 1.35, s * 0.64, s * 0.14); ctx.fillStyle = tone('#3a3632', P, 0, lit); ctx.fill();
  ellipse(ctx, x, y - s * 1.35, s * 0.55, s * 0.1); ctx.fillStyle = tone('#6a4a2a', P, 0, lit * 0.5); ctx.fill();
  ctx.strokeStyle = tone('#2a2622', P); ctx.lineWidth = Math.max(1, s * 0.03);
  ctx.beginPath(); ctx.arc(x, y - s * 1.45, s * 0.55, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
  // stone ring
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU;
    ellipse(ctx, x + Math.cos(a) * s * 0.85, y + Math.sin(a) * s * 0.25, s * 0.2, s * 0.13);
    ctx.fillStyle = tone(i % 2 ? '#6a6660' : '#8a847a', P, 0, lit * 0.5); ctx.fill();
  }
  ctx.fillStyle = tone('#1a120e', P); ellipse(ctx, x, y, s * 0.6, s * 0.15); ctx.fill();
}
function spitFire(ctx, x, y, s, P, lit) {
  const ink = tone('#2a1a10', P);
  ctx.strokeStyle = tone('#4a3420', P, 0, lit * 0.6); ctx.lineCap = 'round'; ctx.lineWidth = Math.max(1, s * 0.06);
  // forked posts and the spit with a joint of meat
  [-1, 1].forEach((sd) => { ctx.beginPath(); ctx.moveTo(x + sd * s * 1.3, y + s * 0.1); ctx.lineTo(x + sd * s * 1.25, y - s * 1.4); ctx.lineTo(x + sd * s * 1.15, y - s * 1.6); ctx.moveTo(x + sd * s * 1.25, y - s * 1.4); ctx.lineTo(x + sd * s * 1.35, y - s * 1.6); ctx.stroke(); });
  ctx.strokeStyle = ink; ctx.lineWidth = Math.max(1, s * 0.04);
  ctx.beginPath(); ctx.moveTo(x - s * 1.5, y - s * 1.4); ctx.lineTo(x + s * 1.6, y - s * 1.42); ctx.lineTo(x + s * 1.75, y - s * 1.25); ctx.stroke();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU;
    ellipse(ctx, x + Math.cos(a) * s * 0.8, y + Math.sin(a) * s * 0.24, s * 0.19, s * 0.12);
    ctx.fillStyle = tone(i % 2 ? '#6a6660' : '#8a847a', P, 0, lit * 0.5); ctx.fill();
  }
  ctx.fillStyle = tone('#1a120e', P); ellipse(ctx, x, y, s * 0.55, s * 0.14); ctx.fill();
}
function meat(ctx, x, y, s, t, P) {
  ctx.save(); ctx.translate(x, y - s * 1.41); ctx.rotate(t * 0.4);
  ellipse(ctx, 0, 0, s * 0.42, s * 0.28); ctx.fillStyle = tone('#7a3a1a', P, 0, 0.5); ctx.fill();
  ellipse(ctx, -s * 0.1, -s * 0.08, s * 0.25, s * 0.12); ctx.fillStyle = tone('#b0602a', P, 0, 0.8); ctx.fill();
  ctx.restore();
}

// ------------------------------------------------------------------ composition

function plan(w, h, L) {
  const { D, edge, port } = L;
  const tentAt = (x, gy, tw, th, side, d, cloth) => ({ x, gy, tw, th, dx: tw * 0.7, dy: tw * 0.16, side, d, cloth });
  return {
    tents: [
      // far small tents along the forest edge
      tentAt(w * 0.36, edge + h * 0.02, D * 0.08, D * 0.07, 1, 0.35, 3),
      tentAt(w * 0.57, edge + h * 0.015, D * 0.07, D * 0.06, -1, 0.38, 1),
      // mid tents
      tentAt(port ? -D * 0.05 : w * 0.06, edge + h * 0.07, D * 0.17, D * 0.14, 1, 0.15, 2),
      tentAt(port ? w - D * 0.14 : w * 0.66, edge + h * 0.05, D * 0.13, D * 0.11, -1, 0.2, 4),
      // front tents low at the sides
      tentAt(-D * 0.1, h * 0.95, D * 0.3, D * 0.2, -1, 0, 0),
      tentAt(w - D * 0.22, h * 0.96, D * 0.28, D * 0.18, 1, 0, 1),
    ],
    fireL: [port ? w * 0.42 : Math.max(w * 0.17, D * 0.3), h * (port ? 0.86 : 0.82), D * 0.03],
    fireR: [port ? w * 0.75 : Math.min(w * 0.82, w - D * 0.33), h * (port ? 0.8 : 0.79), D * 0.026],
    horses: [[w - D * 0.2, edge + h * 0.05, D * 0.13, -1, '#7a4a2a'], [w - D * 0.06, edge + h * 0.055, D * 0.14, -1, '#a89880']],
  };
}

function drawScene(ctx, w, h, P, R, L, o, out) {
  const { D, hy, edge } = L;
  const lit = P.mood === 'night' ? 0.12 : 0.6;
  const sun = sky(ctx, w, h, P, hy + D * 0.05, R, { sunX: P.mood === 'night' ? 0.25 : P.mood === 'dusk' ? 0.72 : 0.75, sunY: 0.3 });
  cloudscape(ctx, w, hy, P, R, sun, L.U);
  if (sun && P.mood === 'dusk') rays(ctx, sun.x, sun.y, h, P.sun.glow, 0.09, R, 10, 1.3, Math.PI / 2);
  // distant fells
  mountains(ctx, w, h, hy + D * 0.02, D * 0.08, D * 0.3, (o.seed || 1) + 4, P, R, { d: 0.66, rock: '#5e6c74', snow: 0.75, haze: 0.5 });
  mist(ctx, w, hy + D * 0.05, D * 0.04, P.fog, 0.5);
  // forest edge: two ranks of spruce, birches mixed in, taller at the sides
  const ranks = [[0.42, 0.11, 1.0], [0.22, 0.04, 1.0]];
  ranks.forEach(([dd, base, k], ri) => {
    const fill = tone(ri ? '#1e3226' : '#2a4234', P, dd), litC = tone('#4a6a4a', P, dd, lit);
    const step = D * (ri ? 0.022 : 0.016);
    for (let x = -step; x < w + step; x += step * (0.6 + R() * 0.7)) {
      const u = x / w, side = Math.pow(Math.abs(u - 0.5) * 2, 1.5);
      const th = D * (0.12 + side * 0.22 + R() * 0.06) * (ri ? 1.15 : 0.8);
      const yb = edge + D * (ri ? 0.012 : -0.004) + R() * D * 0.008;
      if (ri && R() < 0.12) birch(ctx, x, yb, th * 0.8, P, R, dd);
      else pine(ctx, x, yb, th, fill, R, litC);
    }
    mist(ctx, w, edge - D * 0.02 * (1 - ri), D * 0.03, P.fog, ri ? 0.12 : 0.3);
  });
  // dark understory
  const ug = ctx.createLinearGradient(0, edge - D * 0.06, 0, edge + D * 0.02);
  ug.addColorStop(0, 'rgba(10,20,14,0)'); ug.addColorStop(1, rgba(tone('#0e1a12', P), 0.8));
  ctx.fillStyle = ug; ctx.fillRect(0, edge - D * 0.06, w, D * 0.08);
  // the clearing: trampled grass, bare earth around the fires
  const gg = ctx.createLinearGradient(0, edge, 0, h);
  gg.addColorStop(0, tone('#4e6a32', P, 0.2, lit)); gg.addColorStop(0.5, tone('#5e7236', P, 0.05, lit * 0.8)); gg.addColorStop(1, tone('#3a4a24', P));
  ctx.fillStyle = gg; ctx.fillRect(0, edge, w, h - edge);
  ctx.save(); ctx.beginPath(); ctx.rect(0, edge, w, h - edge); ctx.clip();
  for (let r = 0; r < 30 * qf(o); r++) {
    const f = r / (30 * qf(o)), y = lerp(edge, h, Math.pow(f, 1.3));
    strokes(ctx, 0, y, w, (h - edge) / 25, R, [tone('#8aa050', P, 0.2 * (1 - f), lit), tone('#2e3e1a', P, 0.2 * (1 - f))], Math.round(w / 7 * (0.3 + f)), D * 0.012 * (0.3 + f * 1.8), -Math.PI / 2, Math.max(0.5, D * 0.002 * (0.3 + f)), 0.8, 0.4);
  }
  // earth patches and paths
  const pl = plan(w, h, L);
  [pl.fireL, pl.fireR].forEach(([x, y, s]) => {
    const eg = ctx.createRadialGradient(x, y, 0, x, y, s * 7);
    eg.addColorStop(0, rgba(tone('#5a4630', P, 0, lit * 0.5), 0.95)); eg.addColorStop(0.7, rgba(tone('#5a4630', P), 0.5)); eg.addColorStop(1, rgba(tone('#5a4630', P), 0));
    ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.32); ctx.translate(-x, -y); ctx.fillStyle = eg; ctx.fillRect(x - s * 7, y - s * 7, s * 14, s * 14); ctx.restore();
  });
  ctx.beginPath(); ctx.moveTo(w * 0.44, h); ctx.bezierCurveTo(w * 0.47, h * 0.8, w * 0.52, h * 0.7, w * 0.49, edge + h * 0.02);
  ctx.lineTo(w * 0.51, edge + h * 0.02); ctx.bezierCurveTo(w * 0.56, h * 0.7, w * 0.54, h * 0.8, w * 0.58, h); ctx.closePath();
  ctx.fillStyle = rgba(tone('#6a5a40', P, 0.1, lit * 0.6), 0.55); ctx.fill();
  ctx.restore();
  // tents, back to front, with props between
  const T = pl.tents;
  T.slice(0, 2).forEach((tt) => tent(ctx, P, R, { ...tt, lit }, out));
  // horses tethered at the forest edge on the right
  ctx.strokeStyle = tone('#3a2a1a', P, 0.15); ctx.lineWidth = Math.max(1, D * 0.002);
  const hp = pl.horses;
  ctx.beginPath(); ctx.moveTo(hp[0][0] - D * 0.12, hp[0][1] - D * 0.08); ctx.quadraticCurveTo((hp[0][0] + w) / 2, hp[0][1] - D * 0.06, w + 5, hp[0][1] - D * 0.09); ctx.stroke();
  ctx.fillStyle = tone('#4a3420', P, 0.15); ctx.fillRect(hp[0][0] - D * 0.125, hp[0][1] - D * 0.09, D * 0.008, D * 0.09);
  hp.forEach(([x, y, s, dir, coat], i) => {
    const tail = horseBody(ctx, x, y, s, P, R, 0.15, lit, coat, dir);
    out.tails.push([tail[0], tail[1], s, dir, i]);
  });
  T.slice(2, 4).forEach((tt) => tent(ctx, P, R, { ...tt, lit }, out));
  // racks and shields by the mid tents
  weaponRack(ctx, L.port ? w * 0.3 : w * 0.06 + D * 0.32, edge + h * 0.1, D * 0.11, P, R, lit);
  shieldStack(ctx, L.port ? w * 0.6 : w - D * 0.36, edge + h * 0.12, D * 0.06, P, R, lit);
  // fires (flames animated)
  cauldronFire(ctx, pl.fireL[0], pl.fireL[1], pl.fireL[2], P, lit);
  spitFire(ctx, pl.fireR[0], pl.fireR[1], pl.fireR[2], P, lit);
  out.fires.push(pl.fireL, pl.fireR);
  // small fires at the far tents
  out.small.push([w * 0.45, edge + h * 0.03, D * 0.008], [w * 0.62, edge + h * 0.025, D * 0.007]);
  // people around the fires (static bodies; arms/heads move a little in drawAnim)
  const ppl = [
    [pl.fireL[0] - pl.fireL[2] * 3.2, pl.fireL[1] + pl.fireL[2] * 0.2, 1, true], [pl.fireL[0] + pl.fireL[2] * 3, pl.fireL[1] - pl.fireL[2] * 0.4, -1, true],
    [pl.fireL[0] + pl.fireL[2] * 1.2, pl.fireL[1] - pl.fireL[2] * 1.4, -1, false],
    [pl.fireR[0] + pl.fireR[2] * 3.1, pl.fireR[1] + pl.fireR[2] * 0.1, -1, true], [pl.fireR[0] - pl.fireR[2] * 3, pl.fireR[1] - pl.fireR[2] * 0.2, 1, true],
    [pl.fireR[0] - pl.fireR[2] * 1.6, pl.fireR[1] - pl.fireR[2] * 1.6, 1, false],
  ];
  out.people = ppl.map(([x, y, dir, sit]) => [x, y, dir, sit, D * (sit ? 0.075 : 0.09)]);
  // front tents
  T.slice(4).forEach((tt) => tent(ctx, P, R, { ...tt, lit }, out));
  // foreground: logs, a chest, grass
  ctx.fillStyle = tone('#4a3420', P, 0, lit * 0.5);
  ellipse(ctx, w * (L.port ? 0.3 : 0.18), h * 0.95, D * 0.08, D * 0.018); ctx.fill();
  ctx.fillStyle = tone('#b0885a', P, 0, lit); ellipse(ctx, w * (L.port ? 0.3 : 0.18) + D * 0.075, h * 0.95, D * 0.012, D * 0.017); ctx.fill();
  strokes(ctx, 0, h * 0.93, w, h * 0.07, R, [tone('#4a6022', P), tone('#7a9040', P, 0, lit)], Math.round(1400 * qf(o)), D * 0.03, -Math.PI / 2, Math.max(0.8, D * 0.003), 0.7, 0.55);
  out.sun = sun;
}

// ------------------------------------------------------------------ module

export default {
  id: 'camp',
  name: { en: 'The War Camp', sv: 'Tältlägret' },
  palette: { bg: '#1e2418', accent: '#e09a40', ink: '#f6ecd8' },
  musicStyle: 'camp',

  drawBack(ctx, w, h, o = {}) {
    const P = pal(o.mood), L = layout(w, h), seed = (o.seed || 1) * 3571 + 9;
    const out = { fires: [], small: [], glows: [], tails: [], people: [] };
    drawScene(ctx, w, h, P, rng(seed), L, o, out);
    if (o.quality !== 0) { paintify(ctx, w, h, rng(seed + 2), { alpha: 0.3, size: 2.4, density: 140 }); paintify(ctx, w, h, rng(seed + 1), { alpha: 0.5 }); }
    // the fires light the camp (static base light; flicker is added in drawAnim)
    const k = 0.25 + P.dark * 0.5;
    for (const [x, y, s] of out.fires) lightPool(ctx, x, y, s * 11, '#ff8a30', 0.25 * k + 0.04, 0.45);
    for (const [x, y, r] of out.glows) lightPool(ctx, x, y, r * 1.6, '#ff9a40', 0.3, 0.4);
    grade(ctx, w, h, P);
    storeLayers(key(w, h, o), { out, L, aur: P.mood === 'night' ? auroraLayer(ctx, w, L.hy, seed + 5, L.U) : null });
  },

  drawAnim(ctx, w, h, t, o = {}) {
    const P = pal(o.mood), lay = getLayers(key(w, h, o));
    if (!lay) return;
    const { out, L } = lay, D = L.D;
    moodAnim(ctx, w, h, t, P, L.U, L.hy, o.seed || 1, { crowX: 0.3, aur: lay.aur });
    const lit = P.mood === 'night' ? 0.12 : 0.6;
    // horses' tails swish
    out.tails.forEach(([x, y, s, dir, i]) => horseTail(ctx, x, y, s, t, P, 0.15, dir, i));
    // the camp fires: flickering light, flames, sparks, smoke
    const smokeC = P.mood === 'night' ? '#3a3a44' : P.mood === 'ragnarok' ? '#2a1410' : '#8a847c';
    out.fires.forEach(([x, y, s], i) => {
      const fl = 0.8 + 0.2 * noise1(t * 7, i) + 0.08 * Math.sin(t * 23 + i);
      lightPool(ctx, x, y, s * 11, '#ff8a30', (0.12 + P.dark * 0.18) * fl, 0.45);
      smoke(ctx, x, y - s * (i === 0 ? 2.2 : 1.8), t, s * 0.9, smokeC, 10, P.mood === 'storm' ? 1.5 : 0.35, 0.55, 0.07, i);
      flames(ctx, x, y, s * 0.75, t, i + 1, 1);
      sparks(ctx, x, y - s, s, t, 12, i, '#ffc070', 8);
      if (i === 1) meat(ctx, x, y, s, t, P);
      if (i === 0) {
        // steam from the cauldron
        smoke(ctx, x, y - s * 1.45, t + 2, s * 0.4, '#d8d4cc', 6, 0.2, 0.3, 0.12, 7);
      }
    });
    out.small.forEach(([x, y, s], i) => { lightPool(ctx, x, y, s * 9, '#ff8a30', 0.18, 0.4); flames(ctx, x, y, s, t, i + 9, 0.9); });
    // people by the fires (warm rim light from the fire side)
    out.people.forEach(([x, y, dir, sit, s], i) => {
      const sway = Math.sin(t * 0.8 + i * 1.7) * 0.6;
      figure(ctx, x + sway, y, s, { dir, sit, col: tone('#1a1214', P), rim: '#ff9a40', rimSide: dir, cloak: true, spear: !sit && i % 2 === 0, shield: !sit ? '#3a2418' : null, armUp: sit && Math.sin(t * 0.5 + i * 2) > 0.7 });
    });
    // tent glow flicker at night
    if (P.fire > 0.6) out.glows.forEach(([x, y, r], i) => lightPool(ctx, x, y, r * 1.2, '#ffa040', 0.08 * (1 + noise1(t * 4, i + 20)), 0.4));
    // birds over the forest by day
    if (P.mood === 'day' || P.mood === 'dusk') {
      for (let i = 0; i < 4; i++) {
        const x = ((i * 0.27 + t * 0.02) % 1.2 - 0.1) * w, y = L.hy * (0.4 + 0.1 * i) + Math.sin(t + i) * D * 0.02;
        bird(ctx, x, y, D * 0.011, Math.sin(t * 7 + i * 2), 'crow', 1, '#1a1a20');
      }
    }
  },

  drawFront(ctx, w, h, t, o = {}) {
    const P = pal(o.mood), L = layout(w, h);
    moodFront(ctx, w, h, t, P, L.U, o, { wind: 0.3, snow: false });
  },
};
