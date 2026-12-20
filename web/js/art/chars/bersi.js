// Bersi Bear-Shirt: a huge, comically furious berserker of the raid party.
// Bear pelt with the bear's head as a hood, bare woad-painted arms, two
// bearded axes, wild eyes, and a shield whose rim he chews when angry.
import {
  INK, paint, vg, hg, rg, metal, glint, folds, floorShadow, furEdge, furFill, fluff, haft,
  trim, trimPath, arm, hand, leg, braid, strands, rig, faceParams, face, nose, ear, steam, sparkles, armRing,
  clamp, lerp, smooth, easeOut, bump, shade, rgba, mix, ellipse, circle, limb, curve, TAU,
} from './_kitB.js';

const SKIN = '#eab48c';
const WOAD = '#2d5fae';
const BEAR = '#6b4329', BEAR_L = '#9a6a42', BEAR_D = '#3a2416';
const HAIR = '#c4501e', HAIR_D = '#7a2a0e', HAIR_L = '#f08a3e';
const TROUS = '#8c3a2a', TROUS2 = '#5c4030', WRAP = '#b8a27c', BOOT = '#4e3220';
const IRON = '#8a9097';

// ---------------------------------------------------------------- props

function axe(ctx, x, y, ang, q, t, long = 118) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  haft(ctx, -22, 0, long, 0, 10, '#a8743e', { q, seed: 13 });
  if (q > 0) {
    // leather wrap near the hand
    ctx.beginPath();
    for (let u = -18; u < 14; u += 4) { ctx.moveTo(u, -5); ctx.lineTo(u + 3, 5); }
    ctx.strokeStyle = 'rgba(40,20,8,0.55)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
  // bearded axe head at the far end (blade toward -y)
  const hx = long - 14;
  ctx.beginPath();
  ctx.moveTo(hx - 8, -6);
  ctx.lineTo(hx - 6, -22);
  ctx.quadraticCurveTo(hx - 16, -40, hx - 22, -58);
  ctx.quadraticCurveTo(hx + 8, -56, hx + 26, -46);
  ctx.quadraticCurveTo(hx + 18, -26, hx + 12, -8);
  ctx.lineTo(hx + 12, 7);
  ctx.lineTo(hx - 8, 7);
  ctx.closePath();
  paint(ctx, metal(ctx, hx - 22, -58, hx + 26, 0, IRON), { box: [hx - 22, -58, hx + 26, 7], q, sw: 8, shade: 0.3, rim: '#eef4ff' });
  if (q > 0) {
    // bright honed edge
    ctx.beginPath();
    ctx.moveTo(hx - 20, -55);
    ctx.quadraticCurveTo(hx + 4, -54, hx + 24, -45);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    // inlaid silver knotwork line
    ctx.beginPath();
    ctx.moveTo(hx - 4, -12);
    ctx.quadraticCurveTo(hx + 2, -26, hx - 6, -36);
    ctx.quadraticCurveTo(hx + 6, -34, hx + 10, -24);
    ctx.strokeStyle = 'rgba(230,235,245,0.7)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    glint(ctx, hx + 6, -50, 8, 0.5 + 0.5 * Math.sin(t * 2.7));
  }
  ctx.restore();
}

function shield(ctx, x, y, r, q, t, rot = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  circle(ctx, 0, 0, r);
  ctx.fillStyle = '#efe6d2';
  ctx.fill();
  ctx.save();
  ctx.clip();
  // red swirl quarters
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, r, a, a + TAU / 8);
    ctx.quadraticCurveTo(Math.cos(a + 0.6) * r * 0.5, Math.sin(a + 0.6) * r * 0.5, 0, 0);
  }
  ctx.fillStyle = '#b4282c';
  ctx.fill();
  const g = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
  g.addColorStop(0, 'rgba(255,255,255,0.25)');
  g.addColorStop(0.6, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,0.35)');
  ctx.fillStyle = g;
  ctx.fillRect(-r, -r, r * 2, r * 2);
  if (q > 0) {
    ctx.beginPath();
    for (let i = -3; i <= 3; i++) { ctx.moveTo(i * r * 0.28, -r); ctx.lineTo(i * r * 0.28 - 2, r); }
    ctx.strokeStyle = 'rgba(60,30,20,0.25)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  ctx.restore();
  // rim, chewed at the top
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.lineWidth = 8;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#8a6a44';
  ctx.stroke();
  if (q > 0) {
    // bite marks
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i - 2) * 0.16;
      ellipse(ctx, Math.cos(a) * r, Math.sin(a) * r, 3, 2.2, a);
      ctx.fillStyle = '#3a2416';
      ctx.fill();
    }
    ctx.beginPath();
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU;
      ctx.moveTo(Math.cos(a) * (r - 2.5), Math.sin(a) * (r - 2.5));
      ctx.lineTo(Math.cos(a) * (r + 2.5), Math.sin(a) * (r + 2.5));
    }
    ctx.strokeStyle = '#4a3220';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  circle(ctx, 0, 0, r * 0.25);
  ctx.fillStyle = rg(ctx, 0, 0, r * 0.25, IRON, 0.6, 0.45);
  ctx.fill();
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = INK;
  ctx.stroke();
  glint(ctx, -r * 0.07, -r * 0.09, r * 0.14, 0.7 + 0.3 * Math.sin(t * 1.9));
  ctx.restore();
}

function woadSpiral(ctx, x, y, r, a) {
  ctx.beginPath();
  for (let k = 0; k <= 26; k++) {
    const u = k / 26, ang = a + u * TAU * 1.6, rr = r * (0.15 + u * 0.85);
    const px = x + Math.cos(ang) * rr, py = y + Math.sin(ang) * rr;
    if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.stroke();
}

// ---------------------------------------------------------------- body

function pelt(ctx, R, t, q) {
  // bear pelt cape behind the body
  const sw = Math.sin(t * 1.0) * 4, sw2 = Math.sin(t * 1.0 + 1.2) * 5;
  const pts = [[-70, -150], [-92, -100], [-100 + sw, -20], [-104 + sw2, 60], [-70, 72], [-40, 62], [0, 74], [40, 62], [70, 72], [104 + sw2, 60], [100 + sw, -20], [92, -100], [70, -150]];
  fluff(ctx, pts, 5, 11, 3);
  paint(ctx, hg(ctx, -104, 104, BEAR, 0.15, 0.45), { box: [-104, -150, 104, 74], q, sw: 26, shade: 0.4, rim: '#ffcf9a' });
  if (q > 0) {
    ctx.save();
    fluff(ctx, pts, 5, 11, 3);
    ctx.clip();
    furFill(ctx, -104, -150, 104, 74, { n: 110, len: 12, ang: 1.6, color: rgba(BEAR_D, 0.5), seed: 5 });
    furFill(ctx, -104, -150, 104, 74, { n: 60, len: 10, ang: 1.5, color: rgba(BEAR_L, 0.45), seed: 6 });
    ctx.restore();
    // hind paws dangling at the bottom corners
    for (const sd of [-1, 1]) {
      ellipse(ctx, sd * 92 + sw2 * 0.5, 74, 14, 10);
      paint(ctx, BEAR_D, { q, rim: null, lw: 2 });
      ctx.beginPath();
      for (let i = -1; i <= 1; i++) { ctx.moveTo(sd * 92 + i * 6 + sw2 * 0.5, 80); ctx.lineTo(sd * 92 + i * 7 + sw2 * 0.5, 90); }
      ctx.strokeStyle = '#efe4cc';
      ctx.lineWidth = 2.4;
      ctx.stroke();
    }
  }
}

function torso(ctx, R, t, q) {
  const b = R.breath * 2.2;
  // bare chest and big belly
  ctx.beginPath();
  ctx.moveTo(-30, -150 - b);
  ctx.quadraticCurveTo(-70, -146 - b, -74, -116 - b);
  ctx.bezierCurveTo(-76, -80, -70, -60, -66, -36);
  ctx.bezierCurveTo(-64, -10, -50, 0, -40, 4);
  ctx.lineTo(40, 4);
  ctx.bezierCurveTo(50, 0, 64, -10, 66, -36);
  ctx.bezierCurveTo(70, -60, 76, -80, 74, -116 - b);
  ctx.quadraticCurveTo(70, -146 - b, 30, -150 - b);
  ctx.closePath();
  const g = ctx.createRadialGradient(-20, -80, 10, 0, -60, 100);
  g.addColorStop(0, shade(SKIN, 0.16));
  g.addColorStop(0.6, SKIN);
  g.addColorStop(1, shade(SKIN, -0.3));
  paint(ctx, g, { box: [-76, -150, 76, 4], q, sw: 26, shade: 0.4, rim: '#ffe0bc' });
  if (q > 0) {
    // pecs, belly button, chest hair
    ctx.beginPath();
    ctx.moveTo(-50, -86); ctx.quadraticCurveTo(-26, -76, -4, -88);
    ctx.moveTo(50, -86); ctx.quadraticCurveTo(26, -76, 4, -88);
    ctx.moveTo(-4, -26); ctx.quadraticCurveTo(0, -22, 4, -26);
    ctx.strokeStyle = rgba(shade(SKIN, -0.45), 0.55);
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    for (let i = 0; i < 24; i++) {
      const x = -24 + (i % 8) * 7 + (i > 15 ? 3 : 0), y = -114 + Math.floor(i / 8) * 9 + (i % 2) * 3;
      ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 3, y - 3, x + 2, y - 7);
    }
    for (let i = 0; i < 6; i++) { const y = -70 + i * 8; ctx.moveTo(-2, y); ctx.quadraticCurveTo(1, y - 3, 0, y - 6); }
    ctx.strokeStyle = rgba(HAIR_D, 0.6);
    ctx.lineWidth = 1.2;
    ctx.stroke();
    // woad triskele on the belly
    ctx.strokeStyle = rgba(WOAD, 0.8);
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) woadSpiral(ctx, Math.cos(i * TAU / 3 - 1.57) * 9, -46 + Math.sin(i * TAU / 3 - 1.57) * 9, 9, i * TAU / 3);
  }
  // broad belt
  ctx.beginPath();
  ctx.moveTo(-60, -14);
  ctx.quadraticCurveTo(0, -2, 60, -14);
  ctx.lineTo(56, 8);
  ctx.quadraticCurveTo(0, 18, -56, 8);
  ctx.closePath();
  paint(ctx, vg(ctx, -14, 16, '#4a3020', 0.3, 0.3), { box: [-60, -14, 60, 16], q, sw: 8 });
  ctx.beginPath();
  ctx.ellipse(0, 4, 13, 10, 0, 0, TAU);
  paint(ctx, metal(ctx, -13, -6, 13, 14, '#c99a44'), { q, rim: null, lw: 2.2 });
  if (q > 0) {
    ctx.beginPath();
    ctx.arc(0, 4, 6, 0, TAU);
    ctx.strokeStyle = 'rgba(80,50,10,0.7)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    glint(ctx, -5, 0, 5, 0.7);
  }
}

function bearPaws(ctx, R, t, q) {
  // forelegs of the pelt over the shoulders, knotted on the chest
  const b = R.breath * 2.2;
  for (const sd of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(sd * 70, -150 - b);
    ctx.bezierCurveTo(sd * 60, -120, sd * 30, -110, sd * 12, -104);
    ctx.lineTo(sd * 8, -88);
    ctx.bezierCurveTo(sd * 34, -92, sd * 70, -110, sd * 86, -130 - b);
    ctx.closePath();
    paint(ctx, hg(ctx, sd < 0 ? -86 : 8, sd < 0 ? -8 : 86, BEAR, 0.2, 0.35), { box: [-86, -150, 86, -88], q, sw: 12, shade: 0.35, rim: '#ffcf9a' });
    if (q > 0) furEdge(ctx, [[sd * 86, -130 - b], [sd * 60, -106], [sd * 34, -94], [sd * 10, -88]], { side: sd, len: 8, step: 3, color: BEAR_D, lw: 1.5, seed: 30 + sd });
    // paw with claws hanging from the knot
    const px = sd * 16, py = -84 + Math.sin(t * 2 + sd) * 1.5;
    ellipse(ctx, px, py, 13, 11);
    paint(ctx, rg(ctx, px, py, 13, BEAR, 0.2, 0.35), { q, rim: null, lw: 2 });
    ctx.beginPath();
    for (let i = -1.5; i <= 1.5; i++) {
      ctx.moveTo(px + i * 6, py + 8);
      ctx.quadraticCurveTo(px + i * 6.5, py + 16, px + i * 6 - sd * 2, py + 20);
    }
    ctx.lineCap = 'round';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.2;
    ctx.stroke();
    ctx.strokeStyle = '#f1e8d2';
    ctx.lineWidth = 2.4;
    ctx.stroke();
  }
  // knot
  ellipse(ctx, 0, -96, 12, 10);
  paint(ctx, rg(ctx, 0, -96, 12, BEAR_L, 0.2, 0.4), { q, rim: null, lw: 2 });
}

function bearHood(ctx, s, q, t, rage) {
  // bear head worn as a hood (head space; his face is below y = -22)
  for (const sd of [-1, 1]) {
    // ears
    circle(ctx, sd * 46, -68, 13);
    paint(ctx, rg(ctx, sd * 46, -68, 13, BEAR, 0.2, 0.4), { q, rim: null, lw: 2.2 });
    circle(ctx, sd * 46, -66, 6.5);
    ctx.fillStyle = '#4a2c1c';
    ctx.fill();
  }
  const crown = [[-62, 30], [-64, -20], [-50, -62], [-20, -80], [20, -80], [50, -62], [64, -20], [62, 30], [44, 34], [40, -14], [0, -22], [-40, -14], [-44, 34]];
  fluff(ctx, crown, 4, 9, 9);
  paint(ctx, rg(ctx, -14, -50, 80, BEAR, 0.22, 0.4), { box: [-64, -80, 64, 34], q, sw: 18, shade: 0.4, rim: '#ffcf9a' });
  if (q > 0) {
    ctx.save();
    fluff(ctx, crown, 4, 9, 9);
    ctx.clip();
    furFill(ctx, -64, -84, 64, 36, { n: 90, len: 9, ang: -1.6, color: rgba(BEAR_D, 0.5), seed: 15, bend: (x) => x * 0.01 });
    furFill(ctx, -64, -84, 64, 36, { n: 50, len: 8, ang: -1.5, color: rgba(BEAR_L, 0.5), seed: 16 });
    ctx.restore();
  }
  // bear's brow and glassy eyes
  for (const sd of [-1, 1]) {
    ellipse(ctx, sd * 22, -54, 6, 5);
    ctx.fillStyle = '#120a06';
    ctx.fill();
    circle(ctx, sd * 22 - 2, -56, 1.8);
    ctx.fillStyle = rage > 0.5 ? '#ffb070' : '#ffffff';
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(sd * 12, -62);
    ctx.quadraticCurveTo(sd * 22, -66, sd * 31, -60);
    ctx.strokeStyle = BEAR_D;
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  // muzzle toward the viewer
  ellipse(ctx, 0, -34, 24, 17);
  paint(ctx, rg(ctx, -4, -38, 24, '#b08458', 0.25, 0.35), { box: [-24, -51, 24, -17], q, sw: 10, shade: 0.3, lw: 2.2 });
  ellipse(ctx, 0, -42, 10, 7);
  paint(ctx, vg(ctx, -49, -35, '#1c120c', 0.3, 0.1), { q, rim: null, lw: 1.6 });
  circle(ctx, -3, -44.5, 2);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fill();
  // upper fangs over his brow
  ctx.beginPath();
  ctx.moveTo(-20, -24);
  ctx.quadraticCurveTo(0, -18, 20, -24);
  ctx.strokeStyle = '#4a2c1c';
  ctx.lineWidth = 4;
  ctx.stroke();
  for (const sd of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(sd * 15, -24);
    ctx.quadraticCurveTo(sd * 13, -14, sd * 11, -10);
    ctx.lineTo(sd * 9, -22);
    ctx.closePath();
    paint(ctx, '#f3ead6', { q, rim: null, lw: 1.4 });
  }
}

function headFront(ctx, s, P, R, q, rage, biting) {
  const t = s.t;
  // wild hair from under the pelt at the sides
  const hf = Math.sin(t * 3) * 2 * (1 + rage);
  for (const sd of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(sd * 40, -20);
    ctx.lineTo(sd * (62 + hf), -8);
    ctx.lineTo(sd * 50, 0);
    ctx.lineTo(sd * (66 - hf), 14);
    ctx.lineTo(sd * 50, 16);
    ctx.lineTo(sd * (60 + hf), 32);
    ctx.lineTo(sd * 40, 26);
    ctx.closePath();
    paint(ctx, vg(ctx, -20, 32, HAIR, 0.25, 0.3), { q, rim: null, lw: 2 });
  }
  ear(ctx, -40, 4, 13, SKIN, -1, INK, q);
  ear(ctx, 40, 4, 13, SKIN, 1, INK, q);
  // broad face
  ctx.beginPath();
  ctx.moveTo(0, -30);
  ctx.bezierCurveTo(28, -30, 42, -18, 42, 4);
  ctx.bezierCurveTo(42, 26, 34, 44, 18, 52);
  ctx.quadraticCurveTo(0, 58, -18, 52);
  ctx.bezierCurveTo(-34, 44, -42, 26, -42, 4);
  ctx.bezierCurveTo(-42, -18, -28, -30, 0, -30);
  ctx.closePath();
  const red = rage * 0.35;
  const sk = mix(SKIN, '#e0584a', red);
  const fg = ctx.createRadialGradient(-12, -4, 6, 0, 8, 58);
  fg.addColorStop(0, shade(sk, 0.15));
  fg.addColorStop(0.6, sk);
  fg.addColorStop(1, shade(sk, -0.3));
  paint(ctx, fg, { box: [-42, -30, 42, 58], q, sw: 16, shade: 0.3, rim: '#ffe0bc' });
  if (q > 0) {
    // woad war-band across the eyes
    ctx.save();
    ctx.clip();
    ctx.beginPath();
    ctx.moveTo(-44, -16);
    ctx.quadraticCurveTo(0, -10, 44, -16);
    ctx.lineTo(44, 6);
    ctx.quadraticCurveTo(0, 12, -44, 6);
    ctx.closePath();
    ctx.fillStyle = rgba(WOAD, 0.75);
    ctx.fill();
    // bear-shadow on the forehead
    const hs = ctx.createLinearGradient(0, -30, 0, -12);
    hs.addColorStop(0, 'rgba(40,15,10,0.5)');
    hs.addColorStop(1, 'rgba(40,15,10,0)');
    ctx.fillStyle = hs;
    ctx.fillRect(-44, -30, 88, 18);
    ctx.restore();
    // a scar on the cheek
    ctx.beginPath();
    ctx.moveTo(24, 14); ctx.lineTo(32, 26);
    ctx.strokeStyle = rgba('#f6d6c0', 0.9);
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  // beard (big, red, with two braids)
  const bs = Math.sin(t * 1.6) * 2 + R.hitShake * 0.4;
  for (const sd of [-1, 1]) {
    braid(ctx, [[sd * 14, 66], [sd * 16 + bs, 90], [sd * 15 + bs * 1.4, 116]], 13, 9, HAIR, { q, tie: '#9aa0a8', flick: bs });
  }
  ctx.beginPath();
  ctx.moveTo(-42, 8);
  ctx.bezierCurveTo(-46, 40, -36, 70, -14 + bs, 80);
  ctx.quadraticCurveTo(0, 86, 14 + bs, 80);
  ctx.bezierCurveTo(36, 70, 46, 40, 42, 8);
  ctx.bezierCurveTo(36, 26, 24, 30, 12, 30);
  ctx.quadraticCurveTo(0, 26, -12, 30);
  ctx.bezierCurveTo(-24, 30, -36, 26, -42, 8);
  ctx.closePath();
  paint(ctx, hg(ctx, -46, 46, HAIR, 0.2, 0.35), { box: [-46, 8, 46, 86], q, sw: 14, shade: 0.35, rim: '#ffc890' });
  if (q > 0) {
    strands(ctx, [[-34, 20], [-30, 50], [-14 + bs, 78]], 5, 12, rgba(HAIR_D, 0.65), 1.2, 0.5);
    strands(ctx, [[34, 20], [30, 50], [14 + bs, 78]], 5, 12, rgba(HAIR_D, 0.65), 1.2, 0.5);
    strands(ctx, [[-20, 34], [-12, 60], [-4 + bs, 80]], 3, 10, rgba(HAIR_L, 0.6), 1.2, 0.5);
  }
  // face features: wild eyes
  const F = {
    ex: 17, ey: -4, er: 11, eh: 10, iris: '#7ab0d8', skin: sk, lidC: shade(WOAD, 0.1), lash: false, irisR: 0.5,
    browC: HAIR_D, browW: 24, browT: 6.5, browY: 13, browArch: 0.4, bushy: true,
    mouthY: 40, mouthW: 22, lip: '#b8584e', cheekX: 26, cheekY: 18, cheekC: '#e0503a', noVein: true,
  };
  if (biting) P = { ...P, mouth: 'teeth', open: 0 };
  face(ctx, s, P, F);
  // moustache
  for (const sd of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(sd * 2, 26);
    ctx.bezierCurveTo(sd * 16, 20, sd * 26, 28, sd * 30, 42);
    ctx.quadraticCurveTo(sd * 22, 40, sd * 18, 34);
    ctx.quadraticCurveTo(sd * 10, 32, sd * 1, 34);
    ctx.closePath();
    paint(ctx, hg(ctx, sd < 0 ? -30 : 0, sd < 0 ? 0 : 30, HAIR, 0.25, 0.3), { q, rim: null, lw: 1.8 });
  }
  // broken nose
  nose(ctx, 1, 18, 14, sk, 'big');
  if (q > 0) {
    ctx.beginPath();
    ctx.moveTo(-3, 4); ctx.quadraticCurveTo(2, 8, -1, 12);
    ctx.strokeStyle = rgba(shade(SKIN, -0.4), 0.7);
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  // comic rage: steam from the ears
  steam(ctx, -50, -2, -1, t, rage, 11);
  steam(ctx, 50, -2, 1, t + 0.33, rage, 11);
  if (s.mood === 'win') sparkles(ctx, 0, -40, 96, t, 0.9, 6);
}

// ---------------------------------------------------------------- main draw

function draw(ctx, s) {
  const q = s.quality, t = s.t;
  const R = rig(s);
  const P = faceParams(s, {
    idle: { mouth: 'flat', brow: -0.2, tilt: 0.25, pupil: 0.36, lid: 0, squint: 0 },
    happy: { mouth: 'grin', happy: 1, open: 0.7 },
    angry: { brow: -1, tilt: 0.7, pupil: 0.28, lid: 0, squint: 0, vein: 0 },
    taunt: { mouth: 'grin', open: 0.3, asym: 0.8, pupil: 0.35 },
    sad: { mouth: 'frown', open: 0.35, tear: 0.9 },
    think: { mouth: 'flat', asym: 1, lid: 0.5 },
  });
  const rage = Math.max(s.mood === 'angry' ? smooth(s.moodT / 0.4) : 0, s.action === 'attack' ? bump(s.actionT) : 0);
  const biting = s.mood === 'angry' && !s.action;
  ctx.save();
  floorShadow(ctx, 110, 15, 0.4, R.dx);
  ctx.globalAlpha *= R.alpha;
  const rshake = rage * Math.sin(t * 47) * 2.2;
  ctx.translate(R.dx + R.hitShake + R.shake + rshake, 0);
  const kneel = R.kneel;
  const huff = s.mood === 'idle' ? Math.max(0, Math.sin(t * 1.7)) * 2 : 0;
  const hipY = -152 + kneel * 70 - R.bob + R.slump * 3 - (s.mood === 'happy' ? Math.abs(Math.sin(t * 8)) * 4 : 0);
  const lean = R.lean + rage * 0.04;

  // pose targets (torso space)
  const lerp2 = (A, B, k) => [lerp(A[0], B[0], k), lerp(A[1], B[1], k)];
  // shield (viewer left)
  let L = [-92, -40];
  L = lerp2(L, [-84, -28], clamp(R.slump));
  L = lerp2(L, [-110, -100], R.armsOut * (1 - R.armsUp));
  L = lerp2(L, [-96, -248], R.armsUp);
  L = lerp2(L, [-26, -96], R.flinch);
  L = lerp2(L, [-90, -8], kneel);
  // chewing: shield up to the mouth
  const bite = biting ? smooth(s.moodT / 0.4) : 0;
  L = lerp2(L, [-6, -62], bite);
  // axe (viewer right)
  let Rh = [92, -40], ax = -1.35;
  Rh = lerp2(Rh, [86, -26], clamp(R.slump)); ax = lerp(ax, -0.9, clamp(R.slump));
  Rh = lerp2(Rh, [58, -128], R.think); ax = lerp(ax, -1.1, R.think);
  Rh = lerp2(Rh, [100, -160], R.hip); ax = lerp(ax, -1.65, R.hip);
  Rh = lerp2(Rh, [112, -96], R.armsOut * (1 - R.armsUp)); ax = lerp(ax, -0.8, R.armsOut * (1 - R.armsUp));
  Rh = lerp2(Rh, [92, -250], R.armsUp); ax = lerp(ax, -1.75, R.armsUp);
  Rh = lerp2(Rh, [118, -112], R.point); ax = lerp(ax, -0.25, R.point);
  Rh = lerp2(Rh, [104, -82], bite); ax = lerp(ax, -1.0 + Math.sin(t * 9) * 0.25, bite);
  if (s.action === 'attack') {
    const at = s.actionT;
    const wind = smooth(at / 0.35) * (1 - smooth((at - 0.35) / 0.12));
    const chop = smooth((at - 0.35) / 0.12) * (1 - smooth((at - 0.75) / 0.25));
    Rh = lerp2(Rh, [50, -250], wind); ax = lerp(ax, -2.6, wind);
    Rh = lerp2(Rh, [118, -70], chop); ax = lerp(ax, 0.35, chop);
  }
  Rh = lerp2(Rh, [92, 4], kneel); ax = lerp(ax, 0.1, kneel);

  // ---- back
  ctx.save();
  ctx.translate(0, hipY);
  ctx.rotate(lean);
  pelt(ctx, R, t, q);
  ctx.restore();

  // ---- legs: baggy striped trousers, wide stance
  const lo = { l1: 82, l2: 76, w0: 46, w1: 32, w2: 24, cloth: TROUS, wrap: WRAP, shoe: BOOT, q };
  const jl0 = leg(ctx, -24, hipY, lerp(-46, -64, kneel), 0, { ...lo, dir: -1, bend: 1 });
  const jr0 = leg(ctx, 24, hipY, lerp(46, 64, kneel), 0, { ...lo, dir: 1, bend: -1 });
  if (q > 0) {
    // stripes on the baggy trousers
    for (const [hx, j] of [[-24, jl0], [24, jr0]]) {
      ctx.save();
      limb(ctx, hx, hipY, j.ex, j.ey, 46, 35, 0);
      ctx.clip();
      ctx.beginPath();
      for (let u = -40; u < 40; u += 9) { ctx.moveTo(hx + u, hipY - 10); ctx.lineTo(j.ex + u * 0.7, j.ey + 10); }
      ctx.strokeStyle = rgba(TROUS2, 0.55);
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
    }
  }

  // ---- torso
  ctx.save();
  ctx.translate(0, hipY);
  ctx.rotate(lean);
  torso(ctx, R, t, q);
  // second axe tucked behind the belt
  axe(ctx, -40, 30, -1.9, q, t + 1, 96);
  ctx.save();
  ctx.translate(0, 0);
  ctx.beginPath();
  ctx.moveTo(-56, -10);
  ctx.quadraticCurveTo(-40, -6, -26, -6);
  ctx.lineTo(-26, 10);
  ctx.quadraticCurveTo(-40, 10, -54, 8);
  ctx.closePath();
  paint(ctx, vg(ctx, -10, 10, '#4a3020', 0.3, 0.3), { q, rim: null, lw: 1.8 });
  ctx.restore();
  bearPaws(ctx, R, t, q);

  // head (short thick neck)
  const sh = -R.shUp + R.slump * 4 + R.breath * 2.2 - huff;
  ctx.save();
  ctx.translate(s.look.x * 3, -152 + R.headDy + sh * 0.5);
  ctx.rotate(R.tilt * 0.8 + R.chin * -0.06);
  ctx.translate(0, -34);
  headFront(ctx, s, P, R, q, rage, bite > 0.5);
  bearHood(ctx, s, q, t, rage);
  ctx.restore();

  // arms (bare, painted)
  const shY = -128 + sh;
  const deco = (c, j, part) => {
    if (q === 0) return;
    c.strokeStyle = rgba(WOAD, 0.8);
    c.lineWidth = 2.6;
    c.lineCap = 'round';
    const ax0 = part === 'upper' ? j.ax : j.ex, ay0 = part === 'upper' ? j.ay : j.ey;
    const bx = part === 'upper' ? j.ex : j.hx, by = part === 'upper' ? j.ey : j.hy;
    const a = Math.atan2(by - ay0, bx - ax0);
    c.save();
    c.translate(ax0 + (bx - ax0) * 0.5, ay0 + (by - ay0) * 0.5);
    c.rotate(a);
    woadSpiral(c, -8, 0, 8, 0.3);
    c.beginPath();
    c.moveTo(4, -10); c.quadraticCurveTo(14, 0, 4, 10);
    c.moveTo(10, -9); c.quadraticCurveTo(20, 0, 10, 9);
    c.stroke();
    c.restore();
    if (part === 'upper') armRing(c, ax0 + (bx - ax0) * 0.82, ay0 + (by - ay0) * 0.82, 30, 7, a + Math.PI / 2, '#d9b25a', q);
  };
  const armO = { skin: SKIN, sleeve: null, q, l1: 66, l2: 62, w0: 38, w1: 30, w2: 24, hr: 15, lw: 2.8 };
  const jL = arm(ctx, -74, shY, L[0], L[1], { ...armO, side: -1, hand: 'fist', deco: (c, j, p) => { j.ax = -74; j.ay = shY; deco(c, j, p); } });
  // the shield (in front of the shield arm)
  const sr = 58;
  const srot = Math.sin(t * 0.8) * 0.05 + (bite > 0.5 ? Math.sin(t * 20) * 0.04 : 0);
  if (bite > 0.5) {
    shield(ctx, jL.hx + 6, jL.hy - 6, sr, q, t, srot);
  } else shield(ctx, jL.hx - 8, jL.hy + 6, sr, q, t, srot + kneel * 0.5);
  const jR = arm(ctx, 74, shY, Rh[0], Rh[1], { ...armO, side: 1, hand: 'none', deco: (c, j, p) => { j.ax = 74; j.ay = shY; deco(c, j, p); } });
  axe(ctx, jR.hx, jR.hy, ax, q, t);
  hand(ctx, jR.hx, jR.hy, ax, 15, SKIN, 'grip', 1, { q });
  ctx.restore();

  // biting teeth drawn over the shield rim (head space recomputed)
  if (bite > 0.5) {
    ctx.save();
    ctx.translate(0, hipY);
    ctx.rotate(lean);
    ctx.translate(s.look.x * 3, -152 + R.headDy + sh * 0.5);
    ctx.rotate(R.tilt * 0.8);
    ctx.translate(0, -34);
    const chomp = Math.abs(Math.sin(t * 9)) * 3;
    ctx.beginPath();
    ctx.moveTo(-14, 36 - chomp);
    ctx.quadraticCurveTo(0, 32 - chomp, 14, 36 - chomp);
    ctx.lineTo(14, 44);
    ctx.lineTo(-14, 44);
    ctx.closePath();
    paint(ctx, '#fbf6ea', { q: 0, lw: 2 });
    ctx.beginPath();
    for (let i = -2; i <= 2; i++) { ctx.moveTo(i * 5.6, 36 - chomp); ctx.lineTo(i * 5.6, 44); }
    ctx.strokeStyle = 'rgba(120,100,90,0.7)';
    ctx.lineWidth = 1;
    ctx.stroke();
    // moustache over the bite
    for (const sd of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(sd * 2, 26);
      ctx.bezierCurveTo(sd * 16, 20, sd * 26, 28, sd * 30, 42);
      ctx.quadraticCurveTo(sd * 22, 40, sd * 18, 34 - chomp);
      ctx.quadraticCurveTo(sd * 10, 32 - chomp, sd * 1, 34 - chomp);
      ctx.closePath();
      paint(ctx, hg(ctx, sd < 0 ? -30 : 0, sd < 0 ? 0 : 30, HAIR, 0.25, 0.3), { q, rim: null, lw: 1.8 });
    }
    ctx.restore();
  }
  ctx.restore();
}

export default {
  id: 'bersi',
  name: { en: 'Bersi Bear-Shirt', sv: 'Bersi Björnskjorta' },
  title: { en: 'Berserker of the Raid', sv: 'Bärsärk i plundringsflocken' },
  bio: {
    en: 'Bersi wrestled a bear once, and now he wears it. He is the loudest warrior on the raid and the worst loser in the North, but he always shares his porridge afterwards.',
    sv: 'Bersi brottades en gång med en björn, och nu bär han den. Han är den högljuddaste krigaren i flocken och Nordens sämsta förlorare, men han bjuder alltid på gröt efteråt.',
  },
  lines: {
    greet: {
      en: ['RAAARGH! Hello!', 'BERSI SMASH! Er... Bersi play nicely. Then smash.', 'My bear says hello. Do not pet the bear.', 'I have eaten breakfast. Two breakfasts. I am READY.', 'Small board. Big Bersi. Let us begin!'],
      sv: ['RAAARGH! Hej!', 'BERSI KROSSA! Öh... Bersi spela snällt. Sen krossa.', 'Min björn hälsar. Klappa inte björnen.', 'Jag har ätit frukost. Två frukostar. Jag är REDO.', 'Litet bräde. Stor Bersi. Nu börjar vi!'],
    },
    taunt: {
      en: ['HA! Squashed like a herring!', 'Bersi takes! Bersi always takes!', 'Did you hear that? That was your piece crying.', 'Chop chop chop!', 'The bear is hungry, and you are the snack!'],
      sv: ['HA! Mosad som en sill!', 'Bersi tar! Bersi tar alltid!', 'Hörde du? Det var din pjäs som grät.', 'Hack hack hack!', 'Björnen är hungrig, och du är mellanmålet!'],
    },
    worried: {
      en: ['GRRR! *chews shield*', 'That is NOT fair! Who made these rules?!', 'My shield tastes of defeat. And of pine.', 'Bersi is not angry. Bersi is VERY CALM. GRRR!', 'Hey! Give that back!'],
      sv: ['GRRR! *tuggar på skölden*', 'Det är INTE rättvist! Vem har hittat på reglerna?!', 'Min sköld smakar nederlag. Och tall.', 'Bersi är inte arg. Bersi är JÄTTELUGN. GRRR!', 'Hallå! Ge tillbaka den!'],
    },
    lose: {
      en: ['Waaah! Bersi lost! Again!', 'Fine. FINE. You are strong. Want some porridge?', 'I am going to go sit in the fjord for a while.', 'Even bears hibernate sometimes...', 'Good game, little warrior. Bersi respects you. Grumble.'],
      sv: ['Buhu! Bersi förlorade! Igen!', 'Okej. OKEJ. Du är stark. Vill du ha gröt?', 'Jag går och sätter mig i fjorden en stund.', 'Till och med björnar går i ide ibland...', 'Bra spelat, lille krigare. Bersi respekterar dig. Muttra.'],
    },
    win: {
      en: ['BERSI WINS! BERSI IS THE BEST!', 'Ha ha! Victory porridge for everyone!', 'Who wants a hug? EVERYONE GETS A HUG!', 'The bear and I are very proud of us.', 'Again! Again! Bersi wants to win AGAIN!'],
      sv: ['BERSI VINNER! BERSI ÄR BÄST!', 'Ha ha! Segergröt åt alla!', 'Vem vill ha en kram? ALLA FÅR EN KRAM!', 'Björnen och jag är jättestolta över oss.', 'Igen! Igen! Bersi vill vinna IGEN!'],
    },
  },
  color: '#8c3a2a',
  boss: false,
  height: 430,
  width: 340,
  head: { x: 0, y: -336, r: 66 },
  draw,
};
