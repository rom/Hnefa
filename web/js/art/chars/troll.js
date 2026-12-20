// Boss, level 20: Grumle, a huge mossy mountain troll of the fjord. Rocky
// skin with lichen and moss, a big warty nose, birch saplings and a bird's
// nest growing on his shoulders, a tree-trunk club, a necklace of boulders
// and a stolen cow bell. Slow, dim-but-cunning, and he turns a little to
// stone when he is hit.
import { TAU, clamp, lerp, smooth, easeOut, easeInOut, bump, mix, shade, rgba, blob, limb, contactShadow, glow, eye, brow, ellipse } from '../kit.js';
import { randTable, seg, actions, faceBlend, moodAmt, paint, crack, particles, mist, glint, mouthP, moodTable, elbowOut, toward, furEdge } from './_kitBoss.js';

const INK = '#141a12';
const STONE = '#8d8f88', STONE_L = '#c4c6be', STONE_D = '#4a4c48';
const BASE = { skin: '#6f7c5f', skinL: '#a9b48c', skinD: '#363f2e', moss: '#5f8a2c', mossL: '#9cc24a', mossD: '#2f4a18', hide: '#7a5a3a', hideD: '#3e2a1a' };
const RIM = '#c8dcea';
const RL = randTable(77, 120), RD = randTable(78, 160), RP = randTable(79, 80), RR = randTable(80, 80);

const FACE = {
  idle: { browR: 0, browT: 0.1, lid: 0.3, curve: 0.25, open: 0.08, asym: 0.25, teeth: 0.6, round: 0, squint: 0.1, tongue: 0, tilt: 0.03 },
  think: { browR: 0.4, browT: -0.3, lid: 0.45, curve: -0.2, open: 0, asym: -0.6, teeth: 0, round: 0, squint: 0.35, tongue: 0.2, tilt: -0.1 },
  happy: { browR: 0.6, browT: -0.1, lid: 0, curve: 1, open: 0.5, asym: 0, teeth: 1, round: 0, squint: 0.55, tongue: 0, tilt: 0.05 },
  sad: { browR: 0.4, browT: -0.55, lid: 0.55, curve: -0.9, open: 0.1, asym: 0, teeth: 0.3, round: 0, squint: 0, tongue: 0, tilt: 0.12 },
  angry: { browR: -0.8, browT: 0.55, lid: 0.3, curve: -0.6, open: 0.55, asym: 0, teeth: 1, round: 0, squint: 0.2, tongue: 0, tilt: -0.02 },
  taunt: { browR: 0.6, browT: 0.25, lid: 0.35, curve: 0.5, open: 0.45, asym: 0.3, teeth: 0.8, round: 0, squint: 0.45, tongue: 1, tilt: -0.08 },
  surprised: { browR: 1, browT: -0.2, lid: 0, curve: 0, open: 0.75, asym: 0, teeth: 0.4, round: 1, squint: 0, tongue: 0, tilt: 0 },
  win: { browR: 0.8, browT: -0.1, lid: 0, curve: 1, open: 0.85, asym: 0, teeth: 1, round: 0, squint: 0.6, tongue: 0, tilt: -0.05 },
  lose: { browR: 0.5, browT: -0.6, lid: 0.6, curve: -0.9, open: 0.45, asym: 0, teeth: 0.3, round: 0.3, squint: 0, tongue: 0, tilt: 0.14 },
};
// body pose per mood: free hand (viewer's right) target, club hand, lean
const BODY = {
  idle: { lx: 190, ly: -175, lc: 0.55, lp: 0, ls: 0.2, la: 1.7, cx: -190, cy: -238, ca: 1.95, lean: 0, sag: 0 },
  think: { lx: 60, ly: -620, lc: 0.8, lp: 1, ls: 0, la: -2.2, cx: -190, cy: -238, ca: 1.95, lean: 0.03, sag: 0 },
  happy: { lx: 110, ly: -300, lc: 0.1, lp: 0, ls: 0.6, la: 2.6, cx: -192, cy: -250, ca: 1.9, lean: -0.02, sag: -0.3 },
  sad: { lx: 175, ly: -150, lc: 0.4, lp: 0, ls: 0, la: 1.7, cx: -180, cy: -232, ca: 2.05, lean: 0.05, sag: 1 },
  angry: { lx: 205, ly: -400, lc: 1, lp: 0, ls: 0, la: -1.3, cx: -200, cy: -260, ca: 1.7, lean: 0.03, sag: -0.4 },
  taunt: { lx: 70, ly: -470, lc: 0, lp: 0, ls: 1, la: -0.6, cx: -190, cy: -238, ca: 1.95, lean: -0.03, sag: 0 },
  surprised: { lx: 200, ly: -470, lc: 0, lp: 0, ls: 1, la: -1.2, cx: -205, cy: -240, ca: 1.85, lean: -0.05, sag: -0.4 },
  win: { lx: 210, ly: -560, lc: 1, lp: 0, ls: 0, la: -1.5, cx: -150, cy: -600, ca: -Math.PI / 2 - 0.25, lean: -0.04, sag: -0.5 },
  lose: { lx: 40, ly: -630, lc: 0.3, lp: 0, ls: 0.4, la: -2.3, cx: -178, cy: -232, ca: 2.1, lean: 0.05, sag: 1 },
};

function palette(P) {
  const o = {};
  for (const k in BASE) o[k] = mix(BASE[k], k.startsWith('moss') ? shade(STONE, k === 'mossL' ? 0.15 : k === 'mossD' ? -0.4 : -0.1) : k === 'skinL' ? STONE_L : k === 'skinD' ? STONE_D : STONE, P * (k.startsWith('moss') ? 0.6 : 1));
  return o;
}

// ------------------------------------------------------------------ parts

function stoneHand(ctx, x, y, ang, curl, point, spread, C, sc = 1) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(ang); ctx.scale(sc, sc);
  const shp = (fn, R = 18) => { fn(); paint(ctx, { fill: C.skin, ink: INK, lw: 3, rim: RIM, rimA: 0.45, dark: C.skinD, darkA: 0.7, cx: 10, cy: 0, R, band: 8, ang: -1.1 }); };
  // thumb (behind)
  const ta = -1.0 + curl * 1.0;
  const t1x = 4 + Math.cos(ta) * 20, t1y = -16 + Math.sin(ta) * 20;
  // fingers
  for (let i = 0; i < 3; i++) {
    const oy = -12 + i * 12;
    const c = i === 0 ? curl * (1 - point) : curl;
    const a1 = (i - 1) * 0.22 * spread + c * 1.25, a2 = a1 + c * 1.45;
    const l1 = 22 - Math.abs(i - 0.6) * 2, l2 = 18 - Math.abs(i - 0.6) * 2;
    const x1 = 22 + Math.cos(a1) * l1, y1 = oy + Math.sin(a1) * l1;
    const x2 = x1 + Math.cos(a2) * l2, y2 = y1 + Math.sin(a2) * l2;
    shp(() => limb(ctx, 18, oy, x1, y1, 17, 15));
    shp(() => limb(ctx, x1, y1, x2, y2, 15, 12));
    // nail
    ctx.save(); ctx.translate(x2, y2); ctx.rotate(a2);
    ctx.beginPath(); ctx.ellipse(1, 0, 5, 5, 0, -1.3, 1.3); ctx.closePath(); ctx.fillStyle = '#c9b98a'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = INK; ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = rgba(C.skinD, 0.9); ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(x1, y1, 5, a1 + 1.8, a1 + 2.8); ctx.stroke();
  }
  // palm
  shp(() => { ctx.beginPath(); ctx.ellipse(6, 0, 24, 24, 0, 0, TAU); }, 26);
  ctx.fillStyle = rgba(C.moss, 0.7); ctx.beginPath(); ctx.ellipse(-2, -12, 10, 6, -0.3, 0, TAU); ctx.fill();
  ctx.fillStyle = '#d9b84a'; ctx.beginPath(); ctx.arc(8, 10, 2.2, 0, TAU); ctx.arc(14, 4, 1.4, 0, TAU); ctx.fill();
  shp(() => limb(ctx, 2, -14, t1x, t1y, 18, 15));
  shp(() => limb(ctx, t1x, t1y, t1x + Math.cos(ta + curl) * 14, t1y + Math.sin(ta + curl) * 14, 15, 12));
  ctx.restore();
}

function club(ctx, x, y, ang, t, C, q, P) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(ang);
  // trunk: grip end (x<0) thin, heavy end at x ~ 240
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(-50, -13);
    ctx.bezierCurveTo(40, -16, 150, -30, 215, -38);
    ctx.quadraticCurveTo(250, -44, 262, -22); ctx.quadraticCurveTo(272, 0, 262, 22); ctx.quadraticCurveTo(250, 44, 215, 38);
    ctx.bezierCurveTo(150, 30, 40, 16, -50, 13);
    ctx.quadraticCurveTo(-58, 0, -50, -13);
    ctx.closePath();
  };
  path();
  const bark = mix('#5b4532', '#7d7d78', P * 0.5);
  const g = ctx.createLinearGradient(0, -40, 0, 40);
  g.addColorStop(0, shade(bark, 0.35)); g.addColorStop(0.4, bark); g.addColorStop(1, shade(bark, -0.55));
  paint(ctx, { fill: g, ink: INK, lw: 3.2 });
  ctx.save(); path(); ctx.clip();
  // bark grain
  ctx.strokeStyle = 'rgba(25,15,8,0.6)'; ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 9; i++) {
    const oy = -1 + (i - 4) * 0.22;
    ctx.moveTo(-50, oy * 14); ctx.bezierCurveTo(60, oy * 18 + Math.sin(i) * 3, 150, oy * 30 + Math.cos(i * 2) * 4, 270, oy * 42);
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(200,170,130,0.3)'; ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let i = 0; i < 5; i++) { const oy = (i - 2) * 0.3 - 0.15; ctx.moveTo(-30, oy * 14 - 2); ctx.bezierCurveTo(60, oy * 18 - 2, 150, oy * 30 - 3, 260, oy * 42 - 3); }
  ctx.stroke();
  // knots
  for (const [kx, ky, kr] of [[80, -6, 7], [170, 12, 9], [230, -14, 8]]) {
    ctx.beginPath(); ctx.ellipse(kx, ky, kr * 1.4, kr, 0, 0, TAU); ctx.fillStyle = 'rgba(30,18,10,0.7)'; ctx.fill();
    ctx.beginPath(); ctx.ellipse(kx, ky, kr * 0.7, kr * 0.45, 0, 0, TAU); ctx.fillStyle = 'rgba(150,110,70,0.5)'; ctx.fill();
  }
  // moss on top
  const mg = ctx.createLinearGradient(0, -40, 0, -10);
  mg.addColorStop(0, rgba(C.mossL, 0.95)); mg.addColorStop(1, rgba(C.moss, 0));
  ctx.fillStyle = mg; ctx.beginPath(); ctx.ellipse(200, -36, 60, 22, -0.1, 0, TAU); ctx.fill();
  ctx.restore();
  // end grain at the heavy end (cut ring)
  ctx.beginPath(); ctx.ellipse(262, 0, 9, 22, 0, -Math.PI / 2, Math.PI / 2);
  ctx.strokeStyle = 'rgba(30,18,10,0.7)'; ctx.lineWidth = 2; ctx.stroke();
  // broken branch stub with a leaf twig
  ctx.beginPath(); ctx.moveTo(120, -26); ctx.lineTo(142, -62); ctx.lineTo(152, -58); ctx.lineTo(138, -24); ctx.closePath();
  paint(ctx, { fill: shade(bark, 0.1), ink: INK, lw: 2.4 });
  ctx.beginPath(); ctx.ellipse(147, -60, 6, 3, -0.5, 0, TAU); ctx.fillStyle = '#c7a27a'; ctx.fill(); ctx.stroke();
  if (q > 0) {
    const sw = Math.sin(t * 2.2) * 0.2;
    ctx.save(); ctx.translate(146, -60); ctx.rotate(-0.9 + sw);
    ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(18, 0); ctx.stroke();
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.ellipse(8 + i * 6, (i % 2 ? 5 : -5), 6, 3, (i % 2 ? 0.6 : -0.6), 0, TAU);
      ctx.fillStyle = mix('#7fae3a', '#9a9a90', P); ctx.fill(); ctx.lineWidth = 1.2; ctx.stroke();
    }
    ctx.restore();
  }
  // bracket fungus
  ctx.beginPath(); ctx.moveTo(185, 30); ctx.quadraticCurveTo(200, 52, 220, 34); ctx.closePath();
  paint(ctx, { fill: mix('#d6a660', '#a0a09a', P), ink: INK, lw: 2 });
  ctx.beginPath(); ctx.moveTo(196, 34); ctx.quadraticCurveTo(208, 48, 222, 36); ctx.strokeStyle = 'rgba(80,50,20,0.6)'; ctx.lineWidth = 1.2; ctx.stroke();
  // roots / splinters at the heavy end
  ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(262, 18); ctx.quadraticCurveTo(278, 30, 286, 26); ctx.moveTo(258, -26); ctx.quadraticCurveTo(272, -36, 282, -30); ctx.stroke();
  ctx.strokeStyle = shade(bark, 0.2); ctx.lineWidth = 1.5; ctx.stroke();
  ctx.restore();
}

function birch(ctx, x, y, h, t, ph, C, P, leafK, q) {
  const sw = Math.sin(t * 1.3 + ph) * 0.07 + Math.sin(t * 3.1 + ph) * 0.02;
  ctx.save(); ctx.translate(x, y); ctx.rotate(sw);
  // trunk
  ctx.beginPath(); ctx.moveTo(-5, 0); ctx.quadraticCurveTo(-3, -h * 0.5, -1.5, -h); ctx.lineTo(1.5, -h); ctx.quadraticCurveTo(3, -h * 0.5, 5, 0); ctx.closePath();
  paint(ctx, { fill: mix('#ecebe2', '#b8b8b2', P), ink: INK, lw: 2 });
  ctx.fillStyle = '#26221e';
  for (let i = 0; i < 5; i++) { const yy = -h * (0.12 + i * 0.17); ctx.fillRect(-4 + (i % 2) * 3, yy, 4 - (i % 2), 2); }
  // twigs and leaf clusters
  const leaves = [[0, -h, 16], [-12, -h * 0.72, 12], [12, -h * 0.55, 12], [-9, -h * 0.4, 9], [10, -h * 0.86, 11]];
  ctx.strokeStyle = '#3a2e24'; ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (const [lx, ly] of leaves) { ctx.moveTo(0, ly + 8); ctx.quadraticCurveTo(lx * 0.5, ly + 2, lx, ly); }
  ctx.stroke();
  const leaf = mix('#7fb33a', '#9a9a92', P), leafL = mix('#c3e070', '#c0c0b8', P), leafD = mix('#3f6a1e', '#6a6a66', P);
  for (let i = 0; i < leaves.length; i++) {
    const [lx, ly, r] = leaves[i];
    const rr = r * leafK;
    if (rr < 1) continue;
    const fl = Math.sin(t * 2.4 + i + ph) * 2;
    const g = ctx.createRadialGradient(lx + fl - rr * 0.3, ly - rr * 0.4, 1, lx + fl, ly, rr * 1.1);
    g.addColorStop(0, leafL); g.addColorStop(0.55, leaf); g.addColorStop(1, leafD);
    blob(ctx, [[lx + fl - rr, ly], [lx + fl - rr * 0.5, ly - rr * 0.85], [lx + fl + rr * 0.4, ly - rr * 0.9], [lx + fl + rr, ly - rr * 0.1], [lx + fl + rr * 0.6, ly + rr * 0.75], [lx + fl - rr * 0.4, ly + rr * 0.8]], 0.8);
    ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = rgba(INK, 0.85); ctx.stroke();
    if (q > 0) {
      ctx.fillStyle = rgba(leafL, 0.9);
      ctx.beginPath();
      for (let k = 0; k < 5; k++) {
        const a = k * 1.9 + i + Math.sin(t * 3 + k) * 0.2, d = rr * 0.55;
        ctx.moveTo(lx + fl + Math.cos(a) * d + rr * 0.28, ly + Math.sin(a) * d * 0.8);
        ctx.ellipse(lx + fl + Math.cos(a) * d, ly + Math.sin(a) * d * 0.8, rr * 0.28, rr * 0.17, a, 0, TAU);
      }
      ctx.fill();
    }
  }
  ctx.restore();
}

function nestAndBird(ctx, x, y, t, A, C, P, q, mood) {
  // nest bowl
  ctx.save(); ctx.translate(x, y);
  ctx.beginPath(); ctx.moveTo(-34, -6); ctx.quadraticCurveTo(-32, 18, 0, 20); ctx.quadraticCurveTo(32, 18, 34, -6); ctx.quadraticCurveTo(0, 2, -34, -6);
  paint(ctx, { fill: mix('#8a6a40', '#8d8f88', P * 0.5), ink: INK, lw: 2.4 });
  // woven twigs
  if (q > 0) {
    ctx.strokeStyle = 'rgba(50,32,16,0.85)'; ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let i = 0; i < 9; i++) { const yy = -4 + i * 2.6; ctx.moveTo(-34 + i * 0.6, yy); ctx.quadraticCurveTo(0, yy + 8 - i * 0.3, 34 - i * 0.6, yy - 2 + (i % 2) * 3); }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(210,180,120,0.7)'; ctx.lineWidth = 1;
    ctx.beginPath(); for (let i = 0; i < 6; i++) { ctx.moveTo(-30 + i * 12, -6 + (i % 2) * 4); ctx.lineTo(-38 + i * 13, -14 + (i % 3) * 3); } ctx.stroke();
  }
  // the bird: hops up when the troll is hit, ducks during the windup
  const hop = A.hit * 46 + A.cheer * 20 * Math.abs(Math.sin(t * 9)) + (mood === 'win' ? 10 * Math.abs(Math.sin(t * 7)) : 0);
  const duck = A.windup * 10 + A.defeat * 0;
  const bob = Math.sin(t * 3.3) * 1.5;
  const flap = hop > 2 ? Math.sin(t * 40) : 0;
  ctx.translate(4, -14 - hop + duck + bob);
  const birdC = '#8a5a3a', belly = '#e8d2a8';
  // tail
  ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(-30, -8 + Math.sin(t * 5) * 3); ctx.lineTo(-28, 2); ctx.closePath();
  paint(ctx, { fill: shade(birdC, -0.2), ink: INK, lw: 1.6 });
  // body
  ctx.beginPath(); ctx.ellipse(0, 0, 17, 13, -0.15, 0, TAU);
  paint(ctx, { fill: birdC, ink: INK, lw: 2, rim: '#f4dcb0', rimA: 0.6, dark: '#3a2010', darkA: 0.5, cx: 0, cy: 0, R: 17, band: 6, ang: -0.8 });
  ctx.beginPath(); ctx.ellipse(5, 5, 11, 7, -0.2, 0, TAU); ctx.fillStyle = belly; ctx.fill();
  // wing
  ctx.save(); ctx.translate(-3, -2); ctx.rotate(-0.3 - flap * 0.9);
  ctx.beginPath(); ctx.ellipse(-4, 0, 12, 7, 0.2, 0, TAU);
  paint(ctx, { fill: shade(birdC, -0.15), ink: INK, lw: 1.6 });
  ctx.strokeStyle = 'rgba(40,20,10,0.6)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(4, -1); ctx.moveTo(-12, 3); ctx.lineTo(2, 3); ctx.stroke();
  ctx.restore();
  // head
  const hb = Math.sin(t * 2.7) * 0.15 + (Math.sin(t * 0.9) > 0.7 ? 0.3 : 0);
  ctx.save(); ctx.translate(12, -10); ctx.rotate(hb);
  ctx.beginPath(); ctx.arc(0, 0, 9, 0, TAU);
  paint(ctx, { fill: birdC, ink: INK, lw: 1.8, rim: '#f4dcb0', rimA: 0.6, cx: 0, cy: 0, R: 9, band: 4, ang: -0.8 });
  ctx.fillStyle = belly; ctx.beginPath(); ctx.ellipse(3, 4, 5, 3.5, 0, 0, TAU); ctx.fill();
  // beak: opens to chirp
  const chirp = (Math.sin(t * 2.1) > 0.85 || A.hit > 0.2) ? 0.5 : 0;
  ctx.fillStyle = '#e3a33a'; ctx.strokeStyle = INK; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(7, -2); ctx.lineTo(15, -1 - chirp * 3); ctx.lineTo(8, 1); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(7, 1); ctx.lineTo(14, 2 + chirp * 4); ctx.lineTo(7, 3); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#0b0b0b'; ctx.beginPath(); ctx.arc(3, -2.5, 2.2, 0, TAU); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(3.6, -3.2, 0.8, 0, TAU); ctx.fill();
  ctx.restore();
  // chirp notes
  if (chirp && q > 0) {
    ctx.strokeStyle = rgba('#fff4c0', 0.8); ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(32, -22, 4, -0.8, 0.8); ctx.moveTo(38, -30); ctx.arc(34, -30, 6, -0.8, 0.8); ctx.stroke();
  }
  ctx.restore();
}

function head(ctx, s, F, A, C, P, dmg, q) {
  const t = s.t;
  const jaw = F.open * 14 + s.talk * 9;
  // ears: big, floppy
  for (const sd of [-1, 1]) {
    const flop = Math.sin(t * 1.4 + sd) * 0.05 + A.hit * 0.2 * sd;
    ctx.save(); ctx.translate(sd * 64, -6); ctx.rotate(flop * sd);
    ctx.beginPath(); ctx.moveTo(0, -18); ctx.quadraticCurveTo(sd * 40, -34, sd * 52, -6); ctx.quadraticCurveTo(sd * 48, 22, sd * 20, 26); ctx.quadraticCurveTo(sd * 4, 20, 0, 12); ctx.closePath();
    paint(ctx, { fill: C.skin, ink: INK, lw: 3, rim: RIM, rimA: 0.4, dark: C.skinD, darkA: 0.7, cx: sd * 26, cy: 0, R: 30, band: 10, ang: -0.9 });
    ctx.beginPath(); ctx.moveTo(sd * 8, -8); ctx.quadraticCurveTo(sd * 36, -20, sd * 40, -2); ctx.quadraticCurveTo(sd * 36, 14, sd * 16, 16);
    ctx.strokeStyle = rgba(C.skinD, 0.9); ctx.lineWidth = 2.4; ctx.stroke();
    if (sd < 0) { // iron earring
      ctx.beginPath(); ctx.arc(sd * 30, 30, 9, 0, TAU); ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 2.4; ctx.strokeStyle = '#8a8f96'; ctx.stroke();
    }
    ctx.restore();
  }
  // lumpy potato head with a heavy underbite jaw
  const pts = [[0, -74], [32, -72], [56, -54], [66, -24], [70, 10], [74, 44 + jaw * 0.5], [62, 76 + jaw], [26, 92 + jaw], [-26, 92 + jaw], [-62, 76 + jaw], [-74, 44 + jaw * 0.5], [-70, 10], [-66, -24], [-56, -54], [-32, -72]];
  blob(ctx, pts, 0.6);
  const fg = ctx.createRadialGradient(-20, -30, 6, 0, 0, 110);
  fg.addColorStop(0, C.skinL); fg.addColorStop(0.6, C.skin); fg.addColorStop(1, shade(C.skin, -0.3));
  paint(ctx, { fill: fg, ink: INK, lw: 4, rim: RIM, rimA: 0.55, dark: '#10140c', darkA: 0.25, cx: 0, cy: 0, R: 80, band: 12, ang: -0.8 });
  ctx.save(); blob(ctx, pts, 0.6); ctx.clip();
  // rocky plate seams and lichen
  ctx.strokeStyle = rgba(C.skinD, 0.7); ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.moveTo(-60, -40); ctx.lineTo(-40, -34); ctx.lineTo(-30, -50); ctx.moveTo(40, -60); ctx.lineTo(48, -40); ctx.lineTo(66, -36); ctx.moveTo(-66, 30); ctx.lineTo(-50, 36); ctx.lineTo(-46, 58); ctx.stroke();
  for (let i = 0; i < 9; i++) {
    const px = -60 + RL[i] * 120, py = -70 + RL[i + 10] * 40, r = 2 + RL[i + 20] * 3;
    ctx.fillStyle = i % 3 ? '#d6c25a' : '#d98a3a'; ctx.beginPath(); ctx.arc(px, py, r, 0, TAU); ctx.fill();
  }
  // cheeks
  for (const sd of [-1, 1]) {
    const g = ctx.createRadialGradient(sd * 44, 26, 0, sd * 44, 26, 22);
    g.addColorStop(0, 'rgba(170,110,80,0.35)'); g.addColorStop(1, 'rgba(170,110,80,0)');
    ctx.fillStyle = g; ctx.fillRect(sd * 44 - 22, 4, 44, 44);
  }
  if (dmg > 0.05) { crack(ctx, -40, -60, 1.2, 50, 61, dmg * 1.3, '#1a1c18', 2.2); crack(ctx, 56, 10, 2.4, 40, 62, dmg * 1.3 - 0.3, '#1a1c18', 2); }
  if (A.hit > 0.05) crack(ctx, 30, -66, 1.9, 60, 63, A.hit * 1.5, '#1a1c18', 2.4);
  ctx.restore();
  // moss hair tuft with grass blades and a tiny flower
  const hs = Math.sin(t * 1.6) * 3;
  ctx.beginPath();
  ctx.moveTo(-50, -56); ctx.quadraticCurveTo(-46, -86, -20, -84); ctx.quadraticCurveTo(-6, -100, 12, -88); ctx.quadraticCurveTo(36, -96, 48, -74); ctx.quadraticCurveTo(60, -62, 54, -52);
  ctx.quadraticCurveTo(30, -64, 0, -64); ctx.quadraticCurveTo(-30, -62, -50, -56); ctx.closePath();
  paint(ctx, { fill: C.moss, ink: INK, lw: 2.6, rim: C.mossL, rimA: 0.9, dark: C.mossD, darkA: 0.8, cx: 0, cy: -76, R: 50, band: 10, ang: -1.2 });
  if (q > 0) {
    furEdge(ctx, [[-50, -58], [-46, -82], [-20, -86], [12, -90], [46, -76], [54, -54]], 9, rgba(C.mossL, 0.9), 2, 71, t * 2);
    ctx.strokeStyle = mix('#6f9a2c', '#8d8f88', P); ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) { const bx = -30 + i * 12; ctx.moveTo(bx, -86); ctx.quadraticCurveTo(bx + hs + 2, -104, bx + hs * 1.5 + (i % 2 ? 6 : -4), -116 - (i % 3) * 6); }
    ctx.stroke();
    // harebell
    ctx.save(); ctx.translate(26 + hs * 1.2, -112); ctx.rotate(0.4 + Math.sin(t * 2) * 0.15);
    ctx.beginPath(); ctx.moveTo(-5, 0); ctx.quadraticCurveTo(0, -8, 5, 0); ctx.lineTo(6, 7); ctx.lineTo(2, 5); ctx.lineTo(0, 8); ctx.lineTo(-2, 5); ctx.lineTo(-6, 7); ctx.closePath();
    ctx.fillStyle = mix('#7a8ae0', '#9a9a96', P); ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = INK; ctx.stroke();
    ctx.restore();
  }
  // brow ridge + bushy mossy brows
  ctx.fillStyle = rgba(C.skinD, 0.45);
  ctx.beginPath(); ctx.ellipse(0, -16, 56, 10, 0, 0, Math.PI); ctx.fill();
  // eyes: small, amber, under heavy brows
  const stoneEyes = clamp((A.defeat - 0.6) * 3);
  for (const sd of [-1, 1]) {
    eye(ctx, sd * 25, -4, {
      r: 11.5, iris: 0.62, pupil: 0.45, irisColor: '#c98b1c', look: s.look, blink: Math.max(s.blink, stoneEyes), lidTop: F.lid,
      lidAngle: F.browT * 0.5 * sd, skin: C.skin, ink: INK, sclera: mix('#f1e8c0', '#bdbdb6', P), squint: F.squint,
    });
  }
  for (const sd of [-1, 1]) {
    brow(ctx, sd * 26, -24, 40, F.browR, F.browT, sd, C.mossD, 9);
    if (q > 0) {
      ctx.save(); ctx.translate(sd * 26, -24 - F.browR * 10); ctx.rotate(F.browT * -sd);
      ctx.strokeStyle = rgba(C.mossL, 0.9); ctx.lineWidth = 2;
      ctx.beginPath(); for (let i = 0; i < 7; i++) { const bx = -18 + i * 6; ctx.moveTo(bx, -4); ctx.lineTo(bx + 3 * sd, -12 - (i % 2) * 3); } ctx.stroke();
      ctx.restore();
    }
  }
  // the mouth: wide, with an underbite and stubby tusks
  const my = 66 + jaw * 0.5;
  mouthP(ctx, 0, my, 80, { curve: F.curve, open: F.open + s.talk * 0.35, asym: F.asym, teeth: F.teeth, round: F.round, lowTeeth: 1 },
    { ink: INK, inside: '#3a1410', tongue: '#c25a5a', tooth: mix('#efe6c8', '#c8c8c0', P), lw: 3.6 });
  // tongue sticking out (taunt)
  if (F.tongue > 0.05) {
    const wig = Math.sin(t * 9) * 4;
    ctx.save(); ctx.translate(0, my + 10 + F.open * 30);
    ctx.beginPath(); ctx.moveTo(-14, -8); ctx.quadraticCurveTo(-16 + wig * 0.3, 26 * F.tongue, wig, 34 * F.tongue); ctx.quadraticCurveTo(16 + wig * 0.3, 26 * F.tongue, 14, -8); ctx.closePath();
    paint(ctx, { fill: '#d46a6a', ink: INK, lw: 2.4, rim: '#ffc0b0', rimA: 0.7, cx: 0, cy: 10, R: 20, band: 6, ang: -0.8 });
    ctx.strokeStyle = 'rgba(120,30,30,0.6)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(wig * 0.5, 22 * F.tongue); ctx.stroke();
    ctx.restore();
  }
  for (const sd of [-1, 1]) {
    const tx = sd * 26, ty = my + 4 + F.open * 18 + (F.curve > 0 ? -F.curve * 6 : 0);
    ctx.beginPath(); ctx.moveTo(tx - 6, ty + 6); ctx.quadraticCurveTo(tx - 4 + sd, ty - 12, tx + sd * 2, ty - 18); ctx.quadraticCurveTo(tx + 6, ty - 6, tx + 6, ty + 6); ctx.closePath();
    paint(ctx, { fill: mix('#efe4c0', '#c8c8c0', P), ink: INK, lw: 2.2, rim: '#ffffff', rimA: 0.8, cx: tx, cy: ty, R: 10, band: 4, ang: -1 });
  }
  // the nose: huge and bulbous, with warts
  const nw = Math.sin(t * 0.8) * 1.5 + (s.mood === 'think' ? Math.sin(t * 4) * 1.5 : 0);
  ctx.save(); ctx.translate(nw * 0.5, 0);
  ctx.beginPath();
  ctx.moveTo(-9, -18); ctx.quadraticCurveTo(-14, 4, -28, 22); ctx.quadraticCurveTo(-46, 46, -24, 58); ctx.quadraticCurveTo(-10, 62, 0, 56);
  ctx.quadraticCurveTo(10, 64, 28, 58); ctx.quadraticCurveTo(48, 44, 30, 20); ctx.quadraticCurveTo(16, 2, 9, -18); ctx.closePath();
  const ng = ctx.createRadialGradient(-6, 18, 3, 2, 28, 40);
  ng.addColorStop(0, mix(shade(C.skinL, 0.1), '#d0a080', 0.45 * (1 - P))); ng.addColorStop(0.6, mix(C.skin, '#8a6a50', 0.35 * (1 - P))); ng.addColorStop(1, C.skinD);
  paint(ctx, { fill: ng, ink: INK, lw: 3.4, rim: RIM, rimA: 0.5, dark: '#10140c', darkA: 0.4, cx: 0, cy: 22, R: 40, band: 10, ang: -0.6 });
  ctx.fillStyle = 'rgba(255,255,240,0.5)'; ctx.beginPath(); ctx.ellipse(-10, 24, 7, 4, -0.5, 0, TAU); ctx.fill();
  ctx.fillStyle = '#1a1410';
  ctx.beginPath(); ctx.ellipse(-13, 52, 5, 2.6, 0.3, 0, TAU); ctx.ellipse(14, 52, 5, 2.6, -0.3, 0, TAU); ctx.fill();
  for (const [wx, wy, wr] of [[18, 22, 5], [-24, 36, 4], [6, 6, 3]]) {
    ctx.beginPath(); ctx.arc(wx, wy, wr, 0, TAU);
    paint(ctx, { fill: shade(C.skin, 0.12), ink: INK, lw: 1.6, rim: '#ffffff', rimA: 0.5, cx: wx, cy: wy, R: wr, band: 2, ang: -0.8 });
  }
  ctx.strokeStyle = INK; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(18, 17); ctx.lineTo(20, 9); ctx.moveTo(19, 17); ctx.lineTo(24, 11); ctx.stroke();
  ctx.restore();
}

// ------------------------------------------------------------------ main

function draw(ctx, s) {
  const t = s.t, q = s.quality, A = actions(s), dmg = 1 - clamp(s.hp);
  const F = faceBlend(s, FACE, 4);
  const B = moodTable(s, BODY, 3.5);
  const atk = s.action === 'attack', at = A.t;
  const p1 = atk ? easeInOut(seg(at, 0, 0.4)) : 0, p2 = atk ? easeOut(seg(at, 0.4, 0.5)) : 0, p3 = atk ? smooth(seg(at, 0.75, 1)) : 0;
  const P = clamp(A.hit * 0.75 + A.defeat * 1 + dmg * 0.22);
  const C = palette(P);

  // actions override the pose
  if (atk) {
    toward(B, { cx: -70, cy: -650, ca: -Math.PI / 2 - 0.55, lx: 160, ly: -420, lc: 1, lean: -0.06 }, p1);
    toward(B, { cx: 60, cy: -260, ca: 1.0, lx: 140, ly: -260, lean: 0.1 }, p2);
    toward(B, BODY[s.mood] || BODY.idle, p3);
  }
  toward(B, { lx: 250, ly: -300, lc: 0.85, lp: 1, ls: 0, la: 0.6 }, A.place);
  toward(B, { cx: -140, cy: -640, ca: -Math.PI / 2 + 0.2, lx: 120, ly: -330, lc: 0.2, ls: 0.6, la: 2.8, lean: -0.05 }, A.cheer);
  toward(B, { lx: 200, ly: -470, lc: 0, ls: 1, la: -1.2, lean: -0.08 }, A.hit);
  toward(B, { lean: 0.05 }, A.defeat);

  ctx.save();
  // entrance: stomps in from the right
  const ent = A.enter;
  const stomp = ent > 0 ? Math.abs(Math.sin(A.t * Math.PI * 4)) * 22 * ent : 0;
  ctx.translate(ent * 420, -stomp);
  // defeat: sits down heavily (the body lowers; legs fold forward)
  const sit = easeInOut(seg(A.defeat, 0, 0.6));
  const thud = A.defeat > 0.55 && A.defeat < 0.85 ? Math.sin((A.defeat - 0.55) / 0.3 * Math.PI) * 6 : 0;

  // ground
  contactShadow(ctx, 0, 0, 230 + sit * 40, 30, 0.5);
  if (atk && A.release > 0) {
    const k = easeOut(seg(A.release, 0, 0.6)), a = 1 - smooth(seg(A.release, 0.2, 1));
    const gx = 60 + Math.cos(1.0) * 250, gy = 0;
    for (let i = 0; i < 5; i++) crack(ctx, gx, gy - 2, Math.PI + (i - 2) * 0.55 + (i > 2 ? 0.4 : 0), 90, 90 + i, k * 1.5, rgba('#1a140c', a), 3);
  }

  ctx.save(); ctx.translate(A.shake * 10, 0);
  // -------- legs & feet
  for (const sd of [-1, 1]) {
    const hipX = sd * 72, hipY = -190 + sit * 120 + thud;
    const fx = sd * (92 + sit * 70), fy = -16;
    const kx = sd * (86 + sit * 80), ky = lerp(-100, -120, sit);
    limb(ctx, hipX, hipY, kx, ky, 92, 76, sd * 6);
    paint(ctx, { fill: C.skin, ink: INK, lw: 4, rim: RIM, rimA: 0.4, dark: C.skinD, darkA: 0.7, cx: kx, cy: (hipY + ky) / 2, R: 60, band: 16, ang: -0.9 });
    limb(ctx, kx, ky, fx, fy - 18, 76, 64, -sd * 4);
    paint(ctx, { fill: C.skin, ink: INK, lw: 4, rim: RIM, rimA: 0.4, dark: C.skinD, darkA: 0.7, cx: kx, cy: (ky + fy) / 2, R: 50, band: 14, ang: -0.9 });
    // knobbly knee
    ctx.beginPath(); ctx.ellipse(kx + sd * 4, ky - 4, 22, 18, 0, 0, TAU);
    paint(ctx, { fill: C.skin, ink: rgba(INK, 0.8), lw: 2, rim: C.skinL, rimA: 0.6, cx: kx, cy: ky - 4, R: 22, band: 6, ang: -1 });
    ctx.fillStyle = rgba(C.moss, 0.9); ctx.beginPath(); ctx.ellipse(kx - sd * 6, ky - 16, 14, 7, 0.3 * sd, 0, TAU); ctx.fill();
    // foot with stubby toes
    ctx.save(); ctx.translate(fx, fy);
    ctx.beginPath(); ctx.moveTo(-sd * 30, -24); ctx.quadraticCurveTo(-sd * 50, -6, -sd * 40, 12); ctx.lineTo(sd * 66, 14); ctx.quadraticCurveTo(sd * 74, -4, sd * 46, -20); ctx.quadraticCurveTo(sd * 10, -36, -sd * 30, -24); ctx.closePath();
    paint(ctx, { fill: C.skin, ink: INK, lw: 4, rim: RIM, rimA: 0.4, dark: C.skinD, darkA: 0.7, cx: sd * 10, cy: -4, R: 60, band: 12, ang: -0.9 });
    for (let i = 0; i < 3; i++) {
      const tx = sd * (22 + i * 18), ty = 6;
      ctx.beginPath(); ctx.ellipse(tx, ty, 11, 10, 0, 0, TAU);
      paint(ctx, { fill: C.skin, ink: INK, lw: 2.6, rim: C.skinL, rimA: 0.7, dark: C.skinD, darkA: 0.5, cx: tx, cy: ty, R: 11, band: 4, ang: -1 });
      ctx.beginPath(); ctx.ellipse(tx + sd * 3, ty - 3, 5, 4, 0, 0, TAU); ctx.fillStyle = '#b8a880'; ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = INK; ctx.stroke();
    }
    ctx.restore();
  }

  ctx.restore();
  const lean = B.lean + Math.sin(t * 0.8) * 0.02 - p1 * 0.03 + A.shake * 0.02;
  ctx.translate(A.shake * 10, sit * 120 + thud);
  ctx.rotate(lean);
  const by = -s.breath * 4 + B.sag * 10;
  const belly = 1 + s.breath * 0.015;

  // -------- torso: huge hunched body with a round belly
  const torso = [[-128, -528 + by], [-164, -470 + by], [-172, -370], [-158 * belly, -260], [-128, -196], [-60, -168], [0, -164], [60, -168], [128, -196], [158 * belly, -260], [172, -370], [164, -470 + by], [128, -528 + by], [70, -552 + by], [0, -544 + by], [-70, -552 + by]];
  blob(ctx, torso, 0.55);
  const tg = ctx.createRadialGradient(-50, -400, 20, 0, -340, 230);
  tg.addColorStop(0, C.skinL); tg.addColorStop(0.45, C.skin); tg.addColorStop(1, C.skinD);
  paint(ctx, { fill: tg, ink: INK, lw: 5, rim: RIM, rimA: 0.55, dark: '#0c100a', darkA: 0.5, cx: 0, cy: -350, R: 200, band: 26, ang: -0.8 });
  ctx.save(); blob(ctx, torso, 0.55); ctx.clip();
  // belly volume
  const bg = ctx.createRadialGradient(-20, -320, 10, 0, -280, 130 * belly);
  bg.addColorStop(0, rgba(C.skinL, 0.55)); bg.addColorStop(0.6, rgba(C.skinL, 0.1)); bg.addColorStop(1, rgba(C.skinD, 0.35));
  ctx.fillStyle = bg; ctx.beginPath(); ctx.ellipse(0, -280, 130 * belly, 110 * belly, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = rgba(C.skinD, 0.8); ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(0, -282, 128 * belly, 108 * belly, 0, 0.15, Math.PI - 0.15); ctx.stroke();
  // belly button
  ctx.beginPath(); ctx.moveTo(-6, -250); ctx.quadraticCurveTo(0, -244, 6, -250); ctx.lineWidth = 2.4; ctx.stroke();
  // chest plates (rock seams)
  ctx.strokeStyle = rgba(C.skinD, 0.75); ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-120, -470); ctx.lineTo(-80, -440); ctx.lineTo(-30, -452); ctx.lineTo(-10, -420);
  ctx.moveTo(120, -470); ctx.lineTo(84, -436); ctx.lineTo(36, -450); ctx.lineTo(14, -418);
  ctx.moveTo(-160, -340); ctx.lineTo(-130, -330); ctx.lineTo(-120, -290);
  ctx.moveTo(160, -330); ctx.lineTo(132, -320); ctx.lineTo(128, -270);
  ctx.stroke();
  // rocky texture specks
  if (q > 0) {
    for (let i = 0; i < 40; i++) {
      const px = -160 + RD[i] * 320, py = -530 + RD[i + 40] * 350, r = 1.5 + RD[i + 80] * 3;
      ctx.fillStyle = i % 2 ? rgba(C.skinD, 0.5) : rgba(C.skinL, 0.5);
      ctx.beginPath(); ctx.arc(px, py, r, 0, TAU); ctx.fill();
    }
  }
  // moss patches on the shoulders and flanks
  const mossPatch = (x, y, rx, ry, rot) => {
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, TAU);
    const g = ctx.createRadialGradient(x - rx * 0.3, y - ry * 0.4, 1, x, y, Math.max(rx, ry));
    g.addColorStop(0, C.mossL); g.addColorStop(0.6, C.moss); g.addColorStop(1, rgba(C.mossD, 0.0));
    ctx.fillStyle = g; ctx.fill();
  };
  mossPatch(-110, -520 + by, 70, 34, 0.3);
  mossPatch(110, -520 + by, 74, 34, -0.3);
  mossPatch(-160, -380, 30, 60, 0.1);
  mossPatch(150, -300, 26, 50, -0.1);
  // lichen rosettes
  for (let i = 0; i < 14; i++) {
    const px = -150 + RL[30 + i] * 300, py = -520 + RL[50 + i] * 260, r = 3 + RL[70 + i] * 6;
    ctx.fillStyle = i % 3 === 0 ? '#d98a3a' : i % 3 === 1 ? '#d6c25a' : '#b9c98a';
    ctx.beginPath(); ctx.arc(px, py, r, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,220,0.4)'; ctx.beginPath(); ctx.arc(px - r * 0.3, py - r * 0.3, r * 0.4, 0, TAU); ctx.fill();
  }
  // damage cracks (stone shows through)
  if (dmg > 0.05) {
    crack(ctx, -60, -480, 1.3, 120, 21, dmg * 1.3, '#151812', 3);
    crack(ctx, 90, -360, 2.2, 100, 22, dmg * 1.3 - 0.2, '#151812', 3);
    crack(ctx, -30, -220, -0.6, 80, 23, dmg * 1.3 - 0.45, '#151812', 2.6);
  }
  if (A.hit > 0.05) crack(ctx, 40, -470, 1.7, 160, 24, A.hit * 1.6, '#151812', 3.2);
  ctx.restore();
  if (q > 0) {
    furEdge(ctx, [[-180, -470 + by], [-150, -520 + by], [-100, -548 + by], [-50, -552 + by]], 10, rgba(C.mossL, 0.9), 2.2, 31, t * 1.5);
    furEdge(ctx, [[50, -552 + by], [100, -548 + by], [150, -520 + by], [180, -470 + by]], 10, rgba(C.mossL, 0.9), 2.2, 32, t * 1.5);
  }

  // -------- loincloth of hide with a rope belt
  const lc = Math.sin(t * 1.2) * 3;
  ctx.beginPath();
  ctx.moveTo(-150, -232); ctx.quadraticCurveTo(0, -206, 150, -232);
  ctx.lineTo(148, -170); ctx.lineTo(120, -130 + lc); ctx.lineTo(96, -152); ctx.lineTo(70, -112 + lc); ctx.lineTo(40, -140); ctx.lineTo(10, -100 + lc); ctx.lineTo(-20, -136);
  ctx.lineTo(-50, -106 + lc); ctx.lineTo(-80, -146); ctx.lineTo(-112, -120 + lc); ctx.lineTo(-140, -160); ctx.closePath();
  const hg = ctx.createLinearGradient(0, -232, 0, -100);
  hg.addColorStop(0, C.hide); hg.addColorStop(1, C.hideD);
  paint(ctx, { fill: hg, ink: INK, lw: 3.4, rim: '#d0b090', rimA: 0.4, dark: '#120a04', darkA: 0.5, cx: 0, cy: -170, R: 160, band: 14, ang: -0.8 });
  // fur tufts at the hem
  if (q > 0) furEdge(ctx, [[-140, -160], [-112, -120 + lc], [-80, -146], [-50, -106 + lc], [-20, -136], [10, -100 + lc], [40, -140], [70, -112 + lc], [96, -152], [120, -130 + lc]], 8, rgba('#3a2412', 0.8), 2, 41, t * 2);
  ctx.strokeStyle = 'rgba(30,18,8,0.5)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-90, -210); ctx.quadraticCurveTo(-96, -180, -88, -150); ctx.moveTo(30, -205); ctx.quadraticCurveTo(26, -170, 38, -142); ctx.moveTo(100, -215); ctx.quadraticCurveTo(108, -190, 100, -160); ctx.stroke();
  // rope belt
  ctx.beginPath(); ctx.moveTo(-152, -234); ctx.quadraticCurveTo(0, -208, 152, -234);
  ctx.lineWidth = 12; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 8; ctx.strokeStyle = mix('#a88a58', '#9a9a94', P); ctx.stroke();
  ctx.setLineDash([4, 6]); ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(60,40,20,0.55)'; ctx.stroke(); ctx.setLineDash([]);
  // knot with hanging ends
  ctx.beginPath(); ctx.arc(-40, -218, 9, 0, TAU); paint(ctx, { fill: mix('#a88a58', '#9a9a94', P), ink: INK, lw: 2.4 });
  ctx.lineWidth = 6; ctx.strokeStyle = INK; ctx.beginPath(); ctx.moveTo(-40, -212); ctx.quadraticCurveTo(-46 + lc, -190, -42 + lc * 1.5, -170); ctx.moveTo(-36, -212); ctx.quadraticCurveTo(-30 + lc, -194, -26 + lc * 1.5, -178); ctx.stroke();
  ctx.lineWidth = 3.5; ctx.strokeStyle = mix('#a88a58', '#9a9a94', P); ctx.stroke();

  // -------- necklace of boulders + the stolen cow bell
  const nsw = Math.sin(t * 1.1) * 3 + A.hit * 10 * Math.sin(A.t * 20) + A.cheer * 8 * Math.sin(t * 12);
  const neck = (u) => { const x = lerp(-110, 110, u); return [x * 1.15 + nsw * Math.sin(u * Math.PI), -470 + by + Math.sin(u * Math.PI) * 150]; };
  ctx.beginPath(); for (let i = 0; i <= 20; i++) { const [x, y] = neck(i / 20); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
  ctx.lineWidth = 6; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 3.5; ctx.strokeStyle = '#8a6a40'; ctx.stroke();
  const stones = [0.12, 0.25, 0.37, 0.63, 0.75, 0.88];
  for (let i = 0; i < stones.length; i++) {
    const [x, y] = neck(stones[i]);
    const r = 16 + (i % 3) * 4;
    blob(ctx, [[x - r, y], [x - r * 0.6, y - r * 0.8], [x + r * 0.4, y - r * 0.9], [x + r, y - r * 0.1], [x + r * 0.7, y + r * 0.8], [x - r * 0.3, y + r * 0.9]], 0.7);
    const g = ctx.createRadialGradient(x - r * 0.4, y - r * 0.4, 1, x, y, r * 1.2);
    g.addColorStop(0, '#c9c6bb'); g.addColorStop(0.55, '#8c8a82'); g.addColorStop(1, '#45443f');
    paint(ctx, { fill: g, ink: INK, lw: 2.8, rim: RIM, rimA: 0.5, cx: x, cy: y, R: r, band: 5, ang: -0.8 });
    ctx.fillStyle = i % 2 ? '#d6c25a' : '#d98a3a'; ctx.beginPath(); ctx.arc(x + r * 0.3, y + r * 0.2, 2.5 + (i % 2), 0, TAU); ctx.fill();
  }
  // bell
  const [bx0, by0] = neck(0.5);
  const bellA = Math.sin(t * 1.9) * 0.12 + nsw * 0.02 + A.cheer * Math.sin(t * 14) * 0.4 + A.hit * Math.sin(A.t * 25) * 0.5;
  ctx.save(); ctx.translate(bx0, by0); ctx.rotate(bellA);
  ctx.beginPath(); ctx.rect(-6, -4, 12, 10); paint(ctx, { fill: '#4a3a2a', ink: INK, lw: 2 });
  ctx.beginPath(); ctx.moveTo(-17, 6); ctx.lineTo(17, 6); ctx.lineTo(25, 52); ctx.quadraticCurveTo(0, 58, -25, 52); ctx.closePath();
  const bgr = ctx.createLinearGradient(-25, 0, 25, 0);
  bgr.addColorStop(0, '#6a4a14'); bgr.addColorStop(0.35, '#e8c060'); bgr.addColorStop(0.55, '#b88a2a'); bgr.addColorStop(1, '#4a3008');
  paint(ctx, { fill: bgr, ink: INK, lw: 3 });
  ctx.strokeStyle = 'rgba(70,40,5,0.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-21, 30); ctx.quadraticCurveTo(0, 33, 21, 30); ctx.stroke();
  ctx.fillStyle = rgba('#5f9f8c', 0.5); ctx.beginPath(); ctx.ellipse(14, 44, 6, 4, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, 53, 23, 5, 0, 0, TAU); ctx.fillStyle = '#1a1206'; ctx.fill();
  ctx.save(); ctx.rotate(-bellA * 1.6);
  ctx.beginPath(); ctx.arc(0, 56, 6, 0, TAU); paint(ctx, { fill: '#5a5048', ink: INK, lw: 2 });
  ctx.restore();
  glint(ctx, -9, 18, 8, '#fff6d0', 0.6 + 0.4 * Math.sin(t * 2.4));
  ctx.restore();
  const ring = A.cheer + A.hit + (s.mood === 'win' ? 0.6 : 0);
  if (ring > 0.1 && q > 0) {
    ctx.strokeStyle = rgba('#ffe9a0', clamp(ring) * (0.5 + 0.5 * Math.sin(t * 20))); ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(bx0, by0 + 40, 40, -0.6, 0.6); ctx.moveTo(bx0 + 50 * Math.cos(-0.6), by0 + 40 + 50 * Math.sin(-0.6)); ctx.arc(bx0, by0 + 40, 50, -0.6, 0.6);
    ctx.moveTo(bx0 - 40 * Math.cos(0.6), by0 + 40 - 40 * Math.sin(0.6)); ctx.arc(bx0, by0 + 40, 40, Math.PI - 0.6, Math.PI + 0.6); ctx.stroke();
  }

  // -------- head (sits low between the shoulders, pushed forward)
  const nod = F.tilt * 0 + A.defeat * 0.12 - A.cheer * 0.1 + p2 * 0.1;
  ctx.save();
  ctx.translate(6, -498 + by + nod * 50 + s.look.y * 4);
  ctx.rotate(F.tilt + s.look.x * 0.05 + Math.sin(t * 0.7) * 0.025 - A.hit * 0.12);
  ctx.translate(s.look.x * 4, -14);
  ctx.scale(1.3, 1.3);
  head(ctx, s, F, A, C, P, dmg, q);
  ctx.restore();

  // -------- arms
  const arm = (sx, sy, hx, hy, side) => {
    const [ex, ey] = elbowOut(sx, sy, hx, hy, 150, 140, side, 0.6);
    limb(ctx, sx, sy, ex, ey, 84, 70, side * 6);
    paint(ctx, { fill: C.skin, ink: INK, lw: 4.5, rim: RIM, rimA: 0.5, dark: C.skinD, darkA: 0.7, cx: (sx + ex) / 2, cy: (sy + ey) / 2, R: 60, band: 18, ang: -0.9 });
    limb(ctx, ex, ey, hx, hy, 72, 56, -side * 4);
    paint(ctx, { fill: C.skin, ink: INK, lw: 4.5, rim: RIM, rimA: 0.5, dark: C.skinD, darkA: 0.7, cx: (ex + hx) / 2, cy: (ey + hy) / 2, R: 60, band: 16, ang: -0.9 });
    // elbow knob & moss
    ctx.beginPath(); ctx.arc(ex, ey, 30, 0, TAU);
    paint(ctx, { fill: C.skin, ink: null, rim: C.skinL, rimA: 0.5, cx: ex, cy: ey, R: 30, band: 8, ang: -1 });
    ctx.fillStyle = rgba(C.moss, 0.85); ctx.beginPath(); ctx.ellipse((sx + ex) / 2, (sy + ey) / 2 - 16, 24, 12, Math.atan2(ey - sy, ex - sx), 0, TAU); ctx.fill();
    if (q > 0) {
      ctx.fillStyle = '#d6c25a'; ctx.beginPath(); ctx.arc(lerp(ex, hx, 0.4) + 10, lerp(ey, hy, 0.4), 4, 0, TAU); ctx.arc(lerp(ex, hx, 0.6) - 8, lerp(ey, hy, 0.6), 3, 0, TAU); ctx.fill();
      ctx.strokeStyle = rgba(C.skinD, 0.8); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(lerp(sx, ex, 0.3) - 18, lerp(sy, ey, 0.3)); ctx.lineTo(lerp(sx, ex, 0.4), lerp(sy, ey, 0.4) + 6); ctx.lineTo(lerp(sx, ex, 0.5) + 14, lerp(sy, ey, 0.5)); ctx.stroke();
    }
    if (dmg > 0.3) crack(ctx, ex, ey, Math.atan2(hy - ey, hx - ex), 60, 50 + side, (dmg - 0.3) * 1.6, '#151812', 2.4);
    return [ex, ey];
  };
  // club arm (viewer's left)
  const swing = atk && p2 > 0 && p3 < 1;
  if (swing) {
    ctx.save(); ctx.lineCap = 'round';
    const a1 = lerp(-Math.PI / 2 - 0.9, 0.95, p2), a0 = Math.max(-Math.PI / 2 - 0.9, a1 - 1.3);
    for (let k = 0; k < 4; k++) {
      ctx.beginPath(); ctx.arc(-10, -470, 330 - k * 26, a0 + k * 0.15, a1);
      ctx.lineWidth = 10 - k * 2; ctx.strokeStyle = rgba('#f0f4f0', (0.35 - k * 0.07) * (1 - p3)); ctx.stroke();
    }
    ctx.restore();
  }
  const clubFirst = B.ca > 0; // resting on the ground: club behind the arm
  if (clubFirst) club(ctx, B.cx, B.cy, B.ca, t, C, q, P);
  arm(-148, -478 + by, B.cx, B.cy, -1);
  if (!clubFirst) club(ctx, B.cx, B.cy, B.ca, t, C, q, P);
  stoneHand(ctx, B.cx, B.cy, B.ca - Math.PI / 2, 1, 0, 0, C, 1.25);
  // free arm (viewer's right)
  let la = B.la;
  if (s.mood === 'think') la += Math.sin(t * 7) * 0.12;            // scratching the head
  if (s.mood === 'taunt') la += Math.sin(t * 10) * 0.08;           // "nyah nyah" thumb on the nose
  const lsp = s.mood === 'taunt' ? 1 + Math.sin(t * 12) * 0.3 : B.ls;
  arm(148, -478 + by, B.lx, B.ly, 1);
  stoneHand(ctx, B.lx, B.ly, la, B.lc, B.lp, lsp, C, 1.25);
  // -------- birch saplings and the nest on the shoulders (behind the head)
  const leafK = 1 - dmg * 0.55 - A.defeat * 0.2;
  birch(ctx, 138, -528 + by, 160, t, 0, C, P, leafK, q);
  birch(ctx, 172, -500 + by, 110, t, 1.7, C, P, leafK, q);
  if (q > 0) birch(ctx, 112, -540 + by, 80, t, 3.1, C, P, leafK, q);
  nestAndBird(ctx, -142, -532 + by, t, A, C, P, q, s.mood);

  ctx.restore(); // body transform

  // -------- fx
  // ground slam: dust and pebbles
  if (atk && A.release > 0) {
    const k = easeOut(seg(A.release, 0, 0.7)), a = 1 - smooth(seg(A.release, 0.25, 1));
    const gx = 60 + Math.cos(1.0) * 250;
    for (let i = 0; i < 7; i++) {
      const dx = (i - 3) * 30 * (0.5 + k), r = 30 + k * 50 + (i % 3) * 10;
      const g = ctx.createRadialGradient(gx + dx, -20 - k * 30, 0, gx + dx, -20 - k * 30, r);
      g.addColorStop(0, rgba('#b8a888', 0.5 * a)); g.addColorStop(1, rgba('#b8a888', 0));
      ctx.fillStyle = g; ctx.fillRect(gx + dx - r, -20 - k * 30 - r, r * 2, r * 2);
    }
    for (let i = 0; i < 10; i++) {
      const vx = (RP[i] - 0.5) * 300, vy = -200 - RP[i + 10] * 200, tt = k * 0.9;
      const x = gx + vx * tt, y = -10 + vy * tt + 400 * tt * tt;
      if (y > 0) continue;
      ctx.beginPath(); ctx.arc(x, y, 4 + RP[i + 20] * 5, 0, TAU); paint(ctx, { fill: '#7a786e', ink: INK, lw: 1.5 });
    }
  }
  // entrance dust from stomping feet
  if (ent > 0.02 && q > 0) mist(ctx, RR, t * 3, 420 * ent, -30, 360, 60, 6, '#c8b898', 0.4 * ent, 30);
  // falling pebbles & stone dust when damaged / hit
  if (dmg > 0.2) particles(ctx, RP, { n: Math.floor(dmg * 10), x: 0, y: -520, w: 300, h: 520, speed: -0.4, size: 4, color: '#8a8a82', alpha: 0.9, t, shape: 'dot' });
  if (s.action === 'hit') {
    const k = easeOut(A.t), a = 1 - A.t;
    for (let i = 0; i < 10; i++) {
      const an = -Math.PI * 0.85 + i * 0.19, d = 60 + k * 130;
      ctx.beginPath(); ctx.arc(Math.cos(an) * d, -380 + Math.sin(an) * d * 0.8 + k * k * 80, 5 + (i % 3) * 2, 0, TAU);
      ctx.fillStyle = rgba('#9a9890', a); ctx.fill();
    }
    mist(ctx, RR, t, 0, -400, 260, 120, 4, '#c8c4b8', 0.35 * a, 10);
  }
  // defeat: settling stone dust and a few leaves drifting down
  if (A.defeat > 0.4) {
    const a = smooth(seg(A.defeat, 0.4, 1));
    if (q > 0) mist(ctx, RR, t, 0, -60, 420, 90, 5, '#c8c4b8', 0.25 * a, 6);
    particles(ctx, RL, { n: 8, x: 110, y: -520, w: 160, h: 520, speed: -0.12, size: 5, color: '#a8b860', alpha: 0.85 * a, sway: 40, t, shape: 'dot' });
  }
  ctx.restore();
  void glow; void ellipse; void moodAmt; void bump;
}

export default {
  id: 'troll',
  name: { en: 'Grumle the Mountain Troll', sv: 'Grumle bergatrollet' },
  title: { en: 'Lord of the Stormy Fjord', sv: 'Herre över den stormiga fjorden' },
  bio: {
    en: 'Grumle has slept beneath the same fjord cliff for three hundred years, and a little birch grove has sprouted on his shoulders. He looks slow and dim, but he plays tafl with the patience of a mountain.',
    sv: 'Grumle har sovit under samma fjordklippa i trehundra år, och nu växer en liten björkdunge på hans axlar. Han ser trög och dum ut, men han spelar tafl med ett bergs tålamod.',
  },
  lines: {
    greet: {
      en: ['Hrrm. Tiny human want to play stones? Troll like stones.', 'Welcome to my fjord. Mind the bird. She bites.', 'Troll not stupid. Troll just... slow. Like glacier!', 'You bring snacks? No? Then we play.', 'Hoho! New opponent. Last one ran home crying. Rude.'],
      sv: ['Hrrm. Liten människa vill spela sten? Troll tycker om sten.', 'Välkommen till min fjord. Akta fågeln. Hon nyps.', 'Troll inte dum. Troll bara ... långsam. Som glaciär!', 'Har du med dig fika? Nej? Då spelar vi.', 'Hoho! Ny motståndare. Förra sprang gråtande hem. Oförskämt.'],
    },
    taunt: {
      en: ['BONK! Your piece go squish.', 'Troll count to one. You lose one!', 'Hehe. Troll trick you. Troll very clever.', 'Into my pocket. Troll collect them.', 'Cow bell says: ding-dong, you wrong!'],
      sv: ['PANG! Din pjäs blev mos.', 'Troll räknar till ett. Du förlorar en!', 'Hehe. Troll lurade dig. Troll väldigt smart.', 'Ner i fickan. Troll samlar på dem.', 'Koskällan säger: pling-plong, det blev fel!'],
    },
    worried: {
      en: ['Hey! That was troll\'s piece! Give back!', 'Ow. Troll feel... stony.', 'Hmm. Troll need think. This take a while.', 'Is sun coming up? Troll feel stiff.', 'You cheating? Troll cannot count that high.'],
      sv: ['Hallå! Det var trollets pjäs! Ge tillbaka!', 'Aj. Troll känner sig ... stenig.', 'Hmm. Troll måste tänka. Det tar en stund.', 'Går solen upp? Troll känner sig stel.', 'Fuskar du? Troll kan inte räkna så högt.'],
    },
    lose: {
      en: ['Troll turn to stone... nice view, at least.', 'Bah! Troll go back under bridge.', 'You win. Troll take long nap. Hundred years, maybe.', 'Bird... you stay with me, yes?', 'Clever little human. Too clever. Troll head hurts.'],
      sv: ['Troll blir sten ... fin utsikt i alla fall.', 'Bah! Troll går tillbaka under bron.', 'Du vinner. Troll tar lång tupplur. Hundra år kanske.', 'Fågel ... du stannar hos mig, va?', 'Smart liten människa. För smart. Trollhuvud gör ont.'],
    },
    win: {
      en: ['HOHO! Troll win! Troll smartest in whole fjord!', 'Ding-ding-ding! Victory bell!', 'You play like moss. Very soft.', 'Troll dance now. Ground shake. Sorry.', 'Again? Troll have all day. All century.'],
      sv: ['HOHO! Troll vinner! Troll smartast i hela fjorden!', 'Pling-pling-pling! Segerklockan!', 'Du spelar som mossa. Väldigt mjukt.', 'Nu dansar troll. Marken skakar. Förlåt.', 'Igen? Troll har hela dagen. Hela århundradet.'],
    },
  },
  color: '#7a9a4a',
  boss: true,
  height: 660,
  width: 520,
  head: { x: 6, y: -500, r: 84 },
  draw,
};
