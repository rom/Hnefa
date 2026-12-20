// Thora the Völva: seeress of the tent camp.
// An older woman in a hooded dark-blue cloak lined with white fur, a staff
// crowned by a bronze cage with a glowing stone and dangling charms, bead
// strings between oval brooches, and glowing rune stones circling her hand.
import {
  INK, rig, begin, upper, shape, crossGrad, fold, metalGrad, sparkle, shaft, weave, fur, chain, strands, beads, brooch,
  armPts, arm, hand, shoe, face, ear, headPath, skinHead, neck, woolPat, linenPat, rngA, impact,
  TAU, clamp, lerp, smooth, easeOut, bump, mix, shade, rgba, ellipse, circle, blob, curve, limb, noise1,
} from './_kitA.js';

const C = {
  skin: '#e9bf9e', hair: '#c9c6c2', hairD: '#8a8682', cloak: '#26336a', cloakD: '#121a3c', cloakL: '#4a5ea8',
  furW: '#ece6da', furD: '#9c958a', dress: '#6c2a3c', apron: '#3d5e4c', bronze: '#cf9a42', glow: '#6ff0d8',
  amber: '#f0a030', wood: '#7a5634', iris: '#5fb3aa', lip: '#a85a5e', stone: '#8d939a',
};
function vg(ctx, y0, y1, a, b) { const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, a); g.addColorStop(1, b); return g; }
function glowAt(ctx, x, y, r, col, a) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(col, a)); g.addColorStop(0.35, rgba(col, a * 0.45)); g.addColorStop(1, rgba(col, 0));
  ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

// Rune glyphs (Elder Futhark), as strokes in a unit box (x -0.5..0.5, y -0.5..0.5)
const RUNES = [
  [[0, -0.5, 0, 0.5], [0, -0.1, 0.35, -0.45], [0, 0.15, 0.35, -0.2]],             // fehu
  [[-0.2, -0.5, -0.2, 0.5], [-0.2, -0.5, 0.25, -0.25], [0.25, -0.25, -0.2, 0], [-0.2, 0, 0.25, 0.5]], // raido
  [[0, -0.5, 0, 0.5], [0, -0.15, -0.35, -0.45], [0, -0.15, 0.35, -0.45]],         // algiz
  [[0, -0.5, 0, 0.5], [0, -0.5, -0.32, -0.2], [0, -0.5, 0.32, -0.2]],             // tiwaz
  [[-0.3, 0.5, 0.3, -0.1], [0.3, 0.5, -0.3, -0.1], [-0.3, -0.1, 0, -0.5], [0.3, -0.1, 0, -0.5]], // othala
  [[-0.25, -0.5, -0.25, 0.5], [0.25, -0.5, 0.25, 0.5], [-0.25, -0.15, 0.25, 0.15]], // hagalaz
];

function runeStone(ctx, x, y, sc, k, P, bright) {
  const q = P.q;
  ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc); ctx.rotate(Math.sin(P.t * 1.3 + k) * 0.25);
  if (q > 0) glowAt(ctx, 0, 0, 22, C.glow, 0.25 * bright);
  blob(ctx, [[-9, -11], [8, -12], [11, 0], [8, 11], [-8, 12], [-11, 1]], 0.7);
  const g = ctx.createRadialGradient(-4, -5, 1, 0, 0, 13);
  g.addColorStop(0, shade(C.stone, 0.45)); g.addColorStop(0.6, C.stone); g.addColorStop(1, shade(C.stone, -0.45));
  ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
  // carved glowing rune
  ctx.beginPath();
  for (const [a, b, c, d] of RUNES[k % RUNES.length]) { ctx.moveTo(a * 15, b * 15); ctx.lineTo(c * 15, d * 15); }
  ctx.lineCap = 'round';
  ctx.strokeStyle = rgba('#0b2a2a', 0.8); ctx.lineWidth = 3.2; ctx.stroke();
  ctx.strokeStyle = mix(C.glow, '#ffffff', 0.3 * bright); ctx.lineWidth = 1.8; ctx.stroke();
  ctx.restore();
}

function staff(ctx, hx, hy, ang, up, down, P, power) {
  const q = P.q, t = P.t, s = Math.sin(ang), c = Math.cos(ang);
  const tx = hx + s * up, ty = hy - c * up, bx = hx - s * down, by = hy + c * down;
  // gnarled shaft
  shaft(ctx, bx, by, tx, ty, 10, C.wood, q, 17);
  if (q > 0) {
    // bronze bands
    for (const u of [0.86, 0.9]) {
      const x = bx + (tx - bx) * u, y = by + (ty - by) * u;
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
      ctx.beginPath(); ctx.rect(-6.5, -2.5, 13, 5); ctx.fillStyle = metalGrad(ctx, -6, 0, 6, 0, C.bronze); ctx.fill(); ctx.lineWidth = 1.4; ctx.strokeStyle = INK; ctx.stroke();
      ctx.restore();
    }
  }
  // cage top
  ctx.save(); ctx.translate(tx, ty); ctx.rotate(ang);
  const pulse = 0.65 + 0.35 * Math.sin(t * 2.4) + power * 0.6;
  glowAt(ctx, 0, -22, 60 + power * 50, C.amber, 0.32 * pulse);
  // stone inside
  ellipse(ctx, 0, -22, 10, 13);
  const sg = ctx.createRadialGradient(-3, -27, 1, 0, -22, 14);
  sg.addColorStop(0, '#fff6c8'); sg.addColorStop(0.4, C.amber); sg.addColorStop(1, '#8a3c08');
  ctx.fillStyle = sg; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = INK; ctx.stroke();
  // cage bars
  ctx.lineCap = 'round';
  const bars = [[-1, 0.9], [-0.45, 1], [0.45, 1], [1, 0.9]];
  for (const pass of [0, 1]) {
    ctx.beginPath();
    for (const [sd, w] of bars) {
      ctx.moveTo(0, 0); ctx.bezierCurveTo(sd * 20 * w, -6, sd * 20 * w, -36, 0, -44);
    }
    ctx.strokeStyle = pass ? metalGrad(ctx, -20, 0, 20, 0, C.bronze) : INK; ctx.lineWidth = pass ? 2.6 : 5; ctx.stroke();
  }
  // collar ring + finial
  ellipse(ctx, 0, 0, 9, 4); ctx.fillStyle = metalGrad(ctx, -9, 0, 9, 0, C.bronze); ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = INK; ctx.stroke();
  ellipse(ctx, 0, -22, 21, 3.5); ctx.lineWidth = 4.5; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 2.2; ctx.strokeStyle = C.bronze; ctx.stroke();
  circle(ctx, 0, -47, 4.5); ctx.fillStyle = metalGrad(ctx, -4, -51, 4, -43, C.bronze); ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = INK; ctx.stroke();
  if (q > 1) { sparkle(ctx, -4, -27, 5, 0.8); sparkle(ctx, 0, -47, 4, 0.5 + 0.5 * Math.sin(t * 3)); }
  // dangling charms (swing on cords)
  const charms = [[-16, 'disc'], [-6, 'feather'], [6, 'bell'], [15, 'bone']];
  for (let i = 0; i < charms.length; i++) {
    const [ax, kind] = charms[i];
    const sw = Math.sin(t * 2.3 + i * 1.7) * 0.25 - Math.sin(ang) * 0.9 + P.hit * Math.sin(t * 20) * 0.5;
    const len = 22 + (i % 2) * 10;
    const ex = ax * 0.6 + Math.sin(sw) * len, ey = -2 + Math.cos(sw) * len;
    ctx.beginPath(); ctx.moveTo(ax * 0.5, -3); ctx.quadraticCurveTo(ax * 0.6 + Math.sin(sw) * len * 0.4, len * 0.5, ex, ey);
    ctx.strokeStyle = '#3a2618'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.save(); ctx.translate(ex, ey); ctx.rotate(-sw * 0.8);
    if (kind === 'disc') { circle(ctx, 0, 5, 5.5); ctx.fillStyle = metalGrad(ctx, -5, 0, 5, 10, C.bronze); ctx.fill(); ctx.lineWidth = 1.3; ctx.strokeStyle = INK; ctx.stroke(); circle(ctx, 0, 5, 1.6); ctx.stroke(); }
    else if (kind === 'feather') {
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(6, 10, 0, 22); ctx.quadraticCurveTo(-6, 10, 0, 0); ctx.fillStyle = vg(ctx, 0, 22, '#3a3a40', '#18181c'); ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = INK; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 21); if (q > 1) for (let k = 0; k < 5; k++) { ctx.moveTo(0, 4 + k * 3.5); ctx.lineTo(3.5, 7 + k * 3.5); ctx.moveTo(0, 4 + k * 3.5); ctx.lineTo(-3.5, 7 + k * 3.5); }
      ctx.strokeStyle = rgba('#a0a0b0', 0.7); ctx.lineWidth = 0.8; ctx.stroke();
    } else if (kind === 'bell') { ctx.beginPath(); ctx.moveTo(-4, 9); ctx.quadraticCurveTo(-4, 0, 0, 0); ctx.quadraticCurveTo(4, 0, 4, 9); ctx.closePath(); ctx.fillStyle = metalGrad(ctx, -4, 0, 4, 9, C.bronze); ctx.fill(); ctx.lineWidth = 1.3; ctx.strokeStyle = INK; ctx.stroke(); circle(ctx, 0, 10, 1.6); ctx.fill(); }
    else { roundR(ctx, -2.5, 0, 5, 15, 2.5); ctx.fillStyle = vg(ctx, 0, 15, '#f4ecd6', '#b8a882'); ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = INK; ctx.stroke(); circle(ctx, 0, 0, 3); ctx.fill(); ctx.stroke(); circle(ctx, 0, 15, 3); ctx.fill(); ctx.stroke(); }
    ctx.restore();
  }
  ctx.restore();
  return { tx, ty };
}
function roundR(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

// ------------------------------------------------------------------ head + hood

function hoodOuter(ctx, r) {
  blob(ctx, [[0, -r * 1.55], [r * 0.95, -r * 1.2], [r * 1.38, -r * 0.3], [r * 1.42, r * 0.6], [r * 1.25, r * 1.3], [0, r * 1.25], [-r * 1.25, r * 1.3], [-r * 1.42, r * 0.6], [-r * 1.38, -r * 0.3], [-r * 0.95, -r * 1.2]], 0.5);
}
function hoodOpening(ctx, r) {
  blob(ctx, [[0, -r * 1.22], [r * 0.9, -r * 0.88], [r * 1.12, -r * 0.05], [r * 1.0, r * 0.75], [r * 0.6, r * 1.15], [0, r * 1.2], [-r * 0.6, r * 1.15], [-r * 1.0, r * 0.75], [-r * 1.12, -r * 0.05], [-r * 0.9, -r * 0.88]], 0.5);
}

function head(ctx, P, hx, hy, r) {
  const q = P.q, t = P.t;
  const turn = P.look.x * r * 0.09;
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(P.headTilt);
  // hood shell
  shape(ctx, () => hoodOuter(ctx, r), { fill: vg(ctx, -r * 1.5, r * 1.3, C.cloakL, C.cloakD), shadow: rgba('#050818', 0.55), sd: 14, rim: rgba('#9fb4ff', 0.6), rw: 3, q, lw: 3.4, tex: woolPat(ctx) });
  // white fur lining inside the opening, darkening inward
  hoodOpening(ctx, r);
  const lg = ctx.createRadialGradient(0, 0, r * 0.5, 0, 0, r * 1.25); lg.addColorStop(0, '#2b2a30'); lg.addColorStop(0.75, shade(C.furD, -0.2)); lg.addColorStop(1, C.furW);
  ctx.fillStyle = lg; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
  // long grey hair falling inside the hood
  const hw = Math.sin(t * 1.2) * 2;
  const hairBack = () => blob(ctx, [[0, -r * 1.02], [r * 0.85, -r * 0.6], [r * 0.95 + hw * 0.3, r * 0.4], [r * 0.82 + hw, r * 1.1], [r * 0.5, r * 0.7], [-r * 0.5, r * 0.7], [-r * 0.82 + hw, r * 1.1], [-r * 0.95 + hw * 0.3, r * 0.4], [-r * 0.85, -r * 0.6]], 0.5);
  shape(ctx, hairBack, { fill: vg(ctx, -r, r, C.hair, C.hairD), q, lw: 2.6 });
  // face
  skinHead(ctx, () => headPath(ctx, r, 0.15, 1.04, 0.92), r, C.skin, q);
  face(ctx, P, r, {
    skin: C.skin, iris: C.iris, browColor: '#a8a4a0', browT: r * 0.075, nose: 'long', wrinkles: 1, lash: true,
    mouthW: 0.38, mouthY: 0.52, lip: C.lip, turn, blushC: '#d8706a', eyeR: 0.17,
  });
  // glowing irises when casting
  const cast = Math.max(P.attack, P.cheer, P.place * 0.6);
  if (cast > 0.05) for (const sd of [-1, 1]) glowAt(ctx, sd * r * 0.36 + turn, 0, r * 0.35, C.glow, 0.5 * cast);
  // seer's marks: three dots on the brow and a line on the chin
  if (q > 0) {
    ctx.fillStyle = rgba('#2f4f8f', 0.8);
    for (const dx of [-7, 0, 7]) { circle(ctx, dx + turn, -r * 0.62 + (dx ? 2 : 0), 2); ctx.fill(); }
    ctx.beginPath(); ctx.moveTo(turn * 1.2, r * 0.78); ctx.lineTo(turn * 1.2, r * 0.95); ctx.strokeStyle = rgba('#2f4f8f', 0.7); ctx.lineWidth = 2; ctx.stroke();
  }
  // front hair: centre parting, grey waves to the sides
  const hf = () => {
    ctx.beginPath();
    ctx.moveTo(turn * 0.5, -r * 1.03);
    ctx.bezierCurveTo(-r * 0.6, -r * 1.02, -r * 0.98, -r * 0.6, -r * 0.92, r * 0.1);
    ctx.quadraticCurveTo(-r * 0.8, -r * 0.35, -r * 0.45, -r * 0.6);
    ctx.quadraticCurveTo(-r * 0.15, -r * 0.72, turn * 0.5, -r * 0.84);
    ctx.quadraticCurveTo(r * 0.15, -r * 0.72, r * 0.45, -r * 0.6);
    ctx.quadraticCurveTo(r * 0.8, -r * 0.35, r * 0.92, r * 0.1);
    ctx.bezierCurveTo(r * 0.98, -r * 0.6, r * 0.6, -r * 1.02, turn * 0.5, -r * 1.03);
    ctx.closePath();
  };
  shape(ctx, hf, { fill: vg(ctx, -r, 0, '#f4f2ee', C.hair), shadow: rgba(C.hairD, 0.5), sd: 5, q, lw: 2.6 });
  if (q > 0) {
    ctx.save(); hf(); ctx.clip();
    ctx.beginPath();
    for (let i = 0; i < 7; i++) { const u = i / 6; for (const sd of [-1, 1]) { ctx.moveTo(turn * 0.5, -r); ctx.quadraticCurveTo(sd * r * (0.3 + u * 0.6), -r * (0.95 - u * 0.15), sd * r * (0.5 + u * 0.45), r * (u * 0.3 - 0.4)); } }
    ctx.strokeStyle = rgba(C.hairD, 0.55); ctx.lineWidth = 1; ctx.stroke();
    ctx.restore();
  }
  // loose grey locks in front of the ears
  if (q > 0) {
    const l1 = Math.sin(t * 1.5) * 3, l2 = Math.sin(t * 1.3 + 2) * 3;
    ctx.lineCap = 'round';
    for (const [sd, w] of [[-1, l1], [1, l2]]) {
      curve(ctx, [[sd * r * 0.88, -r * 0.1], [sd * r * 0.96 + w * 0.5, r * 0.5], [sd * r * 0.86 + w, r * 1.05], [sd * r * 0.9 + w * 1.3, r * 1.45]]);
      ctx.strokeStyle = INK; ctx.lineWidth = 7; ctx.stroke(); ctx.strokeStyle = C.hair; ctx.lineWidth = 4.5; ctx.stroke();
      ctx.strokeStyle = rgba('#ffffff', 0.5); ctx.lineWidth = 1.2; ctx.stroke();
    }
    // tiny bead on the right lock
    circle(ctx, r * 0.9 + l2 * 1.2, r * 1.2, 3.4); ctx.fillStyle = C.amber; ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = INK; ctx.stroke();
  }
  // hood shadow over the forehead
  ctx.save(); hoodOpening(ctx, r); ctx.clip();
  const sh = ctx.createLinearGradient(0, -r * 1.25, 0, -r * 0.45); sh.addColorStop(0, 'rgba(10,12,30,0.55)'); sh.addColorStop(1, 'rgba(10,12,30,0)');
  ctx.fillStyle = sh; ctx.fillRect(-r * 1.3, -r * 1.3, r * 2.6, r * 0.9);
  ctx.restore();
  // fur rim of the hood opening
  const rim = [];
  for (let i = 0; i <= 18; i++) { const a = Math.PI * 0.62 + (i / 18) * Math.PI * 1.76; rim.push([Math.cos(a) * r * 1.13, Math.sin(a) * r * 1.07 - r * 0.02]); }
  fur(ctx, rim, { w: 13, color: C.furW, light: '#ffffff', dark: C.furD, seed: 3, t, q, len: 4.5 });
  ctx.restore();
}

// ------------------------------------------------------------------ draw

function draw(ctx, s) {
  const P = rig(s, { face: {
    idle: { mouth: 'smirk', lid: 0.35, asym: 0.35, brow: 0.1 },
    think: { lid: 0.45, mouth: 'smirk' },
    happy: { mouth: 'smile', squint: 0.5 },
    taunt: { mouth: 'smirk', lid: 0.5, asym: 1 },
    angry: { lid: 0.1, mouth: 'teeth' },
  } });
  const q = P.q, t = P.t, m = P.mood;
  const hover = Math.sin(t * 1.1) * 1.5;
  const hipY = -150 + P.y + P.kneel * 60;
  const sy = hipY - 104 - P.breath * 1.3 + P.droop * 5 + P.bow * 6;
  begin(ctx, P, { shadowW: 125 });
  let power = P.attack * 0.8 + P.cheer * 0.6 + P.place * 0.4;

  // ---- poses
  const br = P.breath * 0.02;
  let rA = 0.22 + br, rB = 0.5, sA = 0.04 + Math.sin(t * 0.6) * 0.02, up = 245, down = 135;
  let lA = 0.55 - br, lB = -0.45, orbitR = 30, orbitS = 1.6, orbitY = -48, spread = 0;
  if (m === 'think') { const k = smooth(P.moodT / 0.4); lA = lerp(lA, 0.7, k); lB = lerp(lB, -0.2, k); orbitS = 0.7; orbitR = 24; }
  if (m === 'happy' || m === 'win') { orbitS = 3; power += 0.2; }
  if (m === 'win') { const k = smooth(P.moodT / 0.3); rA = lerp(rA, 2.4, k); rB = lerp(rB, 0.6, k); up = lerp(up, 140, k); down = lerp(down, 230, k); lA = lerp(lA, 1.6, k); lB = lerp(lB, 0.2, k); orbitR = 40; power += 0.4; }
  if (m === 'angry') { orbitS = 4.5; orbitR = 36; power += 0.3; lA = 1.0; lB = -0.2; }
  if (m === 'taunt') { orbitS = 2.6; lA = 0.85; lB = -0.3; orbitY = -55; }
  if (m === 'surprised') { orbitR = 44; orbitS = 0.4; lA = 1.1; lB = 0.1; }
  if (m === 'sad' || m === 'lose') { orbitS = 0.5; orbitY = lerp(orbitY, -18, P.droop); orbitR = 24; power -= 0.3 * P.droop; }
  const pl = P.place; rA = lerp(rA, 1.25, pl); rB = lerp(rB, 0.3, pl); sA = lerp(sA, 0.75, pl); up = lerp(up, 140, pl); down = lerp(down, 170, pl);
  spread += pl * 0.5;
  const wu = P.windup, st = P.strike;
  if (wu > 0 || st > 0) {
    rA = lerp(lerp(rA, 2.5, wu), 1.35, st); rB = lerp(lerp(rB, 0.4, wu), 0.1, st); sA = lerp(lerp(sA, -0.2, wu), 0.7, st);
    lA = lerp(lerp(lA, 1.7, wu), 1.3, st); lB = lerp(lerp(lB, 0.2, wu), 0.0, st);
    orbitS = lerp(orbitS, 7, Math.max(wu, st)); orbitR = lerp(lerp(orbitR, 46, wu), 52, st); up = lerp(up, 150, Math.max(wu, st)); down = lerp(down, 180, Math.max(wu, st));
  }
  const ch = P.cheer; up = lerp(up, 140, ch); down = lerp(down, 230, ch); rA = lerp(rA, 2.7, ch); rB = lerp(rB, 0.3, ch); sA = lerp(sA, 0.08, ch); lA = lerp(lA, 2.1, ch); lB = lerp(lB, 0.9, ch); orbitR = lerp(orbitR, 46, ch); orbitS += ch * 3;
  const hi = P.hit; lA = lerp(lA, 1.0, hi); lB = lerp(lB, 2.2, hi); spread += hi * 1.2;
  if (P.wave > 0) { lA = lerp(lA, 2.3, P.wave); lB = lerp(lB, 0.5 + Math.sin(t * 12) * 0.3, P.wave); }
  const df = P.defeat; rA = lerp(rA, 0.2, df); rB = lerp(rB, 0.2, df); sA = lerp(sA, 0.35, df); lA = lerp(lA, 0.3, df); lB = lerp(lB, 0.2, df);
  power = clamp(power, 0, 1.5);

  // ---- cloak back (to the ground), feet peeking out
  const hemY = -2, cw = Math.sin(t * 0.9) * 3 + P.walk * Math.sin(t * 11) * 6;
  const cloakBack = () => blob(ctx, [[-40, sy - 20], [40, sy - 20], [64, sy + 10], [78, sy + 120], [94 + cw, hemY], [40, hemY + 4], [-40, hemY + 4], [-94 + cw, hemY], [-78, sy + 120], [-64, sy + 10]], 0.4);
  shape(ctx, cloakBack, { fill: vg(ctx, sy, 0, C.cloak, C.cloakD), shadow: rgba('#05081a', 0.5), sd: 16, rim: rgba('#8ea4ff', 0.55), rw: 3, q, lw: 3.4, tex: woolPat(ctx) });

  ctx.save();
  upper(ctx, P, hipY);
  // ---- underdress + apron dress
  const dressHem = -4;
  const dress = () => blob(ctx, [[-38, sy + 4], [38, sy + 4], [44, sy + 70], [52, dressHem - 30], [56, dressHem], [-56, dressHem], [-52, dressHem - 30], [-44, sy + 70]], 0.3);
  shape(ctx, dress, { fill: vg(ctx, sy, 0, shade(C.dress, 0.1), shade(C.dress, -0.35)), q, lw: 3, tex: woolPat(ctx) });
  const apron = () => blob(ctx, [[-30, sy + 30], [30, sy + 30], [36, hipY], [42, dressHem - 14], [0, dressHem - 10], [-42, dressHem - 14], [-36, hipY]], 0.3);
  shape(ctx, apron, { fill: vg(ctx, sy + 30, 0, shade(C.apron, 0.12), shade(C.apron, -0.35)), shadow: rgba('#0c1a12', 0.45), sd: 10, q, lw: 2.8, tex: woolPat(ctx) });
  if (q > 0) for (const fx of [-22, -6, 10, 26]) fold(ctx, [[fx * 0.8, hipY + 10], [fx + Math.sin(t + fx) * 1.5, hipY + 70], [fx * 1.15, dressHem - 14]], rgba('#0c2016', 0.6), rgba('#8ab89c', 0.35), 1.8);
  if (P.kneel < 0.6) for (const sd of [-1, 1]) shoe(ctx, sd * 26, 2, sd, '#5a3a22', q, 22);
  weave(ctx, [[-42, dressHem - 16], [0, dressHem - 12], [42, dressHem - 16]], { w: 8, bg: '#5a2030', a: C.bronze, b: '#e8e0c8', motif: 'diamond', q, step: 8 });
  // straps + oval brooches + bead strings
  for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sd * 26, sy + 32); ctx.lineTo(sd * 22, sy + 2); ctx.strokeStyle = INK; ctx.lineWidth = 7; ctx.stroke(); ctx.strokeStyle = C.apron; ctx.lineWidth = 4.5; ctx.stroke(); }
  const bsw = Math.sin(t * 1.6) * 2 + P.look.x * 2;
  beads(ctx, -24, sy + 30, 24, sy + 30, 10, [C.amber, '#3d7fd0', '#c43a2a', '#e8e0c8', '#3a9a6a'], { r: 3.6, n: 11, q, swing: bsw });
  beads(ctx, -24, sy + 32, 24, sy + 32, 19, ['#2c8ab0', C.amber, '#e8e0c8', '#a02a2a'], { r: 3.2, n: 13, q, swing: bsw * 1.3 });
  if (q > 0) beads(ctx, -24, sy + 34, 24, sy + 34, 27, ['#e0b04a', '#44464e', '#2c8ab0'], { r: 2.8, n: 15, q, swing: bsw * 1.6 });
  // silver amulet (a small Freyja pendant shape) at the bottom string
  ctx.save(); ctx.translate(bsw * 1.6, sy + 88); ctx.rotate(-bsw * 0.04);
  ellipse(ctx, 0, 6, 6, 8); ctx.fillStyle = metalGrad(ctx, -6, 0, 6, 14, '#d8dde4'); ctx.fill(); ctx.lineWidth = 1.4; ctx.strokeStyle = INK; ctx.stroke();
  circle(ctx, 0, 4, 2); ctx.stroke(); ctx.restore();
  brooch(ctx, -26, sy + 30, 11, 15, C.bronze, q, -0.15);
  brooch(ctx, 26, sy + 30, 11, 15, C.bronze, q, 0.15);
  // belt with pouch of charms
  const bY = hipY - 4;
  ctx.beginPath(); ctx.moveTo(-40, bY); ctx.quadraticCurveTo(0, bY + 7, 40, bY); ctx.strokeStyle = INK; ctx.lineWidth = 9; ctx.stroke(); ctx.strokeStyle = '#3a2a1e'; ctx.lineWidth = 6; ctx.stroke();
  ctx.save(); ctx.translate(18, bY + 6); ctx.rotate(Math.sin(t * 1.4) * 0.06);
  blob(ctx, [[-11, 0], [11, 0], [14, 20], [0, 27], [-14, 20]], 0.6);
  ctx.fillStyle = vg(ctx, 0, 27, '#d8d0bc', '#8f8670'); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke(); // catskin pouch
  if (q > 1) { ctx.beginPath(); for (let i = 0; i < 9; i++) { ctx.moveTo(-10 + i * 2.5, 6 + (i % 3) * 5); ctx.lineTo(-8 + i * 2.5, 9 + (i % 3) * 5); } ctx.strokeStyle = rgba('#5a5244', 0.6); ctx.lineWidth = 1; ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(-10, 3); ctx.quadraticCurveTo(0, 7, 10, 3); ctx.strokeStyle = '#3a2a1e'; ctx.lineWidth = 2; ctx.stroke();
  ctx.restore();

  // ---- cloak front panels with white fur edges
  for (const sd of [-1, 1]) {
    const edge = [[sd * 34, sy + 2], [sd * 44, sy + 80], [sd * 56 + cw * 0.4, hipY + 40], [sd * 66 + cw, hemY - 2]];
    const panel = () => {
      ctx.beginPath(); ctx.moveTo(sd * 30, sy - 10);
      ctx.lineTo(sd * 66, sy + 6); ctx.quadraticCurveTo(sd * 82, sy + 100, sd * 92 + cw, hemY);
      ctx.lineTo(sd * 66 + cw, hemY - 2);
      ctx.bezierCurveTo(sd * 56 + cw * 0.4, hipY + 40, sd * 44, sy + 80, sd * 34, sy + 2);
      ctx.closePath();
    };
    shape(ctx, panel, { fill: vg(ctx, sy, 0, sd < 0 ? C.cloakL : C.cloak, C.cloakD), shadow: rgba('#05081a', 0.45), sd: 10, rim: rgba('#8ea4ff', 0.5), q, lw: 3, tex: woolPat(ctx) });
    if (q > 0) fold(ctx, [[sd * 62, sy + 40], [sd * 70, hipY], [sd * 80 + cw, hemY - 10]], rgba('#05081a', 0.6), rgba('#6c80d0', 0.35), 2.2);
    fur(ctx, edge, { w: 12, color: C.furW, light: '#ffffff', dark: C.furD, seed: 7 + sd, t, q, len: 4 });
  }

  // ---- head
  const hx = P.look.x * 3 + 2, hy = sy - 54 + P.headY;
  neck(ctx, hx * 0.5, sy + 4, hy + 30, 22, C.skin, q);
  head(ctx, P, hx, hy, 46);

  // ---- staff + right arm
  const RA = armPts(48, sy + 10, 1, rA, rB, 54, 50);
  const LA = armPts(-48, sy + 10, -1, lA, lB, 54, 50);
  const sres = staff(ctx, RA.hx, RA.hy, sA, up, down, P, power);
  const armO = { sleeve: C.dress, skin: C.skin, w: 26, q, sleeveEnd: 0.86, cuff: { bg: '#2a2030', a: C.bronze, b: C.furW }, tex: woolPat(ctx), rimC: rgba('#ffb0c0', 0.4) };
  // wide cloak-sleeve over the upper arms
  arm(ctx, RA, Object.assign({}, armO, { hand: 'fist', ring: '#c9ccd2' }));
  hand(ctx, RA.hx, RA.hy, RA.ang, 16, 'grip', C.skin, q, { side: 1 });
  // ---- rune stones circling the open left hand
  const curl = [0.2 + 0.2 * Math.sin(t * 3), 0.1 + 0.2 * Math.sin(t * 3 + 1), 0.15 + 0.2 * Math.sin(t * 3 + 2), 0.3 + 0.2 * Math.sin(t * 3 + 3)];
  const ox = LA.hx - 6, oy = LA.hy + orbitY + hover;
  const N = 5, stones = [];
  for (let i = 0; i < N; i++) {
    const a = t * orbitS + i * TAU / N;
    const fly = spread * (0.6 + 0.4 * Math.sin(i * 2.1));
    const x = ox + Math.cos(a) * orbitR + fly * 60 * (P.strike > 0 ? 1 : 0.4) + (P.defeat ? 0 : 0);
    let y = oy + Math.sin(a) * orbitR * 0.32 + Math.sin(t * 2 + i) * 3 - fly * 20;
    if (P.defeat > 0) y = lerp(y, -6 - i * 2 + P.kneel * 0, P.defeat);
    stones.push({ x: x + P.defeat * (i - 2) * 14, y, d: Math.sin(a), k: i });
  }
  stones.sort((a, b) => a.d - b.d);
  // glow halo
  if (q > 0) glowAt(ctx, ox, oy, 70 + power * 40, C.glow, 0.16 + power * 0.2);
  for (const st2 of stones) if (st2.d < 0) runeStone(ctx, st2.x, st2.y, 0.75 + st2.d * 0.12, st2.k, P, 0.6 + power * 0.4);
  arm(ctx, LA, Object.assign({}, armO, { hand: 'open', curl, ring: C.bronze }));
  for (const st2 of stones) if (st2.d >= 0) runeStone(ctx, st2.x, st2.y, 0.75 + st2.d * 0.12, st2.k, P, 0.6 + power * 0.4);
  // sparkles of seiðr
  if (q > 0) {
    const R = rngA(Math.floor(t * 4));
    for (let i = 0; i < 3 + Math.floor(power * 6); i++) sparkle(ctx, ox + (R() - 0.5) * 90, oy + (R() - 0.5) * 60, 3 + R() * 4, 0.4 + 0.6 * R());
    if (power > 0.3) for (let i = 0; i < 4; i++) sparkle(ctx, sres.tx + (R() - 0.5) * 70, sres.ty - 20 + (R() - 0.5) * 70, 3 + R() * 5, power * R());
  }
  if (P.strike > 0.05) {
    const cx = sres.tx + Math.sin(sA) * 22, cy = sres.ty - Math.cos(sA) * 22;
    glowAt(ctx, cx, cy, 110 * P.strike, C.glow, 0.5 * P.strike);
    ctx.save(); ctx.globalAlpha *= P.strike; ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + t * 3; ctx.moveTo(cx + Math.cos(a) * 26, cy + Math.sin(a) * 26); ctx.lineTo(cx + Math.cos(a) * (60 + 20 * Math.sin(t * 20 + i)), cy + Math.sin(a) * (60 + 20 * Math.sin(t * 20 + i))); }
    ctx.strokeStyle = rgba('#e8fff8', 0.85); ctx.lineWidth = 3; ctx.stroke(); ctx.restore();
  }
  if (P.hit > 0) impact(ctx, hx - 20, hy - 20, 44, P.hit, '#bff8ee');
  ctx.restore();
  // mist swirl when entering
  if (P.enter > 0 && q > 0) {
    ctx.save(); ctx.globalAlpha *= P.enter * 0.8;
    for (let i = 0; i < 4; i++) { ellipse(ctx, Math.sin(t * 2 + i) * 40, -20 - i * 30, 90 - i * 10, 22); ctx.fillStyle = rgba('#d8f4ff', 0.25); ctx.fill(); }
    ctx.restore();
  }
  ctx.restore();
}

export default {
  id: 'thora',
  name: { en: 'Thora the Völva', sv: 'Tora völvan' },
  title: { en: 'Seeress of the Tent Camp', sv: 'Siarkvinnan i tältlägret' },
  bio: {
    en: 'Thora reads the runes by firelight and has never been surprised by anything, or so she claims. They say she foresaw your last move before you even thought of it.',
    sv: 'Tora tyder runorna i eldskenet och har aldrig blivit överraskad av något, åtminstone påstår hon det. Det sägs att hon förutsåg ditt senaste drag innan du ens tänkt det.',
  },
  lines: {
    greet: {
      en: ['Ah. You came. The runes said you would.', 'Sit, child. The stones are restless tonight.', 'I have seen this game before... in a dream.', 'Welcome to my fire. Mind the smoke, it tells secrets.', 'The Norns are weaving. Let us see your thread.'],
      sv: ['Jaså. Du kom. Runorna sa att du skulle göra det.', 'Sitt ner, barn. Stenarna är oroliga i kväll.', 'Jag har sett detta parti förut... i en dröm.', 'Välkommen till min eld. Akta röken, den viskar hemligheter.', 'Nornorna väver. Låt oss se din tråd.'],
    },
    taunt: {
      en: ['Foreseen, foretold, and taken.', 'The stones whispered that piece\u2019s name.', 'Hm hm. Fate is a patient player.', 'Did you not see it coming? I did.', 'Another thread snipped by the Norns.'],
      sv: ['Förutsett, förutsagt och taget.', 'Stenarna viskade den pjäsens namn.', 'Hm hm. Ödet är en tålmodig spelare.', 'Såg du det inte komma? Det gjorde jag.', 'Ännu en tråd avklippt av nornorna.'],
    },
    worried: {
      en: ['Hm. The runes did not mention that.', 'A cloud over the moon... curious.', 'Even a seeress blinks sometimes.', 'The smoke is turning. I do not like it.', 'You read the board well, little one.'],
      sv: ['Hm. Det nämnde inte runorna.', 'Ett moln över månen... märkligt.', 'Även en völva blinkar ibland.', 'Röken vänder. Det gillar jag inte.', 'Du läser brädet väl, lilla vän.'],
    },
    lose: {
      en: ['So it is written. Your king walks free.', 'I saw this too. I simply hoped I was wrong.', 'The stones have spoken, and they speak for you.', 'Well played. Fate smiles on you today.', 'Go, then. Your saga is only beginning.'],
      sv: ['Så står det skrivet. Din kung går fri.', 'Även detta såg jag. Jag hoppades bara att jag hade fel.', 'Stenarna har talat, och de talar för dig.', 'Väl spelat. Ödet ler mot dig i dag.', 'Gå då. Din saga har bara börjat.'],
    },
    win: {
      en: ['As the runes foretold.', 'Your king\u2019s thread ends here, child.', 'Come back when the stars have moved.', 'The Norns never lose at tafl.', 'Hm hm hm. I told you so, did I not?'],
      sv: ['Precis som runorna förutsade.', 'Din kungs tråd tar slut här, barn.', 'Kom tillbaka när stjärnorna har vandrat.', 'Nornorna förlorar aldrig i tafl.', 'Hm hm hm. Vad var det jag sa?'],
    },
  },
  color: '#26336a',
  boss: false,
  height: 400,
  width: 300,
  head: { x: 0, y: -312, r: 54 },
  draw,
};
