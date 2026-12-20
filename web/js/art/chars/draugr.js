// Boss, level 10: the Draugr King, an undead barrow-wight risen from his
// burial mound on a frozen Icelandic night. Gaunt blue-grey skin, rotted rich
// robes over corroded mail, a tarnished gold crown, frost, glowing eyes and
// rolling cold mist. Spooky, not horrifying.
import { TAU, clamp, lerp, smooth, easeOut, easeInOut, bump, mix, shade, rgba, blob, curve, limb, contactShadow, glow, brow } from '../kit.js';
import { wavyStrands, randTable, seg, actions, faceBlend, moodAmt, paint, mailRings, crack, particles, mist, strands, glint, iceCluster, weaveBand, glowEye, ik, mouthP } from './_kitBoss.js';

const INK = '#0b131b';
const SKIN = '#8ea3b2', SKIN_L = '#c9dae4', SKIN_D = '#45596a';
const ROBE = '#2e4a57', ROBE_D = '#13222b', ROBE_L = '#4f7180';
const CLOAK = '#2c2643', CLOAK_D = '#0f0c1b', CLOAK_L = '#4c4470';
const GOLD = '#c39c45', GOLD_D = '#5e4519', GOLD_L = '#f3dc8c', VERD = '#5f9f8c';
const MAIL = '#5a646c', MAIL_D = '#262d34', MAIL_L = '#a3b0b8';
const GLOW = '#a8ecff', GLOW2 = '#46b4ff', FROST = '#e4f7ff', MOON = '#bfe6ff';
const HAIR = '#c6d0d4', HAIR_D = '#6f7d86';

const RM = randTable(101, 90), RF = randTable(202, 160), RS = randTable(303, 120), RH = randTable(404, 64), RB = randTable(505, 80);

// facial parameters per mood (numbers blend between moods)
const FACE = {
  idle: { browR: 0, browT: 0.12, lid: 0.25, glow: 0.85, curve: 0.05, open: 0.04, asym: 0.15, teeth: 0.3, round: 0, tilt: 0, nod: 0, sag: 0 },
  think: { browR: 0.25, browT: -0.2, lid: 0.5, glow: 0.7, curve: -0.15, open: 0, asym: 0.5, teeth: 0, round: 0, tilt: 0.09, nod: 0.03, sag: 0 },
  happy: { browR: 0.5, browT: -0.12, lid: 0.12, glow: 1.05, curve: 0.95, open: 0.38, asym: 0, teeth: 1, round: 0, tilt: -0.04, nod: -0.04, sag: 0 },
  sad: { browR: 0.35, browT: -0.55, lid: 0.55, glow: 0.5, curve: -0.85, open: 0.06, asym: 0, teeth: 0, round: 0, tilt: 0.06, nod: 0.1, sag: 1 },
  angry: { browR: -0.7, browT: 0.6, lid: 0.35, glow: 1.25, curve: -0.55, open: 0.5, asym: 0, teeth: 1, round: 0, tilt: 0, nod: 0.05, sag: -0.3 },
  taunt: { browR: 0.45, browT: 0.3, lid: 0.42, glow: 1.05, curve: 0.7, open: 0.22, asym: 0.75, teeth: 1, round: 0, tilt: -0.07, nod: -0.05, sag: 0 },
  surprised: { browR: 1, browT: -0.2, lid: 0, glow: 1.25, curve: 0, open: 0.7, asym: 0, teeth: 0.3, round: 1, tilt: 0, nod: -0.06, sag: -0.4 },
  win: { browR: 0.7, browT: -0.1, lid: 0.05, glow: 1.35, curve: 1, open: 0.65, asym: 0, teeth: 1, round: 0, tilt: -0.05, nod: -0.12, sag: -0.3 },
  lose: { browR: 0.45, browT: -0.65, lid: 0.6, glow: 0.35, curve: -0.9, open: 0.4, asym: 0, teeth: 0.2, round: 0.2, tilt: 0.1, nod: 0.14, sag: 1 },
};
// left (free) hand target per mood: x, y, curl, point, spread
const LHAND = {
  idle: { lx: 100, ly: -250, curl: 0.35, point: 0, spread: 0.2, la: 1.5 },
  think: { lx: 30, ly: -452, curl: 0.75, point: 1, spread: 0, la: -1.9 },
  happy: { lx: 150, ly: -380, curl: 0.15, point: 0, spread: 0.9, la: -0.4 },
  sad: { lx: 84, ly: -266, curl: 0.45, point: 0, spread: 0, la: 1.7 },
  angry: { lx: 140, ly: -430, curl: 0.85, point: 0, spread: 0.6, la: -1.1 },
  taunt: { lx: 125, ly: -455, curl: 0.85, point: 1, spread: 0, la: -1.55 },
  surprised: { lx: 135, ly: -470, curl: 0.05, point: 0, spread: 1, la: -1.4 },
  win: { lx: 150, ly: -560, curl: 0.95, point: 0, spread: 0, la: -1.5 },
  lose: { lx: 70, ly: -280, curl: 0.5, point: 0, spread: 0, la: 1.7 },
};
const SWORD = {
  idle: { sx: -96, sy: -250, sa: Math.PI / 2 },
  win: { sx: -110, sy: -540, sa: -Math.PI / 2 + 0.12 },
  angry: { sx: -126, sy: -300, sa: Math.PI / 2 - 0.25 },
  surprised: { sx: -122, sy: -282, sa: Math.PI / 2 - 0.1 },
};

const lerpP = (a, b, t) => { const o = {}; for (const k in a) o[k] = lerp(a[k], b[k], t); return o; };
function moodTable(s, T, speed = 4) {
  const cur = T[s.mood] || T.idle, prev = T[s.prevMood] || T.idle;
  return lerpP(prev, cur, smooth(s.moodT * speed));
}
function elbow(sx, sy, hx, hy, l1, l2, side) {
  const a = ik(sx, sy, hx, hy, l1, l2, 1), b = ik(sx, sy, hx, hy, l1, l2, -1);
  return (a[0] - b[0]) * side + (a[1] - b[1]) * 0.3 > 0 ? a : b;
}

// ------------------------------------------------------------------ parts

function bonyHand(ctx, x, y, ang, curl, point, spread, sc = 1) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(ang); ctx.scale(sc, sc);
  const fill = (path) => { path(); paint(ctx, { fill: SKIN, ink: INK, lw: 2.2, rim: MOON, rimA: 0.5, dark: SKIN_D, darkA: 0.6, cx: 8, cy: 0, R: 22, band: 6, ang: -1.2 }); };
  // fingers
  for (let i = 0; i < 4; i++) {
    const oy = -9 + i * 6;
    const c = i === 0 ? curl * (1 - point) : curl;
    const a1 = (i - 1.5) * 0.14 * spread + c * 1.15, a2 = a1 + c * 1.35;
    const l1 = 15 - Math.abs(i - 1.2) * 1.6, l2 = 12 - Math.abs(i - 1.2) * 1.2;
    const x1 = 10 + Math.cos(a1) * l1, y1 = oy + Math.sin(a1) * l1;
    const x2 = x1 + Math.cos(a2) * l2, y2 = y1 + Math.sin(a2) * l2;
    fill(() => limb(ctx, 9, oy, x1, y1, 6, 5.2));
    fill(() => limb(ctx, x1, y1, x2, y2, 5.2, 3.4));
    ctx.fillStyle = '#2a3440'; ctx.beginPath(); ctx.arc(x2, y2, 1.6, 0, TAU); ctx.fill();
    ctx.fillStyle = rgba(SKIN_L, 0.7); ctx.beginPath(); ctx.arc(x1 - 1, y1 - 1.5, 1.6, 0, TAU); ctx.fill();
  }
  // palm (bony, tendons)
  fill(() => { ctx.beginPath(); ctx.moveTo(-8, -8); ctx.quadraticCurveTo(4, -13, 12, -10); ctx.lineTo(12, 10); ctx.quadraticCurveTo(2, 13, -8, 8); ctx.closePath(); });
  ctx.strokeStyle = rgba(SKIN_D, 0.9); ctx.lineWidth = 1.3;
  ctx.beginPath();
  for (let i = 0; i < 4; i++) { ctx.moveTo(-5, -4 + i * 2.6); ctx.lineTo(10, -9 + i * 6); }
  ctx.stroke();
  // thumb
  const ta = -0.9 + curl * 0.9;
  const tx1 = 2 + Math.cos(ta) * 11, ty1 = -9 + Math.sin(ta) * 11;
  const tx2 = tx1 + Math.cos(ta + curl * 0.8) * 9, ty2 = ty1 + Math.sin(ta + curl * 0.8) * 9;
  fill(() => limb(ctx, 0, -7, tx1, ty1, 7, 5.5));
  fill(() => limb(ctx, tx1, ty1, tx2, ty2, 5.5, 3.6));
  ctx.restore();
}

function sword(ctx, x, y, ang, glowAmt, t, q, frost) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(ang);
  // blade glow aura
  if (glowAmt > 0.05) {
    const g = ctx.createLinearGradient(0, -30, 0, 30);
    g.addColorStop(0, rgba(GLOW2, 0)); g.addColorStop(0.5, rgba(GLOW, 0.35 * glowAmt)); g.addColorStop(1, rgba(GLOW2, 0));
    ctx.fillStyle = g; ctx.fillRect(20, -30, 250, 60);
  }
  // blade
  ctx.beginPath();
  ctx.moveTo(22, -8.5); ctx.lineTo(205, -7); ctx.quadraticCurveTo(240, -5, 258, 0); ctx.quadraticCurveTo(240, 5, 205, 7); ctx.lineTo(22, 8.5); ctx.closePath();
  const bg = ctx.createLinearGradient(0, -8, 0, 8);
  bg.addColorStop(0, '#c9d3d8'); bg.addColorStop(0.3, '#7d878d'); bg.addColorStop(0.5, '#4c5459'); bg.addColorStop(0.7, '#7a8388'); bg.addColorStop(1, '#3d4448');
  ctx.fillStyle = bg; ctx.fill();
  ctx.save(); ctx.clip();
  // rust blotches
  for (let i = 0; i < 9; i++) {
    const px = 35 + RB[i] * 200, py = (RB[i + 20] - 0.5) * 12, r = 4 + RB[i + 40] * 9;
    const g = ctx.createRadialGradient(px, py, 0, px, py, r);
    g.addColorStop(0, 'rgba(140,72,30,0.75)'); g.addColorStop(0.6, 'rgba(110,58,28,0.4)'); g.addColorStop(1, 'rgba(110,58,28,0)');
    ctx.fillStyle = g; ctx.fillRect(px - r, py - r, r * 2, r * 2);
  }
  // fuller
  ctx.fillStyle = 'rgba(20,26,30,0.55)'; ctx.fillRect(26, -2.2, 170, 4.4);
  ctx.fillStyle = 'rgba(220,235,245,0.35)'; ctx.fillRect(26, 2.2, 170, 1);
  // runes along the fuller
  const rg = 0.25 + glowAmt * 0.75 + 0.1 * Math.sin(t * 2.3);
  ctx.strokeStyle = rgba(GLOW, clamp(rg)); ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let i = 0; i < 7; i++) {
    const rx = 40 + i * 22;
    ctx.moveTo(rx, -2); ctx.lineTo(rx, 2);
    if (i % 2) { ctx.moveTo(rx, -2); ctx.lineTo(rx + 4, 0); } else { ctx.moveTo(rx, 0); ctx.lineTo(rx + 4, 2); }
  }
  ctx.stroke();
  // nicks in the edge
  ctx.fillStyle = 'rgba(12,16,20,0.9)';
  for (const nx of [70, 128, 171]) { ctx.beginPath(); ctx.moveTo(nx - 3, -9); ctx.lineTo(nx, -5.5); ctx.lineTo(nx + 3, -9); ctx.fill(); }
  ctx.restore();
  ctx.beginPath();
  ctx.moveTo(22, -8.5); ctx.lineTo(205, -7); ctx.quadraticCurveTo(240, -5, 258, 0); ctx.quadraticCurveTo(240, 5, 205, 7); ctx.lineTo(22, 8.5); ctx.closePath();
  ctx.lineWidth = 2.2; ctx.strokeStyle = INK; ctx.stroke();
  // frost along the edge
  ctx.strokeStyle = rgba(FROST, 0.8); ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(40, -7.4); ctx.lineTo(200, -6.2); ctx.stroke();
  if (q > 0 && frost) { iceCluster(ctx, 120, -8, 10, 0, 7); iceCluster(ctx, 180, 7, 8, Math.PI, 8); }
  // crossguard
  ctx.beginPath();
  ctx.moveTo(14, -26); ctx.quadraticCurveTo(20, -27, 23, -24); ctx.lineTo(23, 24); ctx.quadraticCurveTo(20, 27, 14, 26); ctx.quadraticCurveTo(17, 0, 14, -26);
  paint(ctx, { fill: '#5d4d43', ink: INK, lw: 2, rim: '#d9e6ee', rimA: 0.5, dark: '#241a14', cx: 18, cy: 0, R: 26, band: 6, ang: -0.2 });
  ctx.fillStyle = 'rgba(150,80,35,0.6)'; ctx.beginPath(); ctx.arc(18, 10, 3, 0, TAU); ctx.arc(17, -14, 2, 0, TAU); ctx.fill();
  // grip, leather wrap
  ctx.beginPath(); ctx.rect(-18, -6, 32, 12);
  paint(ctx, { fill: '#3b2a22', ink: INK, lw: 2 });
  ctx.strokeStyle = 'rgba(120,90,70,0.8)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); for (let i = -16; i < 14; i += 5) { ctx.moveTo(i, -6); ctx.lineTo(i + 4, 6); } ctx.stroke();
  // lobed pommel
  ctx.beginPath();
  ctx.moveTo(-18, -14); ctx.quadraticCurveTo(-24, -15, -26, -9); ctx.quadraticCurveTo(-32, -6, -30, 0); ctx.quadraticCurveTo(-32, 6, -26, 9); ctx.quadraticCurveTo(-24, 15, -18, 14); ctx.closePath();
  paint(ctx, { fill: GOLD, ink: INK, lw: 2, rim: GOLD_L, rimA: 0.9, dark: GOLD_D, darkA: 0.8, cx: -24, cy: 0, R: 16, band: 6, ang: -0.6 });
  ctx.fillStyle = rgba(VERD, 0.7); ctx.beginPath(); ctx.arc(-25, 6, 3, 0, TAU); ctx.fill();
  glint(ctx, -24, -8, 5 + Math.sin(t * 1.7) * 2, '#fff', 0.8);
  ctx.restore();
}

function crown(ctx, t, dmg, glowK, q) {
  const tines = [[-38, 20], [-19, 27], [0, 36], [19, 27], [38, 20]];
  // band
  ctx.beginPath();
  ctx.moveTo(-48, -58); ctx.quadraticCurveTo(0, -48, 48, -58); ctx.lineTo(47, -42); ctx.quadraticCurveTo(0, -32, -47, -42); ctx.closePath();
  const gg = ctx.createLinearGradient(0, -60, 0, -34);
  gg.addColorStop(0, GOLD_L); gg.addColorStop(0.35, GOLD); gg.addColorStop(1, GOLD_D);
  // tines behind the band rim
  for (let i = 0; i < tines.length; i++) {
    const [x, h] = tines[i];
    const bend = i === 4 ? 0.35 + dmg * 0.3 : i === 1 ? -0.08 : 0;
    const by = -53 + Math.abs(x) * 0.12;
    ctx.save(); ctx.translate(x, by); ctx.rotate(bend);
    ctx.beginPath(); ctx.moveTo(-7, 2); ctx.lineTo(-2.5, -h + 4); ctx.lineTo(2.5, -h + 4); ctx.lineTo(7, 2); ctx.closePath();
    paint(ctx, { fill: GOLD, ink: INK, lw: 2, rim: GOLD_L, rimA: 0.9, dark: GOLD_D, darkA: 0.8, cx: 0, cy: -h / 2, R: 12, band: 5, ang: -0.3 });
    ctx.beginPath(); ctx.arc(0, -h + 2, 4.5, 0, TAU);
    paint(ctx, { fill: GOLD, ink: INK, lw: 1.8, rim: '#fff3c0', rimA: 0.9, dark: GOLD_D, cx: 0, cy: -h + 2, R: 5, band: 3, ang: -0.8 });
    if (q > 0 && (i === 0 || i === 3)) iceCluster(ctx, 1, -h + 6, 8, 0.2 * (i - 2), 11 + i);
    ctx.restore();
  }
  ctx.beginPath();
  ctx.moveTo(-48, -58); ctx.quadraticCurveTo(0, -48, 48, -58); ctx.lineTo(47, -42); ctx.quadraticCurveTo(0, -32, -47, -42); ctx.closePath();
  paint(ctx, { fill: gg, ink: INK, lw: 2.4, rim: '#fff0b0', rimA: 0.7, dark: '#2c1e08', darkA: 0.6, cx: 0, cy: -46, R: 50, band: 8, ang: -0.5 });
  // engraved knotwork band
  ctx.save();
  ctx.beginPath(); ctx.moveTo(-48, -58); ctx.quadraticCurveTo(0, -48, 48, -58); ctx.lineTo(47, -42); ctx.quadraticCurveTo(0, -32, -47, -42); ctx.closePath(); ctx.clip();
  ctx.strokeStyle = 'rgba(70,45,10,0.75)'; ctx.lineWidth = 1.3;
  ctx.beginPath();
  for (let x = -46; x < 46; x += 8) {
    const y = -50 + Math.abs(x) * 0.0021 * Math.abs(x) * 0.5 + (x * x) * 0.0018;
    ctx.moveTo(x, y - 4); ctx.bezierCurveTo(x + 3, y - 4, x + 5, y + 4, x + 8, y + 4);
    ctx.moveTo(x, y + 4); ctx.bezierCurveTo(x + 3, y + 4, x + 5, y - 4, x + 8, y - 4);
  }
  ctx.stroke();
  // verdigris & tarnish
  for (let i = 0; i < 6; i++) {
    const px = -44 + RB[50 + i] * 88, py = -44 - RB[60 + i] * 8, r = 3 + RB[70 + i] * 5;
    ctx.fillStyle = rgba(VERD, 0.55); ctx.beginPath(); ctx.arc(px, py, r, 0, TAU); ctx.fill();
  }
  ctx.restore();
  // gems
  const gem = (x, y, r, c) => {
    ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.85, 0, 0, TAU);
    const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 0, x, y, r);
    g.addColorStop(0, shade(c, 0.6)); g.addColorStop(0.5, c); g.addColorStop(1, shade(c, -0.6));
    ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = INK; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.arc(x - r * 0.35, y - r * 0.35, r * 0.25, 0, TAU); ctx.fill();
  };
  gem(0, -44, 7, '#8a1f33');
  gem(-27, -47, 4.5, '#2f6fa0');
  gem(27, -47, 4.5, '#2f6fa0');
  glint(ctx, -10 + Math.sin(t * 0.7) * 30, -55, 7, '#fffbe0', 0.5 + 0.4 * Math.sin(t * 2.1));
  // frost rime on the band
  ctx.strokeStyle = rgba(FROST, 0.85); ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(-44, -57); ctx.quadraticCurveTo(-24, -52, -8, -51); ctx.moveTo(14, -51); ctx.quadraticCurveTo(30, -53, 44, -57); ctx.stroke();
}

function eyeGlow(ctx, x, y, side, F, s, gk, q) {
  const open = clamp(1 - Math.max(s.blink, F.lid * 0.75) + (F.round > 0.5 ? 0.2 : 0), 0.05, 1.2);
  const rx = 8.5, ry = 5.5 * open + 0.8;
  const rot = F.browT * 0.45 * -side;
  // socket
  const sg = ctx.createRadialGradient(x, y + 1, 0, x, y + 1, 17);
  sg.addColorStop(0, 'rgba(6,12,20,0.95)'); sg.addColorStop(0.6, 'rgba(10,20,30,0.7)'); sg.addColorStop(1, 'rgba(10,20,30,0)');
  ctx.fillStyle = sg; ctx.beginPath(); ctx.ellipse(x, y + 1, 17, 13, rot, 0, TAU); ctx.fill();
  // glowing eye
  const lx = x + s.look.x * 2.5, ly = y + s.look.y * 1.5;
  glowEye(ctx, lx, ly, rx, ry, rot, GLOW, GLOW2, clamp(gk, 0, 1.3), q > 0 ? 24 + gk * 10 : 0.1);
  if (ry > 2) {
    ctx.fillStyle = rgba('#ffffff', clamp(gk));
    ctx.beginPath(); ctx.arc(lx + s.look.x * 3, ly + s.look.y * 1.5, 2.2, 0, TAU); ctx.fill();
  }
  // upper lid line
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  ctx.beginPath(); ctx.moveTo(-rx - 3, 0.5); ctx.quadraticCurveTo(0, -ry * 2 - 1, rx + 3, 0.5);
  ctx.lineWidth = 2.6; ctx.strokeStyle = INK; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-rx + 1, ry * 0.6 + 1.5); ctx.quadraticCurveTo(0, ry * 1.3 + 2, rx - 1, ry * 0.6 + 1.5);
  ctx.lineWidth = 1.2; ctx.strokeStyle = rgba(INK, 0.7); ctx.stroke();
  ctx.restore();
}

function head(ctx, s, F, A, dmg, gk, q) {
  const t = s.t;
  const jaw = F.open * 9;
  const sway = Math.sin(t * 0.9) * 6, lift = Math.sin(t * 0.6) * 3;
  // hair back
  ctx.beginPath();
  ctx.moveTo(-46, -40);
  ctx.bezierCurveTo(-70, -20, -72 + sway, 40, -82 + sway * 1.5, 105);
  for (let i = 0; i <= 8; i++) { const x = -82 + i * 20.5 + sway * (1.5 - i * 0.1); ctx.lineTo(x, 105 + (i % 2 ? -18 : 6) + Math.sin(t * 1.3 + i) * 5 - lift); }
  ctx.bezierCurveTo(72 + sway, 40, 70, -20, 46, -40);
  ctx.closePath();
  const hg = ctx.createLinearGradient(0, -40, 0, 110);
  hg.addColorStop(0, HAIR_D); hg.addColorStop(1, '#3d4950');
  paint(ctx, { fill: hg, ink: INK, lw: 2.2 });
  if (q > 0) {
    wavyStrands(ctx, -62, -20, -40, -30, 115, 6, 4, t * 0.9, rgba(HAIR, 0.5), 1.4, sway * 1.4);
    wavyStrands(ctx, 40, -30, 62, -20, 115, 6, 4, t * 0.9 + 2, rgba(HAIR, 0.5), 1.4, sway * 1.4);
  }
  // ears
  for (const sd of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(sd * 44, -16); ctx.quadraticCurveTo(sd * 62, -30, sd * 60, -2); ctx.quadraticCurveTo(sd * 56, 14, sd * 42, 14); ctx.closePath();
    paint(ctx, { fill: SKIN, ink: INK, lw: 2.2, dark: SKIN_D, darkA: 0.7, cx: sd * 50, cy: -2, R: 18, band: 7, ang: sd > 0 ? -0.6 : -2.4 });
    ctx.beginPath(); ctx.moveTo(sd * 47, -10); ctx.quadraticCurveTo(sd * 56, -16, sd * 54, 2); ctx.strokeStyle = rgba(INK, 0.6); ctx.lineWidth = 1.5; ctx.stroke();
  }
  // skull / face
  const pts = [[0, -64], [30, -58], [46, -36], [49, -8], [45, 14], [35, 32], [24, 50 + jaw * 0.6], [0, 62 + jaw], [-24, 50 + jaw * 0.6], [-35, 32], [-45, 14], [-49, -8], [-46, -36], [-30, -58]];
  blob(ctx, pts, 0.55);
  const fg = ctx.createRadialGradient(-14, -24, 4, 0, 0, 74);
  fg.addColorStop(0, SKIN_L); fg.addColorStop(0.5, SKIN); fg.addColorStop(1, SKIN_D);
  paint(ctx, { fill: fg, ink: INK, lw: 3, rim: MOON, rimA: 0.75, dark: '#1c2a38', darkA: 0.55, cx: 0, cy: 0, R: 62, band: 14, ang: -0.75 });
  ctx.save();
  blob(ctx, pts, 0.55); ctx.clip();
  // temple and cheek hollows
  for (const sd of [-1, 1]) {
    let g = ctx.createRadialGradient(sd * 30, 24, 0, sd * 30, 24, 20);
    g.addColorStop(0, 'rgba(25,40,55,0.55)'); g.addColorStop(1, 'rgba(25,40,55,0)');
    ctx.fillStyle = g; ctx.fillRect(sd * 30 - 20, 4, 40, 40);
    g = ctx.createRadialGradient(sd * 42, -24, 0, sd * 42, -24, 16);
    g.addColorStop(0, 'rgba(25,40,55,0.45)'); g.addColorStop(1, 'rgba(25,40,55,0)');
    ctx.fillStyle = g; ctx.fillRect(sd * 42 - 16, -40, 32, 32);
    // cheekbone highlight
    ctx.strokeStyle = rgba(SKIN_L, 0.75); ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(sd * 22, 8); ctx.quadraticCurveTo(sd * 34, 4, sd * 42, 10); ctx.stroke();
  }
  // brow ridge shadow
  const br = ctx.createLinearGradient(0, -26, 0, -4);
  br.addColorStop(0, 'rgba(20,32,45,0)'); br.addColorStop(0.6, 'rgba(20,32,45,0.35)'); br.addColorStop(1, 'rgba(20,32,45,0)');
  ctx.fillStyle = br; ctx.fillRect(-48, -26, 96, 22);
  // forehead wrinkles
  ctx.strokeStyle = rgba(SKIN_D, 0.8); ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let i = 0; i < 3; i++) { const y = -46 + i * 7 - F.browR * 3; ctx.moveTo(-20 + i * 3, y); ctx.quadraticCurveTo(0, y - 3 - F.browR * 2, 20 - i * 3, y); }
  ctx.stroke();
  // ice cracks with damage
  if (dmg > 0.05) {
    crack(ctx, 26, -44, 2.0, 48, 31, dmg * 1.4, '#effcff', 1.6, GLOW);
    crack(ctx, -30, 20, -0.6, 34, 32, dmg * 1.4 - 0.4, '#effcff', 1.4, GLOW);
  }
  ctx.restore();
  // eyes
  eyeGlow(ctx, -18, -6, -1, F, s, gk, q);
  eyeGlow(ctx, 18, -6, 1, F, s, gk, q);
  // brows: thin, frosted
  brow(ctx, -19, -21, 26, F.browR, F.browT, -1, '#d3e2ea', 4.2);
  brow(ctx, 19, -21, 26, F.browR, F.browT, 1, '#d3e2ea', 4.2);
  // nose: long and hooked
  ctx.beginPath();
  ctx.moveTo(-3, -12); ctx.quadraticCurveTo(-5, 4, -7, 14); ctx.quadraticCurveTo(-8, 22, -2, 22);
  ctx.quadraticCurveTo(2, 25, 6, 21); ctx.quadraticCurveTo(9, 18, 5, 14); ctx.quadraticCurveTo(3, 0, 3, -12);
  paint(ctx, { fill: SKIN, ink: null, rim: MOON, rimA: 0.6, dark: SKIN_D, darkA: 0.8, cx: 0, cy: 6, R: 16, band: 5, ang: -0.6 });
  ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-7, 14); ctx.quadraticCurveTo(-8, 22, -2, 22); ctx.quadraticCurveTo(2, 25, 6, 21); ctx.stroke();
  ctx.fillStyle = '#16222c'; ctx.beginPath(); ctx.ellipse(-3, 20, 2.4, 1.4, 0.3, 0, TAU); ctx.ellipse(4, 20, 2.4, 1.4, -0.3, 0, TAU); ctx.fill();
  // nasolabial folds
  ctx.strokeStyle = rgba(INK, 0.55); ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-10, 18); ctx.quadraticCurveTo(-18 - F.curve * 3, 28, -17 - F.curve * 2, 40 + jaw * 0.3);
  ctx.moveTo(10, 18); ctx.quadraticCurveTo(18 + F.curve * 3, 28, 17 + F.curve * 2, 40 + jaw * 0.3);
  ctx.stroke();
  // mouth
  mouthP(ctx, 0, 36 + jaw * 0.3, 27, { curve: F.curve, open: F.open + s.talk * 0.45, asym: F.asym, teeth: F.teeth, round: F.round, lowTeeth: 1 },
    { ink: INK, inside: '#0c161e', tongue: '#3b5260', tooth: '#d8d1ae', toothLine: 'rgba(60,70,60,0.7)', lw: 2.2 });
  // beard: wispy, frost-tipped
  const bs = Math.sin(t * 1.1) * 5;
  ctx.beginPath();
  ctx.moveTo(-36, 26); ctx.quadraticCurveTo(-26, 46 + jaw, -12, 50 + jaw); ctx.quadraticCurveTo(0, 46 + jaw, 12, 50 + jaw); ctx.quadraticCurveTo(26, 46 + jaw, 36, 26);
  ctx.quadraticCurveTo(40, 80, 22 + bs * 0.5, 118 + jaw); ctx.lineTo(10 + bs, 135 + jaw); ctx.lineTo(3 + bs, 122 + jaw); ctx.lineTo(-2 + bs * 1.2, 150 + jaw);
  ctx.lineTo(-8 + bs, 128 + jaw); ctx.lineTo(-16 + bs, 140 + jaw); ctx.lineTo(-22 + bs * 0.6, 112 + jaw); ctx.quadraticCurveTo(-40, 80, -36, 26); ctx.closePath();
  const bg = ctx.createLinearGradient(0, 30, 0, 150);
  bg.addColorStop(0, '#9aa8b0'); bg.addColorStop(0.6, '#c8d4d9'); bg.addColorStop(1, '#eef8fc');
  paint(ctx, { fill: bg, ink: INK, lw: 2.4, rim: '#ffffff', rimA: 0.5, dark: '#3d4a52', darkA: 0.6, cx: 0, cy: 80, R: 60, band: 10, ang: -0.8 });
  if (q > 0) {
    strands(ctx, -10 + bs * 0.2, 54 + jaw, 50, 85, 12, 1.57, bs, rgba('#5c6a72', 0.7), 1.3, 41);
    strands(ctx, -6, 56 + jaw, 40, 80, 8, 1.6, bs * 1.2, rgba('#ffffff', 0.55), 1.1, 42);
  }
  // drooping moustache
  for (const sd of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(sd * 2, 26); ctx.quadraticCurveTo(sd * 16, 26, sd * 20, 38 + jaw * 0.3);
    ctx.quadraticCurveTo(sd * 24 + bs * 0.4, 56 + jaw * 0.6, sd * 22 + bs * 0.5, 72 + jaw * 0.6);
    ctx.quadraticCurveTo(sd * 18, 52, sd * 14, 40); ctx.quadraticCurveTo(sd * 8, 32, sd * 2, 31); ctx.closePath();
    paint(ctx, { fill: '#b9c6cc', ink: INK, lw: 1.8 });
  }
  // frost crystals on brows / beard
  if (q > 1) {
    iceCluster(ctx, -32, -26, 7, -0.5, 51);
    iceCluster(ctx, 2 + bs, 146 + jaw, 7, Math.PI, 52);
    iceCluster(ctx, 24, 112 + jaw, 6, Math.PI - 0.4, 53);
  }
  // front hair locks over the shoulders
  for (const sd of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(sd * 40, -48); ctx.quadraticCurveTo(sd * 58, -20, sd * 54 + sway, 40);
    ctx.quadraticCurveTo(sd * 60 + sway * 1.3, 80, sd * 66 + sway * 1.6, 110 - lift);
    ctx.lineTo(sd * 58 + sway * 1.4, 92); ctx.quadraticCurveTo(sd * 48 + sway, 40, sd * 46, -4); ctx.quadraticCurveTo(sd * 44, -28, sd * 34, -46); ctx.closePath();
    paint(ctx, { fill: HAIR, ink: INK, lw: 2, rim: '#ffffff', rimA: 0.6, dark: HAIR_D, darkA: 0.8, cx: sd * 52, cy: 30, R: 30, band: 8, ang: -0.7 });
    if (q > 0) wavyStrands(ctx, sd * 43, -20, sd * 50, -16, 105, 3, 2.5, t + sd, rgba(HAIR_D, 0.8), 1.1, sway * 1.2);
  }
  // crown (falls off when defeated)
  if (A.defeat > 0.35) return;
  ctx.save();
  ctx.translate(0, -50); ctx.rotate(-0.07 - dmg * 0.14 + A.hit * 0.1); ctx.translate(0, 50 - dmg * 4);
  crown(ctx, t, dmg, gk, q);
  ctx.restore();
}

function arm(ctx, sx, sy, hx, hy, side, t, hand, ring, q) {
  const [ex, ey] = elbow(sx, sy, hx, hy, 84, 86, side);
  const fa = Math.atan2(hy - ey, hx - ex);
  const cx = lerp(ex, hx, 0.66), cy = lerp(ey, hy, 0.66);
  // bony wrist
  limb(ctx, lerp(ex, hx, 0.4), lerp(ey, hy, 0.4), hx, hy, 14, 11);
  paint(ctx, { fill: SKIN, ink: INK, lw: 2, dark: SKIN_D, darkA: 0.7, cx: (ex + hx) / 2, cy: (ey + hy) / 2, R: 30, band: 6, ang: -0.9 });
  // gold arm ring on the bare forearm
  if (ring) {
    const rx = lerp(ex, hx, 0.8), ry = lerp(ey, hy, 0.8);
    ctx.save(); ctx.translate(rx, ry); ctx.rotate(fa);
    ctx.beginPath(); ctx.ellipse(0, 0, 7, 12, 0, 0, TAU);
    paint(ctx, { fill: GOLD, ink: INK, lw: 2, rim: GOLD_L, rimA: 1, dark: GOLD_D, darkA: 0.8, cx: 0, cy: 0, R: 12, band: 6, ang: -1.4 });
    ctx.strokeStyle = 'rgba(80,50,10,0.8)'; ctx.lineWidth = 1.3;
    ctx.beginPath(); for (let i = -10; i <= 10; i += 3.4) { ctx.moveTo(-6, i - 1.8); ctx.lineTo(6, i + 1.8); } ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 12, 3.5, 0, TAU); paint(ctx, { fill: GOLD, ink: INK, lw: 1.4, rim: GOLD_L, rimA: 1, cx: 0, cy: 12, R: 4, band: 2 });
    ctx.restore();
    glint(ctx, rx - 3, ry - 7, 7 + Math.sin(t * 2.5) * 2.5, '#fff8d0', 0.9);
  }
  // hanging drape of the wide sleeve (gravity: always down)
  const hang = 46 + Math.sin(t * 1.4 + side) * 4;
  const sway = Math.sin(t * 1.1 + side * 2) * 5;
  ctx.beginPath();
  ctx.moveTo(ex + side * 10, ey);
  ctx.lineTo(cx + side * 12, cy);
  const ax = cx + side * 16, ay = cy + 10, bx2 = ex + side * 14, by2 = ey + 8;
  for (let i = 0; i <= 5; i++) {
    const f = i / 5;
    const x = lerp(ax, bx2, f) + sway * (1 - f * 0.5), y = lerp(ay, by2, f) + hang * (0.45 + 0.55 * Math.sin(f * Math.PI * 0.9 + 0.3)) - (i % 2 ? 0 : 12 + RH[50 + i] * 10);
    ctx.lineTo(x, y);
  }
  ctx.closePath();
  const dg = ctx.createLinearGradient(0, Math.min(ey, cy), 0, Math.max(ey, cy) + hang);
  dg.addColorStop(0, ROBE); dg.addColorStop(1, ROBE_D);
  paint(ctx, { fill: dg, ink: INK, lw: 2.4, dark: '#03080c', darkA: 0.5, rim: ROBE_L, rimA: 0.6, cx: (ex + cx) / 2, cy: (ey + cy) / 2 + hang / 2, R: 50, band: 12, ang: -0.8 });
  ctx.strokeStyle = 'rgba(4,10,14,0.5)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(lerp(ex, cx, 0.3), lerp(ey, cy, 0.3) + 8); ctx.quadraticCurveTo(lerp(ex, cx, 0.4) + sway, lerp(ey, cy, 0.4) + hang * 0.6, lerp(ex, cx, 0.45) + sway, lerp(ey, cy, 0.45) + hang * 0.9); ctx.stroke();
  // sleeve tube: upper arm and flaring forearm
  limb(ctx, sx, sy, ex, ey, 42, 34, side * 3);
  paint(ctx, { fill: ROBE, ink: INK, lw: 2.6, rim: ROBE_L, rimA: 0.9, dark: ROBE_D, darkA: 0.8, cx: (sx + ex) / 2, cy: (sy + ey) / 2, R: 34, band: 12, ang: -0.8 });
  const nx = -Math.sin(fa), ny = Math.cos(fa);
  ctx.beginPath();
  ctx.moveTo(ex + nx * 17, ey + ny * 17);
  ctx.quadraticCurveTo(lerp(ex, cx, 0.6) + nx * 20, lerp(ey, cy, 0.6) + ny * 20, cx + nx * 31, cy + ny * 31);
  ctx.quadraticCurveTo(cx + Math.cos(fa) * 7, cy + Math.sin(fa) * 7, cx - nx * 31, cy - ny * 31);
  ctx.quadraticCurveTo(lerp(ex, cx, 0.6) - nx * 20, lerp(ey, cy, 0.6) - ny * 20, ex - nx * 17, ey - ny * 17);
  ctx.arc(ex, ey, 17, fa - Math.PI / 2, fa + Math.PI / 2, true);
  ctx.closePath();
  paint(ctx, { fill: ROBE, ink: INK, lw: 2.6, rim: ROBE_L, rimA: 0.9, dark: ROBE_D, darkA: 0.8, cx: (ex + cx) / 2, cy: (ey + cy) / 2, R: 34, band: 12, ang: -0.8 });
  // elbow crease
  ctx.strokeStyle = 'rgba(4,10,14,0.6)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(ex - nx * 8, ey - ny * 8); ctx.quadraticCurveTo(ex + Math.cos(fa) * 8, ey + Math.sin(fa) * 8, ex + nx * 10, ey + ny * 10); ctx.stroke();
  // cuff trim
  weaveBand(ctx, [[cx + nx * 29, cy + ny * 29], [cx + Math.cos(fa) * 6, cy + Math.sin(fa) * 6], [cx - nx * 29, cy - ny * 29]], 7, '#7a5f2a', '#d3b25e', INK);
  // a few thin icicles under the cuff
  if (q > 0) {
    ctx.fillStyle = rgba(FROST, 0.85); ctx.strokeStyle = rgba('#14324a', 0.6); ctx.lineWidth = 0.8;
    const lowX = cx + nx * 24 * (ny > 0 ? 1 : -1), lowY = cy + Math.abs(ny) * 24;
    for (let i = 0; i < 3; i++) {
      const x = lowX - Math.cos(fa) * (4 + i * 7), y = lowY - Math.sin(fa) * (4 + i * 7);
      ctx.beginPath(); ctx.moveTo(x - 2, y); ctx.lineTo(x + 2, y); ctx.lineTo(x, y + 7 + (i % 2) * 5); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  }
  hand(fa);
}

// ------------------------------------------------------------------ main

function draw(ctx, s) {
  const t = s.t, q = s.quality, A = actions(s), dmg = 1 - clamp(s.hp);
  const F = faceBlend(s, FACE, 5);
  const LH = moodTable(s, LHAND);
  const SW = moodTable(s, { idle: SWORD.idle, think: SWORD.idle, happy: SWORD.idle, sad: SWORD.idle, taunt: SWORD.idle, lose: SWORD.idle, win: SWORD.win, angry: SWORD.angry, surprised: SWORD.surprised });
  const flick = dmg > 0.6 ? 0.75 + 0.25 * Math.sin(t * 23) * Math.sin(t * 7.3) : 1;
  let gk = F.glow * (0.55 + 0.45 * (1 - dmg)) * flick + A.cheer * 0.3 + A.windup * 0.3;
  gk *= 1 - A.defeat * 0.85;
  const cold = 1 - A.defeat * 0.6;

  ctx.save();
  // -------- ground: frost ring, contact shadow, barrow glow
  const enterK = A.enter;
  glow(ctx, 0, -6, 210, GLOW2, 0.16 * cold + enterK * 0.3);
  contactShadow(ctx, 0, 0, 150, 22, 0.55);
  ctx.save();
  ctx.beginPath(); ctx.ellipse(0, -2, 170 + A.cheer * 30, 20, 0, 0, TAU);
  ctx.strokeStyle = rgba(FROST, 0.25 + A.cheer * 0.3); ctx.lineWidth = 2; ctx.stroke();
  ctx.restore();
  if (q > 0) for (let i = 0; i < 5; i++) iceCluster(ctx, -150 + i * 72 + (i % 2) * 12, 2, 12 + (i % 3) * 5, (i - 2) * 0.25, 70 + i);
  // ground cracks when he climbs out of the barrow
  if (enterK > 0.01) {
    for (let i = 0; i < 4; i++) crack(ctx, (i - 1.5) * 50, -2, (i - 1.5) * 0.4 + (i < 2 ? Math.PI : 0), 80, 80 + i, enterK * 2, '#e8fbff', 2, GLOW);
  }
  // -------- back mist
  if (q > 0) mist(ctx, RM, t, 0, -150, 460, 220, q > 1 ? 7 : 4, '#9cc8e0', 0.18 * cold);

  // -------- body transform
  const sink = A.defeat * 230 + enterK * 640;
  const floatY = Math.sin(t * 1.1) * 4 * (1 - A.defeat);
  const lean = -A.hit * 0.07 + A.defeat * 0.12;
  ctx.save();
  ctx.beginPath(); ctx.rect(-600, -1200, 1200, 1203); ctx.clip(); // under the ground stays hidden (rising from / sinking into the mound)
  ctx.translate(A.shake * 9, sink + floatY);
  const atk = s.action === 'attack';
  const at = A.t;
  const p1 = atk ? easeInOut(seg(at, 0, 0.38)) : 0, p2 = atk ? easeOut(seg(at, 0.38, 0.5)) : 0, p3 = atk ? smooth(seg(at, 0.72, 1)) : 0;
  const bodyLean = lean - p1 * 0.05 + p2 * 0.09 - p3 * 0.04 + Math.sin(t * 0.7) * 0.01;
  ctx.rotate(bodyLean);
  const by = -s.breath * 2.5 + F.sag * 8;

  // -------- cloak (back layer)
  const fl = Math.sin(t * 0.8) * 6, ripple = (i) => Math.sin(t * 1.5 + i * 0.9) * 4 + Math.sin(t * 2.3 + i * 1.7) * 2;
  const tearD = 12 + dmg * 26;
  ctx.beginPath();
  ctx.moveTo(-92, -432 + by);
  ctx.bezierCurveTo(-130, -380, -150 + fl, -260, -162 + fl * 1.3, -110);
  ctx.lineTo(-170 + fl * 1.5, -8);
  for (let i = 0; i <= 14; i++) {
    const x = -170 + i * (340 / 14) + fl * (1.5 - i * 0.1);
    ctx.lineTo(x, -8 + ripple(i) - (i % 2 ? RH[i] * tearD : -4));
  }
  ctx.bezierCurveTo(150 + fl, -260, 130, -380, 92, -432 + by);
  ctx.quadraticCurveTo(0, -452 + by, -92, -432 + by);
  ctx.closePath();
  const cg = ctx.createLinearGradient(-170, 0, 170, 0);
  cg.addColorStop(0, CLOAK_D); cg.addColorStop(0.3, CLOAK); cg.addColorStop(0.75, CLOAK_L); cg.addColorStop(1, CLOAK_D);
  paint(ctx, { fill: cg, ink: INK, lw: 3, rim: MOON, rimA: 0.35, dark: '#000000', darkA: 0.4, cx: 0, cy: -220, R: 220, band: 20, ang: -0.6 });
  // cloak folds
  ctx.strokeStyle = 'rgba(8,6,16,0.55)'; ctx.lineWidth = 3;
  ctx.beginPath();
  for (const x of [-140, -118, 118, 140]) { ctx.moveTo(x * 0.7, -400); ctx.quadraticCurveTo(x + fl, -220, x * 1.08 + fl * 1.4, -20); }
  ctx.stroke();

  // -------- hair back is drawn with the head; robe body
  const sh = { l: [-86, -420 + by], r: [86, -420 + by] };
  const hemP = [];
  for (let i = 0; i <= 12; i++) {
    const x = -112 + i * (224 / 12);
    hemP.push([x + Math.sin(t * 1.2 + i) * 2.5, -4 - (i % 2 ? 6 + RH[20 + i] * (10 + dmg * 22) : 0) + Math.sin(t * 1.7 + i * 1.3) * 2]);
  }
  const robePath = () => {
    ctx.beginPath();
    ctx.moveTo(sh.l[0], sh.l[1]);
    ctx.quadraticCurveTo(-70, -380 + by, -52, -300);
    ctx.lineTo(-48, -268);
    ctx.quadraticCurveTo(-70, -190, -92, -90);
    ctx.lineTo(hemP[0][0], hemP[0][1]);
    for (const p of hemP) ctx.lineTo(p[0], p[1]);
    ctx.lineTo(92, -90);
    ctx.quadraticCurveTo(70, -190, 48, -268);
    ctx.lineTo(52, -300);
    ctx.quadraticCurveTo(70, -380 + by, sh.r[0], sh.r[1]);
    ctx.quadraticCurveTo(40, -446 + by, 0, -436 + by);
    ctx.quadraticCurveTo(-40, -446 + by, sh.l[0], sh.l[1]);
    ctx.closePath();
  };
  robePath();
  const rg = ctx.createLinearGradient(-110, 0, 110, 0);
  rg.addColorStop(0, ROBE_D); rg.addColorStop(0.3, ROBE); rg.addColorStop(0.6, ROBE_L); rg.addColorStop(1, ROBE_D);
  paint(ctx, { fill: rg, ink: INK, lw: 3.2, rim: MOON, rimA: 0.55, dark: '#050a10', darkA: 0.55, cx: 0, cy: -220, R: 230, band: 22, ang: -0.7 });
  ctx.save();
  robePath(); ctx.clip();
  // vertical darkening toward the hem & rot stains
  const vg = ctx.createLinearGradient(0, -300, 0, 0);
  vg.addColorStop(0, 'rgba(5,10,15,0)'); vg.addColorStop(1, 'rgba(5,10,15,0.55)');
  ctx.fillStyle = vg; ctx.fillRect(-120, -300, 240, 300);
  for (let i = 0; i < 5; i++) {
    const px = -90 + RB[i + 5] * 180, py = -200 + RB[i + 15] * 190, r = 14 + RB[i + 25] * 20;
    const g = ctx.createRadialGradient(px, py, 0, px, py, r);
    g.addColorStop(0, 'rgba(40,58,40,0.35)'); g.addColorStop(1, 'rgba(40,58,40,0)');
    ctx.fillStyle = g; ctx.fillRect(px - r, py - r, r * 2, r * 2);
  }
  // folds
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const x0 = -40 + i * 16 + (i > 2 ? 12 : -12), x1 = x0 * 2.1 + Math.sin(t * 1.2 + i) * 3;
    ctx.strokeStyle = 'rgba(5,12,18,0.5)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x0, -250); ctx.quadraticCurveTo(x0 * 1.5, -130, x1, -8); ctx.stroke();
    ctx.strokeStyle = rgba(ROBE_L, 0.35); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x0 + 5, -240); ctx.quadraticCurveTo(x0 * 1.5 + 6, -130, x1 + 7, -12); ctx.stroke();
  }
  // tears (with damage): dark slits with frayed lighter edges
  const tears = Math.floor(dmg * 6 + 0.2);
  for (let i = 0; i < tears; i++) {
    const px = -80 + RB[30 + i] * 160, py = -230 + RB[36 + i] * 190, l = 20 + RB[42 + i] * 25;
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + 6, py + l * 0.4); ctx.lineTo(px + 1, py + l * 0.6); ctx.lineTo(px + 5, py + l); ctx.lineTo(px - 3, py + l * 0.5); ctx.closePath();
    ctx.fillStyle = '#04070b'; ctx.fill(); ctx.strokeStyle = rgba(ROBE_L, 0.7); ctx.lineWidth = 1.2; ctx.stroke();
  }
  ctx.restore();

  // -------- mail byrnie in the front opening
  const mailPath = () => {
    ctx.beginPath();
    ctx.moveTo(-30, -430 + by); ctx.lineTo(30, -430 + by);
    ctx.quadraticCurveTo(36, -340, 40, -260); ctx.lineTo(48, -150);
    for (let i = 0; i <= 8; i++) ctx.lineTo(48 - i * 12, -150 + (i % 2 ? 10 : 0) + RH[40 + i] * 6);
    ctx.lineTo(-40, -260); ctx.quadraticCurveTo(-36, -340, -30, -430 + by);
    ctx.closePath();
  };
  mailPath();
  const mg = ctx.createLinearGradient(-48, 0, 48, 0);
  mg.addColorStop(0, MAIL_D); mg.addColorStop(0.45, MAIL); mg.addColorStop(0.7, '#7a868e'); mg.addColorStop(1, MAIL_D);
  paint(ctx, { fill: mg, ink: INK, lw: 2.6 });
  ctx.save(); mailPath(); ctx.clip();
  mailRings(ctx, -60, -440 + by, 120, 300, q > 1 ? 5.2 : 7, 'rgba(18,22,26,0.8)', q > 0 ? 'rgba(190,205,215,0.55)' : null, t * 0.2);
  for (let i = 0; i < 6; i++) {
    const px = -36 + RB[i + 2] * 72, py = -400 + RB[i + 12] * 240, r = 10 + RB[i + 22] * 14;
    const g = ctx.createRadialGradient(px, py, 0, px, py, r);
    const c = i % 2 ? '#5f9f8c' : '#8a4a22';
    g.addColorStop(0, rgba(c, 0.6)); g.addColorStop(1, rgba(c, 0));
    ctx.fillStyle = g; ctx.fillRect(px - r, py - r, r * 2, r * 2);
  }
  const sheen = ctx.createLinearGradient(-48, -440, 48, -150);
  sheen.addColorStop(0, 'rgba(200,225,240,0)'); sheen.addColorStop(0.45, 'rgba(200,225,240,0.22)'); sheen.addColorStop(0.55, 'rgba(200,225,240,0)');
  ctx.fillStyle = sheen; ctx.fillRect(-50, -440, 100, 300);
  const msh = ctx.createLinearGradient(0, -440, 0, -140);
  msh.addColorStop(0, 'rgba(0,0,0,0.45)'); msh.addColorStop(0.2, 'rgba(0,0,0,0)'); msh.addColorStop(1, 'rgba(0,0,0,0.3)');
  ctx.fillStyle = msh; ctx.fillRect(-50, -440, 100, 300);
  ctx.restore();
  // embroidered knotwork band at knee height (faded gold)
  ctx.save(); robePath(); ctx.clip();
  ctx.strokeStyle = rgba('#b99a4e', 0.45); ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = -100; x < 100; x += 14) {
    ctx.moveTo(x, -70); ctx.bezierCurveTo(x + 5, -70, x + 9, -58, x + 14, -58);
    ctx.moveTo(x, -58); ctx.bezierCurveTo(x + 5, -58, x + 9, -70, x + 14, -70);
  }
  ctx.stroke();
  ctx.strokeStyle = rgba('#b99a4e', 0.35); ctx.beginPath(); ctx.moveTo(-110, -76); ctx.lineTo(110, -76); ctx.moveTo(-110, -52); ctx.lineTo(110, -52); ctx.stroke();
  ctx.restore();
  // gold tablet-weave trims along the robe opening
  weaveBand(ctx, [[-30, -432 + by], [-36, -340], [-40, -260], [-56, -150], [-70, -8]], 9, '#6c5426', '#cfae5a', INK, 0);
  weaveBand(ctx, [[30, -432 + by], [36, -340], [40, -260], [56, -150], [70, -8]], 9, '#6c5426', '#cfae5a', INK, 4);
  weaveBand(ctx, hemP.map((p) => [p[0], p[1] - 8]).filter((p, i) => i % 2 === 0), 8, '#5c4720', '#b99a4e', INK, 2);
  // belt
  ctx.beginPath(); ctx.moveTo(-50, -280); ctx.quadraticCurveTo(0, -270, 50, -280); ctx.lineTo(50, -264); ctx.quadraticCurveTo(0, -254, -50, -264); ctx.closePath();
  paint(ctx, { fill: '#2c211b', ink: INK, lw: 2.4, rim: '#8a7060', rimA: 0.5, cx: 0, cy: -270, R: 50, band: 6, ang: -1.2 });
  for (let i = -40; i <= 40; i += 13) { ctx.beginPath(); ctx.arc(i, -270 + (i * i) * 0.0015, 2.6, 0, TAU); paint(ctx, { fill: GOLD, ink: INK, lw: 1 }); }
  // strap end swinging from the buckle
  const sw = Math.sin(t * 1.3) * 0.08 + A.hit * 0.3;
  ctx.save(); ctx.translate(8, -262); ctx.rotate(sw);
  ctx.beginPath(); ctx.rect(-4, 0, 8, 38); paint(ctx, { fill: '#2c211b', ink: INK, lw: 2 });
  ctx.beginPath(); ctx.moveTo(-5, 32); ctx.lineTo(5, 32); ctx.lineTo(4, 50); ctx.quadraticCurveTo(0, 56, -4, 50); ctx.closePath();
  paint(ctx, { fill: GOLD, ink: INK, lw: 1.8, rim: GOLD_L, rimA: 0.9, dark: GOLD_D, cx: 0, cy: 42, R: 10, band: 4, ang: -1 });
  ctx.restore();
  ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-4, -282, 22, 22, 5) : ctx.rect(-4, -282, 22, 22);
  paint(ctx, { fill: GOLD, ink: INK, lw: 2, rim: GOLD_L, rimA: 1, dark: GOLD_D, darkA: 0.8, cx: 7, cy: -271, R: 14, band: 5, ang: -0.8 });
  ctx.beginPath(); ctx.ellipse(7, -271, 5, 6, 0, 0, TAU); ctx.fillStyle = '#2c211b'; ctx.fill();
  // neck: tendons
  ctx.beginPath(); ctx.moveTo(-15, -436 + by); ctx.lineTo(-13, -462 + by); ctx.lineTo(13, -462 + by); ctx.lineTo(15, -436 + by); ctx.closePath();
  paint(ctx, { fill: SKIN, ink: INK, lw: 2.2, dark: SKIN_D, darkA: 0.9, cx: 0, cy: -450, R: 20, band: 8, ang: -0.4 });
  ctx.strokeStyle = rgba(SKIN_D, 0.9); ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(-8, -438 + by); ctx.lineTo(-4, -460 + by); ctx.moveTo(8, -438 + by); ctx.lineTo(4, -460 + by); ctx.stroke();
  // shoulder brooches + chain
  const chainSag = 30 + Math.sin(t * 1.3) * 2 + A.hit * 6;
  ctx.beginPath(); ctx.moveTo(-58, -416 + by); ctx.quadraticCurveTo(0, -416 + by + chainSag * 2, 58, -416 + by);
  ctx.setLineDash([5, 3]); ctx.lineWidth = 3.5; ctx.strokeStyle = GOLD_D; ctx.stroke();
  ctx.lineWidth = 2; ctx.strokeStyle = GOLD; ctx.stroke(); ctx.setLineDash([]);
  for (const sd of [-1, 1]) {
    const bx = sd * 60, byy = -418 + by;
    ctx.beginPath(); ctx.arc(bx, byy, 15, 0, TAU);
    paint(ctx, { fill: GOLD, ink: INK, lw: 2.4, rim: GOLD_L, rimA: 1, dark: GOLD_D, darkA: 0.9, cx: bx, cy: byy, R: 15, band: 6, ang: -0.8 });
    ctx.strokeStyle = 'rgba(80,50,10,0.85)'; ctx.lineWidth = 1.3;
    ctx.beginPath();
    for (let k = 0; k < 3; k++) { const a = k * TAU / 3 + 0.3; ctx.moveTo(bx, byy); ctx.quadraticCurveTo(bx + Math.cos(a + 0.6) * 12, byy + Math.sin(a + 0.6) * 12, bx + Math.cos(a) * 11, byy + Math.sin(a) * 11); }
    ctx.stroke();
    ctx.beginPath(); ctx.arc(bx, byy, 4.5, 0, TAU); paint(ctx, { fill: '#2f6fa0', ink: INK, lw: 1.4 });
    ctx.fillStyle = rgba(VERD, 0.6); ctx.beginPath(); ctx.arc(bx + 8, byy + 6, 3.5, 0, TAU); ctx.fill();
    glint(ctx, bx - 5, byy - 6, 5, '#fff8d0', 0.6 + 0.4 * Math.sin(t * 1.9 + sd));
    // frost rime on the shoulders
    if (q > 0) iceCluster(ctx, sd * 84, -424 + by, 14, sd * 0.5, 90 + sd);
  }

  // -------- sword arm (viewer's left)
  let shx = SW.sx, shy = SW.sy, sa = SW.sa;
  if (atk) {
    const raised = [-46, -560, -Math.PI / 2 - 0.7], strike = [40, -335, 0.5];
    shx = lerp(lerp(lerp(shx, raised[0], p1), strike[0], p2), SW.sx, p3);
    shy = lerp(lerp(lerp(shy, raised[1], p1), strike[1], p2), SW.sy, p3);
    sa = lerp(lerp(lerp(sa, raised[2], p1), strike[2], p2), SW.sa, p3);
  }
  if (A.cheer > 0) { shx = lerp(shx, -96, A.cheer); shy = lerp(shy, -585, A.cheer); sa = lerp(sa, -Math.PI / 2 + 0.18, A.cheer); }
  if (A.hit > 0) { shx -= A.hit * 12; shy -= A.hit * 25; sa -= A.hit * 0.2; }
  if (A.defeat > 0) { sa = lerp(sa, Math.PI / 2 + 0.5, A.defeat); shx = lerp(shx, -100, A.defeat); }
  shy += F.sag * 6;
  const bladeGlow = clamp(0.15 + A.windup * 1 + A.strike * 0.8 + A.cheer * 0.6 + moodAmt(s, 'angry') * 0.3) * (1 - A.defeat);
  // strike trail
  if (atk && p2 > 0 && p3 < 1) {
    ctx.save();
    ctx.beginPath();
    const tr = 1 - p3;
    ctx.moveTo(-46 + Math.cos(-Math.PI / 2 - 0.7) * 230, -560 + Math.sin(-Math.PI / 2 - 0.7) * 230); ctx.quadraticCurveTo(200, -720, 40 + Math.cos(0.5) * 250, -335 + Math.sin(0.5) * 250);
    ctx.lineWidth = 26 * tr; ctx.strokeStyle = rgba(GLOW, 0.25 * tr); ctx.stroke();
    ctx.lineWidth = 8 * tr; ctx.strokeStyle = rgba('#ffffff', 0.5 * tr); ctx.stroke();
    ctx.restore();
  }
  // sword behind the hand
  const swordFirst = () => sword(ctx, shx, shy, sa, bladeGlow, t, q, true);
  arm(ctx, -80, -410 + by, shx, shy, -1, t, (fa) => {
    swordFirst();
    bonyHand(ctx, shx, shy, sa - Math.PI / 2, 1, 0, 0, 1.45);
    void fa;
  }, false, q);

  // -------- head
  const nod = F.nod + A.defeat * 0.25 - A.hit * 0.1 - A.cheer * 0.12 + p2 * 0.06;
  ctx.save();
  ctx.translate(0, -456 + by);
  ctx.rotate(F.tilt + s.look.x * 0.06 + Math.sin(t * 0.5) * 0.02);
  ctx.translate(s.look.x * 3, -56 + nod * 40 + s.look.y * 3);
  ctx.scale(1.22, 1.22);
  head(ctx, s, F, A, dmg, gk, q);
  ctx.restore();

  // -------- free arm (viewer's right) with the burial-gold arm ring
  let lx = LH.lx, ly = LH.ly + F.sag * 10, curl = LH.curl, point = LH.point, spread = LH.spread, la = LH.la;
  if (A.place > 0) { lx = lerp(lx, 182, A.place); ly = lerp(ly, -340, A.place); curl = lerp(curl, 0.9, A.place); point = lerp(point, 1, A.place); la = lerp(la, 0.5, A.place); }
  if (A.hit > 0) { lx = lerp(lx, 120, A.hit); ly = lerp(ly, -460, A.hit); curl = lerp(curl, 0, A.hit); spread = lerp(spread, 1, A.hit); la = lerp(la, -1.3, A.hit); }
  if (atk) { const k = Math.max(p1 * (1 - p2), 0); lx = lerp(lx, 150, k); ly = lerp(ly, -420, k); curl = lerp(curl, 0.7, k); spread = lerp(spread, 1, k); }
  if (A.cheer > 0) { lx = lerp(lx, 140, A.cheer); ly = lerp(ly, -575, A.cheer); curl = lerp(curl, 0.95, A.cheer); la = lerp(la, -1.6, A.cheer); }
  if (A.enter > 0) { lx = lerp(lx, 150, A.enter); ly = lerp(ly, -520, A.enter); curl = lerp(curl, 0.1, A.enter); spread = lerp(spread, 1, A.enter); la = lerp(la, -1.4, A.enter); }
  if (A.defeat > 0) { lx = lerp(lx, 70, A.defeat); ly = lerp(ly, -300, A.defeat); la = lerp(la, 1.7, A.defeat); }
  // a faint finger-wag in taunt
  if (s.mood === 'taunt') { la += Math.sin(t * 6) * 0.25; }
  arm(ctx, 80, -410 + by, lx, ly, 1, t, (fa) => bonyHand(ctx, lx, ly, la, curl, point, spread, 1.5), true, q);
  // spectral trail from the pointing finger
  if (A.place > 0.05) {
    const fx = lx + Math.cos(la) * 40, fy = ly + Math.sin(la) * 40;
    glow(ctx, fx, fy, 40, GLOW, 0.5 * A.place);
    ctx.strokeStyle = rgba(GLOW, 0.5 * A.place); ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(fx, fy); ctx.quadraticCurveTo(fx + 40, fy + 10, fx + 80 * A.place, fy + 40 * A.place); ctx.stroke();
  }

  // -------- eye light streaks when furious
  const fury = clamp(gk - 1);
  if (fury > 0.02 && q > 0) {
    ctx.save(); ctx.translate(0, -500 + by);
    for (const sd of [-1, 1]) {
      const g = ctx.createLinearGradient(sd * 18, 0, sd * 18 + sd * 60, -10);
      g.addColorStop(0, rgba(GLOW, 0.7 * fury)); g.addColorStop(1, rgba(GLOW, 0));
      ctx.strokeStyle = g; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(sd * 18, -6); ctx.quadraticCurveTo(sd * 50, -14 + Math.sin(t * 4) * 3, sd * 80, -18); ctx.stroke();
    }
    ctx.restore();
  }
  // cold breath
  const bph = (t * 0.33) % 1;
  if (q > 0 && A.defeat < 0.5) {
    const bx = 10 + bph * 50, byy = -462 + by - bph * 40;
    const r = 8 + bph * 24, a = Math.sin(bph * Math.PI) * 0.22;
    const g = ctx.createRadialGradient(bx, byy, 0, bx, byy, r);
    g.addColorStop(0, rgba('#e8f6ff', a)); g.addColorStop(1, rgba('#e8f6ff', 0));
    ctx.fillStyle = g; ctx.fillRect(bx - r, byy - r, r * 2, r * 2);
  }
  ctx.restore(); // body transform + ground clip

  // -------- crown falls off on defeat
  if (A.defeat > 0.35) {
    const k = easeOut(seg(A.defeat, 0.35, 0.8));
    ctx.save();
    ctx.translate(lerp(0, 92, k), lerp(-575 + 230 * 0.55, -18, k) - bump(k) * 70);
    ctx.rotate(lerp(-0.1, 0.5, k)); ctx.scale(1.15, 1.15);
    ctx.translate(0, 46);
    crown(ctx, t, dmg, 0, q);
    ctx.restore();
  }

  // -------- fx in front
  if (q > 0) mist(ctx, RM.subarray(30), t + 7, 0, -26, 480, 70, q > 1 ? 8 : 4, '#c6e4f4', (0.3 + enterK * 0.4 + A.defeat * 0.4) * (0.7 + 0.3 * cold), 16);
  particles(ctx, RF, { n: q > 1 ? 22 : q > 0 ? 12 : 5, x: 0, y: -640, w: 440, h: 640, speed: -0.06, size: 4, color: FROST, alpha: 0.8, sway: 30, t, shape: 'flake' });
  if (dmg > 0.15) particles(ctx, RS, { n: Math.floor(dmg * 14), x: 0, y: -440, w: 200, h: 440, speed: -0.45, size: 4, color: '#bfe9ff', alpha: 0.9, t, shape: 'shard' });
  // soul wisps circling
  const nw = q > 0 ? 3 : 1;
  for (let i = 0; i < nw; i++) {
    const ph = t * (0.55 + A.cheer * 2) + i * TAU / 3;
    const wx = Math.cos(ph) * 175, wy = -300 + Math.sin(ph * 1.3 + i) * 110 + sink * 0.3;
    if (Math.sin(ph) < -0.2 && i) continue;
    for (let k = 4; k >= 0; k--) {
      const pk = ph - k * 0.07;
      ctx.fillStyle = rgba(GLOW, (0.12 + (4 - k) * 0.08) * (1 - A.defeat));
      ctx.beginPath(); ctx.arc(Math.cos(pk) * 175, -300 + Math.sin(pk * 1.3 + i) * 110 + sink * 0.3, 6 - k, 0, TAU); ctx.fill();
    }
    glow(ctx, wx, wy, 26, GLOW, 0.5 * (1 - A.defeat));
  }
  // hit: burst of ice shards
  if (s.action === 'hit') {
    const k = easeOut(A.t), a = 1 - A.t;
    ctx.save();
    for (let i = 0; i < 12; i++) {
      const an = -Math.PI * 0.9 + i * 0.16 + RS[i] * 0.2, d = 40 + k * (110 + RS[i + 20] * 70);
      const x = Math.cos(an) * d, y = -380 + Math.sin(an) * d + k * k * 60;
      ctx.save(); ctx.translate(x, y); ctx.rotate(an + k * 4);
      ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(3, 0); ctx.lineTo(0, 7); ctx.lineTo(-3, 0); ctx.closePath();
      ctx.fillStyle = rgba('#dff6ff', a); ctx.fill(); ctx.restore();
    }
    glow(ctx, 0, -380, 120 * k + 20, GLOW, 0.5 * a);
    ctx.restore();
  }
  // attack: frost wave from the blade tip
  if (atk && A.release > 0) {
    const k = easeOut(seg(A.release, 0, 0.8)), a = 1 - smooth(seg(A.release, 0.3, 1));
    const ox = 40 + Math.cos(0.5) * 250, oy = -335 + Math.sin(0.5) * 250;
    glow(ctx, ox, oy, 60 + k * 120, GLOW, 0.8 * a);
    ctx.save();
    ctx.lineCap = 'round';
    for (let r = 0; r < 3; r++) {
      const rr = 30 + k * (120 + r * 40);
      ctx.strokeStyle = rgba(r ? GLOW : '#ffffff', a * (0.8 - r * 0.2)); ctx.lineWidth = 6 - r * 1.5;
      ctx.beginPath(); ctx.ellipse(ox, oy, rr, rr * 0.35, 0, -0.3, Math.PI + 0.3); ctx.stroke();
    }
    for (let i = 0; i < 10; i++) {
      const an = -0.4 + i * 0.12, d = 30 + k * (140 + RS[i + 40] * 90);
      iceCluster(ctx, ox + Math.cos(an) * d, oy + Math.sin(an) * d * 0.4 + 6, 10 * a + 2, an, 120 + i);
    }
    ctx.restore();
  }
  // windup: frost gathering around the raised blade
  if (atk && p1 > 0.2 && p2 < 1) {
    const tipx = -46 + Math.cos(-Math.PI / 2 - 0.7) * 200, tipy = -560 + Math.sin(-Math.PI / 2 - 0.7) * 200;
    glow(ctx, tipx, tipy, 70, GLOW, 0.6 * p1 * (1 - p2));
    for (let i = 0; i < 8; i++) {
      const an = t * 3 + i * TAU / 8, d = 60 * (1 - p1) + 14;
      ctx.fillStyle = rgba('#ffffff', 0.8 * p1); ctx.beginPath(); ctx.arc(tipx + Math.cos(an) * d, tipy + Math.sin(an) * d, 2.5, 0, TAU); ctx.fill();
    }
  }
  ctx.restore();
}

export default {
  id: 'draugr',
  name: { en: 'The Draugr King', sv: 'Draugkungen' },
  title: { en: 'Undead Lord of the Barrow', sv: 'Den odöde herren i gravhögen' },
  bio: {
    en: 'A forgotten king who rose from his burial mound on a frozen Icelandic night, still guarding his grave gold. Frost follows his every step, and his pale eyes see your move before you make it.',
    sv: 'En bortglömd kung som steg ur sin gravhög en iskall isländsk natt och fortfarande vaktar sitt gravguld. Frosten följer varje steg han tar, och hans bleka ögon ser ditt drag innan du har gjort det.',
  },
  lines: {
    greet: {
      en: ['Who wakes the king beneath the mound? Sit. Play.', 'A thousand winters I have waited for a worthy game.', 'Mind the frost. It bites almost as hard as I do.', 'My barrow is cold, but my tactics are colder.', 'A living guest! How rare. How... warm.'],
      sv: ['Vem väcker kungen under högen? Sätt dig. Spela.', 'Tusen vintrar har jag väntat på ett värdigt parti.', 'Akta dig för frosten. Den biter nästan lika hårt som jag.', 'Min gravhög är kall, men min taktik är ännu kallare.', 'En levande gäst! Så sällsynt. Så ... varm.'],
    },
    taunt: {
      en: ['Another one for my barrow!', 'Your warrior is frozen stiff. Rest well.', 'Feel that chill? That is defeat creeping in.', 'I have practised for centuries. You had lunch.', 'Into the mound with you!'],
      sv: ['Ännu en till min gravhög!', 'Din krigare är stelfrusen. Vila i frid.', 'Känner du kylan? Det är nederlaget som kryper närmare.', 'Jag har övat i århundraden. Du har ätit lunch.', 'Ner i högen med dig!'],
    },
    worried: {
      en: ['Impossible! The dead do not lose!', 'My old bones creak... that was a fine move.', 'Stop that! You are thawing my plans!', 'Hmm. The living are craftier than I remember.', 'My crown... it is slipping.'],
      sv: ['Omöjligt! De döda förlorar inte!', 'Det knakar i mina gamla ben ... det där var snyggt.', 'Sluta! Du tinar upp mina planer!', 'Hm. De levande är listigare än jag mindes.', 'Min krona ... den glider.'],
    },
    lose: {
      en: ['Back to my barrow... wake me in a thousand years.', 'The frost melts... well played, living one.', 'Keep the grave gold. I never could spend it.', 'Beaten... by someone with a pulse!', 'My mound... my lovely, quiet mound...'],
      sv: ['Tillbaka till högen ... väck mig om tusen år.', 'Frosten smälter ... bra spelat, du levande.', 'Behåll gravguldet. Jag fick ändå aldrig spendera det.', 'Slagen ... av någon som har puls!', 'Min hög ... min sköna, tysta hög ...'],
    },
    win: {
      en: ['Stay a while. Stay forever! Or at least for a rematch.', 'The barrow claims another game.', 'Cold hands, cold heart, sweet victory.', 'Death is patient, and so am I.', 'You played well... for a mortal.'],
      sv: ['Stanna ett tag. Stanna för evigt! Eller åtminstone en returmatch.', 'Gravhögen tar ännu ett parti.', 'Kalla händer, kallt hjärta, ljuv seger.', 'Döden har tålamod, och det har jag med.', 'Du spelade bra ... för att vara dödlig.'],
    },
  },
  color: '#7fd0f0',
  boss: true,
  height: 620,
  width: 400,
  head: { x: 0, y: -512, r: 66 },
  draw,
};
