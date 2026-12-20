// Orm the Young: an eager, gangly teenage raider on his first raid. Too-large
// conical helmet that keeps slipping over his eyes, wooden practice sword,
// a home-painted shield and a much-patched cloak.
import {
  INK, paint, vg, hg, rg, metal, glint, folds, floorShadow, furFill, haft,
  trim, trimPath, arm, hand, leg, strands, rig, faceParams, face, nose, ear, sparkles,
  clamp, lerp, smooth, easeOut, bump, shade, rgba, ellipse, circle, limb, curve, TAU,
} from './_kitB.js';

const SKIN = '#f6cfae';
const HAIR = '#e2b85a', HAIR_D = '#9c7426', HAIR_L = '#fbe39a';
const TUNIC = '#c4622c';
const CLOAK = '#7b6b58';
const TROUS = '#6e7a55', WRAP = '#cbb894', BOOT = '#5c3b22';
const IRON = '#8c949c';
const WOOD = '#d4a868';
const TRIM = { base: '#2f4f7a', fg: '#e9cf6a', fg2: '#f4f0e0', pattern: 'chevron' };
const PATCHES = [
  [-58, -30, 20, 18, '#a2583a', 0.1], [52, -6, 18, 22, '#5a6f86', -0.15], [-44, 34, 22, 16, '#b49a52', 0.2],
  [40, 44, 16, 16, '#6a7a4a', -0.05], [-66, -78, 14, 18, '#8a4f6a', 0.15],
];

// ---------------------------------------------------------------- props

function sword(ctx, x, y, ang, q, t) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  // pommel + grip (behind the fist toward -x)
  haft(ctx, -26, 0, 8, 0, 9, '#8a5a32', { q, seed: 4 });
  if (q > 0) {
    ctx.beginPath();
    for (let u = -20; u < 6; u += 5) { ctx.moveTo(u, -4.5); ctx.lineTo(u + 3, 4.5); }
    ctx.strokeStyle = 'rgba(40,20,8,0.5)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  ellipse(ctx, -29, 0, 7, 8);
  paint(ctx, rg(ctx, -29, 0, 8, WOOD, 0.3, 0.35), { q, rim: null, lw: 2 });
  // blade (wood)
  ctx.beginPath();
  ctx.moveTo(14, -7);
  ctx.lineTo(112, -6);
  ctx.quadraticCurveTo(126, 0, 112, 6);
  ctx.lineTo(14, 7);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, -7, 0, 7);
  g.addColorStop(0, shade(WOOD, 0.35));
  g.addColorStop(0.45, WOOD);
  g.addColorStop(1, shade(WOOD, -0.3));
  paint(ctx, g, { box: [14, -7, 124, 7], q, sw: 5, shade: 0.25, rim: null, lw: 2.2 });
  if (q > 0) {
    ctx.save();
    ctx.clip();
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const yy = -4 + i * 2.6;
      ctx.moveTo(16, yy);
      ctx.bezierCurveTo(46, yy + 2, 70, yy - 2, 120, yy + (i - 1.5));
    }
    ctx.strokeStyle = 'rgba(120,70,30,0.35)';
    ctx.lineWidth = 0.9;
    ctx.stroke();
    // knot + a notch and a carved rune
    ellipse(ctx, 70, 1, 4, 2);
    ctx.strokeStyle = 'rgba(110,60,20,0.6)';
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(36, -3); ctx.lineTo(42, 3); ctx.moveTo(42, -3); ctx.lineTo(36, 3); ctx.moveTo(39, -4); ctx.lineTo(39, 4);
    ctx.strokeStyle = 'rgba(90,45,15,0.8)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
    ctx.beginPath();
    ctx.moveTo(18, -4); ctx.lineTo(108, -3.5);
    ctx.strokeStyle = 'rgba(255,250,230,0.5)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
  // cross guard
  ctx.beginPath();
  ctx.rect(8, -15, 8, 30);
  paint(ctx, hg(ctx, 8, 16, '#9a6a3a', 0.3, 0.3), { q, rim: null, lw: 2 });
  ctx.restore();
}

function shield(ctx, x, y, r, q, t, spin = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(spin);
  circle(ctx, 0, 0, r);
  const g = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r);
  g.addColorStop(0, '#5f8fc4');
  g.addColorStop(0.7, '#3a6aa2');
  g.addColorStop(1, '#244a78');
  ctx.fillStyle = g;
  ctx.fill();
  if (q > 0) {
    ctx.save();
    ctx.clip();
    // planks
    ctx.beginPath();
    for (let i = -3; i <= 3; i++) { ctx.moveTo(i * r * 0.28, -r); ctx.lineTo(i * r * 0.28 + 2, r); }
    ctx.strokeStyle = 'rgba(15,30,60,0.35)';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    // home-painted wobbly dragon-ish sun in yellow
    ctx.beginPath();
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + 0.2, w = 0.12 + (i % 3) * 0.03;
      ctx.moveTo(Math.cos(a - w) * r * 0.36, Math.sin(a - w) * r * 0.36);
      ctx.lineTo(Math.cos(a) * r * (0.78 + (i % 2) * 0.1), Math.sin(a) * r * (0.78 + (i % 2) * 0.1));
      ctx.lineTo(Math.cos(a + w) * r * 0.36, Math.sin(a + w) * r * 0.36);
    }
    ctx.fillStyle = '#efc94a';
    ctx.fill();
    ctx.strokeStyle = '#c09228';
    ctx.lineWidth = 1;
    ctx.stroke();
    // a smiling face painted on the sun (he is proud of it)
    circle(ctx, -r * 0.12, -r * 0.5, 2.2);
    ctx.fillStyle = '#2a1d10';
    ctx.fill();
    // scuffs
    ctx.beginPath();
    ctx.moveTo(r * 0.3, r * 0.5); ctx.lineTo(r * 0.55, r * 0.35);
    ctx.moveTo(-r * 0.6, r * 0.2); ctx.lineTo(-r * 0.45, r * 0.32);
    ctx.moveTo(-r * 0.3, -r * 0.75); ctx.lineTo(-r * 0.1, -r * 0.7);
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
  }
  // rawhide rim with stitches
  circle(ctx, 0, 0, r);
  ctx.lineWidth = 7;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.lineWidth = 4.5;
  ctx.strokeStyle = '#b8935e';
  ctx.stroke();
  if (q > 0) {
    ctx.beginPath();
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * TAU;
      ctx.moveTo(Math.cos(a) * (r - 3), Math.sin(a) * (r - 3));
      ctx.lineTo(Math.cos(a + 0.05) * (r + 3), Math.sin(a + 0.05) * (r + 3));
    }
    ctx.strokeStyle = '#6a4a28';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  // iron boss
  circle(ctx, 0, 0, r * 0.26);
  ctx.fillStyle = rg(ctx, 0, 0, r * 0.26, IRON, 0.55, 0.45);
  ctx.fill();
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = INK;
  ctx.stroke();
  circle(ctx, 0, 0, r * 0.3);
  ctx.lineWidth = 1.2;
  ctx.stroke();
  glint(ctx, -r * 0.08, -r * 0.1, r * 0.16, 0.7 + Math.sin(t * 2.3) * 0.3);
  ctx.restore();
}

function helmet(ctx, slip, wob, q, t, clang) {
  // drawn in head space; rim normally at y = -22, slips down by slip px
  ctx.save();
  ctx.translate(0, -22 + slip);
  ctx.rotate(wob);
  // cone
  ctx.beginPath();
  ctx.moveTo(-58, 2);
  ctx.bezierCurveTo(-58, -40, -26, -86, 2, -100);
  ctx.bezierCurveTo(28, -86, 58, -40, 58, 2);
  ctx.closePath();
  const g = ctx.createLinearGradient(-58, 0, 58, 0);
  g.addColorStop(0, shade(IRON, -0.2));
  g.addColorStop(0.25, shade(IRON, 0.45));
  g.addColorStop(0.36, '#f2f5f7');
  g.addColorStop(0.5, IRON);
  g.addColorStop(0.85, shade(IRON, -0.4));
  g.addColorStop(1, shade(IRON, -0.55));
  paint(ctx, g, { box: [-58, -100, 58, 2], q, sw: 14, shade: 0.35, rim: '#eaf2ff', lw: 2.8 });
  if (q > 0) {
    // ridge, dents, scratches
    ctx.beginPath();
    ctx.moveTo(2, -98);
    ctx.quadraticCurveTo(0, -50, -2, 0);
    ctx.strokeStyle = 'rgba(30,30,40,0.45)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(4, -96);
    ctx.quadraticCurveTo(3, -50, 1, 0);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ellipse(ctx, 30, -34, 7, 5, 0.4);
    ctx.fillStyle = 'rgba(40,40,50,0.25)';
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(27, -37); ctx.quadraticCurveTo(31, -39, 34, -35);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-30, -50); ctx.lineTo(-18, -44);
    ctx.moveTo(-36, -26); ctx.lineTo(-28, -30);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.stroke();
  }
  // brow band with rivets
  ctx.beginPath();
  ctx.moveTo(-60, -10);
  ctx.quadraticCurveTo(0, -18, 60, -10);
  ctx.lineTo(60, 4);
  ctx.quadraticCurveTo(0, -4, -60, 4);
  ctx.closePath();
  paint(ctx, metal(ctx, 0, -16, 0, 4, '#7d858e'), { box: [-60, -18, 60, 4], q, sw: 6, lw: 2.4 });
  if (q > 0) {
    for (let i = -5; i <= 5; i++) {
      const x = i * 10.5, y = -4 - Math.cos((i / 5) * 1.2) * 3.5;
      circle(ctx, x, y, 2);
      ctx.fillStyle = rg(ctx, x, y, 2, '#c7cdd3', 0.6, 0.4);
      ctx.fill();
      ctx.lineWidth = 0.8;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }
  }
  // nasal guard
  ctx.beginPath();
  ctx.moveTo(-6, -6);
  ctx.lineTo(6, -6);
  ctx.lineTo(5, 34);
  ctx.quadraticCurveTo(0, 39, -5, 34);
  ctx.closePath();
  paint(ctx, metal(ctx, -6, 0, 6, 0, '#868e97'), { q, rim: null, lw: 2.2 });
  glint(ctx, -22, -60, 9, 0.55 + 0.45 * Math.sin(t * 1.7));
  if (clang > 0.02) {
    // impact lines + little stars
    ctx.save();
    ctx.globalAlpha *= clang;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI / 2 + (i - 2.5) * 0.4;
      ctx.moveTo(Math.cos(a) * 70, -50 + Math.sin(a) * 70);
      ctx.lineTo(Math.cos(a) * 90, -50 + Math.sin(a) * 90);
    }
    ctx.strokeStyle = '#fff4c0';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function dizzy(ctx, a, t) {
  if (a <= 0.02) return;
  ctx.save();
  ctx.globalAlpha *= a;
  for (let i = 0; i < 3; i++) {
    const ang = t * 4 + (i / 3) * TAU;
    const x = Math.cos(ang) * 50, y = -96 + Math.sin(ang) * 12;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(t * 3);
    ctx.beginPath();
    for (let k = 0; k < 10; k++) {
      const rr = k % 2 ? 3.5 : 8, aa = (k / 10) * TAU;
      ctx.lineTo(Math.cos(aa) * rr, Math.sin(aa) * rr);
    }
    ctx.closePath();
    paint(ctx, '#ffd84a', { q: 0, lw: 1.6 });
    ctx.restore();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- body parts

function cloakBack(ctx, R, t, q) {
  const sw = Math.sin(t * 1.3) * 4 - R.dx * 0.02, sw2 = Math.sin(t * 1.3 + 1.1) * 5;
  const pts = [[-44, -112], [-58, -60], [-70 + sw, 10], [-76 + sw2, 72], [-50, 66], [-24, 76 + sw * 0.5], [0, 68], [26, 78], [52, 70], [76 + sw2, 74], [70 + sw, 10], [58, -60], [44, -112]];
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i], pr = pts[i - 1];
    ctx.quadraticCurveTo(pr[0], pr[1], (pr[0] + p[0]) / 2, (pr[1] + p[1]) / 2);
  }
  ctx.closePath();
  paint(ctx, vg(ctx, -112, 78, CLOAK, 0.15, 0.4), { box: [-76, -112, 76, 78], q, sw: 24, shade: 0.4, rim: '#ffe7c2' });
  if (q > 0) {
    ctx.save();
    ctx.clip();
    for (const [px, py, w, h, c, r] of PATCHES) {
      ctx.save();
      ctx.translate(px + (py > 0 ? sw * 0.5 : 0), py);
      ctx.rotate(r);
      ctx.beginPath();
      ctx.rect(-w / 2, -h / 2, w, h);
      paint(ctx, vg(ctx, -h / 2, h / 2, c, 0.15, 0.25), { q, rim: null, lw: 1.4 });
      ctx.beginPath();
      ctx.rect(-w / 2 + 2.5, -h / 2 + 2.5, w - 5, h - 5);
      ctx.setLineDash([2.5, 2.5]);
      ctx.strokeStyle = '#efe4c8';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
    folds(ctx, [[[-56, -40], [-62, 10], [-64, 60]], [[58, -40], [62, 10], [66, 60]], [[-40, 20], [-36, 70]], [[38, 20], [34, 70]]]);
    ctx.restore();
  }
}

function tunic(ctx, R, q) {
  const b = R.breath * 1.2;
  const pts = [[-14, -122 - b], [-44, -112 - b], [-42, -80], [-32, -40], [-36, -4], [-46, 40], [-22, 46], [0, 42], [22, 46], [46, 40], [36, -4], [32, -40], [42, -80], [44, -112 - b], [14, -122 - b]];
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i], pr = pts[i - 1];
    ctx.quadraticCurveTo(pr[0], pr[1], (pr[0] + p[0]) / 2, (pr[1] + p[1]) / 2);
  }
  ctx.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
  ctx.closePath();
  paint(ctx, hg(ctx, -46, 46, TUNIC, 0.22, 0.38), { box: [-46, -122, 46, 46], q, sw: 26, shade: 0.4, rim: '#ffe7c2' });
  if (q > 0) {
    folds(ctx, [
      [[-22, -6], [-28, 18], [-32, 40]], [[2, -2], [4, 22], [2, 42]], [[22, -4], [28, 20], [34, 40]],
      [[-30, -96], [-18, -70], [-22, -48]], [[28, -96], [16, -76], [20, -50]], [[-10, -60], [0, -50], [10, -60]],
    ]);
    trimPath(ctx, [[-46, 40], [-22, 46], [0, 42], [22, 46], [46, 40]], 8, { ...TRIM, q });
    // a darn on the tunic
    ctx.beginPath();
    ctx.moveTo(20, -70); ctx.lineTo(28, -62); ctx.moveTo(22, -72); ctx.lineTo(30, -64); ctx.moveTo(18, -66); ctx.lineTo(30, -68);
    ctx.strokeStyle = '#e6d6a8';
    ctx.lineWidth = 1.1;
    ctx.stroke();
  }
  // neck opening with trim
  trimPath(ctx, [[-18, -121 - b], [-8, -104], [0, -100], [8, -104], [18, -121 - b]], 7, { ...TRIM, q });
  // rope belt with dangling knot
  ctx.beginPath();
  ctx.moveTo(-35, -32);
  ctx.quadraticCurveTo(0, -24, 35, -32);
  ctx.lineWidth = 9;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.lineWidth = 6.5;
  ctx.strokeStyle = '#c9a76a';
  ctx.stroke();
  if (q > 0) {
    ctx.setLineDash([3, 3]);
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#8f7040';
    ctx.stroke();
    ctx.setLineDash([]);
  }
  const sw = Math.sin(R.t * 2.2) * 4 + R.lean * 40;
  ctx.beginPath();
  ctx.moveTo(-12, -28);
  ctx.quadraticCurveTo(-16 + sw * 0.5, -6, -14 + sw, 12);
  ctx.moveTo(-8, -28);
  ctx.quadraticCurveTo(-6 + sw * 0.5, -10, -4 + sw, 6);
  ctx.lineWidth = 5;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#c9a76a';
  ctx.stroke();
  circle(ctx, -10, -28, 5);
  paint(ctx, '#b8935a', { q, rim: null, lw: 1.6 });
  // pouch
  ctx.beginPath();
  ctx.moveTo(18, -28);
  ctx.quadraticCurveTo(14, -6, 20, 4);
  ctx.quadraticCurveTo(30, 8, 36, 2);
  ctx.quadraticCurveTo(40, -10, 34, -28);
  ctx.closePath();
  paint(ctx, vg(ctx, -28, 8, '#8a6a42', 0.25, 0.3), { box: [14, -28, 40, 8], q, sw: 8 });
  if (q > 0) {
    ctx.beginPath();
    ctx.moveTo(17, -18);
    ctx.quadraticCurveTo(26, -12, 36, -18);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
}

function cloakFront(ctx, R, t, q) {
  // a flap of the cloak over the left shoulder, pinned with a ring pin
  const b = R.breath * 1.2;
  const sw = Math.sin(t * 1.4) * 2;
  ctx.beginPath();
  ctx.moveTo(-14, -124 - b);
  ctx.quadraticCurveTo(-46, -122 - b, -56, -100);
  ctx.quadraticCurveTo(-62, -70, -58 + sw, -50);
  ctx.quadraticCurveTo(-44, -60, -36, -76);
  ctx.quadraticCurveTo(-24, -96, -14, -110);
  ctx.closePath();
  paint(ctx, hg(ctx, -62, -14, CLOAK, 0.2, 0.35), { box: [-62, -124, -14, -50], q, sw: 12, shade: 0.35 });
  if (q > 0) {
    ctx.save();
    ctx.translate(-44, -92);
    ctx.rotate(-0.4);
    ctx.beginPath();
    ctx.rect(-7, -8, 14, 16);
    paint(ctx, '#a2583a', { q, rim: null, lw: 1.2 });
    ctx.beginPath();
    ctx.rect(-5, -6, 10, 12);
    ctx.setLineDash([2, 2]);
    ctx.strokeStyle = '#efe4c8';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }
  // ring pin
  ctx.save();
  ctx.translate(-22, -108);
  ctx.beginPath();
  ctx.arc(0, 0, 7, 0.6, TAU - 0.2);
  ctx.lineWidth = 4.4;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = metal(ctx, -7, -7, 7, 7, '#c99a44');
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-6, -10);
  ctx.lineTo(8, 12);
  ctx.lineWidth = 3.2;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = '#d9b05a';
  ctx.stroke();
  ctx.restore();
}

function headBack(ctx, s, q, t) {
  // hair tufts sticking out at the back/sides (under the helmet)
  const fl = Math.sin(t * 2.1) * 2;
  ctx.beginPath();
  ctx.moveTo(-50, -18);
  ctx.lineTo(-64, -6 + fl);
  ctx.lineTo(-52, -2);
  ctx.lineTo(-62, 10 - fl);
  ctx.lineTo(-48, 8);
  ctx.lineTo(-54, 24 + fl);
  ctx.lineTo(-40, 16);
  ctx.lineTo(40, 16);
  ctx.lineTo(54, 24 - fl);
  ctx.lineTo(48, 8);
  ctx.lineTo(62, 10 + fl);
  ctx.lineTo(52, -2);
  ctx.lineTo(64, -6 - fl);
  ctx.lineTo(50, -18);
  ctx.closePath();
  paint(ctx, vg(ctx, -20, 24, HAIR, 0.25, 0.35), { box: [-64, -20, 64, 24], q, sw: 8, rim: null, lw: 2 });
}

function headFront(ctx, s, P, R, q, slip) {
  const t = s.t;
  // ears (big, sticking out)
  ear(ctx, -42, 8, 16, SKIN, -1, INK, q);
  ear(ctx, 42, 8, 16, SKIN, 1, INK, q);
  // long face
  ctx.beginPath();
  ctx.moveTo(0, -52);
  ctx.bezierCurveTo(26, -52, 42, -38, 42, -10);
  ctx.bezierCurveTo(42, 14, 36, 34, 22, 50);
  ctx.bezierCurveTo(14, 58, 7, 62, 0, 62);
  ctx.bezierCurveTo(-7, 62, -14, 58, -22, 50);
  ctx.bezierCurveTo(-36, 34, -42, 14, -42, -10);
  ctx.bezierCurveTo(-42, -38, -26, -52, 0, -52);
  ctx.closePath();
  const fg = ctx.createRadialGradient(-12, -8, 6, 0, 6, 64);
  fg.addColorStop(0, shade(SKIN, 0.2));
  fg.addColorStop(0.6, SKIN);
  fg.addColorStop(1, shade(SKIN, -0.25));
  paint(ctx, fg, { box: [-42, -52, 42, 62], q, sw: 16, shade: 0.26, rim: '#ffe2c2', lw: 2.4 });
  if (q > 0) {
    ctx.save();
    ctx.clip();
    // helmet shadow on the forehead
    const hs = ctx.createLinearGradient(0, -24 + slip, 0, -4 + slip);
    hs.addColorStop(0, 'rgba(60,30,30,0.4)');
    hs.addColorStop(1, 'rgba(60,30,30,0)');
    ctx.fillStyle = hs;
    ctx.fillRect(-44, -40 + slip, 88, 36);
    ctx.restore();
    // lots of freckles
    ctx.fillStyle = rgba('#c0703a', 0.6);
    const fr = [[-26, 18], [-20, 22], [-30, 24], [-14, 18], [-24, 28], [-17, 26], [14, 18], [20, 22], [27, 19], [17, 27], [25, 27], [30, 23], [-5, 12], [5, 12], [-1, 17], [-34, 17], [34, 16]];
    for (const [x, y] of fr) { circle(ctx, x, y, 1.3); ctx.fill(); }
    // peach fuzz on the upper lip
    ctx.beginPath();
    for (let i = -4; i <= 4; i++) { ctx.moveTo(i * 2.2, 32); ctx.lineTo(i * 2.4, 34.5); }
    ctx.strokeStyle = rgba(HAIR_D, 0.45);
    ctx.lineWidth = 0.8;
    ctx.stroke();
    // adam's chin
    ctx.beginPath();
    ctx.moveTo(-5, 56);
    ctx.quadraticCurveTo(0, 59, 5, 56);
    ctx.strokeStyle = rgba(shade(SKIN, -0.4), 0.5);
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
  const F = {
    ex: 17, ey: 6, er: 11.5, eh: 10, iris: '#4f8fd6', skin: SKIN, lidC: shade(SKIN, -0.08), lash: false,
    browC: '#b98a3a', browW: 20, browT: 4.2, browY: 17, browArch: 0.5, mouthY: 40, mouthW: 21, lip: '#d0706a',
    cheekX: 24, cheekY: 26, cheekC: '#ee7a6e', gap: 0, irisR: 0.66,
  };
  face(ctx, s, P, F);
  nose(ctx, 0, 27, 10, SKIN, 'button');
  // fringe tufts under the helmet rim
  ctx.save();
  ctx.translate(0, slip * 0.9);
  ctx.beginPath();
  ctx.moveTo(-40, -30);
  ctx.lineTo(-34, -12);
  ctx.lineTo(-26, -22);
  ctx.lineTo(-20, -8);
  ctx.lineTo(-12, -20);
  ctx.lineTo(-4, -10);
  ctx.lineTo(4, -20);
  ctx.lineTo(14, -6);
  ctx.lineTo(18, -20);
  ctx.lineTo(28, -10);
  ctx.lineTo(32, -22);
  ctx.lineTo(40, -14);
  ctx.lineTo(42, -30);
  ctx.closePath();
  paint(ctx, vg(ctx, -30, -6, HAIR, 0.3, 0.3), { box: [-42, -30, 42, -6], q, sw: 6, rim: null, lw: 1.8 });
  if (q > 0) {
    ctx.beginPath();
    for (const x of [-30, -16, 0, 16, 30]) { ctx.moveTo(x, -28); ctx.lineTo(x + 2, -16); }
    ctx.strokeStyle = rgba(HAIR_L, 0.8);
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- main draw

function draw(ctx, s) {
  const q = s.quality, t = s.t;
  const R = rig(s);
  R.t = t;
  const P = faceParams(s, {
    idle: { mouth: 'grin', open: 0.15, brow: 0.35, blush: 0.3 },
    happy: { open: 0.55 },
    angry: { mouth: 'frown', open: 0.3, vein: 0.6 },
    taunt: { mouth: 'grin', open: 0.1, asym: 0.6 },
    think: { mouth: 'smirk' },
  });
  // helmet slip cycle (idle only) and reactions
  const ph = (t % 6.5) / 6.5;
  let slip = s.mood === 'idle' && !s.action ? smooth((ph - 0.5) / 0.25) * (1 - smooth((ph - 0.86) / 0.06)) * 26 : 0;
  const pushUp = s.mood === 'idle' && !s.action ? bump(clamp((ph - 0.78) / 0.16)) : 0;
  let clang = 0;
  if (s.action === 'hit') { slip = Math.max(slip, bump(Math.min(1, s.actionT * 1.2)) * 34); clang = 1 - s.actionT; }
  if (s.mood === 'lose' || s.action === 'defeat') slip = Math.max(slip, 34 * smooth(s.action === 'defeat' ? s.actionT * 2 : s.moodT * 2));
  if (s.mood === 'surprised') slip = -bump(Math.min(1, s.moodT / 0.4)) * 22;
  if (s.mood === 'win' || s.action === 'cheer') slip -= Math.abs(Math.sin(t * 6)) * 8;
  const wob = Math.sin(t * 3.1) * 0.03 + slip * 0.004 + R.hitShake * 0.01;

  ctx.save();
  floorShadow(ctx, 78, 13, 0.36, R.dx);
  ctx.globalAlpha *= R.alpha;
  ctx.translate(R.dx + R.hitShake + R.shake, 0);
  const kneel = R.kneel;
  // eager bouncing on the toes
  const eager = s.mood === 'idle' ? Math.abs(Math.sin(t * 3.2)) * 3 : 0;
  const hipY = -148 + kneel * 74 - R.bob - eager + R.slump * 3;
  const lean = R.lean;

  // ---- pose targets
  const lerp2 = (A, B, k) => [lerp(A[0], B[0], k), lerp(A[1], B[1], k)];
  let L = [-54, -54];
  L = lerp2(L, [-46, -36], clamp(R.slump));
  L = lerp2(L, [-86, -84], R.armsOut * (1 - R.armsUp));
  L = lerp2(L, [-66, -196], R.armsUp);
  L = lerp2(L, [-40, -112], R.flinch);
  L = lerp2(L, [-62, 0], kneel);
  let Rh = [50, -56], swA = -1.0;
  Rh = lerp2(Rh, [38, -22], clamp(R.slump)); swA = lerp(swA, 0.9, clamp(R.slump));
  Rh = lerp2(Rh, [44, -46], R.think); swA = lerp(swA, 1.42, R.think);
  Rh = lerp2(Rh, [58, -76], R.hip); swA = lerp(swA, -1.25, R.hip); // jaunty, sword up
  Rh = lerp2(Rh, [72, -96], R.fists); swA = lerp(swA, -0.25, R.fists);
  Rh = lerp2(Rh, [92, -84], R.armsOut * (1 - R.armsUp)); swA = lerp(swA, -0.6, R.armsOut * (1 - R.armsUp));
  Rh = lerp2(Rh, [66, -214], R.armsUp); swA = lerp(swA, -1.4, R.armsUp);
  Rh = lerp2(Rh, [104, -112], R.point); swA = lerp(swA, -0.35, R.point);
  Rh = lerp2(Rh, [40, -166], pushUp); swA = lerp(swA, -0.7, pushUp);
  if (s.action === 'attack') {
    const at = s.actionT;
    const wind = smooth(at / 0.3) * (1 - smooth((at - 0.3) / 0.1));
    const thrust = smooth((at - 0.3) / 0.15) * (1 - smooth((at - 0.75) / 0.25));
    Rh = lerp2(Rh, [20, -110], wind); swA = lerp(swA, -2.2, wind);
    Rh = lerp2(Rh, [112, -82], thrust); swA = lerp(swA, 0.05, thrust);
  }
  Rh = lerp2(Rh, [54, 4], kneel); swA = lerp(swA, 0.2, kneel);

  // ---- back layers
  ctx.save();
  ctx.translate(0, hipY);
  ctx.rotate(lean);
  cloakBack(ctx, R, t, q);
  ctx.restore();

  // ---- legs (skinny, with a wrap coming loose)
  const lo = { l1: 78, l2: 73, w0: 24, w1: 17, w2: 13, cloth: TROUS, wrap: WRAP, shoe: BOOT, q };
  leg(ctx, -13, hipY, lerp(-26, -50, kneel), 0, { ...lo, dir: -1, bend: 1 });
  const jr = leg(ctx, 13, hipY, lerp(26, 50, kneel), 0, { ...lo, dir: 1, bend: -1 });
  if (q > 0) {
    const lx = jr.ex + (jr.hx - jr.ex) * 0.5, ly = jr.ey + (jr.hy - jr.ey) * 0.5;
    const fl = Math.sin(t * 2.6) * 4;
    ctx.beginPath();
    ctx.moveTo(lx + 6, ly);
    ctx.bezierCurveTo(lx + 16, ly + 8, lx + 12 + fl, ly + 22, lx + 20 + fl, ly + 34);
    ctx.lineWidth = 7;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = WRAP;
    ctx.stroke();
  }

  // ---- torso
  ctx.save();
  ctx.translate(0, hipY);
  ctx.rotate(lean);
  tunic(ctx, R, q);
  // long gangly neck with an adam's apple
  limb(ctx, 0, -112, 0, -152, 19, 18, 0);
  paint(ctx, hg(ctx, -10, 10, shade(SKIN, -0.08)), { q, rim: null, lw: 2 });
  if (q > 0) {
    ctx.beginPath();
    ctx.moveTo(-2, -128); ctx.quadraticCurveTo(1, -124, -1, -120);
    ctx.strokeStyle = rgba(shade(SKIN, -0.4), 0.6);
    ctx.lineWidth = 1.3;
    ctx.stroke();
  }
  cloakFront(ctx, R, t, q);

  // head
  const sh = -R.shUp + R.slump * 4 + R.breath * 1.2;
  ctx.save();
  ctx.translate(s.look.x * 3, -146 + R.headDy + sh * 0.5);
  ctx.rotate(R.tilt + R.chin * -0.08);
  ctx.translate(0, -48);
  headBack(ctx, s, q, t);
  headFront(ctx, s, P, R, q, slip);
  helmet(ctx, slip, wob, q, t, clang);
  dizzy(ctx, s.action === 'hit' ? 1 - s.actionT : (s.mood === 'lose' ? 0.8 : 0), t);
  if (s.mood === 'win') sparkles(ctx, 0, -40, 92, t, 0.9, 5);
  ctx.restore();

  // arms
  const shY = -112 + sh;
  const sleeve = { skin: SKIN, sleeve: TUNIC, sleeveTo: 'wrist', cuff: { ...TRIM }, q, l1: 60, l2: 58, w0: 19, w1: 15, w2: 12, hr: 11 };
  // shield arm (behind the shield)
  const jl = arm(ctx, -42, shY, L[0], L[1], { ...sleeve, side: -1, hand: 'fist' });
  const spin = s.action === 'hit' ? Math.sin(s.actionT * 30) * 0.2 * (1 - s.actionT) : Math.sin(t * 1.4) * 0.04;
  shield(ctx, jl.hx - 6, jl.hy + 4, 50, q, t, spin + kneel * 0.4);
  // sword arm
  const ja = arm(ctx, 42, shY, Rh[0], Rh[1], { ...sleeve, side: 1, hand: 'none' });
  sword(ctx, ja.hx, ja.hy, swA, q, t);
  hand(ctx, ja.hx, ja.hy, swA, 11, SKIN, 'grip', 1, { q });
  if (s.mood === 'win' || s.action === 'cheer') glint(ctx, ja.hx + Math.cos(swA) * 110, ja.hy + Math.sin(swA) * 110, 12, 0.6 + 0.4 * Math.sin(t * 7));
  ctx.restore();
  ctx.restore();
}

export default {
  id: 'orm',
  name: { en: 'Orm the Young', sv: 'Orm den unge' },
  title: { en: 'First-time Raider', sv: 'Ny i vikingafärden' },
  bio: {
    en: 'Orm is fourteen winters old, on his very first raid, and absolutely certain he will be a saga hero by supper. His helmet belonged to his uncle, his sword is made of birch, and his courage is the size of a longship.',
    sv: 'Orm är fjorton vintrar gammal, på sin allra första viking och helt säker på att han är sagohjälte före kvällsmaten. Hjälmen var hans farbrors, svärdet är av björk och modet stort som ett långskepp.',
  },
  lines: {
    greet: {
      en: ['Hi! I mean... hail, stranger! Prepare to be raided!', 'My first real game! Uncle says I am a natural.', 'Is this the board? It is bigger than I thought!', 'I practised against the goats all winter!', 'Hold on, my helmet... There. Let us fight!'],
      sv: ['Hej! Jag menar... hell dig, främling! Gör dig redo att plundras!', 'Mitt första riktiga parti! Farbror säger att jag är ett naturtalang.', 'Är det här brädet? Det är större än jag trodde!', 'Jag har tränat mot getterna hela vintern!', 'Vänta, min hjälm... Så. Nu kör vi!'],
    },
    taunt: {
      en: ['Did you see that? DID YOU SEE THAT?', 'Ha! Wait until the skalds hear about this!', 'That one is going in my saga.', 'Orm strikes again! Well... for the first time.', 'Uncle! Uncle! I took one!'],
      sv: ['Såg du det där? SÅG DU DET?', 'Ha! Vänta bara tills skalderna får höra!', 'Det där kommer med i min saga.', 'Orm slår till igen! Eller... för första gången.', 'Farbror! Farbror! Jag tog en!'],
    },
    worried: {
      en: ['Hey! That was my favourite piece!', 'Is that allowed? That cannot be allowed.', 'Um. That is fine. That was the plan.', 'My helmet slipped. That one does not count.', 'Uh-oh. Nobody tell Uncle.'],
      sv: ['Hallå! Det var min favoritpjäs!', 'Får man göra så? Så får man inte göra.', 'Öh. Det är lugnt. Det var meningen.', 'Hjälmen åkte ner. Det där räknas inte.', 'Oj då. Säg inget till farbror.'],
    },
    lose: {
      en: ['Best of three? Best of five? Best of forty?', 'I could not see. The helmet, you know.', 'Well played... I am going to practise on the goats again.', 'Every hero loses once. Right? Right?', 'My saga just got a sad chapter.'],
      sv: ['Bäst av tre? Bäst av fem? Bäst av fyrtio?', 'Jag såg ingenting. Hjälmen, du vet.', 'Bra spelat... jag går och tränar på getterna igen.', 'Alla hjältar förlorar någon gång. Eller hur? Eller hur?', 'Min saga fick just ett sorgligt kapitel.'],
    },
    win: {
      en: ['I WON! I actually won! Mother will never believe it!', 'Hero of the raid! That is me!', 'Can somebody write this on a rune stone?', 'Was that real? Pinch me. No, not too hard.', 'Ormr inn ungi, king-catcher!'],
      sv: ['JAG VANN! Jag vann på riktigt! Mamma kommer aldrig att tro det!', 'Vikingafärdens hjälte! Det är jag det!', 'Kan någon rista in det här på en runsten?', 'Hände det där på riktigt? Nyp mig. Nej, inte så hårt.', 'Orm den unge, kungafångare!'],
    },
  },
  color: '#c4622c',
  boss: false,
  height: 410,
  width: 300,
  head: { x: 0, y: -335, r: 64 },
  draw,
};
