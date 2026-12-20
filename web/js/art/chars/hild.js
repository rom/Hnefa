// Hild, the Jarl's daughter at the fjord: a proud, clever noblewoman in a dark
// red apron dress with tortoise brooches, bead festoons, keys on a chatelaine,
// silver arm rings and circlet, and a peregrine falcon on her gloved arm.
import {
  INK, paint, vg, hg, rg, metal, glint, folds, floorShadow, furEdge, furFill, fluff, furRoll,
  trim, trimPath, arm, hand, beads, armRing, tortoise, strands, rig, faceParams, face, nose, sparkles,
  clamp, lerp, smooth, easeOut, bump, shade, rgba, mix, ellipse, circle, limb, curve, TAU,
} from './_kitB.js';

const SKIN = '#f1cdb3';
const HAIR = '#2e1c16', HAIR_L = '#6a4232';
const LINEN = '#ebe0c6';
const APRON = '#7e1f26';
const CLOAK = '#2f4f80';
const FURC = '#5b4030';
const SILVER = '#d9dee4';
const GLOVE = '#7a5233';
const TRIM = { base: '#1f3a5c', fg: '#e8c661', fg2: '#f3efe2', pattern: 'diamond' };
const BEADS1 = ['#e7a234', '#2f6fb5', '#3f9a6a', '#c8402c', '#e7a234', '#f1e6c8'];
const BEADS2 = ['#2f6fb5', '#e7a234', '#d9d0b8', '#2f6fb5', '#c8402c'];

// ---------------------------------------------------------------- falcon

function falcon(ctx, s, R, q) {
  const t = s.t, m = s.mood;
  const startle = Math.max(R.flinch, m === 'surprised' ? 1 - smooth(s.moodT / 1.2) : 0);
  const spread = Math.max(R.cheer, m === 'win' ? 0.8 + Math.sin(t * 7) * 0.2 : 0, startle * 0.9,
    s.action === 'attack' ? bump(s.actionT) : 0, R.point * 0.35, Math.max(0, Math.sin(t * 0.45) - 0.96) * 18 * (m === 'idle' ? 1 : 0));
  const screech = Math.max(m === 'angry' ? 0.7 : 0, startle, s.action === 'attack' ? bump(s.actionT) : 0);
  const SL = '#5f6c7c', SLD = '#3a4452', CREAM = '#f3ead7';
  // tail
  ctx.beginPath();
  ctx.moveTo(-7, -14);
  ctx.lineTo(-9, 30);
  ctx.quadraticCurveTo(0, 36, 9, 30);
  ctx.lineTo(7, -14);
  ctx.closePath();
  paint(ctx, vg(ctx, -14, 34, SL, 0.1, 0.3), { q, rim: null, lw: 1.8 });
  if (q > 0) {
    ctx.beginPath();
    for (let y = -4; y < 32; y += 6) { ctx.moveTo(-8, y); ctx.quadraticCurveTo(0, y + 2, 8, y); }
    ctx.strokeStyle = rgba(SLD, 0.8);
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  // spread wings (behind the body)
  if (spread > 0.03) {
    for (const sd of [-1, 1]) {
      ctx.save();
      ctx.translate(sd * 8, -40);
      const flap = Math.sin(t * 16) * 0.35 * spread;
      ctx.rotate(sd * (0.15 - spread * 0.5 + flap));
      ctx.scale(sd, 1);
      const L = 20 + spread * 52;
      // primaries and secondaries fanned out
      for (let k = 7; k >= 0; k--) {
        const fa = -0.75 + k * 0.2 * (0.4 + spread * 0.6);
        const fl = L * (1 - k * 0.055);
        ctx.save();
        ctx.translate(L * 0.18, -2 + k * 1.5);
        ctx.rotate(fa);
        ctx.beginPath();
        ctx.moveTo(0, -4);
        ctx.quadraticCurveTo(fl * 0.6, -7, fl, -1.5);
        ctx.quadraticCurveTo(fl * 0.6, 6, 0, 5);
        ctx.closePath();
        const fg = ctx.createLinearGradient(0, 0, fl, 0);
        fg.addColorStop(0, '#7d8a9a');
        fg.addColorStop(0.7, SL);
        fg.addColorStop(1, SLD);
        paint(ctx, fg, { q, rim: null, lw: 1.3 });
        if (q > 0) {
          ctx.beginPath();
          for (let u = fl * 0.3; u < fl * 0.95; u += 7) { ctx.moveTo(u, -4); ctx.lineTo(u + 2, 4); }
          ctx.strokeStyle = 'rgba(30,35,45,0.45)';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
        ctx.restore();
      }
      // coverts
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.quadraticCurveTo(L * 0.45, -16 - spread * 6, L * 0.62, -6);
      ctx.quadraticCurveTo(L * 0.4, 6, 0, 12);
      ctx.closePath();
      paint(ctx, hg(ctx, 0, L * 0.6, '#8995a4', 0.2, 0.3), { q, rim: null, lw: 1.6 });
      if (q > 0) {
        ctx.beginPath();
        for (let k = 1; k < 4; k++) { ctx.moveTo(L * 0.12 * k, -8 - k); ctx.quadraticCurveTo(L * 0.12 * k + 5, 0, L * 0.12 * k, 8); }
        ctx.strokeStyle = 'rgba(230,235,240,0.5)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.restore();
    }
  }
  // body
  const puff = m === 'angry' ? 3 : 0;
  ctx.beginPath();
  ctx.moveTo(0, -58);
  ctx.bezierCurveTo(18 + puff, -54, 20 + puff, -24, 12, -6);
  ctx.quadraticCurveTo(0, 2, -12, -6);
  ctx.bezierCurveTo(-20 - puff, -24, -18 - puff, -54, 0, -58);
  ctx.closePath();
  paint(ctx, vg(ctx, -58, 0, CREAM, 0.1, 0.2), { box: [-20, -58, 20, 2], q, sw: 10, shade: 0.3, rim: '#fff3dc' });
  if (q > 0) {
    // barred breast
    ctx.save();
    ctx.clip();
    ctx.beginPath();
    for (let y = -40; y < 0; y += 5) for (let x = -14; x < 15; x += 7) { ctx.moveTo(x - 2.5, y); ctx.quadraticCurveTo(x, y + 2, x + 2.5, y); }
    ctx.strokeStyle = rgba('#4a4038', 0.75);
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.restore();
  }
  // folded wings over the sides
  if (spread < 0.6) {
    for (const sd of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(sd * 8, -54);
      ctx.bezierCurveTo(sd * 24, -46, sd * 22, -12, sd * 6, 16);
      ctx.quadraticCurveTo(sd * 8, -10, sd * 6, -30);
      ctx.closePath();
      paint(ctx, hg(ctx, sd < 0 ? -24 : 6, sd < 0 ? -6 : 24, SL, 0.15, 0.3), { q, rim: null, lw: 1.8 });
      if (q > 0) {
        ctx.beginPath();
        for (let k = 0; k < 4; k++) { const y = -40 + k * 11; ctx.moveTo(sd * 18, y); ctx.quadraticCurveTo(sd * 14, y + 5, sd * 9, y + 4); }
        ctx.strokeStyle = rgba('#c9d2dc', 0.6);
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }
    }
  }
  // head
  const hx = s.look.x * -3 + Math.sin(t * 1.9) * 1.5, tilt = Math.sin(t * 0.8) * 0.15 + (m === 'think' ? 0.4 : 0) + (m === 'sad' || m === 'lose' ? 0.3 : 0);
  const jerk = Math.floor(t * 1.2) % 3 === 0 ? 0.2 : 0; // quick bird-like head turns
  ctx.save();
  ctx.translate(hx, -66 + (m === 'sad' || m === 'lose' ? 5 : 0));
  ctx.rotate(tilt + jerk * Math.sign(Math.sin(t * 0.7)));
  ellipse(ctx, 0, 0, 14, 13);
  paint(ctx, rg(ctx, -3, -3, 15, CREAM, 0.1, 0.2), { q, rim: null, lw: 2 });
  // dark cap and moustache stripe
  ctx.beginPath();
  ctx.moveTo(-14, 1);
  ctx.bezierCurveTo(-15, -14, 15, -14, 14, 1);
  ctx.quadraticCurveTo(10, -2, 8, 10);
  ctx.quadraticCurveTo(4, 2, 0, 0);
  ctx.quadraticCurveTo(-4, 2, -8, 10);
  ctx.quadraticCurveTo(-10, -2, -14, 1);
  ctx.closePath();
  paint(ctx, vg(ctx, -13, 10, SLD, 0.15, 0.2), { q, rim: null, lw: 1.4 });
  // eyes
  for (const sd of [-1, 1]) {
    const ex = sd * 6.5, ey = -1;
    circle(ctx, ex, ey, 4.6);
    ctx.fillStyle = '#f1c640';
    ctx.fill();
    const bl = clamp(s.blink * 1.2);
    ellipse(ctx, ex, ey, 3.6, 3.6 * (1 - bl));
    ctx.fillStyle = '#140c08';
    ctx.fill();
    circle(ctx, ex - 1.2, ey - 1.3, 1.1);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    circle(ctx, ex, ey, 4.6);
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = INK;
    ctx.stroke();
    if (m === 'angry' || m === 'taunt') {
      ctx.beginPath();
      ctx.moveTo(ex - sd * 5, ey - 6); ctx.lineTo(ex + sd * 4, ey - 3);
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }
  }
  // beak
  ctx.beginPath();
  ctx.moveTo(-4, 3);
  ctx.quadraticCurveTo(0, 0, 4, 3);
  ctx.quadraticCurveTo(3, 10, 0, 13);
  ctx.quadraticCurveTo(-1, 9, -4, 3);
  ctx.closePath();
  paint(ctx, vg(ctx, 0, 13, '#6c7686', 0.4, 0.3), { q, rim: null, lw: 1.4 });
  ctx.beginPath();
  ctx.moveTo(-4, 3);
  ctx.quadraticCurveTo(0, 0.5, 4, 3);
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = '#f1c640';
  ctx.stroke();
  if (screech > 0.2) {
    ctx.beginPath();
    ctx.moveTo(-2.5, 7);
    ctx.lineTo(0, 7 + screech * 6);
    ctx.lineTo(2.5, 7);
    ctx.closePath();
    paint(ctx, '#7a2a30', { q: 0, lw: 1 });
  }
  ctx.restore();
}

// ---------------------------------------------------------------- the lady

function hairBack(ctx, R, t, q) {
  // long dark hair behind the shoulders (torso space)
  const sw = Math.sin(t * 1.1) * 3;
  ctx.beginPath();
  ctx.moveTo(-46, -200);
  ctx.bezierCurveTo(-74, -170, -66, -110, -60 + sw, -40);
  ctx.quadraticCurveTo(-30, -30, 0, -36);
  ctx.quadraticCurveTo(30, -30, 60 + sw, -40);
  ctx.bezierCurveTo(66, -110, 74, -170, 46, -200);
  ctx.closePath();
  paint(ctx, hg(ctx, -70, 70, HAIR, 0.18, 0.2), { box: [-74, -200, 74, -30], q, sw: 18, shade: 0.4, rim: '#c79a8a', ra: 0.4, lw: 2.2 });
  if (q > 0) {
    strands(ctx, [[-50, -180], [-62, -120], [-58 + sw, -46]], 6, 18, rgba(HAIR_L, 0.45), 1.1, 1.3);
    strands(ctx, [[50, -180], [62, -120], [58 + sw, -46]], 6, 18, rgba(HAIR_L, 0.45), 1.1, 1.3);
  }
}

function cloakBack(ctx, R, t, q, hemY) {
  const cb = Math.min(150, hemY + 2), cw = (150 - cb) * 0.4;
  const sw = Math.sin(t * 0.9) * 4, sw2 = Math.sin(t * 0.9 + 1) * 5;
  ctx.beginPath();
  ctx.moveTo(-50, -116);
  ctx.bezierCurveTo(-72, -60, -84 + sw, 40, -92 - cw + sw2, cb);
  ctx.quadraticCurveTo(0, cb + 12, 92 + cw + sw2, cb);
  ctx.bezierCurveTo(84 + sw, 40, 72, -60, 50, -116);
  ctx.closePath();
  paint(ctx, hg(ctx, -92, 92, CLOAK, 0.18, 0.45), { box: [-92, -116, 92, 160], q, sw: 28, shade: 0.4, rim: '#d9e8ff' });
  if (q > 0) folds(ctx, [[[-70, -20], [-78, 60], [-84, 140]], [[70, -20], [78, 60], [84, 140]], [[-50, 40], [-56, 150]], [[52, 40], [58, 150]]].map((l) => l.map(([x, y]) => [x, Math.min(y, cb - 8)])), 'rgba(10,15,40,0.35)');
}

function dress(ctx, R, t, q, hemY) {
  const cl = (ls) => ls.map((l) => l.map(([x, y]) => [x, Math.min(y, hemY - 6)]));
  const b = R.breath * 1.3;
  const wide = Math.max(0, 146 - hemY) * 0.5;
  const sw = Math.sin(t * 0.9) * 2;
  // linen underdress skirt
  ctx.beginPath();
  ctx.moveTo(-34, -40);
  ctx.bezierCurveTo(-46, 20, -58 - wide, 100, -62 - wide + sw, hemY);
  ctx.quadraticCurveTo(0, hemY + 10, 62 + wide + sw, hemY);
  ctx.bezierCurveTo(58 + wide, 100, 46, 20, 34, -40);
  ctx.closePath();
  paint(ctx, hg(ctx, -62, 62, LINEN, 0.15, 0.3), { box: [-62 - wide, -40, 62 + wide, hemY + 10], q, sw: 22, shade: 0.35 });
  if (q > 0) folds(ctx, cl([[[-20, 60], [-26, 100], [-30, hemY]], [[10, 60], [12, 100], [14, hemY]], [[38, 60], [44, 100], [50, hemY]]]));
  // bodice of the underdress (visible above the apron)
  ctx.beginPath();
  ctx.moveTo(-16, -128 - b);
  ctx.quadraticCurveTo(-44, -124 - b, -46, -110 - b);
  ctx.lineTo(-38, -40);
  ctx.lineTo(38, -40);
  ctx.lineTo(46, -110 - b);
  ctx.quadraticCurveTo(44, -124 - b, 16, -128 - b);
  ctx.closePath();
  paint(ctx, hg(ctx, -46, 46, LINEN, 0.18, 0.3), { box: [-46, -128, 46, -40], q, sw: 18, shade: 0.3 });
  // pleated neckline
  trimPath(ctx, [[-17, -127 - b], [-9, -114], [0, -111], [9, -114], [17, -127 - b]], 6, { base: '#a8323a', fg: '#e8c661', q });
  // apron dress (smokkr)
  const top = -104 - b;
  ctx.beginPath();
  ctx.moveTo(-36, top);
  ctx.quadraticCurveTo(0, top + 4, 36, top);
  ctx.bezierCurveTo(40, -60, 34, -30, 40, 0);
  ctx.bezierCurveTo(48, 50, 54 + wide * 0.8, 90, 56 + wide * 0.8 + sw, hemY - 18);
  ctx.quadraticCurveTo(0, hemY - 8, -56 - wide * 0.8 + sw, hemY - 18);
  ctx.bezierCurveTo(-54 - wide * 0.8, 90, -48, 50, -40, 0);
  ctx.bezierCurveTo(-34, -30, -40, -60, -36, top);
  ctx.closePath();
  paint(ctx, hg(ctx, -56, 56, APRON, 0.25, 0.45), { box: [-56 - wide, top, 56 + wide, hemY], q, sw: 26, shade: 0.42, rim: '#ffd9c8' });
  if (q > 0) {
    folds(ctx, cl([
      [[-22, -20], [-28, 40], [-34, hemY - 22]], [[2, -10], [2, 50], [4, hemY - 14]], [[24, -20], [30, 40], [36, hemY - 22]],
      [[-12, 40], [-14, 90], [-16, hemY - 14]], [[14, 40], [16, 90], [20, hemY - 16]],
    ].map((l) => l.map(([x, y]) => [x, Math.min(y, hemY - 16)]))), 'rgba(30,5,10,0.4)', 'rgba(255,200,190,0.18)');
    // waist shaping seam
    ctx.beginPath();
    ctx.moveTo(-36, -36);
    ctx.quadraticCurveTo(0, -28, 36, -36);
    ctx.strokeStyle = 'rgba(30,5,10,0.3)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  // tablet-woven band across the top and the hem of the apron
  trim(ctx, -37, top + 4, 37, top + 4, 9, { ...TRIM, q });
  trimPath(ctx, [[-56 - wide * 0.8 + sw, hemY - 18], [-28, hemY - 11], [0, hemY - 9], [28, hemY - 11], [56 + wide * 0.8 + sw, hemY - 18]], 9, { ...TRIM, pattern: 'diamond', q });
  // straps
  for (const sd of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(sd * 24 - 5, top);
    ctx.lineTo(sd * 30 - 4, -128 - b);
    ctx.lineTo(sd * 30 + 4, -128 - b);
    ctx.lineTo(sd * 24 + 5, top);
    ctx.closePath();
    paint(ctx, APRON, { q, rim: null, lw: 1.8 });
  }
}

function jewellery(ctx, R, t, q, sway) {
  const by = -96 - R.breath * 1.3;
  // bead festoons between the brooches
  beads(ctx, -22, by + 6, 22, by + 6, 16, 11, BEADS1, { r: 3.4, swing: sway * 6, q });
  beads(ctx, -24, by + 10, 24, by + 10, 32, 15, BEADS2, { r: 3.1, swing: sway * 9, q });
  // chatelaine from the right brooch: chain, keys, scissors
  const sx = 25, sy = by + 12, ang = sway * 0.25 + Math.sin(t * 1.7) * 0.05;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(-ang);
  ctx.beginPath();
  for (let y = 0; y < 52; y += 5) { ctx.moveTo(4, y); ctx.ellipse(2, y + 2.5, 2, 3, 0, 0, TAU); }
  ctx.strokeStyle = '#3b3530';
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.strokeStyle = '#a7aab0';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  // ring holding the keys
  ctx.beginPath();
  ctx.arc(2, 58, 7, 0, TAU);
  ctx.lineWidth = 4;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = metal(ctx, -5, 52, 9, 64, '#c99a44');
  ctx.stroke();
  const keys = [[-0.35, 34, '#c99a44'], [0.05, 40, '#9a9ea6'], [0.42, 30, '#b98b3e']];
  keys.forEach(([a, L, c], i) => {
    ctx.save();
    ctx.translate(2, 64);
    ctx.rotate(a + Math.sin(t * 2.3 + i) * 0.08 - ang * 0.5);
    ctx.beginPath();
    ctx.rect(-2, 0, 4, L);
    paint(ctx, metal(ctx, -2, 0, 2, 0, c), { q, rim: null, lw: 1.4 });
    ctx.beginPath();
    ctx.rect(-2, L - 10, 9, 3);
    ctx.rect(-2, L - 4, 7, 4);
    paint(ctx, c, { q, rim: null, lw: 1.2 });
    ellipse(ctx, 0, 2, 5, 4);
    ctx.lineWidth = 3.4;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.strokeStyle = c;
    ctx.stroke();
    ctx.restore();
  });
  ctx.restore();
  // brooches on top
  tortoise(ctx, -25, by, 13, 17, { q });
  tortoise(ctx, 25, by, 13, 17, { q });
}

function head(ctx, s, P, R, q) {
  const t = s.t;
  // neck shadow handled by caller; face
  ctx.beginPath();
  ctx.moveTo(0, -52);
  ctx.bezierCurveTo(25, -52, 40, -36, 41, -10);
  ctx.bezierCurveTo(42, 12, 35, 30, 23, 44);
  ctx.bezierCurveTo(14, 54, 7, 58, 0, 58);
  ctx.bezierCurveTo(-7, 58, -14, 54, -23, 44);
  ctx.bezierCurveTo(-35, 30, -42, 12, -41, -10);
  ctx.bezierCurveTo(-40, -36, -25, -52, 0, -52);
  ctx.closePath();
  const fg = ctx.createRadialGradient(-12, -10, 6, 0, 4, 62);
  fg.addColorStop(0, shade(SKIN, 0.22));
  fg.addColorStop(0.6, SKIN);
  fg.addColorStop(1, shade(SKIN, -0.22));
  paint(ctx, fg, { box: [-42, -52, 42, 58], q, sw: 16, shade: 0.25, rim: '#ffe6d6', lw: 2.3 });
  if (q > 0) {
    ctx.save();
    ctx.clip();
    const hs = ctx.createLinearGradient(0, -52, 0, -26);
    hs.addColorStop(0, 'rgba(60,20,30,0.3)');
    hs.addColorStop(1, 'rgba(60,20,30,0)');
    ctx.fillStyle = hs;
    ctx.fillRect(-44, -52, 88, 30);
    ctx.restore();
    // cheekbone highlight
    ellipse(ctx, -24, 16, 8, 4, -0.3);
    ctx.fillStyle = 'rgba(255,240,230,0.35)';
    ctx.fill();
  }
  const F = {
    ex: 17, ey: 4, er: 10.5, eh: 8, iris: '#6a8fb5', skin: SKIN, lidC: mix(SKIN, '#8a5a7a', 0.15), lash: true, lidBias: 0.04, outerUp: 0.3,
    browC: '#2a1812', browW: 21, browT: 3.6, browY: 15, browArch: 0.6, mouthY: 38, mouthW: 18, lip: '#a8343c',
    cheekX: 23, cheekY: 23, cheekC: '#e2707a', lashW: 0.3,
  };
  face(ctx, s, P, F);
  nose(ctx, 0, 24, 9.5, SKIN, 'straight');
  // a beauty mark
  circle(ctx, 22, 30, 1.2);
  ctx.fillStyle = '#5a3020';
  ctx.fill();
  // hair framing the face: centre parting, sweeping down the sides
  const sw = Math.sin(t * 1.2) * 1.5;
  for (const sd of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(sd * 1, -56);
    ctx.bezierCurveTo(sd * 30, -60, sd * 48, -40, sd * 46, -6);
    ctx.bezierCurveTo(sd * 46, 20, sd * 50, 44, sd * (52 + sw), 70);
    ctx.lineTo(sd * (40 + sw), 70);
    ctx.bezierCurveTo(sd * 38, 40, sd * 40, 10, sd * 38, -16);
    ctx.bezierCurveTo(sd * 34, -38, sd * 18, -44, sd * 1, -46);
    ctx.closePath();
    paint(ctx, hg(ctx, sd < 0 ? -52 : 0, sd < 0 ? 0 : 52, HAIR, sd < 0 ? 0.25 : 0.1, 0.3), { box: [sd < 0 ? -52 : 0, -60, sd < 0 ? 0 : 52, 70], q, sw: 10, shade: 0.3, rim: '#c79a8a', ra: 0.5, lw: 2 });
    if (q > 0) {
      strands(ctx, [[sd * 6, -52], [sd * 32, -46], [sd * 43, -10], [sd * 46, 30], [sd * (48 + sw), 66]], 4, 6, rgba(HAIR_L, 0.6), 1.1, 1);
      // sheen band
      ctx.beginPath();
      ctx.moveTo(sd * 14, -52);
      ctx.quadraticCurveTo(sd * 32, -48, sd * 38, -34);
      ctx.strokeStyle = 'rgba(220,180,170,0.45)';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  }
  // silver circlet with a garnet
  ctx.beginPath();
  ctx.moveTo(-44, -30);
  ctx.quadraticCurveTo(0, -48, 44, -30);
  ctx.lineWidth = 6;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.lineWidth = 3.8;
  ctx.strokeStyle = metal(ctx, -44, -40, 44, -30, SILVER);
  ctx.stroke();
  if (q > 0) {
    ctx.setLineDash([2, 3]);
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(80,80,100,0.6)';
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.beginPath();
  ctx.moveTo(0, -48);
  ctx.lineTo(7, -39);
  ctx.lineTo(0, -30);
  ctx.lineTo(-7, -39);
  ctx.closePath();
  paint(ctx, metal(ctx, -7, -48, 7, -30, SILVER), { q, rim: null, lw: 1.6 });
  ellipse(ctx, 0, -39, 3.4, 4.4);
  ctx.fillStyle = rg(ctx, 0, -39, 4.4, '#b0122a', 0.6, 0.4);
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = INK;
  ctx.stroke();
  glint(ctx, -1, -41, 4, 0.6 + 0.4 * Math.sin(t * 2.4));
  // earrings? (Hild prefers a single silver drop on the right)
  const er = Math.sin(t * 2) * 0.2;
  ctx.save();
  ctx.translate(40, 14);
  ctx.rotate(er);
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(0, 8);
  ctx.strokeStyle = SILVER;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  circle(ctx, 0, 11, 3);
  paint(ctx, rg(ctx, 0, 11, 3, SILVER, 0.6, 0.4), { q: 0, lw: 1 });
  ctx.restore();
  if (s.mood === 'win' || P.happy > 0.5) sparkles(ctx, 0, -30, 88, t, 0.9, 5);
}

// ---------------------------------------------------------------- main draw

function draw(ctx, s) {
  const q = s.quality, t = s.t;
  const R = rig(s);
  const P = faceParams(s, {
    idle: { mouth: 'smirk', asym: 0.35, lid: 0.2, brow: 0.15 },
    taunt: { lid: 0.5, asym: 1, brow: 0.4 },
    happy: { mouth: 'smile', open: 0.25 },
    angry: { mouth: 'frown', vein: 0.6, open: 0.2 },
  });
  ctx.save();
  floorShadow(ctx, 84, 13, 0.36, R.dx);
  ctx.globalAlpha *= R.alpha;
  ctx.translate(R.dx + R.hitShake + R.shake, 0);
  const kneel = R.kneel;
  const drop = kneel * 70;
  const hipY = -150 + drop - R.bob + R.slump * 3;
  const lean = R.lean * 0.7;
  const groundLocal = -hipY;
  const hemY = Math.min(146, groundLocal - 4);
  const sway = Math.sin(t * 1.6) * 0.6 + R.lean * 6 + (R.bob ? Math.sin(t * 11) * 0.5 : 0) + R.hitShake * 0.15;

  // pose targets (torso space)
  const lerp2 = (A, B, k) => [lerp(A[0], B[0], k), lerp(A[1], B[1], k)];
  let L = [-70, -44];
  L = lerp2(L, [-68, -52], clamp(R.slump));
  L = lerp2(L, [-96, -150], R.armsUp);
  L = lerp2(L, [-92, -92], R.flinch);
  L = lerp2(L, [-82, -26], kneel);
  if (s.action === 'attack') L = lerp2(L, [-110, -170], bump(s.actionT));
  let Rh = [26, -44], Rk = 'relax';
  Rh = lerp2(Rh, [20, -30], clamp(R.slump));
  Rh = lerp2(Rh, [10, -116], R.think); if (R.think > 0.5) Rk = 'point';
  Rh = lerp2(Rh, [44, -32], R.hip); if (R.hip > 0.5) Rk = 'fist';
  Rh = lerp2(Rh, [52, -70], R.fists); if (R.fists > 0.5) Rk = 'fist';
  Rh = lerp2(Rh, [88, -70], R.armsOut * (1 - R.armsUp)); if (R.armsOut > 0.5 && R.armsUp < 0.5) Rk = 'open';
  Rh = lerp2(Rh, [70, -206], R.armsUp); if (R.armsUp > 0.5) Rk = 'open';
  Rh = lerp2(Rh, [98, -86], R.point); if (R.point > 0.3) Rk = 'open';
  Rh = lerp2(Rh, [34, 0], kneel);

  // ---- back layers
  ctx.save();
  ctx.translate(0, hipY);
  ctx.rotate(lean);
  cloakBack(ctx, R, t, q, hemY);
  hairBack(ctx, R, t, q);
  ctx.restore();
  // shoes peeking under the hem
  for (const sd of [-1, 1]) {
    ellipse(ctx, sd * 20 + (sd > 0 ? 4 : 0), -6, 16, 8);
    paint(ctx, vg(ctx, -14, 0, '#4a2e1e', 0.3, 0.3), { q, rim: null, lw: 2 });
  }

  // ---- body
  ctx.save();
  ctx.translate(0, hipY);
  ctx.rotate(lean);
  dress(ctx, R, t, q, hemY);
  // neck
  limb(ctx, 0, -116, 0, -148, 21, 20, 0);
  paint(ctx, hg(ctx, -10, 10, shade(SKIN, -0.1)), { q, rim: null, lw: 2 });
  // fur collar of the cloak
  furRoll(ctx, [[-56, -100], [-48, -120], [-26, -130], [0, -126], [26, -130], [48, -120], [56, -100]], 14, FURC, { q, seed: 21, dark: shade(FURC, -0.35), light: shade(FURC, 0.35) });
  jewellery(ctx, R, t, q, sway);

  // head
  const sh = -R.shUp + R.slump * 4 + R.breath * 1.3;
  ctx.save();
  ctx.translate(s.look.x * 3, -146 + R.headDy + sh * 0.5);
  ctx.rotate(R.tilt + R.chin * -0.1 - 0.03);
  ctx.translate(0, -50);
  head(ctx, s, P, R, q);
  ctx.restore();

  // front hair locks over the shoulders
  const hs = Math.sin(t * 1.2) * 2 + R.lean * 20;
  for (const sd of [-1, 1]) {
    if (sd < 0 && L[1] < -120) continue;
    ctx.beginPath();
    ctx.moveTo(sd * 38, -150);
    ctx.bezierCurveTo(sd * 50, -120, sd * 46, -90, sd * 40 + hs, -56);
    ctx.quadraticCurveTo(sd * 36 + hs, -50, sd * 32 + hs, -58);
    ctx.bezierCurveTo(sd * 36, -90, sd * 38, -120, sd * 30, -146);
    ctx.closePath();
    paint(ctx, hg(ctx, sd * 30, sd * 50, HAIR, 0.15, 0.2), { q, rim: '#c79a8a', ra: 0.4, box: [-50, -150, 50, -50], lw: 1.8 });
    if (q > 0) strands(ctx, [[sd * 36, -146], [sd * 44, -110], [sd * 38 + hs, -62]], 3, 6, rgba(HAIR_L, 0.6), 1, 0.6);
  }

  // arms
  const shY = -112 + sh;
  const sleeve = { skin: SKIN, sleeve: LINEN, sleeveTo: 'wrist', q, l1: 60, l2: 56, w0: 20, w1: 16, w2: 12, hr: 10 };
  const ringDeco = (c, j, part) => {
    if (part !== 'fore') return;
    const a = Math.atan2(j.hy - j.ey, j.hx - j.ex);
    armRing(c, j.ex + (j.hx - j.ex) * 0.72, j.ey + (j.hy - j.ey) * 0.72, 18, 5, a + Math.PI / 2, SILVER, q);
    armRing(c, j.ex + (j.hx - j.ex) * 0.6, j.ey + (j.hy - j.ey) * 0.6, 18.5, 4, a + Math.PI / 2, SILVER, q);
  };
  // falcon arm with a leather gauntlet
  const jl = arm(ctx, -42, shY, L[0], L[1], {
    ...sleeve, side: -1, hand: 'none', l1: 54, l2: 50,
    deco: (c, j, part) => {
      if (part !== 'fore') return;
      const a = Math.atan2(j.hy - j.ey, j.hx - j.ex);
      const mx = j.ex + (j.hx - j.ex) * 0.5, my = j.ey + (j.hy - j.ey) * 0.5;
      limb(c, mx, my, j.hx, j.hy, 21, 17, 0);
      paint(c, hg(c, Math.min(mx, j.hx) - 10, Math.max(mx, j.hx) + 10, GLOVE, 0.2, 0.3), { q, rim: null, lw: 2 });
      if (q > 0) {
        c.save();
        c.translate(mx, my);
        c.rotate(a);
        c.beginPath();
        c.moveTo(-1, -10); c.lineTo(-1, 10);
        c.moveTo(8, -9); c.quadraticCurveTo(12, 0, 8, 9);
        c.strokeStyle = '#d9b07a';
        c.lineWidth = 1.3;
        c.stroke();
        c.restore();
      }
    },
  });
  const ja = arm(ctx, 42, shY, Rh[0], Rh[1], { ...sleeve, side: 1, hand: Rk, deco: ringDeco, handAng: R.think > 0.5 ? -Math.PI / 2 - 0.5 : undefined });
  void ja;
  // gloved fist and the falcon on it
  hand(ctx, jl.hx, jl.hy, jl.ang, 11, GLOVE, 'fist', -1, { q });
  ctx.save();
  ctx.translate(jl.hx, jl.hy - 10);
  falcon(ctx, s, R, q);
  // talons over the glove
  for (const sd of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(sd * 6, -2);
    ctx.quadraticCurveTo(sd * 8, 6, sd * 4, 10);
    ctx.lineWidth = 5;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#f0c33e';
    ctx.stroke();
  }
  // jesses
  ctx.beginPath();
  ctx.moveTo(-2, 8);
  ctx.quadraticCurveTo(-6 + Math.sin(t * 2) * 3, 24, -4 + Math.sin(t * 2.3) * 4, 34);
  ctx.moveTo(3, 8);
  ctx.quadraticCurveTo(2 + Math.sin(t * 2.1) * 3, 22, 6 + Math.sin(t * 2.6) * 4, 30);
  ctx.lineWidth = 4;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = '#a7774a';
  ctx.stroke();
  ctx.restore();

  ctx.restore();
  ctx.restore();
}

export default {
  id: 'hild',
  name: { en: 'Hild the Jarl\'s Daughter', sv: 'Hild jarlsdottern' },
  title: { en: 'Lady of the Fjord', sv: 'Fjordens fru' },
  bio: {
    en: 'Hild holds the keys to her father\'s hall and, people say, to half the secrets of the fjord. She plays tafl the way her falcon hunts: patiently, from high above, and then very fast.',
    sv: 'Hild bär nycklarna till sin fars hall och, säger folk, till halva fjordens hemligheter. Hon spelar tafl som hennes falk jagar: tålmodigt, högt ovanifrån, och sedan blixtsnabbt.',
  },
  lines: {
    greet: {
      en: ['Welcome to my father\'s hall. Do wipe your boots.', 'Ah, a challenger. How refreshing.', 'Shall we? Vinga is already watching your king.', 'I hold every key in this hall. Let us see if you hold any.', 'Sit, guest. The board does not bite. I might.'],
      sv: ['Välkommen till min fars hall. Torka gärna av stövlarna.', 'Ah, en utmanare. Så uppfriskande.', 'Ska vi? Vinga håller redan ögonen på din kung.', 'Jag bär varje nyckel i den här hallen. Får se om du har någon.', 'Sätt dig, gäst. Brädet bits inte. Det kanske jag gör.'],
    },
    taunt: {
      en: ['How careless. And you were doing so well.', 'Vinga, did you see? Of course you did.', 'A lady never gloats. She simply takes.', 'I saw that move three turns ago.', 'Locked out. I do have all the keys.'],
      sv: ['Så slarvigt. Och det gick ju så bra för dig.', 'Vinga, såg du? Klart du gjorde.', 'En dam skryter aldrig. Hon tar bara.', 'Det draget såg jag för tre drag sedan.', 'Utelåst. Jag har ju alla nycklar.'],
    },
    worried: {
      en: ['Oh. That was... unexpected.', 'Vinga, stop flapping. I am perfectly calm.', 'Clever. Father would like you. I do not.', 'Hm. I shall have to think properly now.', 'That piece was a gift. How rude.'],
      sv: ['Åh. Det var... oväntat.', 'Vinga, sluta flaxa. Jag är fullkomligt lugn.', 'Listigt. Far skulle gilla dig. Det gör inte jag.', 'Hm. Nu måste jag tänka ordentligt.', 'Den pjäsen var en gåva. Så ohyfsat.'],
    },
    lose: {
      en: ['Very well. You may tell the skalds. Briefly.', 'Vinga, we never speak of this.', 'A fair victory. I shall remember it. Always.', 'Even the jarl\'s daughter must bow sometimes.', 'Take the win. I will take the rematch.'],
      sv: ['Nåväl. Du får berätta för skalderna. Kortfattat.', 'Vinga, det här talar vi aldrig om.', 'En ärlig seger. Jag kommer att minnas den. Alltid.', 'Till och med jarlens dotter måste buga ibland.', 'Ta segern. Jag tar returmatchen.'],
    },
    win: {
      en: ['As expected. Shall I call for mead?', 'The fjord has many guests. Few of them win.', 'Vinga, dinner is served.', 'Checkmate is a word for another game. Here we say: home.', 'Do come again. I enjoy practice.'],
      sv: ['Som väntat. Ska jag be om mjöd?', 'Fjorden har många gäster. Få av dem vinner.', 'Vinga, maten är serverad.', 'Schack matt hör till ett annat spel. Här säger vi: hem.', 'Kom gärna tillbaka. Jag gillar att träna.'],
    },
  },
  color: '#7e1f26',
  boss: false,
  height: 405,
  width: 300,
  head: { x: 0, y: -340, r: 62 },
  draw,
};
