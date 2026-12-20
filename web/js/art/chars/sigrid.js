// Sigrid Sköldmö: shieldmaiden, guardian of the village.
// Young, strong, thick blonde braids, painted spiral shield, spear, mail over
// a woad-blue tunic, leather belt with a seax, a confident grin.
import {
  INK, rig, begin, upper, shape, crescent, crossGrad, fold, metalGrad, sparkle, shaft, weave, braid, chain, strands,
  brooch, armPts, arm, hand, leg, legPts, face, ear, headPath, skinHead, neck, mailPat, woolPat, texture, rngA, impact,
  TAU, clamp, lerp, smooth, bump, mix, shade, rgba, ellipse, circle, blob, curve, limb,
} from './_kitA.js';

const C = {
  skin: '#f4c9a6', hair: '#e8c262', hairL: '#fff1bd', hairD: '#a97a2a',
  woad: '#2e5f99', woadD: '#1b3a63', mail: '#8b96a4', leather: '#6e4226', leatherD: '#3f2414',
  bronze: '#d0a04a', iron: '#a3acb6', trousers: '#857058', wrap: '#9e3d2c', shoe: '#5a3620',
  red: '#b7342a', ochre: '#e2a83e', wood: '#c39a64', iris: '#3f86c8', lip: '#c25a5a',
};

// ------------------------------------------------------------------ props

function shield(ctx, x, y, R, rot, P, hpScuff = 0) {
  const q = P.q;
  ctx.save();
  ctx.translate(x, y); ctx.rotate(rot);
  // thickness (edge seen at an angle)
  ellipse(ctx, 6, 2, R * 0.84, R);
  ctx.fillStyle = shade(C.leather, -0.35); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
  ctx.save();
  ctx.scale(0.84, 1);
  // face: ochre field
  circle(ctx, 0, 0, R);
  const g = ctx.createRadialGradient(-R * 0.4, -R * 0.45, R * 0.1, 0, 0, R * 1.05);
  g.addColorStop(0, shade(C.ochre, 0.3)); g.addColorStop(0.6, C.ochre); g.addColorStop(1, shade(C.ochre, -0.3));
  ctx.fillStyle = g; ctx.fill();
  ctx.save(); circle(ctx, 0, 0, R); ctx.clip();
  // red spiral arms (triskele)
  const spin = Math.sin(P.t * 0.6) * 0.02;
  for (let k = 0; k < 3; k++) {
    const base = k * TAU / 3 + spin;
    ctx.beginPath();
    const N = 14;
    for (let i = 0; i <= N; i++) { const u = i / N, rr = 14 + u * (R - 12), a = base + u * 2.4; const px = Math.cos(a) * rr, py = Math.sin(a) * rr; if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); }
    for (let i = N; i >= 0; i--) { const u = i / N, rr = 14 + u * (R - 12), a = base + u * 2.4 + 0.18 + u * 0.75; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    ctx.closePath();
    const rg = ctx.createRadialGradient(-R * 0.3, -R * 0.3, 2, 0, 0, R);
    rg.addColorStop(0, shade(C.red, 0.2)); rg.addColorStop(1, shade(C.red, -0.25));
    ctx.fillStyle = rg; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = rgba(shade(C.red, -0.6), 0.8); ctx.stroke();
  }
  // planks under the paint and wear
  if (q > 0) {
    ctx.beginPath();
    for (let i = -3; i <= 3; i++) { const px = i * R * 0.29 + 3; ctx.moveTo(px, -R); ctx.lineTo(px + 1, R); }
    ctx.strokeStyle = rgba(shade(C.wood, -0.6), 0.35); ctx.lineWidth = 1.3; ctx.stroke();
    if (q > 1) {
      const rr = rngA(5);
      ctx.beginPath();
      for (let i = 0; i < 9 + hpScuff * 10; i++) { const a = rr() * TAU, d = R * (0.35 + rr() * 0.6), l = 4 + rr() * 10, b = rr() * TAU; ctx.moveTo(Math.cos(a) * d, Math.sin(a) * d); ctx.lineTo(Math.cos(a) * d + Math.cos(b) * l, Math.sin(a) * d + Math.sin(b) * l); }
      ctx.strokeStyle = rgba('#fff3d0', 0.45); ctx.lineWidth = 1.1; ctx.stroke();
      // grain
      ctx.beginPath();
      for (let i = 0; i < 12; i++) { const px = -R + i * R / 6 + 7; ctx.moveTo(px, -R); ctx.bezierCurveTo(px + 3, -R * 0.3, px - 3, R * 0.3, px + 1, R); }
      ctx.strokeStyle = rgba(shade(C.wood, -0.5), 0.12); ctx.lineWidth = 1; ctx.stroke();
    }
    // shading over the face
    const sg = ctx.createLinearGradient(-R, -R, R, R);
    sg.addColorStop(0, 'rgba(255,240,210,0.18)'); sg.addColorStop(0.5, 'rgba(0,0,0,0)'); sg.addColorStop(1, 'rgba(20,5,0,0.3)');
    ctx.fillStyle = sg; ctx.fillRect(-R, -R, R * 2, R * 2);
  }
  ctx.restore();
  // leather rim with stitches
  circle(ctx, 0, 0, R - 3);
  ctx.lineWidth = 7; ctx.strokeStyle = C.leather; ctx.stroke();
  if (q > 0) {
    ctx.lineWidth = 2; ctx.strokeStyle = rgba(shade(C.leather, 0.35), 0.6);
    ctx.beginPath(); ctx.arc(0, 0, R - 4.5, Math.PI * 1.05, Math.PI * 1.6); ctx.stroke();
    if (q > 1) {
      ctx.beginPath();
      for (let i = 0; i < 40; i++) { const a = i / 40 * TAU, c = Math.cos(a), s = Math.sin(a); ctx.moveTo(c * (R - 7), s * (R - 7)); ctx.lineTo(c * (R + 0.5), s * (R + 0.5)); }
      ctx.strokeStyle = rgba('#e8d2a8', 0.55); ctx.lineWidth = 1; ctx.stroke();
    }
  }
  circle(ctx, 0, 0, R); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
  circle(ctx, 0, 0, R - 7); ctx.lineWidth = 1.2; ctx.stroke();
  // boss flange + dome
  circle(ctx, 0, 0, 21);
  ctx.fillStyle = metalGrad(ctx, -21, -21, 21, 21, '#7d8790'); ctx.fill(); ctx.lineWidth = 2.2; ctx.stroke();
  for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + 0.78; circle(ctx, Math.cos(a) * 17, Math.sin(a) * 17, 2.2); ctx.fillStyle = shade(C.iron, 0.3); ctx.fill(); ctx.lineWidth = 1; ctx.stroke(); }
  circle(ctx, 0, 0, 14.5);
  const bg = ctx.createRadialGradient(-5, -6, 1, 0, 0, 15);
  bg.addColorStop(0, '#f6f8fb'); bg.addColorStop(0.25, shade(C.iron, 0.35)); bg.addColorStop(0.7, shade(C.iron, -0.2)); bg.addColorStop(1, shade(C.iron, -0.6));
  ctx.fillStyle = bg; ctx.fill(); ctx.lineWidth = 2.2; ctx.stroke();
  if (q > 1) sparkle(ctx, -5, -6, 6, 0.6 + 0.4 * Math.sin(P.t * 2.3));
  ctx.restore();
  ctx.restore();
}

function spear(ctx, hx, hy, ang, up, down, P) {
  const q = P.q, s = Math.sin(ang), c = -Math.cos(ang);
  const tx = hx + s * up, ty = hy + c * up, bx = hx - s * down, by = hy - c * down;
  shaft(ctx, bx, by, tx, ty, 8, '#a77845', q, 3);
  // butt spike
  ctx.save(); ctx.translate(bx, by); ctx.rotate(ang);
  ctx.beginPath(); ctx.moveTo(-4.5, 0); ctx.lineTo(4.5, 0); ctx.lineTo(0, 14); ctx.closePath();
  ctx.fillStyle = metalGrad(ctx, -5, 0, 5, 0, C.iron); ctx.fill(); ctx.lineWidth = 1.8; ctx.strokeStyle = INK; ctx.stroke();
  ctx.restore();
  // head
  ctx.save(); ctx.translate(tx, ty); ctx.rotate(ang);
  // socket with bronze inlay rings
  ctx.beginPath(); ctx.moveTo(-5.5, 4); ctx.lineTo(5.5, 4); ctx.lineTo(4, -18); ctx.lineTo(-4, -18); ctx.closePath();
  ctx.fillStyle = metalGrad(ctx, -6, 0, 6, 0, '#7f8892'); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
  if (q > 0) { ctx.beginPath(); for (const yy of [-2, -7, -12]) { ctx.moveTo(-5, yy); ctx.lineTo(5, yy); } ctx.strokeStyle = C.bronze; ctx.lineWidth = 1.6; ctx.stroke(); }
  // leaf blade
  const L = 52;
  ctx.beginPath();
  ctx.moveTo(-3.5, -18); ctx.bezierCurveTo(-13, -26, -12, -46, 0, -18 - L);
  ctx.bezierCurveTo(12, -46, 13, -26, 3.5, -18); ctx.closePath();
  ctx.fillStyle = metalGrad(ctx, -12, 0, 12, 0, '#b4bdc7'); ctx.fill(); ctx.lineWidth = 2.2; ctx.strokeStyle = INK; ctx.stroke();
  // fuller / midrib
  ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(0, -16 - L); ctx.strokeStyle = rgba('#ffffff', 0.75); ctx.lineWidth = 1.6; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(1.6, -21); ctx.lineTo(0.8, -18 - L * 0.9); ctx.strokeStyle = rgba(INK, 0.35); ctx.lineWidth = 1.2; ctx.stroke();
  if (q > 1) sparkle(ctx, -3, -40 + Math.sin(P.t * 1.3) * 8, 6, 0.5 + 0.5 * Math.sin(P.t * 3.1));
  ctx.restore();
  return { tx, ty };
}

function seax(ctx, x, y, P) {
  const q = P.q;
  ctx.save(); ctx.translate(x, y); ctx.rotate(-0.08);
  // sheath (leather with bronze fittings)
  blob(ctx, [[-30, -6], [26, -7], [34, -2], [28, 6], [-30, 6]], 0.3);
  ctx.fillStyle = crossGrad(ctx, 0, -7, 0, 7, 0.001, [[0, shade(C.leather, 0.2)], [1, shade(C.leather, -0.3)]]);
  ctx.fillStyle = vg(ctx, -7, 7, shade(C.leatherD, 0.25), shade(C.leatherD, -0.2)); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
  if (q > 0) {
    ctx.beginPath(); ctx.setLineDash([2, 2.5]); ctx.moveTo(-28, 3.5); ctx.lineTo(26, 3); ctx.strokeStyle = rgba('#e7c99a', 0.7); ctx.lineWidth = 1; ctx.stroke(); ctx.setLineDash([]);
    for (const fx of [-20, 6, 22]) { ctx.beginPath(); ctx.rect(fx, -7, 3.5, 13.5); ctx.fillStyle = metalGrad(ctx, fx, -7, fx + 3.5, 7, C.bronze); ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = INK; ctx.stroke(); }
  }
  // grip (antler) + pommel
  ctx.beginPath(); ctx.rect(-50, -4.5, 20, 9); ctx.fillStyle = vg(ctx, -5, 5, '#efe3c6', '#a8946c'); ctx.fill(); ctx.lineWidth = 1.8; ctx.strokeStyle = INK; ctx.stroke();
  if (q > 1) { ctx.beginPath(); for (let i = 0; i < 4; i++) { ctx.moveTo(-47 + i * 5, -4); ctx.lineTo(-45 + i * 5, 4); } ctx.strokeStyle = rgba(INK, 0.35); ctx.lineWidth = 0.9; ctx.stroke(); }
  circle(ctx, -52, 0, 5); ctx.fillStyle = metalGrad(ctx, -57, -5, -47, 5, C.bronze); ctx.fill(); ctx.lineWidth = 1.6; ctx.stroke();
  ctx.restore();
}
function vg(ctx, y0, y1, a, b) { const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, a); g.addColorStop(1, b); return g; }

// ------------------------------------------------------------------ head

function head(ctx, P, hx, hy, r) {
  const q = P.q, F = P.face, t = P.t;
  const turn = P.look.x * r * 0.1;
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(P.headTilt);
  // back hair mass
  shape(ctx, () => blob(ctx, [[0, -r * 1.12], [r * 0.95, -r * 0.75], [r * 1.12, -r * 0.05], [r * 0.95, r * 0.55], [r * 0.5, r * 0.4], [-r * 0.5, r * 0.4], [-r * 0.95, r * 0.55], [-r * 1.12, -r * 0.05], [-r * 0.95, -r * 0.75]], 0.55), {
    fill: vg(ctx, -r, r * 0.5, C.hair, C.hairD), q, lw: 3,
  });
  ear(ctx, -r * 0.93 + turn * 0.4, r * 0.08, r * 0.24, -1, C.skin, q);
  ear(ctx, r * 0.93 + turn * 0.4, r * 0.08, r * 0.24, 1, C.skin, q);
  // ear studs (bronze)
  for (const sd of [-1, 1]) { circle(ctx, sd * r * 0.95 + turn * 0.4, r * 0.26, 3); ctx.fillStyle = C.bronze; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = INK; ctx.stroke(); }
  skinHead(ctx, () => headPath(ctx, r, 0.32, 1.0, 0.98), r, C.skin, q);
  face(ctx, P, r, {
    skin: C.skin, iris: C.iris, browColor: '#a97830', browT: r * 0.085, lash: true, freckles: true, nose: 'button',
    mouthW: 0.44, lip: C.lip, turn, blushC: '#ee7462', eyeY: 0.0,
  });
  // front hair: centre parting, swept to the braids, with a tablet-woven headband
  const hairFront = () => {
    ctx.beginPath();
    ctx.moveTo(turn * 0.5, -r * 1.06);
    ctx.bezierCurveTo(-r * 0.55, -r * 1.06, -r * 1.02, -r * 0.7, -r * 1.02, -r * 0.08);
    ctx.quadraticCurveTo(-r * 0.98, r * 0.25, -r * 0.84, r * 0.34);
    ctx.quadraticCurveTo(-r * 0.86, -r * 0.2, -r * 0.62, -r * 0.48);
    ctx.quadraticCurveTo(-r * 0.3, -r * 0.62, turn * 0.5, -r * 0.7);
    ctx.quadraticCurveTo(r * 0.3, -r * 0.62, r * 0.62, -r * 0.48);
    ctx.quadraticCurveTo(r * 0.86, -r * 0.2, r * 0.84, r * 0.34);
    ctx.quadraticCurveTo(r * 0.98, r * 0.25, r * 1.02, -r * 0.08);
    ctx.bezierCurveTo(r * 1.02, -r * 0.7, r * 0.55, -r * 1.06, turn * 0.5, -r * 1.06);
    ctx.closePath();
  };
  const hg = ctx.createLinearGradient(-r, -r, r, r * 0.3);
  hg.addColorStop(0, C.hairL); hg.addColorStop(0.45, C.hair); hg.addColorStop(1, C.hairD);
  shape(ctx, hairFront, { fill: hg, shadow: rgba(C.hairD, 0.55), sd: 7, rim: rgba('#fffbe6', 0.8), rw: 2.5, q, lw: 3 });
  if (q > 0) {
    // strand lines + sheen
    ctx.save(); hairFront(); ctx.clip();
    ctx.beginPath();
    for (let i = 0; i < (q > 1 ? 9 : 4); i++) {
      const u = i / 8;
      ctx.moveTo(turn * 0.5, -r * 1.02); ctx.quadraticCurveTo(-r * (0.2 + u * 0.9), -r * (0.95 - u * 0.2), -r * (0.6 + u * 0.38), r * (0.3 * u - 0.1));
      ctx.moveTo(turn * 0.5, -r * 1.02); ctx.quadraticCurveTo(r * (0.2 + u * 0.9), -r * (0.95 - u * 0.2), r * (0.6 + u * 0.38), r * (0.3 * u - 0.1));
    }
    ctx.strokeStyle = rgba(C.hairD, 0.5); ctx.lineWidth = 1.1; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(-r * 0.35, -r * 0.82, r * 0.32, r * 0.09, -0.35, 0, TAU); ctx.ellipse(r * 0.38, -r * 0.82, r * 0.26, r * 0.07, 0.35, 0, TAU);
    ctx.fillStyle = rgba('#ffffff', 0.4); ctx.fill();
    ctx.restore();
  }
  // headband
  weave(ctx, [[-r * 0.98, -r * 0.36], [-r * 0.6, -r * 0.62], [0, -r * 0.74], [r * 0.6, -r * 0.62], [r * 0.98, -r * 0.36]], { w: 8, bg: C.red, a: C.ochre, b: '#1f3b66', motif: 'diamond', q, step: 8 });
  // loose wisps at the temples (secondary motion)
  if (q > 0) {
    const w1 = Math.sin(t * 1.9) * 3, w2 = Math.sin(t * 1.6 + 1) * 3;
    ctx.save(); ctx.lineCap = 'round';
    curve(ctx, [[-r * 0.72, -r * 0.48], [-r * 0.8 + w1, -r * 0.1], [-r * 0.7 + w1 * 1.5, r * 0.18]]);
    ctx.strokeStyle = INK; ctx.lineWidth = 3.4; ctx.stroke(); ctx.strokeStyle = C.hair; ctx.lineWidth = 1.8; ctx.stroke();
    curve(ctx, [[r * 0.7, -r * 0.5], [r * 0.82 + w2, -r * 0.12], [r * 0.74 + w2 * 1.5, r * 0.12]]);
    ctx.strokeStyle = INK; ctx.lineWidth = 3.4; ctx.stroke(); ctx.strokeStyle = C.hair; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

// ------------------------------------------------------------------ draw

function draw(ctx, s) {
  const P = rig(s, { face: { idle: { mouth: 'smirk', asym: 0.25, brow: 0.15, lid: 0.18 }, taunt: { mouth: 'grin', asym: 1 } } });
  const q = P.q, t = P.t;
  const hipY = -150 + P.y + P.kneel * 62;
  const sy = hipY - 108 - P.breath * 1.4 + P.droop * 5 + P.bow * 6; // shoulder line
  begin(ctx, P, { shadowW: 120 });

  // ---- poses
  const br = P.breath * 0.02;
  let rA = 0.32 + br, rB = 0.6, spA = 0.06 + Math.sin(t * 0.8) * 0.015, up = 225, down = 150;
  let lA = 0.35 - br, lB = 0.4, shR = -0.08;
  const m = P.mood;
  if (m === 'taunt') { const k = smooth(P.moodT / 0.4); rA = lerp(rA, 0.55, k); rB = lerp(rB, 2.45, k); spA = lerp(spA, 0.5 + Math.sin(t * 2.5) * 0.04, k); up = lerp(up, 120, k); down = lerp(down, 250, k); }
  if (m === 'think') { const k = smooth(P.moodT / 0.4); rA = lerp(rA, 0.42, k); rB = lerp(rB, 1.05, k); spA = lerp(spA, -0.12, k); up = lerp(up, 205, k); }
  if (m === 'happy') { rA += 0.15; spA += Math.sin(t * 5) * 0.05; }
  if (m === 'angry') { rA += 0.25; rB += 0.4; lA = 0.6; lB = 1.4; shR = 0.15; }
  if (m === 'win') { const k = smooth(P.moodT / 0.3); rA = lerp(rA, 2.75 + Math.sin(t * 4.2) * 0.1, k); rB = lerp(rB, 0.3, k); spA = lerp(spA, 0.1, k); lA = lerp(lA, 1.3, k); lB = lerp(lB, 0.9, k); }
  if (m === 'sad' || m === 'lose') { rA -= 0.12; lA -= 0.15; spA -= 0.12 * P.droop; }
  if (m === 'surprised') { lA += 0.4 * smooth(P.moodT / 0.2); lB += 0.9 * smooth(P.moodT / 0.2); }
  // actions
  const pl = P.place; rA = lerp(rA, 1.4, pl); rB = lerp(rB, 0.12, pl); spA = lerp(spA, 1.42, pl); up = lerp(up, 105, pl); down = lerp(down, 230, pl);
  const wu = P.windup, st = P.strike;
  if (wu > 0 || st > 0) {
    rA = lerp(lerp(rA, 1.05, wu), 1.5, st); rB = lerp(lerp(rB, 1.9, wu), 0.0, st); spA = lerp(lerp(spA, 1.45, wu), 1.55, st);
    up = lerp(lerp(up, 90, wu), 125, st); down = lerp(lerp(down, 250, wu), 200, st);
    lA = lerp(lA, 0.7, wu); lB = lerp(lB, 1.3, wu);
  }
  const ch = P.cheer; rA = lerp(rA, 2.8, ch); rB = lerp(rB, 0.25, ch); spA = lerp(spA, 0.1, ch); lA = lerp(lA, 1.35, ch); lB = lerp(lB, 0.9, ch);
  const hi = P.hit; lA = lerp(lA, 0.95, hi); lB = lerp(lB, 1.75, hi); shR = lerp(shR, 0.25, hi);
  rA = lerp(rA, 0.32 + P.wave * 1.6, P.wave > 0 ? 1 : 0); if (P.wave) { rB = lerp(rB, 0.5 + Math.sin(t * 14) * 0.25, P.wave); spA = lerp(spA, 0.2 + Math.sin(t * 14) * 0.15, P.wave); }
  const df = P.defeat; rA = lerp(rA, 0.15, df); rB = lerp(rB, 0.2, df); spA = lerp(spA, 0.38, df); lA = lerp(lA, 0.1, df); lB = lerp(lB, 0.05, df);

  // ---- legs
  for (const sd of [-1, 1]) {
    const L = legPts(P, sd, hipY + 6, { hipX: 21, footX: 28 });
    leg(ctx, L, { trousers: C.trousers, wrap: C.wrap, shoe: C.shoe, w: 34, q, side: sd, tex: woolPat(ctx), hideFoot: L.hideFoot });
  }

  ctx.save();
  upper(ctx, P, hipY);

  // ---- tunic skirt (woad) with tablet-weave hem
  const hemY = hipY + 58 - P.kneel * 18, sw = Math.sin(t * 1.3) * 2;
  const skirt = () => blob(ctx, [[-44, hipY - 30], [44, hipY - 30], [52, hipY + 10], [62 + sw, hemY], [20, hemY + 5], [-20, hemY + 5], [-62 + sw, hemY], [-52, hipY + 10]], 0.35);
  shape(ctx, skirt, { fill: vg(ctx, hipY - 30, hemY, C.woad, shade(C.woad, -0.3)), shadow: rgba(C.woadD, 0.6), sd: 12, rim: rgba('#9cc3ff', 0.45), q, lw: 3, tex: woolPat(ctx) });
  if (q > 0) {
    for (const fx of [-34, -12, 14, 36]) fold(ctx, [[fx * 0.8, hipY + 6], [fx * 0.95 + sw * 0.5, hipY + 30], [fx * 1.1 + sw, hemY - 6]], rgba(C.woadD, 0.8), rgba('#7fa6dd', 0.45), 2);
  }
  weave(ctx, [[-62 + sw, hemY - 3], [-20, hemY + 2], [20, hemY + 2], [62 + sw, hemY - 3]], { w: 9, bg: '#7a2a1e', a: C.ochre, b: '#f0e4c4', motif: 'chevron', q, step: 9 });

  // ---- mail byrnie
  const mailHem = hipY + 30;
  const torso = () => blob(ctx, [
    [-22, sy - 8], [22, sy - 8], [50, sy + 2], [58, sy + 28], [48, sy + 66], [42, hipY - 12], [50, mailHem], [0, mailHem + 6], [-50, mailHem], [-42, hipY - 12], [-48, sy + 66], [-58, sy + 28], [-50, sy + 2],
  ], 0.45);
  shape(ctx, torso, { fill: metalGrad(ctx, -60, sy - 20, 60, hipY + 20, C.mail), shadow: rgba('#141a24', 0.45), sd: 14, rim: rgba('#e8f2ff', 0.7), rw: 3, q, lw: 3.4, tex: q > 0 ? mailPat(ctx) : null });
  if (q > 0) {
    // chest volume & breathing highlight
    ctx.save(); torso(); ctx.clip();
    for (const sd of [-1, 1]) {
      const g = ctx.createRadialGradient(sd * 22, sy + 40, 2, sd * 22, sy + 40, 34);
      g.addColorStop(0, rgba('#ffffff', 0.22 + P.breath * 0.04)); g.addColorStop(1, rgba('#ffffff', 0));
      ctx.fillStyle = g; ctx.fillRect(sd * 22 - 34, sy + 6, 68, 68);
    }
    // under-chest shadow
    ctx.fillStyle = vg(ctx, sy + 68, sy + 84, 'rgba(10,14,25,0)', 'rgba(10,14,25,0.22)');
    ctx.fillRect(-60, sy + 68, 120, 18);
    ctx.restore();
    // scalloped brass edge rings along the hem
    ctx.beginPath();
    for (let x = -48; x <= 48; x += 6) { const yy = mailHem + 6 * (1 - (x / 50) ** 2); ctx.moveTo(x + 3, yy); ctx.arc(x, yy, 3, 0, Math.PI); }
    ctx.strokeStyle = C.bronze; ctx.lineWidth = 2; ctx.stroke();
  }
  // neckline: blue tunic collar with weave trim
  ctx.beginPath(); ctx.moveTo(-24, sy - 7); ctx.quadraticCurveTo(0, sy + 22, 24, sy - 7); ctx.quadraticCurveTo(0, sy + 6, -24, sy - 7); ctx.closePath();
  ctx.fillStyle = shade(C.skin, -0.15); ctx.fill();
  weave(ctx, [[-25, sy - 8], [-12, sy + 10], [0, sy + 16], [12, sy + 10], [25, sy - 8]], { w: 7, bg: C.woad, a: C.ochre, b: '#f3e7c8', motif: 'dots', q, step: 6 });

  // ---- belt, buckle, strap end, pouch, seax
  const bY = hipY - 10;
  ctx.save();
  ctx.beginPath(); ctx.moveTo(-46, bY - 6); ctx.quadraticCurveTo(0, bY + 4, 46, bY - 6); ctx.lineTo(47, bY + 5); ctx.quadraticCurveTo(0, bY + 15, -47, bY + 5); ctx.closePath();
  ctx.fillStyle = vg(ctx, bY - 6, bY + 12, shade(C.leather, 0.15), shade(C.leather, -0.3)); ctx.fill(); ctx.lineWidth = 2.4; ctx.strokeStyle = INK; ctx.stroke();
  if (q > 1) { ctx.beginPath(); for (let x = -40; x <= 40; x += 10) { circle(ctx, x, bY + (1 - (x / 46) ** 2) * 6 - 0.5, 1.5); } ctx.fillStyle = C.bronze; ctx.fill(); }
  ctx.restore();
  // pouch (screen left)
  ctx.save(); ctx.translate(-30, bY + 8); ctx.rotate(Math.sin(t * 1.5) * 0.05);
  blob(ctx, [[-10, 0], [10, 0], [12, 18], [0, 24], [-12, 18]], 0.5); ctx.fillStyle = vg(ctx, 0, 24, shade(C.leather, 0.2), shade(C.leather, -0.35)); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-11, 2); ctx.quadraticCurveTo(0, 14, 11, 2); ctx.fillStyle = shade(C.leather, -0.15); ctx.fill(); ctx.stroke();
  circle(ctx, 0, 9, 2.4); ctx.fillStyle = C.bronze; ctx.fill(); ctx.lineWidth = 1; ctx.stroke();
  ctx.restore();
  seax(ctx, 18, bY + 16, P);
  // buckle + strap end
  ctx.save(); ctx.translate(0, bY + 4);
  ctx.beginPath(); ctx.ellipse(0, 0, 9, 8, 0, 0, TAU); ctx.fillStyle = metalGrad(ctx, -9, -8, 9, 8, C.bronze); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
  ctx.beginPath(); ctx.ellipse(0, 0, 4.5, 4, 0, 0, TAU); ctx.fillStyle = shade(C.leather, -0.2); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-1, -4); ctx.lineTo(4, 3); ctx.lineWidth = 2.4; ctx.strokeStyle = shade(C.bronze, -0.3); ctx.stroke();
  const se = Math.sin(t * 1.7) * 0.08;
  ctx.rotate(se);
  ctx.beginPath(); ctx.rect(5, 5, 8, 26); ctx.fillStyle = C.leather; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = INK; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(4.5, 24); ctx.lineTo(13.5, 24); ctx.lineTo(9, 38); ctx.closePath(); ctx.fillStyle = metalGrad(ctx, 4, 24, 14, 38, C.bronze); ctx.fill(); ctx.stroke();
  ctx.restore();

  // ---- head & neck
  const hx = P.look.x * 3, hy = sy - 60 + P.headY;
  neck(ctx, hx * 0.5, sy + 2, hy + 30, 26, C.skin, q);
  // little hammer pendant on a cord
  const pw = Math.sin(t * 1.8) * 2 + P.look.x * 2;
  ctx.beginPath(); ctx.moveTo(-10, sy - 6); ctx.quadraticCurveTo(pw, sy + 14, 10, sy - 6); ctx.strokeStyle = '#3a2416'; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.save(); ctx.translate(pw * 0.8, sy + 10); ctx.rotate(-pw * 0.03);
  ctx.beginPath(); ctx.moveTo(-1.5, 0); ctx.lineTo(1.5, 0); ctx.lineTo(1.5, 6); ctx.lineTo(5, 7); ctx.lineTo(6, 13); ctx.lineTo(-6, 13); ctx.lineTo(-5, 7); ctx.lineTo(-1.5, 6); ctx.closePath();
  ctx.fillStyle = metalGrad(ctx, -6, 0, 6, 13, '#cfd6de'); ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = INK; ctx.stroke();
  ctx.restore();
  head(ctx, P, hx, hy, 50);

  // ---- spear (behind the right hand), right arm
  const sh = { r: [50, sy + 8], l: [-50, sy + 8] };
  const RA = armPts(sh.r[0], sh.r[1], 1, rA, rB, 56, 52);
  spear(ctx, RA.hx, RA.hy, spA, up, down, P);
  const LA = armPts(sh.l[0], sh.l[1], -1, lA, lB, 56, 52);
  const armO = { sleeve: C.woad, skin: C.skin, w: 27, q, sleeveEnd: 0.88, cuff: { bg: '#7a2a1e', a: C.ochre, b: '#f0e4c4' }, rimC: rgba('#bcd6ff', 0.5), tex: woolPat(ctx) };
  arm(ctx, LA, Object.assign({}, armO, { hand: 'fist' }));
  arm(ctx, RA, Object.assign({}, armO, { hand: 'fist', ring: '#d8dde3' }));
  // mail sleeve caps
  for (const A of [LA, RA]) {
    const mx = A.sx + (A.ex - A.sx) * 0.55, my = A.sy + (A.ey - A.sy) * 0.55;
    shape(ctx, () => limb(ctx, A.sx - A.side * 4, A.sy - 6, mx, my, 34, 30, 0), { fill: metalGrad(ctx, A.sx - 20, A.sy - 10, mx + 20, my, C.mail), q, lw: 2.8, tex: q > 0 ? mailPat(ctx) : null, rim: rgba('#e8f2ff', 0.6) });
  }
  // grip hand over the shaft (fingers wrap the haft)
  hand(ctx, RA.hx, RA.hy, RA.ang, 17, 'grip', C.skin, q, { side: 1 });

  // ---- braids (in front of the shoulders), swinging
  const hr = 50;
  const ca = Math.cos(P.headTilt), sa = Math.sin(P.headTilt);
  for (const sd of [-1, 1]) {
    const ax = hx + (sd * hr * 0.9) * ca - (hr * 0.5) * sa, ay = hy + (sd * hr * 0.9) * sa + (hr * 0.5) * ca;
    const swing = 0.1 + P.cheer * 0.25 + P.hit * 0.3 + P.jump * 0.006;
    const pts = chain(ax, ay, 150 - P.kneel * 10, 9, { ang: -sd * 0.06 + P.tilt * 2 + (P.place * -0.2), swing, t, speed: 1.6 + P.jump * 0.05, phase: sd, curl: sd * 0.25 });
    braid(ctx, pts, { w0: 22, w1: 13, color: C.hair, light: C.hairL, dark: C.hairD, q, tie: C.bronze, tail: 22 });
  }

  // ---- shield (over the left forearm)
  const shX = LA.hx - 8 - 10 * (1 - P.hit), shY = LA.hy - 12;
  shield(ctx, shX, shY, 62, shR + Math.sin(t * 0.9) * 0.02, P, 1 - s.hp);

  // hit impact on the shield
  if (P.hit > 0) impact(ctx, shX + 10, shY - 8, 46, P.hit);
  ctx.restore();
  ctx.restore();
}

export default {
  id: 'sigrid',
  name: { en: 'Sigrid Shieldmaiden', sv: 'Sigrid sköldmö' },
  title: { en: 'Guardian of the Village', sv: 'Byns väktare' },
  bio: {
    en: 'Sigrid has guarded the village gate since she could lift a shield, and nobody has slipped past her yet. She plays tafl the way she fights: shield wall first, clever spear second.',
    sv: 'Sigrid har vaktat byns grind ända sedan hon kunde lyfta en sköld, och ingen har smitit förbi henne än. Hon spelar tafl som hon slåss: först sköldborg, sedan ett listigt spjut.',
  },
  lines: {
    greet: {
      en: ['Halt! No king leaves this village without my say-so.', 'Shield up, spear ready. Shall we?', 'Ah, a challenger! My shield arm was getting bored.', 'Welcome, traveller. Mind the gate, it bites.', 'Let us see if your king is as slippery as they say.'],
      sv: ['Stopp! Ingen kung lämnar byn utan mitt tillstånd.', 'Skölden uppe, spjutet redo. Ska vi?', 'Åh, en utmanare! Min sköldarm hade börjat bli uttråkad.', 'Välkommen, vandrare. Akta grinden, den biter.', 'Nu får vi se om din kung är så hal som de säger.'],
    },
    taunt: {
      en: ['Caught between shield and spear!', 'That piece walked right into my wall.', 'Ha! The village gate stays shut.', 'One less warrior for your king.', 'My shield wall never sleeps!'],
      sv: ['Fast mellan sköld och spjut!', 'Den pjäsen gick rakt in i min mur.', 'Ha! Bygrinden förblir stängd.', 'En krigare mindre för din kung.', 'Min sköldborg sover aldrig!'],
    },
    worried: {
      en: ['Hey! That was my best spearman!', 'A crack in the shield wall... I will mend it.', 'Clever. Too clever.', 'Hold the line! Hold it!', 'Hmph. Lucky blow.'],
      sv: ['Hallå! Det var min bästa spjutkämpe!', 'En spricka i sköldborgen... den lagar jag.', 'Listigt. Alldeles för listigt.', 'Håll linjen! Håll den!', 'Hmpf. Turträff.'],
    },
    lose: {
      en: ['Well fought. The gate is yours... this time.', 'My shield is dented, but my pride is worse.', 'You slipped past me! Nobody slips past me!', 'Go on then, your king has earned the road.', 'Next time I bring two shields.'],
      sv: ['Väl kämpat. Grinden är din... den här gången.', 'Skölden är bucklig, men stoltheten är värre.', 'Du smet förbi mig! Ingen smiter förbi mig!', 'Gå då, din kung har förtjänat vägen.', 'Nästa gång tar jag med två sköldar.'],
    },
    win: {
      en: ['The village is safe once more!', 'Your king is surrounded. Yield!', 'That is how a shieldmaiden holds a gate.', 'Back to the mead hall with you, friend.', 'Ha! Train hard and come back.'],
      sv: ['Byn är trygg igen!', 'Din kung är omringad. Ge upp!', 'Så håller en sköldmö en grind.', 'Tillbaka till mjödhallen med dig, vän.', 'Ha! Träna hårt och kom tillbaka.'],
    },
  },
  color: '#2e5f99',
  boss: false,
  height: 400,
  width: 300,
  head: { x: 0, y: -322, r: 52 },
  draw,
};
