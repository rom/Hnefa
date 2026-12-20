// Ulf Oar-Breaker: longship rower and boatwright.
// Massive shoulders, a shiny bald head, a braided red beard, rolled-up
// sleeves, a tar-stained tunic and leather apron, a broken oar and a coil of
// rope. Jolly and loud.
import {
  INK, rig, begin, upper, shape, crossGrad, fold, metalGrad, sparkle, shaft, weave, braid, chain,
  armPts, arm, hand, leg, legPts, face, ear, mouthA, browA, skinHead, neck, woolPat, linenPat, rngA, impact,
  TAU, clamp, lerp, smooth, bump, mix, shade, rgba, ellipse, circle, blob, curve, limb, noise1,
} from './_kitA.js';

const C = {
  skin: '#eab48e', beard: '#c9541f', beardL: '#f29350', beardD: '#7a2a0e',
  tunic: '#4f7d6c', tunicD: '#2a4a3e', apron: '#7b4a2b', tar: '#1d1712',
  trousers: '#5c6650', wrap: '#c9b58a', shoe: '#4e2f1b', rope: '#c9a467', ropeD: '#8a6a38',
  oar: '#b88a55', bronze: '#d19c42', iris: '#5d8a48',
};
function vg(ctx, y0, y1, a, b) { const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, a); g.addColorStop(1, b); return g; }

// ------------------------------------------------------------------ props

/** Twisted rope stroke along the current path. */
function ropeStroke(ctx, w, q) {
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.strokeStyle = INK; ctx.lineWidth = w + 3; ctx.stroke();
  ctx.strokeStyle = C.ropeD; ctx.lineWidth = w; ctx.stroke();
  ctx.strokeStyle = C.rope; ctx.lineWidth = w * 0.7; ctx.stroke();
  if (q > 0) {
    ctx.setLineDash([2.2, 3.4]);
    ctx.strokeStyle = rgba(C.ropeD, 0.95); ctx.lineWidth = w * 0.85; ctx.stroke();
    if (q > 1) { ctx.setLineDash([1, 4.6]); ctx.lineDashOffset = -2.5; ctx.strokeStyle = rgba('#fff0c8', 0.6); ctx.lineWidth = w * 0.35; ctx.stroke(); }
    ctx.setLineDash([]);
  }
  ctx.restore();
}

function ropeCoil(ctx, x, y, P, rot) {
  const q = P.q, t = P.t;
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot + Math.sin(t * 1.4) * 0.03);
  // back halves of the loops are hidden by the arm; draw full loops slightly offset
  for (let i = 0; i < 4; i++) {
    const ox = i * 3.2 - 5, oy = i * 2;
    ctx.beginPath(); ctx.ellipse(ox, oy, 26 + i * 0.6, 44 - i, 0.15, 0, TAU);
    ropeStroke(ctx, 7, q);
  }
  // binding wrap at the top
  ctx.beginPath(); ctx.moveTo(-8, -46); ctx.lineTo(10, -38);
  ctx.strokeStyle = INK; ctx.lineWidth = 14; ctx.lineCap = 'round'; ctx.stroke();
  ctx.strokeStyle = shade(C.rope, -0.1); ctx.lineWidth = 11; ctx.stroke();
  if (q > 0) { ctx.beginPath(); for (let i = 0; i < 4; i++) { ctx.moveTo(-6 + i * 5, -50 + i * 2); ctx.lineTo(-9 + i * 5, -38 + i * 2); } ctx.strokeStyle = rgba(C.ropeD, 0.9); ctx.lineWidth = 1.4; ctx.stroke(); }
  // loose end swinging
  const sw = Math.sin(t * 2) * 4;
  curve(ctx, [[18, 30], [24 + sw * 0.4, 52], [20 + sw, 70]]);
  ropeStroke(ctx, 6, q);
  // frayed tip
  if (q > 0) { ctx.beginPath(); for (let i = -2; i <= 2; i++) { ctx.moveTo(20 + sw, 70); ctx.lineTo(20 + sw + i * 2.5, 79); } ctx.strokeStyle = C.rope; ctx.lineWidth = 1.3; ctx.stroke(); }
  ctx.restore();
}

/** Broken oar: blade end down, splintered top. ang 0 = vertical (blade at the bottom). */
function oar(ctx, hx, hy, ang, up, down, P) {
  const q = P.q, s = Math.sin(ang), c = Math.cos(ang);
  const tx = hx + s * up, ty = hy - c * up, bx = hx - s * down, by = hy + c * down;
  // shaft
  shaft(ctx, tx, ty, bx, by, 13, C.oar, q, 11);
  // blade
  ctx.save(); ctx.translate(bx, by); ctx.rotate(ang);
  const bl = () => blob(ctx, [[-7, -36], [7, -36], [17, -10], [18, 36], [0, 44], [-18, 36], [-17, -10]], 0.45);
  shape(ctx, bl, { fill: crossGrad(ctx, -18, 0, 18, 0, 0.001, [[0, C.oar], [1, C.oar]]), q, lw: 2.8, shadow: rgba('#3a2412', 0.35), sd: 8, rim: rgba('#ffe7c0', 0.5) });
  ctx.fillStyle = 'rgba(0,0,0,0)';
  if (q > 0) {
    ctx.save(); bl(); ctx.clip();
    const g = ctx.createLinearGradient(-18, 0, 18, 0); g.addColorStop(0, rgba('#fff2d8', 0.35)); g.addColorStop(0.5, rgba('#fff2d8', 0)); g.addColorStop(1, rgba('#2a1608', 0.3));
    ctx.fillStyle = g; ctx.fillRect(-20, -40, 40, 90);
    ctx.beginPath(); for (let i = -2; i <= 2; i++) { ctx.moveTo(i * 5, -34); ctx.bezierCurveTo(i * 6 + 2, -5, i * 7 - 2, 20, i * 6, 44); }
    ctx.strokeStyle = rgba(shade(C.oar, -0.55), 0.5); ctx.lineWidth = 1; ctx.stroke();
    // painted red stripe + wet tar edge
    ctx.fillStyle = rgba('#b23a24', 0.85); ctx.fillRect(-20, 22, 40, 8);
    ctx.fillStyle = rgba(C.tar, 0.55); ctx.fillRect(-20, 36, 40, 10);
    ctx.restore();
  }
  ctx.restore();
  // splintered top
  ctx.save(); ctx.translate(tx, ty); ctx.rotate(ang);
  ctx.beginPath();
  ctx.moveTo(-6.5, 4); ctx.lineTo(-7, -4); ctx.lineTo(-4, -14); ctx.lineTo(-2, -6); ctx.lineTo(0, -19); ctx.lineTo(2.5, -8); ctx.lineTo(4.5, -12); ctx.lineTo(6.5, -2); ctx.lineTo(6.5, 4); ctx.closePath();
  ctx.fillStyle = vg(ctx, -19, 4, '#f3dcb0', C.oar); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.lineJoin = 'miter'; ctx.stroke();
  if (q > 1) { ctx.beginPath(); ctx.moveTo(-3, -2); ctx.lineTo(-1, -12); ctx.moveTo(2, -1); ctx.lineTo(3, -9); ctx.strokeStyle = rgba('#7a5a30', 0.7); ctx.lineWidth = 0.8; ctx.stroke(); }
  // leather grip wrap under the break
  ctx.beginPath(); ctx.rect(-7.5, 16, 15, 26); ctx.fillStyle = vg(ctx, 16, 42, '#6b3e22', '#3e2212'); ctx.fill(); ctx.lineWidth = 2; ctx.stroke();
  if (q > 0) { ctx.beginPath(); for (let i = 0; i < 6; i++) { ctx.moveTo(-7.5, 18 + i * 4); ctx.lineTo(7.5, 21 + i * 4); } ctx.strokeStyle = rgba('#a87048', 0.8); ctx.lineWidth = 1; ctx.stroke(); }
  ctx.restore();
  return { tx, ty, bx, by };
}

// ------------------------------------------------------------------ head

function head(ctx, P, hx, hy, r) {
  const q = P.q, F = P.face, t = P.t;
  const turn = P.look.x * r * 0.1;
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(P.headTilt);
  // ears (big)
  ear(ctx, -r * 0.95 + turn * 0.4, r * 0.08, r * 0.3, -1, C.skin, q);
  ear(ctx, r * 0.95 + turn * 0.4, r * 0.08, r * 0.3, 1, C.skin, q);
  // skull: wide, bald
  const skull = () => blob(ctx, [[0, -r * 1.05], [r * 0.8, -r * 0.82], [r * 1.0, -r * 0.1], [r * 0.95, r * 0.45], [r * 0.6, r * 0.9], [0, r * 1.0], [-r * 0.6, r * 0.9], [-r * 0.95, r * 0.45], [-r * 1.0, -r * 0.1], [-r * 0.8, -r * 0.82]], 0.55);
  skinHead(ctx, skull, r, C.skin, q);
  // scalp shine + freckles + faint stubble fringe
  if (q > 0) {
    ctx.save(); skull(); ctx.clip();
    ellipse(ctx, -r * 0.3, -r * 0.72, r * 0.34, r * 0.14, -0.45); ctx.fillStyle = rgba('#ffffff', 0.55); ctx.fill();
    ellipse(ctx, r * 0.2, -r * 0.88, r * 0.1, r * 0.05, 0.3); ctx.fillStyle = rgba('#ffffff', 0.45); ctx.fill();
    // fringe of short red hair around the back, ear to ear
    const R = rngA(9);
    ctx.beginPath();
    for (let i = 0; i < (q > 1 ? 70 : 30); i++) {
      const sd = i % 2 ? 1 : -1, u = R();
      const x = sd * r * (0.78 + R() * 0.22), y = -r * 0.3 + u * r * 0.55;
      ctx.moveTo(x, y); ctx.lineTo(x + sd * 2, y + 3);
    }
    ctx.strokeStyle = rgba(C.beardD, 0.7); ctx.lineWidth = 1.2; ctx.stroke();
    if (q > 1) { ctx.fillStyle = rgba(shade(C.skin, -0.35), 0.4); for (let i = 0; i < 8; i++) { circle(ctx, (R() - 0.5) * r * 0.9, -r * (0.45 + R() * 0.4), 1.2); ctx.fill(); } }
    ctx.restore();
  }
  // a bump/scar of a hard life: a small sticking plaster? no: a little bruise-free dent line
  face(ctx, P, r, {
    skin: C.skin, iris: C.iris, browColor: C.beard, browT: r * 0.13, browLift: 3, nose: 'bulb', eyeR: 0.165, eyeY: -0.08,
    mouthW: 0.5, mouthY: 0.58, lip: '#b8524a', turn, blushC: '#e2503a', wrinkles: 0.4, noMouth: true,
  });
  // beard mass
  const ba = Math.sin(t * 1.3) * 1.5;
  const beardPath = () => blob(ctx, [
    [-r * 0.98, -r * 0.05], [-r * 0.72, r * 0.32], [-r * 0.3, r * 0.3], [0, r * 0.26], [r * 0.3, r * 0.3], [r * 0.72, r * 0.32], [r * 0.98, -r * 0.05],
    [r * 1.06, r * 0.5], [r * 0.82 + ba, r * 1.05], [r * 0.38 + ba, r * 1.35], [ba, r * 1.42], [-r * 0.38 + ba, r * 1.35], [-r * 0.82 + ba, r * 1.05], [-r * 1.06, r * 0.5],
  ], 0.45);
  shape(ctx, beardPath, { fill: vg(ctx, 0, r * 1.4, C.beard, shade(C.beard, -0.3)), shadow: rgba(C.beardD, 0.6), sd: 10, rim: rgba('#ffc08a', 0.7), rw: 3, q, lw: 3 });
  if (q > 0) {
    ctx.save(); beardPath(); ctx.clip();
    const R = rngA(4);
    for (const [col, lw, n] of [[C.beardD, 1.6, q > 1 ? 60 : 25], [C.beardL, 1.2, q > 1 ? 45 : 15]]) {
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const x = (R() - 0.5) * r * 2, y = r * (0.3 + R() * 1.1), l = 8 + R() * 10, bend = (x > 0 ? -1 : 1) * 3;
        ctx.moveTo(x, y); ctx.quadraticCurveTo(x + bend - x * 0.05, y + l * 0.6, x - x * 0.08, y + l);
      }
      ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.stroke();
    }
    ctx.restore();
  }
  // mouth inside the beard
  ctx.save();
  const F2 = Object.assign({}, F);
  ctx.translate(turn * 1.2, 0);
  ellipse(ctx, 0, r * 0.6, r * 0.34, r * 0.2); ctx.fillStyle = rgba(C.beardD, 0.6); ctx.fill();
  mouthA(ctx, 0, r * 0.55, r * 0.5, F2, { lip: '#c0584c' });
  ctx.restore();
  // moustache: two big curling lobes
  const mw = Math.sin(t * 1.7) * 1.2 + (F.mouth === 'grin' ? -3 : 0);
  for (const sd of [-1, 1]) {
    ctx.save(); ctx.translate(turn * 1.3, r * 0.34); ctx.scale(sd, 1);
    const mp = () => { ctx.beginPath(); ctx.moveTo(-2, -r * 0.06); ctx.bezierCurveTo(r * 0.25, -r * 0.16, r * 0.55, -r * 0.08, r * 0.66, r * 0.14 + mw); ctx.bezierCurveTo(r * 0.7, r * 0.3 + mw, r * 0.55, r * 0.34 + mw, r * 0.5, r * 0.22 + mw); ctx.bezierCurveTo(r * 0.4, r * 0.16, r * 0.2, r * 0.2, -2, r * 0.12); ctx.closePath(); };
    shape(ctx, mp, { fill: vg(ctx, -r * 0.15, r * 0.3, C.beardL, C.beard), shadow: rgba(C.beardD, 0.5), sd: 5, q, lw: 2.6 });
    if (q > 1) { ctx.beginPath(); for (let i = 0; i < 5; i++) { ctx.moveTo(r * 0.06 * i, -r * 0.04 + i); ctx.quadraticCurveTo(r * (0.2 + i * 0.07), -r * 0.02, r * (0.36 + i * 0.05), r * 0.1 + i * 2); } ctx.strokeStyle = rgba(C.beardD, 0.7); ctx.lineWidth = 1; ctx.stroke(); }
    ctx.restore();
  }
  ctx.restore();
}

// ------------------------------------------------------------------ draw

function draw(ctx, s) {
  const P = rig(s, { face: {
    idle: { mouth: 'grin', cheek: 0.7, squint: 0.3, brow: 0.3 },
    happy: { squint: 0.85, lid: 0.3, brow: 0.9 },
    win: { squint: 0.9, lid: 0.35 },
    think: { mouth: 'flat', asym: 0.9 },
    taunt: { mouth: 'grin', asym: 0.8, squint: 0.4 },
  } });
  const q = P.q, t = P.t, m = P.mood;
  const laugh = (m === 'happy' || m === 'win') ? Math.abs(Math.sin(t * 13)) * 2.5 : 0;
  if (m === 'happy' || m === 'win') P.face.open = Math.max(P.face.open, 0.55 + 0.3 * Math.abs(Math.sin(t * 13)));
  if (m === 'idle') P.face.open = Math.max(P.face.open, 0.12);
  const hipY = -140 + P.y + P.kneel * 58;
  const sy = hipY - 118 - P.breath * 2 + P.droop * 6 + P.bow * 6 - laugh;
  begin(ctx, P, { shadowW: 150 });

  // ---- poses: right arm holds the oar, left arm free
  const br = P.breath * 0.02;
  let rA = 0.28 + br, rB = 0.55, oA = 0.05 + Math.sin(t * 0.7) * 0.02, up = 50, down = 200;
  let lA = 0.55 - br, lB = 1.9, lHand = 'fist', lCurl = 0;
  if (m === 'think') { const k = smooth(P.moodT / 0.4); lA = lerp(lA, 2.6, k); lB = lerp(lB, 4.6 + Math.sin(t * 9) * 0.1, k); lHand = 'open'; }
  if (m === 'happy' || m === 'win') { const k = smooth(P.moodT / 0.3); lA = lerp(lA, 0.45, k); lB = lerp(lB, 1.6 + Math.sin(t * 13) * 0.15, k); lHand = 'open'; }
  if (m === 'win') { const k = smooth(P.moodT / 0.3); rA = lerp(rA, 2.6, k); rB = lerp(rB, 0.5, k); oA = lerp(oA, 0.2 + Math.sin(t * 4) * 0.15, k); up = lerp(up, 50, k); down = lerp(down, 180, k); }
  if (m === 'angry') { lA = 0.9; lB = 2.4; rA += 0.1; }
  if (m === 'taunt') { const k = smooth(P.moodT / 0.4); lA = lerp(lA, 0.95, k); lB = lerp(lB, 2.1, k); lHand = 'open'; lCurl = 0.5 + 0.5 * Math.sin(t * 8); }
  if (m === 'surprised') { const k = smooth(P.moodT / 0.2); lA = lerp(lA, 1.4, k); lB = lerp(lB, 0.5, k); lHand = 'open'; }
  if (m === 'sad' || m === 'lose') { lA = lerp(lA, 0.15, P.droop); lB = lerp(lB, 0.3, P.droop); oA -= 0.06 * P.droop; }
  const pl = P.place; rA = lerp(rA, 1.0, pl); rB = lerp(rB, 0.6, pl); oA = lerp(oA, -1.3, pl); up = lerp(up, 90, pl); down = lerp(down, 125, pl);
  const wu = P.windup, st = P.strike;
  if (wu > 0 || st > 0) {
    rA = lerp(lerp(rA, 2.9, wu), 1.05, st); rB = lerp(lerp(rB, 0.2, wu), 0.1, st);
    oA = lerp(lerp(oA, 2.9, wu), 4.6, st); up = lerp(up, lerp(40, 90, st), Math.max(wu, st)); down = lerp(down, lerp(190, 125, st), Math.max(wu, st));
    lA = lerp(lA, 2.4, wu); lB = lerp(lB, 0.4, wu);
  }
  const ch = P.cheer; rA = lerp(rA, 2.8, ch); rB = lerp(rB, 0.35, ch); oA = lerp(oA, 0.15, ch); lA = lerp(lA, 2.7, ch); lB = lerp(lB, 0.4, ch); if (ch > 0.4) lHand = 'fist';
  const hi = P.hit; lA = lerp(lA, 1.6, hi); lB = lerp(lB, 2.3, hi); rA = lerp(rA, 0.2, hi); if (hi > 0.4) lHand = 'open';
  if (P.wave > 0) { lA = lerp(lA, 2.5, P.wave); lB = lerp(lB, 0.6 + Math.sin(t * 14) * 0.35, P.wave); lHand = 'open'; }
  const df = P.defeat; rA = lerp(rA, 0.25, df); rB = lerp(rB, 0.3, df); oA = lerp(oA, -0.3, df); lA = lerp(lA, 0.1, df); lB = lerp(lB, 0.1, df);

  // ---- legs (short and sturdy)
  for (const sd of [-1, 1]) {
    const L = legPts(P, sd, hipY + 6, { hipX: 30, footX: 38 });
    leg(ctx, L, { trousers: C.trousers, wrap: C.wrap, shoe: C.shoe, w: 44, q, side: sd, tex: woolPat(ctx), hideFoot: L.hideFoot, shoeW: 27 });
  }

  ctx.save();
  upper(ctx, P, hipY);

  // ---- tunic body (barrel chest)
  const hemY = hipY + 46 - P.kneel * 14, sw = Math.sin(t * 1.2) * 1.5;
  const tunic = () => blob(ctx, [
    [-26, sy - 10], [26, sy - 10], [74, sy + 2], [88, sy + 30], [82, sy + 80], [70, hipY], [74 + sw, hemY], [0, hemY + 6], [-74 + sw, hemY], [-70, hipY], [-82, sy + 80], [-88, sy + 30], [-74, sy + 2],
  ], 0.45);
  shape(ctx, tunic, { fill: vg(ctx, sy, hemY, shade(C.tunic, 0.12), shade(C.tunic, -0.22)), shadow: rgba(C.tunicD, 0.55), sd: 16, rim: rgba('#c8f0e0', 0.55), rw: 3, q, lw: 3.6, tex: woolPat(ctx) });
  if (q > 0) {
    ctx.save(); tunic(); ctx.clip();
    // tar stains
    const R = rngA(21);
    ctx.fillStyle = rgba(C.tar, 0.45);
    for (let i = 0; i < (q > 1 ? 7 : 3); i++) { const x = (R() - 0.5) * 140, y = sy + 20 + R() * (hemY - sy - 20); blob(ctx, [[x - 6, y], [x, y - 4 - R() * 4], [x + 7, y - 1], [x + 4, y + 6], [x - 2, y + 4]], 0.7); ctx.fill(); }
    // pec volume
    for (const sd of [-1, 1]) { const g = ctx.createRadialGradient(sd * 38, sy + 30, 4, sd * 38, sy + 30, 42); g.addColorStop(0, rgba('#fff4dc', 0.2)); g.addColorStop(1, rgba('#fff4dc', 0)); ctx.fillStyle = g; ctx.fillRect(sd * 38 - 42, sy - 12, 84, 84); }
    ctx.restore();
    for (const fx of [-48, 48]) fold(ctx, [[fx, sy + 48], [fx * 0.9, sy + 80], [fx * 1.05, hipY - 4]], rgba(C.tunicD, 0.7), rgba('#a8d8c4', 0.4), 2);
  }
  // neck opening with trim
  weave(ctx, [[-28, sy - 10], [-14, sy + 10], [0, sy + 16], [14, sy + 10], [28, sy - 10]], { w: 8, bg: '#5a3a1e', a: '#e0b45a', b: '#2c5a46', motif: 'hook', q, step: 9 });
  // hem trim
  weave(ctx, [[-74 + sw, hemY - 3], [-30, hemY + 3], [30, hemY + 3], [74 + sw, hemY - 3]], { w: 9, bg: '#5a3a1e', a: '#e0b45a', b: '#2c5a46', motif: 'diamond', q, step: 9 });

  // ---- leather apron with tar smears + neck strap
  const ap = () => blob(ctx, [[-36, sy + 30], [36, sy + 30], [42, hipY - 10], [48, hipY + 70 - P.kneel * 20], [0, hipY + 76 - P.kneel * 20], [-48, hipY + 70 - P.kneel * 20], [-42, hipY - 10]], 0.3);
  ctx.beginPath(); ctx.moveTo(-32, sy + 34); ctx.lineTo(-22, sy - 6); ctx.moveTo(32, sy + 34); ctx.lineTo(22, sy - 6);
  ctx.strokeStyle = INK; ctx.lineWidth = 8; ctx.stroke(); ctx.strokeStyle = shade(C.apron, -0.1); ctx.lineWidth = 5; ctx.stroke();
  shape(ctx, ap, { fill: vg(ctx, sy + 30, hipY + 70, shade(C.apron, 0.15), shade(C.apron, -0.3)), shadow: rgba('#2a1408', 0.45), sd: 12, rim: rgba('#ffd6a0', 0.45), q, lw: 3 });
  if (q > 0) {
    ctx.save(); ap(); ctx.clip();
    ctx.fillStyle = rgba(C.tar, 0.55);
    blob(ctx, [[10, hipY + 20], [28, hipY + 14], [34, hipY + 34], [18, hipY + 40]], 0.8); ctx.fill();
    blob(ctx, [[-30, sy + 60], [-16, sy + 56], [-12, sy + 70], [-26, sy + 74]], 0.8); ctx.fill();
    // hand-wipe streaks
    ctx.beginPath(); for (let i = 0; i < 3; i++) { ctx.moveTo(-34 + i * 6, hipY + 30); ctx.quadraticCurveTo(-28 + i * 6, hipY + 45, -30 + i * 6, hipY + 62); }
    ctx.strokeStyle = rgba(C.tar, 0.4); ctx.lineWidth = 3; ctx.stroke();
    // scuffs
    ctx.beginPath(); for (let i = 0; i < 6; i++) { ctx.moveTo(-30 + i * 11, sy + 44 + (i % 2) * 30); ctx.lineTo(-24 + i * 11, sy + 47 + (i % 2) * 30); }
    ctx.strokeStyle = rgba('#e8c090', 0.45); ctx.lineWidth = 1.2; ctx.stroke();
    // stitched edge
    if (q > 1) { ctx.setLineDash([3, 3]); blob(ctx, [[-32, sy + 35], [32, sy + 35], [38, hipY - 10], [43, hipY + 64 - P.kneel * 20], [0, hipY + 70 - P.kneel * 20], [-43, hipY + 64 - P.kneel * 20], [-38, hipY - 10]], 0.3); ctx.strokeStyle = rgba('#e8c49a', 0.55); ctx.lineWidth = 1.2; ctx.stroke(); ctx.setLineDash([]); }
    ctx.restore();
  }
  // apron pocket with a wooden mallet and an iron rivet tool
  ctx.save(); ctx.translate(-14, hipY + 22);
  ctx.save(); ctx.rotate(-0.25); shaft(ctx, 0, -30, 0, 8, 6, '#9a7044', q, 4); roundRect2(ctx, -11, -42, 22, 14, 4); ctx.fillStyle = vg(ctx, -42, -28, '#c9a06a', '#7a5530'); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke(); ctx.restore();
  ctx.beginPath(); ctx.rect(-18, -6, 36, 26); ctx.fillStyle = vg(ctx, -6, 20, shade(C.apron, 0.05), shade(C.apron, -0.35)); ctx.fill(); ctx.lineWidth = 2.2; ctx.strokeStyle = INK; ctx.stroke();
  if (q > 1) { ctx.setLineDash([2.5, 2.5]); ctx.strokeRect(-15, -3, 30, 20); ctx.setLineDash([]); }
  ctx.restore();
  // rope belt with a knot
  const bY = hipY - 12;
  ctx.beginPath(); ctx.moveTo(-72, bY - 4); ctx.quadraticCurveTo(0, bY + 8, 72, bY - 4);
  ropeStroke(ctx, 8, q);
  ctx.save(); ctx.translate(28, bY + 3);
  circle(ctx, 0, 0, 7); ctx.fillStyle = C.rope; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
  const kn = Math.sin(t * 1.6) * 3;
  curve(ctx, [[-2, 4], [-4 + kn * 0.3, 18], [-2 + kn, 30]]); ropeStroke(ctx, 5.5, q);
  curve(ctx, [[3, 4], [7 + kn * 0.3, 16], [8 + kn, 25]]); ropeStroke(ctx, 5.5, q);
  ctx.restore();

  // ---- neck & head
  const hx = P.look.x * 3, hy = sy - 50 + P.headY;
  neck(ctx, hx * 0.5, sy + 4, hy + 34, 42, C.skin, q);
  head(ctx, P, hx, hy, 50);

  // ---- beard braid hanging from the chin (in front of the chest)
  const ca = Math.cos(P.headTilt), sa = Math.sin(P.headTilt);
  const bx0 = hx - 50 * 1.3 * sa, by0 = hy + 50 * 1.3 * ca;
  const bp = chain(bx0, by0, 70, 6, { ang: P.tilt * 2 + Math.sin(t * 1.1) * 0.05, swing: 0.25 + P.jump * 0.01 + P.hit * 0.4 + laugh * 0.05, t, speed: 2.2 });
  braid(ctx, bp, { w0: 26, w1: 16, color: C.beard, light: C.beardL, dark: C.beardD, q, tie: C.bronze, tail: 18 });

  // ---- left arm (free hand), rope coil over the left shoulder
  const LA = armPts(-80, sy + 14, -1, lA, lB, 60, 54);
  const RA = armPts(80, sy + 14, 1, rA, rB, 60, 54);
  const armO = { sleeve: C.tunic, skin: C.skin, w: 42, q, sleeveEnd: 0.32, rolled: shade(C.tunic, 0.1), rimC: rgba('#c8f0e0', 0.5), tex: woolPat(ctx), hairy: C.beardD, handSize: 25 };
  arm(ctx, LA, Object.assign({}, armO, { hand: lHand, ring: '#c8ccd2', curl: [lCurl, lCurl, lCurl, lCurl] }));
  ropeCoil(ctx, -84, sy + 52, P, 0.12 + P.tilt);

  // ---- oar + right arm
  const oarFront = P.windup > 0.5;
  if (!oarFront) oar(ctx, RA.hx, RA.hy, oA, up, down, P);
  arm(ctx, RA, Object.assign({}, armO, { hand: 'fist' }));
  if (oarFront) oar(ctx, RA.hx, RA.hy, oA, up, down, P);
  hand(ctx, RA.hx, RA.hy, RA.ang, 25, 'grip', C.skin, q, { side: 1 });

  // impact / swing lines
  if (P.strike > 0.3) {
    ctx.save(); ctx.globalAlpha *= P.strike; ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(RA.sx, RA.sy, 200, -1.5, 0.3); ctx.stroke(); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(RA.sx, RA.sy, 175, -1.3, 0.2); ctx.stroke(); ctx.restore();
  }
  if (P.hit > 0) impact(ctx, hx + 30, hy - 30, 40, P.hit);
  // sweat drops when worried / hit
  if ((m === 'sad' || m === 'surprised' || P.hit > 0.2) && q > 0) {
    const d = (t * 0.8) % 1;
    ctx.save(); ctx.globalAlpha *= 1 - d;
    ctx.beginPath(); const dx = hx + 52, dy = hy - 30 + d * 20; ctx.moveTo(dx, dy - 8); ctx.quadraticCurveTo(dx + 6, dy + 2, dx, dy + 4); ctx.quadraticCurveTo(dx - 6, dy + 2, dx, dy - 8);
    ctx.fillStyle = '#bfe4ff'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = INK; ctx.stroke(); ctx.restore();
  }
  ctx.restore();
  ctx.restore();
}
function roundRect2(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

export default {
  id: 'ulf',
  name: { en: 'Ulf Oar-Breaker', sv: 'Ulf Årbrytare' },
  title: { en: 'Rower of the Sea Serpent', sv: 'Roddare på Havsormen' },
  bio: {
    en: 'Ulf has rowed every fjord from Hedeby to Hålogaland and snapped more oars than anyone can count. He builds ships by day and plays tafl by night, laughing so loudly that the gulls take off.',
    sv: 'Ulf har rott genom varenda fjord från Hedeby till Hålogaland och knäckt fler åror än någon kan räkna. Han bygger skepp om dagarna och spelar tafl om kvällarna, och skrattar så högt att måsarna lyfter.',
  },
  lines: {
    greet: {
      en: ['HO HO! Sit down, friend, the board is ready!', 'Grab an oar! Er... a piece, I mean!', 'Welcome aboard! Mind the tar.', 'A game? Ha! My arms need a rest anyway.', 'Row, row, row your king... right into my trap!'],
      sv: ['HO HO! Slå dig ner, vän, brädet är redo!', 'Ta en åra! Äh... en pjäs, menar jag!', 'Välkommen ombord! Akta tjäran.', 'Ett parti? Ha! Mina armar behöver vila ändå.', 'Ro, ro, ro din kung... rakt in i min fälla!'],
    },
    taunt: {
      en: ['SNAP! Just like my oars!', 'Ha! Overboard with that one!', 'Pulled in like a herring in a net!', 'One stroke, one catch! HO!', 'That piece sank faster than an anchor!'],
      sv: ['KNACK! Precis som mina åror!', 'Ha! Överbord med den!', 'Inhalad som en sill i nätet!', 'Ett årtag, en fångst! HO!', 'Den pjäsen sjönk fortare än ett ankare!'],
    },
    worried: {
      en: ['Whoa! The ship is leaking!', 'Hey, hey! I was using that one!', 'By Ran\u2019s nets, that stung!', 'Bail the water, lads, bail!', 'Hmm. Maybe I row too fast.'],
      sv: ['Oj! Skeppet läcker!', 'Hallå där! Den använde jag ju!', 'Vid Rans nät, det sved!', 'Ösa, gubbar, ösa!', 'Hmm. Jag kanske ror för fort.'],
    },
    lose: {
      en: ['HA! You beat me fair and square! Mead is on me!', 'Broke another oar... and my pride!', 'Well rowed, friend, well rowed!', 'The sea gives and the sea takes. Today it took!', 'Ho... I need a longer boat.'],
      sv: ['HA! Du vann ärligt och redligt! Mjödet bjuder jag på!', 'Bröt en åra till... och min stolthet!', 'Väl rott, vän, väl rott!', 'Havet ger och havet tar. I dag tog det!', 'Hå... jag behöver en längre båt.'],
    },
    win: {
      en: ['HO HO HO! The tide is mine!', 'Your king is beached, friend!', 'Ha! Back to the oars with you!', 'Land ho! And no king in sight!', 'That calls for a song! A LOUD one!'],
      sv: ['HO HO HO! Tidvattnet är mitt!', 'Din kung har gått på grund, vän!', 'Ha! Tillbaka till årorna med dig!', 'Land i sikte! Och ingen kung så långt ögat når!', 'Det kräver en sång! En HÖG en!'],
    },
  },
  color: '#c9541f',
  boss: false,
  height: 400,
  width: 330,
  head: { x: 0, y: -306, r: 56 },
  draw,
};
