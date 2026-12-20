// Gunnar Fat-Belly: farmer and cook of the village.
// A round belly, rosy cheeks, a bushy brown beard with two braids, a linen
// apron, a wooden ladle, a roast leg of mutton, a string of sausages and a
// flat wool cap. Warm, generous and just a little greedy.
import {
  INK, rig, begin, upper, shape, crossGrad, fold, metalGrad, sparkle, shaft, weave, braid, chain, strands, beads,
  ik, arm, hand, leg, legPts, face, ear, mouthA, headPath, skinHead, neck, woolPat, linenPat, rngA, impact,
  TAU, clamp, lerp, smooth, bump, mix, shade, rgba, ellipse, circle, blob, curve, limb, noise1,
} from './_kitA.js';

const C = {
  skin: '#f0bc98', beard: '#6e4526', beardL: '#a8784a', beardD: '#3a2210', tunic: '#a24a2c', tunicD: '#5e2414',
  apron: '#efe5cb', apronD: '#b8a67e', hat: '#6f7a36', hatD: '#3c4418', trousers: '#7a6248', wrap: '#5a6a7a',
  shoe: '#4c2e1a', wood: '#c08c52', meat: '#a4521e', meatL: '#e8a050', bone: '#f2e8d0', sausage: '#9a4626', iris: '#6a8a4a',
};
function vg(ctx, y0, y1, a, b) { const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, a); g.addColorStop(1, b); return g; }

// ------------------------------------------------------------------ props

function ladle(ctx, hx, hy, ang, P, stir) {
  const q = P.q, t = P.t, s = Math.sin(ang), c = Math.cos(ang);
  const up = 92, down = 26;
  const tx = hx + s * up, ty = hy - c * up, bx = hx - s * down, by = hy + c * down;
  shaft(ctx, bx, by, tx, ty, 8, C.wood, q, 5);
  // hanging hole at the butt
  circle(ctx, bx + s * 6, by - c * 6, 2); ctx.fillStyle = INK; ctx.fill();
  // bowl
  ctx.save(); ctx.translate(tx, ty); ctx.rotate(ang);
  const bowl = () => { ctx.beginPath(); ctx.moveTo(-4, 2); ctx.bezierCurveTo(-22, 0, -24, -30, -2, -32); ctx.bezierCurveTo(20, -32, 22, 0, 4, 2); ctx.closePath(); };
  shape(ctx, bowl, { fill: crossGrad(ctx, -22, 0, 22, 0, 0.001, [[0, C.wood], [1, C.wood]]), q, lw: 2.6, shadow: rgba('#4a2a10', 0.4), sd: 7, rim: rgba('#ffe8c0', 0.6) });
  ctx.save(); bowl(); ctx.clip(); const g = ctx.createLinearGradient(-22, 0, 22, 0); g.addColorStop(0, rgba('#fff0d0', 0.35)); g.addColorStop(1, rgba('#3a1a08', 0.3)); ctx.fillStyle = g; ctx.fillRect(-24, -34, 48, 38); ctx.restore();
  // stew inside (seen from above at an angle)
  ellipse(ctx, 0, -26, 16, 5.5); ctx.fillStyle = '#7a3a14'; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = INK; ctx.stroke();
  if (q > 0) { for (const [x, col] of [[-7, '#e0a040'], [2, '#6a9a3a'], [8, '#d86a3a']]) { ellipse(ctx, x, -26.5, 3, 1.6); ctx.fillStyle = col; ctx.fill(); } }
  // drip
  if (q > 0) { const d = (t * 0.7) % 1; ctx.globalAlpha *= 1 - d; ellipse(ctx, -15, -6 + d * 30, 2.2, 3.2); ctx.fillStyle = '#8a4418'; ctx.fill(); ctx.globalAlpha = 1; }
  ctx.restore();
  // steam
  if (q > 0) {
    ctx.save(); ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const u = (t * 0.5 + i / 3) % 1, x0 = tx + (i - 1) * 7 + Math.sin(t * 2 + i) * 4, y0 = ty - 34 - u * 50;
      ctx.globalAlpha = (1 - u) * 0.55 * (0.6 + stir * 0.4);
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.bezierCurveTo(x0 + 8, y0 - 8, x0 - 8, y0 - 16, x0 + 2, y0 - 24);
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4 - u * 2; ctx.stroke();
    }
    ctx.restore();
  }
}

function mutton(ctx, hx, hy, ang, P, bites) {
  const q = P.q;
  ctx.save(); ctx.translate(hx, hy); ctx.rotate(ang); // +y points away from the hand along the leg
  // bone end behind the fist
  limb(ctx, 0, 14, 0, -16, 9, 8, 0); ctx.fillStyle = vg(ctx, -16, 14, '#fffaf0', C.bone); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
  for (const sd of [-1, 1]) { circle(ctx, sd * 5, -18, 6); ctx.fillStyle = C.bone; ctx.fill(); ctx.lineWidth = 2; ctx.stroke(); }
  // the roast: a big glossy teardrop
  const meat = () => {
    ctx.beginPath(); ctx.moveTo(-7, 14);
    ctx.bezierCurveTo(-30, 30, -34, 70, -10, 82);
    ctx.bezierCurveTo(10, 90, 34, 72, 28, 44);
    ctx.bezierCurveTo(24, 26, 10, 18, 7, 14);
    ctx.closePath();
  };
  const g = ctx.createRadialGradient(-8, 46, 4, 0, 50, 42); g.addColorStop(0, C.meatL); g.addColorStop(0.55, C.meat); g.addColorStop(1, '#4a1e08');
  shape(ctx, meat, { fill: g, q, lw: 3, rim: rgba('#ffd090', 0.7), rw: 2.5 });
  if (q > 0) {
    ctx.save(); meat(); ctx.clip();
    // crispy skin streaks and glossy fat highlights
    ctx.beginPath(); for (let i = 0; i < 5; i++) { ctx.moveTo(-26 + i * 11, 30 + i * 4); ctx.quadraticCurveTo(-18 + i * 11, 54, -22 + i * 11, 80); }
    ctx.strokeStyle = rgba('#5a2408', 0.45); ctx.lineWidth = 2; ctx.stroke();
    ellipse(ctx, -14, 50, 5, 14, 0.2); ctx.fillStyle = rgba('#fff4d8', 0.55); ctx.fill();
    ellipse(ctx, 10, 36, 3, 6, -0.4); ctx.fillStyle = rgba('#fff4d8', 0.45); ctx.fill();
    // bite marks
    if (bites > 0) {
      ctx.fillStyle = '#f0c0a0';
      for (let i = 0; i < 3; i++) { circle(ctx, 30 - i * 3, 56 + i * 8, 6); ctx.fill(); }
      ctx.beginPath(); for (let i = 0; i < 3; i++) { ctx.moveTo(30 - i * 3 - 5, 56 + i * 8); ctx.arc(30 - i * 3, 56 + i * 8, 6, Math.PI, Math.PI * 1.5); }
      ctx.strokeStyle = rgba('#8a3a1a', 0.7); ctx.lineWidth = 1.4; ctx.stroke();
    }
    ctx.restore();
    if (q > 1) sparkle(ctx, -14, 42, 5, 0.6 + 0.4 * Math.sin(P.t * 2.7));
  }
  ctx.restore();
}

function sausages(ctx, x, y, P) {
  const q = P.q, t = P.t;
  const pts = chain(x, y, 70, 4, { ang: 0.3 + P.tilt, swing: 0.25 + P.jump * 0.01 + P.hit * 0.4, t, speed: 2.1 });
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
    shape(ctx, () => limb(ctx, ax, ay, bx, by, 13, 13, 2), { fill: crossGrad(ctx, ax, ay, bx, by, 13, [[0, '#d07040'], [0.5, C.sausage], [1, '#4a1a08']]), q, lw: 2.2, rim: rgba('#ffd0a0', 0.6), rw: 1.5 });
    if (q > 1) { ctx.beginPath(); ctx.moveTo(lerp(ax, bx, 0.3) - 2, lerp(ay, by, 0.3)); ctx.lineTo(lerp(ax, bx, 0.6) - 2, lerp(ay, by, 0.6)); ctx.strokeStyle = rgba('#ffffff', 0.5); ctx.lineWidth = 1.5; ctx.stroke(); }
    // twine twist between links
    circle(ctx, bx, by, 2.4); ctx.fillStyle = '#e8d8b0'; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = INK; ctx.stroke();
  }
  circle(ctx, x, y, 3); ctx.fillStyle = '#e8d8b0'; ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = INK; ctx.stroke();
}

// ------------------------------------------------------------------ head

function head(ctx, P, hx, hy, r, chew) {
  const q = P.q, F = P.face, t = P.t;
  const turn = P.look.x * r * 0.09;
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(P.headTilt);
  // curly hair at the back/sides under the cap
  const R = rngA(13);
  for (const sd of [-1, 1]) {
    for (let i = 0; i < 4; i++) { circle(ctx, sd * r * (0.86 + 0.08 * (i % 2)), -r * 0.45 + i * r * 0.2, r * 0.17); ctx.fillStyle = shade(C.beard, i % 2 ? -0.1 : 0.05); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke(); }
  }
  ear(ctx, -r * 0.97 + turn * 0.4, r * 0.06, r * 0.25, -1, C.skin, q);
  ear(ctx, r * 0.97 + turn * 0.4, r * 0.06, r * 0.25, 1, C.skin, q);
  // round, chubby face (cheeks puff while chewing)
  const puff = 1 + chew * 0.06;
  skinHead(ctx, () => headPath(ctx, r, 0.1, 1.02, 1.04 * puff), r, C.skin, q);
  const F2 = Object.assign({}, F);
  F2.cheek = Math.max(F2.cheek, 0.85);
  P.face = F2;
  face(ctx, P, r, {
    skin: C.skin, iris: C.iris, browColor: C.beard, browT: r * 0.11, nose: 'bulb', eyeR: 0.16, eyeY: -0.08,
    turn, blushC: '#ff5a4a', noMouth: true, browLift: 2,
  });
  P.face = F;
  // beard: bushy, from ear to ear
  const bw = Math.sin(t * 1.2) * 1.2;
  const bp = () => blob(ctx, [
    [-r * 0.98, -r * 0.1], [-r * 0.66, r * 0.3], [-r * 0.32, r * 0.28], [0, r * 0.22], [r * 0.32, r * 0.28], [r * 0.66, r * 0.3], [r * 0.98, -r * 0.1],
    [r * 1.08, r * 0.45], [r * 0.85 + bw, r * 0.95], [r * 0.45 + bw, r * 1.2], [bw, r * 1.26], [-r * 0.45 + bw, r * 1.2], [-r * 0.85 + bw, r * 0.95], [-r * 1.08, r * 0.45],
  ], 0.5);
  shape(ctx, bp, { fill: vg(ctx, 0, r * 1.25, C.beard, shade(C.beard, -0.25)), shadow: rgba(C.beardD, 0.55), sd: 9, rim: rgba('#e0b080', 0.6), rw: 2.5, q, lw: 3 });
  if (q > 0) {
    ctx.save(); bp(); ctx.clip();
    for (const [col, n, lw] of [[C.beardD, q > 1 ? 50 : 20, 1.6], [C.beardL, q > 1 ? 40 : 14, 1.2]]) {
      ctx.beginPath();
      for (let i = 0; i < n; i++) { const x = (R() - 0.5) * r * 2, y = r * (0.25 + R() * 0.95); ctx.moveTo(x, y); ctx.arc(x + 3, y, 3, Math.PI, Math.PI * (1.6 + R() * 0.6)); }
      ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.stroke();
    }
    ctx.restore();
  }
  // mouth
  ctx.save(); ctx.translate(turn * 1.2, 0);
  ellipse(ctx, 0, r * 0.64, r * 0.3, r * 0.17); ctx.fillStyle = rgba(C.beardD, 0.5); ctx.fill();
  if (chew > 0.05) {
    // closed chewing mouth with puffed lips
    ellipse(ctx, 0, r * 0.55, r * 0.17, r * (0.06 + chew * 0.05)); ctx.fillStyle = '#b8524a'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
  } else mouthA(ctx, 0, r * 0.62, r * 0.48, F, { lip: '#c0584c' });
  // licking tongue when taunting
  if (P.mood === 'taunt' && chew < 0.05) { ellipse(ctx, r * 0.15, r * 0.62 + Math.sin(t * 6) * 2, r * 0.1, r * 0.08, 0.4); ctx.fillStyle = '#e0707a'; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = INK; ctx.stroke(); }
  ctx.restore();
  // moustache
  for (const sd of [-1, 1]) {
    ctx.save(); ctx.translate(turn * 1.3, r * 0.33); ctx.scale(sd, 1);
    const mp = () => { ctx.beginPath(); ctx.moveTo(-2, -r * 0.05); ctx.bezierCurveTo(r * 0.2, -r * 0.12, r * 0.46, -r * 0.08, r * 0.48, r * 0.1); ctx.bezierCurveTo(r * 0.36, r * 0.14, r * 0.2, r * 0.1, -2, r * 0.1); ctx.closePath(); };
    shape(ctx, mp, { fill: vg(ctx, -r * 0.15, r * 0.2, C.beardL, C.beard), q, lw: 2.4 });
    ctx.restore();
  }
  // flat wool cap with rolled brim and a little top knob
  const capY = -r * 0.78;
  const cap = () => { ctx.beginPath(); ctx.moveTo(-r * 1.08, capY + 4); ctx.bezierCurveTo(-r * 1.25, capY - r * 0.55, r * 1.2, capY - r * 0.62, r * 1.1, capY + 2); ctx.quadraticCurveTo(0, capY + r * 0.12, -r * 1.08, capY + 4); ctx.closePath(); };
  shape(ctx, cap, { fill: vg(ctx, capY - r * 0.6, capY, shade(C.hat, 0.2), C.hatD), shadow: rgba('#1c2008', 0.45), sd: 9, rim: rgba('#e8f0b0', 0.5), q, lw: 3, tex: woolPat(ctx) });
  if (q > 0) { ctx.save(); cap(); ctx.clip(); ctx.beginPath(); for (let i = -3; i <= 3; i++) { ctx.moveTo(i * r * 0.12, capY - r * 0.5); ctx.quadraticCurveTo(i * r * 0.3, capY - r * 0.2, i * r * 0.34, capY + 4); } ctx.strokeStyle = rgba(C.hatD, 0.6); ctx.lineWidth = 1.2; ctx.stroke(); ctx.restore(); }
  // rolled brim
  ctx.beginPath(); ctx.moveTo(-r * 1.1, capY + 2); ctx.quadraticCurveTo(0, capY + r * 0.2, r * 1.1, capY);
  ctx.strokeStyle = INK; ctx.lineWidth = r * 0.24; ctx.lineCap = 'round'; ctx.stroke();
  ctx.strokeStyle = shade(C.hat, -0.1); ctx.lineWidth = r * 0.18; ctx.stroke();
  ctx.strokeStyle = rgba('#f0f4c8', 0.35); ctx.lineWidth = r * 0.05; ctx.beginPath(); ctx.moveTo(-r * 1.0, capY - 2); ctx.quadraticCurveTo(0, capY + r * 0.14, r * 1.0, capY - 4); ctx.stroke();
  const kb = Math.sin(t * 2.4) * 0.2;
  ctx.save(); ctx.translate(r * 0.05, capY - r * 0.46); ctx.rotate(kb);
  circle(ctx, 0, -4, 5); ctx.fillStyle = '#b8402a'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
  ctx.restore();
  ctx.restore();
}

// ------------------------------------------------------------------ draw

function draw(ctx, s) {
  const P = rig(s, { face: {
    idle: { mouth: 'smile', squint: 0.35, cheek: 0.9 },
    happy: { squint: 0.7, lid: 0.3 },
    taunt: { mouth: 'smile', asym: 0.8 },
    think: { mouth: 'flat', asym: 0.7 },
  } });
  const q = P.q, t = P.t, m = P.mood;
  const hipY = -130 + P.y + P.kneel * 52;
  const sy = hipY - 118 - P.breath * 1.6 + P.droop * 5 + P.bow * 6;
  // belly jiggle
  const jig = Math.sin(t * 18) * (P.hit * 0.08 + P.jump * 0.002) + Math.sin(t * 9) * P.bounce * 0.004 + P.breath * 0.012;
  begin(ctx, P, { shadowW: 140 });

  // ---- arm targets (IK). Left holds the mutton, right holds the ladle.
  const hxH = P.look.x * 3, hyH = sy - 50 + P.headY;
  let lT = [-92, sy + 98], rT = [94, sy + 92], lAng = 0.4, rAng = 0.12;
  let chew = 0, bites = 1, stir = 0;
  const eat = (m === 'happy') ? clamp(Math.sin(t * 2.2) * 1.5 + 0.3, 0, 1) : 0;
  if (eat > 0) { lT = [lerp(lT[0], hxH - 62, eat), lerp(lT[1], hyH + 84, eat)]; lAng = lerp(lAng, 0.95, eat); chew = eat > 0.6 ? Math.abs(Math.sin(t * 9)) : 0; }
  if (m === 'think') { const k = smooth(P.moodT / 0.4); rT = [lerp(rT[0], 60, k), lerp(rT[1], sy - 4 + Math.sin(t * 6) * 3, k)]; rAng = lerp(rAng, -0.12, k); }
  if (m === 'taunt') { rAng = 0.12 + Math.sin(t * 7) * 0.35; rT = [rT[0] + 6, rT[1] - 20]; }
  if (m === 'angry') { const k = smooth(P.moodT / 0.3); rT = [lerp(rT[0], 96, k), lerp(rT[1], sy - 30 + Math.sin(t * 16) * 6, k)]; rAng = lerp(rAng, 0.5 + Math.sin(t * 16) * 0.2, k); }
  if (m === 'win') { const k = smooth(P.moodT / 0.3); lT = [lerp(lT[0], -96, k), lerp(lT[1], sy - 70 + Math.sin(t * 4) * 6, k)]; rT = [lerp(rT[0], 96, k), lerp(rT[1], sy - 70 + Math.cos(t * 4) * 6, k)]; lAng = lerp(lAng, -2.9, k); rAng = lerp(rAng, 0.2, k); }
  if (m === 'sad' || m === 'lose') { lT = [lT[0] + 4, lT[1] + 10 * P.droop]; lAng = lerp(lAng, 0.9, P.droop); rAng = lerp(rAng, -0.5, P.droop); rT = [rT[0] - 6, rT[1] + 8 * P.droop]; }
  if (m === 'surprised') { const k = smooth(P.moodT / 0.2); lT = [lerp(lT[0], -100, k), lerp(lT[1], sy + 20, k)]; rT = [lerp(rT[0], 100, k), lerp(rT[1], sy + 20, k)]; lAng = lerp(lAng, -2.4, k); rAng = lerp(rAng, 0.5, k); }
  const pl = P.place; rT = [lerp(rT[0], 118, pl), lerp(rT[1], sy + 30 + Math.sin(t * 10) * 6 * pl, pl)]; rAng = lerp(rAng, 1.2 + Math.sin(t * 10) * 0.2, pl); stir = pl;
  const wu = P.windup, st = P.strike;
  if (wu > 0 || st > 0) {
    rT = [lerp(lerp(rT[0], 60, wu), 112, st), lerp(lerp(rT[1], sy - 80, wu), sy + 40, st)];
    rAng = lerp(lerp(rAng, -0.6, wu), 1.55, st);
  }
  const ch = P.cheer; lT = [lerp(lT[0], -94, ch), lerp(lT[1], sy - 76, ch)]; rT = [lerp(rT[0], 94, ch), lerp(rT[1], sy - 76, ch)]; lAng = lerp(lAng, -2.9, ch); rAng = lerp(rAng, 0.1, ch);
  const hi = P.hit; lT = [lerp(lT[0], -50, hi), lerp(lT[1], sy + 40, hi)]; rT = [lerp(rT[0], 50, hi), lerp(rT[1], sy + 40, hi)];
  if (P.wave > 0) { rT = [lerp(rT[0], 96, P.wave), lerp(rT[1], sy - 60 + Math.sin(t * 14) * 8, P.wave)]; rAng = lerp(rAng, Math.sin(t * 14) * 0.4, P.wave); }
  const df = P.defeat; lT = [lerp(lT[0], -70, df), lerp(lT[1], sy + 110, df)]; rT = [lerp(rT[0], 74, df), lerp(rT[1], sy + 110, df)]; rAng = lerp(rAng, 1.3, df); lAng = lerp(lAng, 1.3, df);

  // ---- legs (short, sturdy)
  for (const sd of [-1, 1]) {
    const L = legPts(P, sd, hipY + 4, { hipX: 28, footX: 36 });
    leg(ctx, L, { trousers: C.trousers, wrap: C.wrap, shoe: C.shoe, w: 42, q, side: sd, tex: woolPat(ctx), hideFoot: L.hideFoot, shoeW: 26 });
  }

  ctx.save();
  upper(ctx, P, hipY);
  // ---- tunic with the big round belly
  const bcx = 0, bcy = hipY - 30, brx = 92 * (1 + jig), bry = 78 * (1 - jig * 0.6);
  const hemY = hipY + 42 - P.kneel * 12, sw = Math.sin(t * 1.2) * 1.5;
  const tunic = () => blob(ctx, [
    [-26, sy - 8], [26, sy - 8], [62, sy + 6], [76, sy + 40], [bcx + brx, bcy], [bcx + brx * 0.9, bcy + bry * 0.6], [66 + sw, hemY], [0, hemY + 6], [-66 + sw, hemY], [bcx - brx * 0.9, bcy + bry * 0.6], [bcx - brx, bcy], [-76, sy + 40], [-62, sy + 6],
  ], 0.5);
  shape(ctx, tunic, { fill: vg(ctx, sy, hemY, shade(C.tunic, 0.12), shade(C.tunic, -0.3)), shadow: rgba(C.tunicD, 0.6), sd: 16, rim: rgba('#ffc8a8', 0.55), rw: 3, q, lw: 3.6, tex: woolPat(ctx) });
  if (q > 0) {
    ctx.save(); tunic(); ctx.clip();
    const g = ctx.createRadialGradient(bcx - 26, bcy - 24, 6, bcx, bcy, brx);
    g.addColorStop(0, rgba('#ffe0c8', 0.28)); g.addColorStop(0.6, rgba('#ffe0c8', 0)); g.addColorStop(1, rgba('#300800', 0.25));
    ctx.fillStyle = g; ctx.fillRect(-100, sy, 200, hemY - sy + 10);
    ctx.restore();
  }
  weave(ctx, [[-66 + sw, hemY - 3], [-30, hemY + 3], [30, hemY + 3], [66 + sw, hemY - 3]], { w: 9, bg: '#2a3a5a', a: '#e8c05a', b: '#f0e8d0', motif: 'diamond', q, step: 9 });
  weave(ctx, [[-27, sy - 8], [-14, sy + 9], [0, sy + 14], [14, sy + 9], [27, sy - 8]], { w: 8, bg: '#2a3a5a', a: '#e8c05a', b: '#f0e8d0', motif: 'dots', q, step: 7 });

  // ---- linen apron over the belly, with gravy stains and ties
  const ap = () => blob(ctx, [[-30, sy + 24], [30, sy + 24], [40, sy + 40], [bcx + brx * 0.72, bcy], [bcx + brx * 0.62, bcy + bry * 0.75], [44, hemY + 14], [0, hemY + 18], [-44, hemY + 14], [bcx - brx * 0.62, bcy + bry * 0.75], [bcx - brx * 0.72, bcy], [-40, sy + 40]], 0.45);
  shape(ctx, ap, { fill: vg(ctx, sy + 20, hemY + 18, C.apron, C.apronD), shadow: rgba('#6a5a3a', 0.4), sd: 12, rim: rgba('#ffffff', 0.6), q, lw: 3, tex: linenPat(ctx) });
  if (q > 0) {
    ctx.save(); ap(); ctx.clip();
    ctx.fillStyle = rgba('#8a5a2a', 0.35);
    blob(ctx, [[14, bcy - 6], [26, bcy - 12], [30, bcy + 2], [18, bcy + 8]], 0.8); ctx.fill();
    blob(ctx, [[-24, bcy + 26], [-12, bcy + 22], [-10, bcy + 34], [-22, bcy + 36]], 0.8); ctx.fill();
    ctx.fillStyle = rgba('#a03a2a', 0.25); circle(ctx, -6, sy + 50, 4); ctx.fill(); circle(ctx, 4, sy + 56, 2.5); ctx.fill();
    // belly-shaped fold highlights
    ctx.beginPath(); ctx.arc(bcx, bcy + 10, brx * 0.55, Math.PI * 1.1, Math.PI * 1.45); ctx.strokeStyle = rgba('#ffffff', 0.6); ctx.lineWidth = 3; ctx.stroke();
    fold(ctx, [[-20, bcy + bry * 0.5], [-24, hemY - 4], [-26, hemY + 14]], rgba('#9a8a64', 0.7), null, 1.8);
    fold(ctx, [[18, bcy + bry * 0.5], [22, hemY - 4], [24, hemY + 14]], rgba('#9a8a64', 0.7), null, 1.8);
    ctx.restore();
  }
  if (q > 0) {
    ctx.save(); ap(); ctx.clip();
    const bg2 = ctx.createRadialGradient(bcx - brx * 0.3, bcy - bry * 0.35, 4, bcx, bcy, brx * 0.95);
    bg2.addColorStop(0, rgba('#ffffff', 0.45)); bg2.addColorStop(0.45, rgba('#ffffff', 0)); bg2.addColorStop(0.8, rgba('#5a4420', 0.12)); bg2.addColorStop(1, rgba('#3a2a10', 0.4));
    ctx.fillStyle = bg2; ctx.fillRect(bcx - brx, bcy - bry, brx * 2, bry * 2);
    ctx.restore();
  }
  // apron string around the belly with a bow
  ctx.beginPath(); ctx.moveTo(-brx * 0.9, bcy - 26); ctx.quadraticCurveTo(0, bcy - 12, brx * 0.9, bcy - 26);
  ctx.strokeStyle = INK; ctx.lineWidth = 5.5; ctx.stroke(); ctx.strokeStyle = C.apron; ctx.lineWidth = 3; ctx.stroke();
  ctx.save(); ctx.translate(-brx * 0.62, bcy - 20);
  for (const sd of [-1, 1]) { ellipse(ctx, sd * 6, -2, 7, 4, sd * 0.4); ctx.fillStyle = C.apron; ctx.fill(); ctx.lineWidth = 1.8; ctx.strokeStyle = INK; ctx.stroke(); }
  const tw = Math.sin(t * 2) * 2;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-4 + tw, 10, -2 + tw, 20); ctx.moveTo(0, 0); ctx.quadraticCurveTo(5 + tw, 8, 6 + tw, 17);
  ctx.strokeStyle = INK; ctx.lineWidth = 4.5; ctx.stroke(); ctx.strokeStyle = C.apron; ctx.lineWidth = 2.4; ctx.stroke();
  circle(ctx, 0, -1, 3); ctx.fillStyle = C.apron; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = INK; ctx.stroke();
  ctx.restore();
  // apron neck strap
  for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sd * 28, sy + 26); ctx.lineTo(sd * 20, sy - 6); ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.stroke(); ctx.strokeStyle = C.apron; ctx.lineWidth = 3.5; ctx.stroke(); }
  // pocket with a wooden spoon and a bunch of herbs
  ctx.save(); ctx.translate(26, bcy + 24);
  ctx.save(); ctx.rotate(0.3); shaft(ctx, 0, -30, 0, 6, 5, '#b07a42', q, 9); ellipse(ctx, 0, -34, 5, 7); ctx.fillStyle = '#c08c52'; ctx.fill(); ctx.lineWidth = 1.8; ctx.strokeStyle = INK; ctx.stroke(); ctx.restore();
  ctx.save(); ctx.rotate(-0.3); ctx.beginPath(); for (let i = -2; i <= 2; i++) { ctx.moveTo(-6, 0); ctx.quadraticCurveTo(-8 + i * 3, -14, -8 + i * 5, -24 - Math.abs(i) * 2); } ctx.strokeStyle = '#3a6a2a'; ctx.lineWidth = 2; ctx.stroke();
  for (let i = -2; i <= 2; i++) { ellipse(ctx, -8 + i * 5, -25 - Math.abs(i) * 2, 3, 2, i * 0.4); ctx.fillStyle = '#5a9a3a'; ctx.fill(); }
  ctx.restore();
  roundRect2(ctx, -15, -4, 30, 24, 5); ctx.fillStyle = vg(ctx, -4, 20, C.apron, C.apronD); ctx.fill(); ctx.lineWidth = 2.2; ctx.strokeStyle = INK; ctx.stroke();
  if (q > 1) { ctx.setLineDash([2.5, 2.5]); ctx.beginPath(); ctx.moveTo(-12, -1); ctx.lineTo(12, -1); ctx.strokeStyle = rgba('#8a7a5a', 0.8); ctx.lineWidth = 1; ctx.stroke(); ctx.setLineDash([]); }
  ctx.restore();
  // leather belt peeking under the belly + sausages
  const bY = hipY + 4;
  ctx.beginPath(); ctx.moveTo(-64, bY - 6); ctx.quadraticCurveTo(-56, bY + 6, -42, bY + 8); ctx.moveTo(42, bY + 8); ctx.quadraticCurveTo(56, bY + 6, 64, bY - 6);
  ctx.strokeStyle = INK; ctx.lineWidth = 9; ctx.stroke(); ctx.strokeStyle = '#5a3418'; ctx.lineWidth = 6; ctx.stroke();
  sausages(ctx, -54, bY + 4, P);

  // ---- head
  const hx = hxH, hy = hyH;
  neck(ctx, hx * 0.5, sy + 4, hy + 34, 34, C.skin, q);
  head(ctx, P, hx, hy, 52, chew);
  // two beard braids from the chin corners
  const ca = Math.cos(P.headTilt), sa = Math.sin(P.headTilt);
  for (const sd of [-1, 1]) {
    const ax = hx + sd * 22 * ca - 58 * sa, ay = hy + sd * 22 * sa + 58 * ca;
    const pts = chain(ax, ay, 52, 5, { ang: -sd * 0.1 + P.tilt * 2, swing: 0.18 + P.jump * 0.01 + P.hit * 0.4, t, speed: 2, phase: sd * 1.3 });
    braid(ctx, pts, { w0: 16, w1: 11, color: C.beard, light: C.beardL, dark: C.beardD, q, tie: '#c08c52', tail: 13 });
  }

  // ---- arms + props
  const LA = ik(-62, sy + 14, lT[0], lT[1], 54, 50, -1, 1);
  const RA = ik(62, sy + 14, rT[0], rT[1], 54, 50, 1, 1);
  const armO = { sleeve: C.tunic, skin: C.skin, w: 36, q, sleeveEnd: 0.5, rolled: shade(C.tunic, 0.15), tex: woolPat(ctx), rimC: rgba('#ffc8a8', 0.45), handSize: 21, hairy: C.beardD };
  arm(ctx, RA, Object.assign({}, armO, { hand: 'fist' }));
  ladle(ctx, RA.hx, RA.hy, rAng, P, stir);
  hand(ctx, RA.hx, RA.hy, RA.ang, 21, 'grip', C.skin, q, { side: 1 });
  arm(ctx, LA, Object.assign({}, armO, { hand: 'fist' }));
  mutton(ctx, LA.hx, LA.hy, lAng + Math.PI, P, bites);
  hand(ctx, LA.hx, LA.hy, LA.ang, 21, 'grip', C.skin, q, { side: -1 });
  // crumbs while chewing
  if (chew > 0.3 && q > 0) { ctx.fillStyle = '#c8863a'; for (let i = 0; i < 3; i++) { const u = (t * 1.5 + i / 3) % 1; circle(ctx, hx - 10 + i * 9, hy + 50 + u * 60, 2); ctx.fill(); } }
  if (P.strike > 0.4) impact(ctx, RA.hx + 70, RA.hy - 10, 40, P.strike);
  if (P.hit > 0) impact(ctx, hx + 30, hy - 30, 40, P.hit);
  ctx.restore();
  ctx.restore();
}
function roundRect2(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

export default {
  id: 'gunnar',
  name: { en: 'Gunnar Fat-Belly', sv: 'Gunnar Isterbuk' },
  title: { en: 'Farmer and Cook of the Village', sv: 'Byns bonde och kock' },
  bio: {
    en: 'Gunnar grows the turnips, smokes the sausages and stirs the biggest stew pot north of Uppsala. He plays tafl to work up an appetite, which never takes long.',
    sv: 'Gunnar odlar rovorna, röker korvarna och rör i den största grytan norr om Uppsala. Han spelar tafl för att få upp aptiten, och det tar aldrig lång tid.',
  },
  lines: {
    greet: {
      en: ['Welcome, welcome! Hungry? No? Well, I am!', 'Pull up a stool, the stew can wait. A little.', 'Ah, a guest! Let us play before supper.', 'I play best on a full belly, and it is always full!', 'Mind the sausages, they are for after.'],
      sv: ['Välkommen, välkommen! Hungrig? Inte? Nåja, det är jag!', 'Dra fram en pall, grytan kan vänta. Lite.', 'Åh, en gäst! Vi spelar före kvällsmaten.', 'Jag spelar bäst med full mage, och den är alltid full!', 'Akta korvarna, de är till efteråt.'],
    },
    taunt: {
      en: ['Mmm! Gobbled up!', 'Into the pot with that one!', 'Tasty move! Yours was not.', 'Snack time! *munch*', 'I eat pieces like that for breakfast.'],
      sv: ['Mums! Uppslukad!', 'Ner i grytan med den!', 'Läckert drag! Ditt var det inte.', 'Mellanmål! *gnask*', 'Sådana pjäser äter jag till frukost.'],
    },
    worried: {
      en: ['Hey! That was my second-best piece!', 'Oof, that stung like burnt porridge.', 'Wait, wait, I was still chewing!', 'My stew is boiling over! And so is the board!', 'Hmph. Now I need a snack.'],
      sv: ['Hallå! Det var min näst bästa pjäs!', 'Aj, det sved som vidbränd gröt.', 'Vänta, vänta, jag tuggade fortfarande!', 'Grytan kokar över! Och brädet också!', 'Hmpf. Nu behöver jag ett mellanmål.'],
    },
    lose: {
      en: ['Well played! Come, the stew is on me.', 'Beaten! I shall drown my sorrows in gravy.', 'Your king escaped... and so did my appetite. No, it is back.', 'Fair win, friend. Take a sausage for the road!', 'Oh well. More mutton for the loser!'],
      sv: ['Väl spelat! Kom, grytan bjuder jag på.', 'Slagen! Jag får dränka sorgen i sky.', 'Din kung slapp undan... och aptiten med. Nej, nu är den tillbaka.', 'Ärlig seger, vän. Ta en korv till vägen!', 'Nåja. Mer fårstek åt förloraren!'],
    },
    win: {
      en: ['Ha! Victory tastes like roast mutton!', 'Your king is cooked!', 'Done to perfection! Like my stew.', 'Time to celebrate. With food. Lots of food.', 'Better luck next time! Have a sausage.'],
      sv: ['Ha! Segern smakar fårstek!', 'Din kung är färdigkokt!', 'Perfekt tillagat! Precis som min gryta.', 'Nu firar vi. Med mat. Massor av mat.', 'Bättre lycka nästa gång! Ta en korv.'],
    },
  },
  color: '#a24a2c',
  boss: false,
  height: 400,
  width: 330,
  head: { x: 0, y: -306, r: 58 },
  draw,
};
