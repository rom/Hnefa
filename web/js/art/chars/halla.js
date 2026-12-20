// Halla the Huntress of Iceland: lean archer in a white fox-fur hood and cape,
// auburn braid, bow and quiver, seax at the belt, an arctic fox at her feet.
import {
  INK, paint, vg, hg, rg, metal, glint, folds, floorShadow, furEdge, furFill, fluff, furRoll, haft,
  trim, trimPath, arm, hand, leg, braid, strands, rig, faceParams, face, nose, sparkles,
  clamp, lerp, smooth, easeOut, bump, shade, rgba, mix, ellipse, circle, limb, curve,
} from './_kitB.js';

const SKIN = '#f3c9a6';
const HAIR = '#a9441e', HAIR_L = '#de7a3c', HAIR_D = '#5a1f0d';
const FUR = '#f5f7fa', FUR_S = '#c3cfdc', FUR_D = '#8d9db0';
const TUNIC = '#566f49';
const TROUS = '#5b5049', WRAP = '#bcae94', BOOT = '#6e4a2e';
const LEATHER = '#7c4a27', BRONZE = '#c99a44', SILVER = '#d8dde3';
const WOOD = '#a0703f';
const TRIM = { base: '#8a2f22', fg: '#e3c05c', fg2: '#f2ead0', pattern: 'diamond' };

// ---------------------------------------------------------------- pieces

function bow(ctx, gx, gy, ang, L, pull, q, vib = 0) {
  // bow axis vertical in local space; belly curves toward -x, string on +x
  ctx.save();
  ctx.translate(gx, gy);
  ctx.rotate(ang);
  const h = L / 2, bend = 22 + pull * 0.18;
  const tipX = 6 + pull * 0.12;
  // string
  ctx.beginPath();
  ctx.moveTo(tipX, -h);
  if (pull > 1) ctx.lineTo(8 + pull, 0);
  else ctx.quadraticCurveTo(tipX + vib, 0, tipX, h);
  if (pull > 1) ctx.lineTo(tipX, h);
  ctx.strokeStyle = '#efe6cf';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // limbs: one stroked curved shape per limb
  for (const sd of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(-2, sd * 10);
    ctx.quadraticCurveTo(-bend, sd * h * 0.55, tipX, sd * h);
    ctx.lineCap = 'round';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 10;
    ctx.stroke();
    ctx.strokeStyle = shade(WOOD, -0.15);
    ctx.lineWidth = 7;
    ctx.stroke();
    ctx.save();
    ctx.translate(-1.5, 0);
    ctx.beginPath();
    ctx.moveTo(-2, sd * 12);
    ctx.quadraticCurveTo(-bend, sd * h * 0.55, tipX - 1, sd * (h - 6));
    ctx.strokeStyle = shade(WOOD, 0.35);
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.restore();
    if (q > 0) {
      // horn nock
      circle(ctx, tipX, sd * h, 3.2);
      ctx.fillStyle = '#e8dcc0';
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }
  }
  // leather grip
  ctx.beginPath();
  ctx.rect(-8, -14, 11, 28);
  paint(ctx, hg(ctx, -8, 3, LEATHER), { box: [-8, -14, 3, 14], q, rim: null, sw: 5, lw: 1.6 });
  if (q > 0) {
    ctx.beginPath();
    for (let y = -12; y < 14; y += 4) { ctx.moveTo(-8, y); ctx.lineTo(3, y + 3); }
    ctx.strokeStyle = 'rgba(30,15,5,0.45)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.restore();
}

function arrow(ctx, x0, y0, x1, y1, q) {
  const a = Math.atan2(y1 - y0, x1 - x0), L = Math.hypot(x1 - x0, y1 - y0);
  ctx.save();
  ctx.translate(x0, y0);
  ctx.rotate(a);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(L, 0);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.strokeStyle = '#c99d62';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  // head
  ctx.beginPath();
  ctx.moveTo(L + 14, 0);
  ctx.lineTo(L - 2, -4.5);
  ctx.lineTo(L, 0);
  ctx.lineTo(L - 2, 4.5);
  ctx.closePath();
  paint(ctx, metal(ctx, L, -5, L, 5, '#9aa3ad'), { q, rim: null, lw: 1.4 });
  // fletching
  for (const sd of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(4, 0);
    ctx.quadraticCurveTo(8, sd * 7, 20, sd * 6);
    ctx.lineTo(24, 0);
    ctx.closePath();
    paint(ctx, sd < 0 ? '#d9d3c7' : '#9f978a', { q, rim: null, lw: 1.2 });
    if (q > 0) {
      ctx.beginPath();
      ctx.moveTo(10, sd * 2); ctx.lineTo(12, sd * 6);
      ctx.moveTo(16, sd * 2); ctx.lineTo(18, sd * 5.5);
      ctx.strokeStyle = '#4b4136';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
  }
  ctx.restore();
}

function quiver(ctx, q, t) {
  // on the back, peeking over the right shoulder (torso space)
  ctx.save();
  ctx.translate(46, -128);
  ctx.rotate(0.42);
  // arrows
  for (let i = 0; i < 5; i++) {
    const x = -10 + i * 5, top = -56 - (i % 2) * 7 + Math.sin(t * 1.3 + i) * 0.6;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, top + 14);
    ctx.strokeStyle = '#b48a55';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, top + 22);
    ctx.quadraticCurveTo(x - 6, top + 10, x - 4, top);
    ctx.lineTo(x, top + 6);
    ctx.lineTo(x + 4, top);
    ctx.quadraticCurveTo(x + 6, top + 10, x, top + 22);
    ctx.closePath();
    paint(ctx, i % 2 ? '#d8d1c3' : '#8f8476', { q, rim: null, lw: 1.2 });
    if (q > 0) {
      ctx.beginPath();
      ctx.moveTo(x - 4, top + 8); ctx.lineTo(x + 4, top + 8);
      ctx.moveTo(x - 4, top + 14); ctx.lineTo(x + 4, top + 14);
      ctx.strokeStyle = i % 2 ? '#5a4a3a' : '#e8e0d0';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }
  // tube
  ctx.beginPath();
  ctx.moveTo(-15, -8);
  ctx.lineTo(15, -8);
  ctx.lineTo(13, 90);
  ctx.lineTo(-13, 90);
  ctx.closePath();
  paint(ctx, hg(ctx, -15, 15, LEATHER, 0.25, 0.35), { box: [-15, -8, 15, 90], q, sw: 10 });
  ellipse(ctx, 0, -8, 15, 5);
  paint(ctx, '#3a2414', { q, rim: null, lw: 2 });
  if (q > 0) {
    trim(ctx, -15, 2, 15, 2, 7, { ...TRIM, pattern: 'chevron', q });
    ctx.beginPath();
    for (let y = 16; y < 88; y += 9) { ctx.moveTo(-12, y); ctx.lineTo(12, y + 2); }
    ctx.strokeStyle = 'rgba(255,220,170,0.18)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.restore();
}

function seax(ctx, q) {
  // horizontal knife on the belt (torso space), handle to the viewer's left
  ctx.save();
  ctx.translate(-6, -18);
  ctx.rotate(0.05);
  ctx.beginPath();
  ctx.moveTo(0, -6);
  ctx.lineTo(54, -5);
  ctx.quadraticCurveTo(64, -2, 66, 4);
  ctx.lineTo(0, 6);
  ctx.closePath();
  paint(ctx, vg(ctx, -6, 6, '#3e2618', 0.25, 0.3), { box: [0, -6, 66, 6], q, sw: 6 });
  if (q > 0) {
    for (let i = 0; i < 4; i++) { circle(ctx, 8 + i * 13, -2, 1.6); ctx.fillStyle = BRONZE; ctx.fill(); }
    ctx.beginPath();
    ctx.moveTo(62, -1); ctx.lineTo(66, 4);
    ctx.strokeStyle = BRONZE;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  // antler handle
  ctx.beginPath();
  ctx.moveTo(0, -5);
  ctx.lineTo(-28, -6);
  ctx.quadraticCurveTo(-33, 0, -28, 6);
  ctx.lineTo(0, 5);
  ctx.closePath();
  paint(ctx, vg(ctx, -6, 6, '#e6dac1', 0.2, 0.3), { box: [-33, -6, 0, 6], q, sw: 6 });
  if (q > 0) {
    ctx.beginPath();
    ctx.moveTo(-8, -5); ctx.lineTo(-8, 5);
    ctx.moveTo(-18, -5.5); ctx.lineTo(-18, 5.5);
    ctx.strokeStyle = 'rgba(90,70,40,0.6)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.rect(-2, -7, 5, 14);
  paint(ctx, metal(ctx, -2, -7, 3, 7, BRONZE), { q, rim: null, lw: 1.4 });
  ctx.restore();
}

// ---------------------------------------------------------------- arctic fox

function fox(ctx, s, R, q) {
  const t = s.t, m = s.mood;
  const happy = m === 'happy' || m === 'win' ? 1 : 0;
  const sad = m === 'sad' || m === 'lose' ? 1 : 0;
  const angry = m === 'angry' ? 1 : 0;
  const jump = Math.max(R.flinch, R.cheer * 0.8, m === 'surprised' ? bump(Math.min(1, s.moodT / 0.4)) : 0,
    m === 'win' ? Math.abs(Math.sin(t * 6)) * 0.6 : 0);
  const lie = R.kneel;
  ctx.save();
  ctx.translate(96 + R.dx * 0.9, 0);
  floorShadow(ctx, 48 - jump * 10, 9, 0.35);
  ctx.translate(0, -jump * 22 + lie * 14);
  ctx.scale(1, 1 - lie * 0.15);
  const box = [-45, -125, 45, 0];
  const tipLift = Math.sin(t * (happy ? 8 : 2.1)) * (happy ? 10 : 6) + (angry ? 8 : 0) - sad * 6 + R.flinch * 14;
  // body (seated, 3/4 view, rump to the right)
  const bp = [[-16, -84], [8, -86], [24, -70], [34, -44], [40, -16], [34, 0], [-20, 0], [-24, -30], [-24, -60]];
  fluff(ctx, bp, 3.2, 9, 7);
  const bg = ctx.createLinearGradient(-24, -86, 40, 0);
  bg.addColorStop(0, '#ffffff');
  bg.addColorStop(0.55, FUR);
  bg.addColorStop(1, FUR_S);
  paint(ctx, bg, { box: [-24, -86, 40, 0], q, sw: 22, shade: 0.3, rim: '#ffe6c0' });
  if (q > 0) {
    ctx.save();
    fluff(ctx, bp, 3.2, 9, 7);
    ctx.clip();
    furFill(ctx, -24, -86, 40, 0, { n: 60, len: 8, ang: 1.75, color: 'rgba(110,130,160,0.3)', seed: 9 });
    ctx.restore();
  }
  // haunch
  const hp0 = [[6, -40], [24, -46], [38, -30], [40, -8], [30, 0], [8, 0], [2, -18]];
  fluff(ctx, hp0, 2.6, 8, 15);
  paint(ctx, rg(ctx, 18, -30, 30, FUR, 0.1, 0.3), { box: [2, -46, 40, 0], q, sw: 12, shade: 0.35, rim: '#ffe6c0', lw: 1.8 });
  if (q > 0) furEdge(ctx, [[8, -34], [20, -40], [32, -30]], { side: -1, len: 6, step: 3, color: 'rgba(130,150,175,0.6)', lw: 1.1, seed: 17 });
  // front legs and paws
  for (const sd of [-1, 1]) {
    const lx = -10 + sd * 7.5;
    limb(ctx, lx, -44, lx + sd * 0.5, -5, 12, 9, sd * 1.2);
    paint(ctx, hg(ctx, lx - 6, lx + 6, FUR, 0.15, 0.25), { box, q, sw: 6, shade: 0.2, rim: null, lw: 1.8 });
    ellipse(ctx, lx + sd * 1.5, -4, 7.5, 4.8);
    paint(ctx, rg(ctx, lx, -5, 7, FUR, 0.1, 0.2), { q, rim: null, lw: 1.8 });
    if (q > 0) {
      ctx.beginPath();
      ctx.moveTo(lx + sd * 1.5 - 2.5, -6); ctx.lineTo(lx + sd * 1.5 - 2.5, -1.5);
      ctx.moveTo(lx + sd * 1.5 + 2.5, -6); ctx.lineTo(lx + sd * 1.5 + 2.5, -1.5);
      ctx.strokeStyle = 'rgba(80,90,110,0.7)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
  // chest ruff
  const rf = [[-28, -84], [2, -84], [8, -62], [-2, -42], [-14, -40], [-26, -58]];
  fluff(ctx, rf, 4, 6, 12);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  if (q > 0) furEdge(ctx, [[-26, -60], [-20, -44], [-10, -40], [-2, -44], [6, -60]], { side: -1, len: 7, step: 2.6, color: 'rgba(150,165,185,0.65)', lw: 1.1, seed: 41 });
  // tail wrapped in front of the paws, tip curling up
  const tp = [[38, -12], [16, -12], [-12, -10], [-30, -16], [-40, -28 - tipLift], [-50, -36 - tipLift * 1.3], [-56, -24 - tipLift], [-50, -8], [-34, 1], [-6, 3], [24, 2], [40, 0]];
  fluff(ctx, tp, 3.6, 8, 21);
  const tg = ctx.createLinearGradient(-56, -36, 40, 4);
  tg.addColorStop(0, '#ffffff');
  tg.addColorStop(0.5, FUR);
  tg.addColorStop(1, FUR_S);
  paint(ctx, tg, { box: [-56, -40, 40, 4], q, sw: 14, shade: 0.35, rim: '#ffe6c0' });
  if (q > 0) {
    ctx.save();
    fluff(ctx, tp, 3.6, 8, 21);
    ctx.clip();
    furFill(ctx, -56, -42, 40, 4, { n: 46, len: 9, ang: Math.PI + 0.25, color: 'rgba(110,130,160,0.35)', seed: 31 });
    ctx.restore();
  }
  // head
  const ht = Math.sin(t * 0.7) * 0.12 + (m === 'think' ? 0.35 : 0) - sad * 0.1 + R.flinch * -0.2;
  const lookUp = (m === 'idle' && Math.sin(t * 0.37) > 0.6) ? 1 : 0;
  ctx.save();
  ctx.translate(-8, -92 + sad * 6);
  ctx.rotate(ht);
  ctx.translate(lookUp * -3, -lookUp * 2);
  const earBack = clamp(sad + angry * 0.6 + R.flinch);
  const twitch = Math.max(0, Math.sin(t * 3.3) - 0.93) * 6;
  for (const sd of [-1, 1]) {
    ctx.save();
    ctx.translate(sd * 13, -10);
    ctx.rotate(sd * (0.25 + earBack * 0.9 + (sd > 0 ? twitch * 0.1 : 0)));
    ctx.beginPath();
    ctx.moveTo(-9, 2);
    ctx.quadraticCurveTo(-7, -18, 0, -26);
    ctx.quadraticCurveTo(7, -18, 9, 2);
    ctx.closePath();
    paint(ctx, hg(ctx, -9, 9, FUR, 0.05, 0.3), { box: [-9, -26, 9, 2], q, sw: 6, lw: 1.8 });
    ctx.beginPath();
    ctx.moveTo(-5, 0);
    ctx.quadraticCurveTo(-4, -13, 0, -19);
    ctx.quadraticCurveTo(4, -13, 5, 0);
    ctx.closePath();
    ctx.fillStyle = '#9f8e95';
    ctx.fill();
    if (q > 0) furEdge(ctx, [[-5, 0], [-3, -10]], { side: 1, len: 6, step: 2.5, color: '#ffffff', lw: 1.1, seed: 5 });
    ctx.restore();
  }
  // skull + cheeks
  const hp = [[-20, -6], [-14, -16], [0, -19], [14, -16], [20, -6], [24, 6], [12, 12], [0, 18], [-12, 12], [-24, 6]];
  fluff(ctx, hp, 2.8, 7, 3);
  paint(ctx, rg(ctx, -4, -4, 26, FUR, 0.05, 0.28), { box: [-24, -19, 24, 18], q, sw: 10, shade: 0.28, rim: '#ffe6c0' });
  // muzzle
  ctx.beginPath();
  ctx.moveTo(-9, 2);
  ctx.quadraticCurveTo(-8, 15, 0, 17);
  ctx.quadraticCurveTo(8, 15, 9, 2);
  ctx.quadraticCurveTo(0, -2, -9, 2);
  ctx.closePath();
  paint(ctx, vg(ctx, -2, 17, '#ffffff', 0, 0.15), { q, rim: null, lw: 1.4 });
  // eyes
  const ex = 9, ey = -2;
  const fb = clamp(s.blink * 1.1 + (happy ? 0.55 : 0) + sad * 0.35);
  for (const sd of [-1, 1]) {
    ctx.save();
    ctx.translate(sd * ex, ey);
    ctx.rotate(sd * 0.25);
    if (happy && m === 'win') {
      ctx.beginPath();
      ctx.moveTo(-4, 1); ctx.quadraticCurveTo(0, -4, 4, 1);
      ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    } else {
      const wide = m === 'surprised' ? 1.3 : 1;
      ellipse(ctx, 0, 0, 5.2 * wide, 4.2 * wide * (1 - fb * 0.85));
      ctx.fillStyle = '#d29a32';
      ctx.fill();
      ellipse(ctx, s.look.x * 1.2, 0, 2.1, 3.3 * (1 - fb * 0.8));
      ctx.fillStyle = '#120a06';
      ctx.fill();
      circle(ctx, -1.2, -1, 0.9);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ellipse(ctx, 0, 0, 5.2 * wide, 4.2 * wide * (1 - fb * 0.85));
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }
    ctx.restore();
  }
  // nose + mouth
  const yip = Math.max(R.cheer, m === 'win' ? Math.abs(Math.sin(t * 6)) : 0, m === 'surprised' ? 0.6 : 0, angry * 0.5);
  ellipse(ctx, 0, 13, 3.6, 2.6);
  ctx.fillStyle = '#1a1414';
  ctx.fill();
  circle(ctx, -1, 12.2, 0.9);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  if (yip > 0.15) {
    ctx.beginPath();
    ctx.moveTo(-4, 17);
    ctx.quadraticCurveTo(0, 17 + yip * 7, 4, 17);
    ctx.quadraticCurveTo(0, 16, -4, 17);
    ctx.fillStyle = '#7a2a30';
    ctx.fill();
    ctx.lineWidth = 1.1;
    ctx.strokeStyle = INK;
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(0, 15.5); ctx.lineTo(0, 17);
    ctx.moveTo(-3.5, 17.5); ctx.quadraticCurveTo(0, 19, 3.5, 17.5);
    ctx.lineWidth = 1.1;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }
  if (q > 0) {
    ctx.beginPath();
    for (const sd of [-1, 1]) {
      ctx.moveTo(sd * 5, 14); ctx.lineTo(sd * 18, 11);
      ctx.moveTo(sd * 5, 15.5); ctx.lineTo(sd * 18, 16);
    }
    ctx.strokeStyle = 'rgba(80,80,90,0.45)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }
  ctx.restore();
  ctx.restore();
}

// ---------------------------------------------------------------- the huntress

function capeBack(ctx, R, t, q) {
  const sw = Math.sin(t * 1.1) * 4, sw2 = Math.sin(t * 1.1 + 1.3) * 5;
  const pts = [[-48, -112], [-62, -60], [-72 + sw, 0], [-78 + sw2, 58], [-40 + sw, 70], [0, 66 + sw2 * 0.4], [40 + sw, 70], [78 + sw2, 58], [72 + sw, 0], [62, -60], [48, -112]];
  fluff(ctx, pts, 4, 11, 17);
  paint(ctx, vg(ctx, -112, 70, FUR_S, 0.2, 0.35), { box: [-78, -112, 78, 70], q, sw: 24, shade: 0.35, rim: '#fff1d8' });
  if (q > 0) {
    ctx.save();
    fluff(ctx, pts, 4, 11, 17);
    ctx.clip();
    furFill(ctx, -80, -100, 80, 70, { n: 110, len: 11, ang: 1.6, color: 'rgba(90,110,140,0.3)', seed: 55 });
    furFill(ctx, -80, -100, 80, 70, { n: 60, len: 9, ang: 1.5, color: 'rgba(255,255,255,0.5)', seed: 56 });
    ctx.restore();
  }
}

function tunic(ctx, R, q) {
  const b = R.breath * 1.2;
  const pts = [[-16, -120 - b], [-46, -112 - b], [-44, -80], [-30, -34], [-34, -4], [-46, 44], [-20, 50], [0, 46], [20, 50], [46, 44], [34, -4], [30, -34], [44, -80], [46, -112 - b], [16, -120 - b]];
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i], pr = pts[i - 1];
    ctx.quadraticCurveTo(pr[0], pr[1], (pr[0] + p[0]) / 2, (pr[1] + p[1]) / 2);
  }
  ctx.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
  ctx.closePath();
  paint(ctx, hg(ctx, -46, 46, TUNIC, 0.22, 0.35), { box: [-46, -120, 46, 50], q, sw: 26, shade: 0.4, rim: '#ffe7c2' });
  if (q > 0) {
    folds(ctx, [
      [[-20, -4], [-26, 20], [-30, 44]], [[6, 0], [8, 24], [6, 46]], [[24, -2], [30, 22], [36, 44]],
      [[-34, -90], [-22, -70], [-24, -50]], [[30, -92], [20, -74], [24, -52]],
    ]);
    trimPath(ctx, [[-46, 44], [-20, 50], [0, 46], [20, 50], [46, 44]], 8, { ...TRIM, q });
    // quiver strap across the chest
    ctx.beginPath();
    ctx.moveTo(40, -116);
    ctx.quadraticCurveTo(0, -70, -34, -30);
    ctx.lineWidth = 11;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.lineWidth = 8;
    ctx.strokeStyle = LEATHER;
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 4]);
    ctx.strokeStyle = 'rgba(255,220,170,0.6)';
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // belt
  ctx.beginPath();
  ctx.moveTo(-33, -36);
  ctx.quadraticCurveTo(0, -30, 33, -36);
  ctx.lineTo(33, -24);
  ctx.quadraticCurveTo(0, -18, -33, -24);
  ctx.closePath();
  paint(ctx, vg(ctx, -36, -20, LEATHER, 0.3, 0.3), { box: [-33, -36, 33, -18], q, sw: 6 });
  // buckle + strap end
  ctx.beginPath();
  ctx.ellipse(0, -27.5, 7, 7, 0, 0, Math.PI * 2);
  ctx.lineWidth = 3.4;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = BRONZE;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(8, -28);
  ctx.quadraticCurveTo(14, -10, 10, 8);
  ctx.lineTo(16, 8);
  ctx.quadraticCurveTo(19, -10, 14, -30);
  ctx.closePath();
  paint(ctx, LEATHER, { q, rim: null, lw: 1.6 });
  ctx.beginPath();
  ctx.moveTo(9, 2);
  ctx.lineTo(17, 2);
  ctx.lineTo(16, 12);
  ctx.lineTo(10, 12);
  ctx.closePath();
  paint(ctx, metal(ctx, 9, 2, 17, 12, BRONZE), { q, rim: null, lw: 1.4 });
  seax(ctx, q);
  // pouch
  ctx.beginPath();
  ctx.moveTo(-30, -24);
  ctx.quadraticCurveTo(-36, -4, -30, 6);
  ctx.quadraticCurveTo(-22, 10, -15, 4);
  ctx.quadraticCurveTo(-12, -6, -16, -24);
  ctx.closePath();
  paint(ctx, vg(ctx, -24, 8, '#8a5a32', 0.25, 0.3), { box: [-36, -24, -12, 10], q, sw: 8 });
  if (q > 0) {
    ctx.beginPath();
    ctx.moveTo(-31, -16);
    ctx.quadraticCurveTo(-24, -10, -15, -16);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    circle(ctx, -23, -12, 2.2);
    ctx.fillStyle = BRONZE;
    ctx.fill();
  }
}

function capelet(ctx, R, t, q) {
  const b = R.breath * 1.2;
  const sw = Math.sin(t * 1.4) * 2;
  const pts = [[-20, -126 - b], [-50, -116 - b], [-60, -96], [-58, -74 + sw], [-36, -64], [-14, -70 + sw], [0, -62], [14, -70 - sw], [36, -64], [58, -74 - sw], [60, -96], [50, -116 - b], [20, -126 - b]];
  fluff(ctx, pts, 4.5, 8, 33);
  paint(ctx, rg(ctx, -14, -110, 75, FUR, 0.05, 0.32), { box: [-60, -126, 60, -62], q, sw: 18, shade: 0.4, rim: '#ffefd6' });
  if (q > 0) {
    ctx.save();
    fluff(ctx, pts, 4.5, 8, 33);
    ctx.clip();
    furFill(ctx, -62, -126, 62, -60, { n: 120, len: 8, ang: 1.5, color: 'rgba(100,120,150,0.33)', seed: 61, bend: (x) => x * 0.008 });
    furFill(ctx, -62, -126, 62, -60, { n: 70, len: 7, ang: 1.5, color: 'rgba(255,255,255,0.75)', seed: 62, bend: (x) => x * 0.008 });
    ctx.restore();
    furEdge(ctx, [[-58, -74 + sw], [-36, -64], [-14, -70 + sw], [0, -62], [14, -70 - sw], [36, -64], [58, -74 - sw]], { side: -1, len: 8, step: 3, color: FUR_S, lw: 1.3, seed: 63 });
  }
  // ring pin (silver penannular brooch)
  ctx.save();
  ctx.translate(-2, -90);
  ctx.beginPath();
  ctx.arc(0, 0, 9, 0.5, Math.PI * 2 - 0.1);
  ctx.lineWidth = 5;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.strokeStyle = metal(ctx, -9, -9, 9, 9, SILVER);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-4, -14);
  ctx.lineTo(10, 16);
  ctx.lineWidth = 3.6;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.strokeStyle = SILVER;
  ctx.stroke();
  for (const a of [0.5, -0.1]) { circle(ctx, Math.cos(a) * 9, Math.sin(a) * 9, 2.6); ctx.fillStyle = SILVER; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = INK; ctx.stroke(); }
  glint(ctx, -5, -6, 5, 0.6 + 0.4 * Math.sin(t * 2));
  ctx.restore();
}

function headBack(ctx, s, P, q) {
  // hood shell with fox ears
  const t = s.t;
  const tw = Math.max(0, Math.sin(t * 2.7) - 0.9) * 2;
  for (const sd of [-1, 1]) {
    ctx.save();
    ctx.translate(sd * 32, -58);
    ctx.rotate(sd * (0.45 + (sd > 0 ? tw * 0.15 : 0)));
    ctx.beginPath();
    ctx.moveTo(-14, 6);
    ctx.quadraticCurveTo(-10, -18, 0, -34);
    ctx.quadraticCurveTo(10, -18, 14, 6);
    ctx.closePath();
    paint(ctx, hg(ctx, -14, 14, FUR, 0.05, 0.3), { box: [-14, -34, 14, 6], q, sw: 10, lw: 2.2 });
    ctx.beginPath();
    ctx.moveTo(-7, 4);
    ctx.quadraticCurveTo(-5, -14, 0, -24);
    ctx.quadraticCurveTo(5, -14, 7, 4);
    ctx.closePath();
    ctx.fillStyle = '#8c8090';
    ctx.fill();
    if (q > 0) furEdge(ctx, [[-7, 4], [-4, -12], [0, -22]], { side: 1, len: 7, step: 2.6, color: '#ffffff', lw: 1.1, seed: 8 + sd });
    ctx.restore();
  }
  const hp = [[-66, 30], [-68, -12], [-58, -48], [-34, -70], [0, -76], [34, -70], [58, -48], [68, -12], [66, 30], [56, 70], [0, 80], [-56, 70]];
  fluff(ctx, hp, 4, 10, 44);
  paint(ctx, rg(ctx, -20, -30, 90, FUR, 0.05, 0.3), { box: [-68, -76, 68, 80], q, sw: 22, shade: 0.35, rim: '#fff0d8' });
  if (q > 0) {
    ctx.save();
    fluff(ctx, hp, 4, 10, 44);
    ctx.clip();
    furFill(ctx, -70, -78, 70, 80, { n: 110, len: 9, ang: 1.4, color: 'rgba(100,120,150,0.3)', seed: 71, bend: (x) => -x * 0.012 });
    ctx.restore();
  }
  // hood interior shadow
  ellipse(ctx, 0, 6, 52, 62);
  const g = ctx.createRadialGradient(0, 10, 10, 0, 6, 62);
  g.addColorStop(0, '#4a4452');
  g.addColorStop(1, '#2a2632');
  ctx.fillStyle = g;
  ctx.fill();
  // hair mass inside the hood
  ctx.beginPath();
  ctx.moveTo(-50, 56);
  ctx.bezierCurveTo(-56, 10, -52, -40, -20, -54);
  ctx.quadraticCurveTo(0, -60, 22, -54);
  ctx.bezierCurveTo(52, -40, 56, 10, 50, 56);
  ctx.quadraticCurveTo(40, 64, 34, 50);
  ctx.lineTo(-34, 50);
  ctx.quadraticCurveTo(-40, 64, -50, 56);
  ctx.closePath();
  paint(ctx, rg(ctx, -10, -20, 70, HAIR, 0.15, 0.45), { box: [-56, -60, 56, 64], q, sw: 14, shade: 0.4, rim: null, lw: 2 });
  if (q > 0) {
    strands(ctx, [[-30, -48], [-46, -10], [-46, 30], [-44, 56]], 5, 10, rgba(HAIR_D, 0.55), 1.2, 1.2);
    strands(ctx, [[30, -48], [46, -10], [46, 30], [44, 56]], 5, 10, rgba(HAIR_D, 0.55), 1.2, 1.2);
    strands(ctx, [[-28, -46], [-42, -14], [-42, 24]], 2, 8, rgba(HAIR_L, 0.6), 1.2, 1);
  }
}

function headFront(ctx, s, P, R, q) {
  const t = s.t;
  // face
  ctx.beginPath();
  ctx.moveTo(0, -50);
  ctx.bezierCurveTo(26, -50, 42, -36, 43, -8);
  ctx.bezierCurveTo(44, 14, 37, 32, 25, 45);
  ctx.bezierCurveTo(16, 54, 8, 58, 0, 58);
  ctx.bezierCurveTo(-8, 58, -16, 54, -25, 45);
  ctx.bezierCurveTo(-37, 32, -44, 14, -43, -8);
  ctx.bezierCurveTo(-42, -36, -26, -50, 0, -50);
  ctx.closePath();
  const fg = ctx.createRadialGradient(-12, -10, 6, 0, 4, 62);
  fg.addColorStop(0, shade(SKIN, 0.18));
  fg.addColorStop(0.6, SKIN);
  fg.addColorStop(1, shade(SKIN, -0.25));
  paint(ctx, fg, { box: [-44, -50, 44, 58], q, sw: 16, shade: 0.28, rim: '#ffe2c2', lw: 2.4 });
  if (q > 0) {
    // cheekbone + jaw shading
    ctx.beginPath();
    ctx.moveTo(30, 18);
    ctx.quadraticCurveTo(32, 32, 22, 42);
    ctx.moveTo(-31, 18);
    ctx.quadraticCurveTo(-30, 26, -27, 31);
    ctx.strokeStyle = rgba(shade(SKIN, -0.35), 0.35);
    ctx.lineWidth = 2;
    ctx.stroke();
    // freckles
    ctx.fillStyle = rgba('#a5562f', 0.55);
    const fr = [[-24, 16], [-18, 20], [-28, 21], [-13, 17], [-21, 25], [14, 17], [20, 21], [26, 17], [17, 25], [27, 23], [-4, 12], [5, 11], [-2, 16]];
    for (const [x, y] of fr) { circle(ctx, x, y, 1.1); ctx.fill(); }
  }
  if (q > 0) {
    ctx.save();
    ctx.clip();
    const hs = ctx.createLinearGradient(0, -52, 0, -18);
    hs.addColorStop(0, 'rgba(70,30,40,0.38)');
    hs.addColorStop(1, 'rgba(70,30,40,0)');
    ctx.fillStyle = hs;
    ctx.fillRect(-46, -52, 92, 36);
    const ss = ctx.createLinearGradient(46, 0, 30, 0);
    ss.addColorStop(0, 'rgba(70,30,40,0.25)');
    ss.addColorStop(1, 'rgba(70,30,40,0)');
    ctx.fillStyle = ss;
    ctx.fillRect(30, -50, 16, 110);
    ctx.restore();
  }
  // chin dimple + under-lip shadow
  ctx.beginPath();
  ctx.moveTo(-4, 52);
  ctx.quadraticCurveTo(0, 54.5, 4, 52);
  ctx.strokeStyle = rgba(shade(SKIN, -0.4), 0.5);
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // features
  const F = {
    ex: 18, ey: 4, er: 10.5, eh: 8, iris: '#5c9a62', skin: SKIN, lidC: shade(SKIN, -0.1), lash: true, lidBias: 0.1, outerUp: 0.35,
    browC: '#6e2c14', browW: 22, browT: 3.8, browY: 15, browArch: 0.25, mouthY: 39, mouthW: 21, lip: '#c45a5c',
    cheekX: 24, cheekY: 24, cheekC: '#e87a6e',
  };
  face(ctx, s, P, F);
  nose(ctx, 1, 25, 11, SKIN, 'straight');
  if (q > 0) {
    // small scar through the left brow
    ctx.beginPath();
    ctx.moveTo(-22, -16);
    ctx.lineTo(-17, -6);
    ctx.strokeStyle = rgba('#f7dccb', 0.9);
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  // swept fringe
  const fl = Math.sin(t * 1.3) * 1.5;
  ctx.beginPath();
  ctx.moveTo(-42, -26);
  ctx.bezierCurveTo(-36, -52, 0, -60, 28, -50);
  ctx.bezierCurveTo(16, -42, 8, -34, 26 + fl, -18);
  ctx.bezierCurveTo(6, -24, -6, -32, -12, -36);
  ctx.bezierCurveTo(-20, -26, -30, -20, -40 + fl, 2);
  ctx.closePath();
  paint(ctx, vg(ctx, -58, 0, HAIR, 0.3, 0.35), { box: [-44, -58, 30, 2], q, sw: 8, shade: 0.3, rim: null, lw: 2 });
  if (q > 0) {
    strands(ctx, [[-30, -48], [-4, -46], [14, -36], [24 + fl, -20]], 3, 6, rgba(HAIR_D, 0.6), 1.1, 0.5);
    strands(ctx, [[-22, -40], [-30, -26], [-38 + fl, -2]], 2, 4, rgba(HAIR_D, 0.6), 1.1, 0.4);
    strands(ctx, [[-30, -50], [-2, -50], [16, -40]], 2, 3, rgba(HAIR_L, 0.8), 1.3, 0.6);
  }
  // loose lock by the left cheek
  ctx.beginPath();
  ctx.moveTo(-44, -6);
  ctx.bezierCurveTo(-40 + fl, 14, -44 + fl, 30, -38 + fl * 1.5, 46);
  ctx.bezierCurveTo(-46 + fl, 30, -50, 10, -48, -6);
  ctx.closePath();
  paint(ctx, HAIR, { q, rim: null, lw: 1.6 });
  // hood rim around the face
  furRoll(ctx, [[-44, 62], [-52, 30], [-54, -12], [-44, -46], [-20, -62], [0, -64], [20, -62], [44, -46], [54, -12], [52, 30], [44, 62]], 15, FUR,
    { q, dark: FUR_S, light: '#ffffff', seed: 12, side: 1, sway: Math.sin(t * 1.2) * 0.1 });
  if (P.happy > 0.5 || s.mood === 'win') sparkles(ctx, 0, -30, 90, t, 0.9, 5);
}

// ---------------------------------------------------------------- main draw

function draw(ctx, s) {
  const q = s.quality;
  const R = rig(s);
  const P = faceParams(s, {
    idle: { mouth: 'smirk', asym: 0.25, lid: 0.18 },
    think: { asym: 1 },
    taunt: { lid: 0.48 },
  });
  const t = s.t;
  ctx.save();
  floorShadow(ctx, 80, 13, 0.36, R.dx);
  ctx.globalAlpha *= R.alpha;
  ctx.translate(R.dx + R.hitShake + R.shake, 0);

  const kneel = R.kneel;
  const hipY = -150 + R.kneelDrop - R.bob + R.slump * 3;
  const lean = R.lean;

  // ---- pose targets (torso space)
  // bow hand (viewer left)
  let L = [-50, -42], Lk = 'grip';
  const lerp2 = (A, B, k) => [lerp(A[0], B[0], k), lerp(A[1], B[1], k)];
  L = lerp2(L, [-44, -28], clamp(R.slump));
  L = lerp2(L, [-88, -80], R.armsOut * (1 - R.armsUp));
  L = lerp2(L, [-72, -212], R.armsUp);
  L = lerp2(L, [-58, 10], kneel);
  // free hand (viewer right)
  let Rh = [36, -24], Rk = 'relax';
  Rh = lerp2(Rh, [30, -8], clamp(R.slump));
  if (R.think > 0.5) Rk = 'fist';
  Rh = lerp2(Rh, [8, -114], R.think);
  Rh = lerp2(Rh, [44, -30], R.hip);
  Rh = lerp2(Rh, [52, -74], R.fists);
  Rh = lerp2(Rh, [92, -72], R.armsOut * (1 - R.armsUp));
  Rh = lerp2(Rh, [72, -218], R.armsUp);
  if (R.fists > 0.5 || R.armsUp > 0.5) Rk = 'fist';
  if (R.armsOut > 0.5 && R.armsUp < 0.5) Rk = 'open';
  Rh = lerp2(Rh, [104, -104], R.point);
  if (R.point > 0.3) Rk = 'point';
  Rh = lerp2(Rh, [34, 6], kneel);
  if (R.hip > 0.5) Rk = 'fist';
  // bow draw (attack)
  let pull = 0, arrowOut = -1, vib = 0;
  if (s.action === 'attack') {
    const at = s.actionT;
    const aim = smooth(at / 0.25) * (1 - smooth((at - 0.85) / 0.15));
    L = lerp2(L, [-120, -106], aim);
    pull = smooth((at - 0.15) / 0.4) * 100;
    if (at > 0.62) { arrowOut = (at - 0.62) / 0.38; pull = 100 * Math.max(0, 1 - arrowOut * 8); vib = Math.sin(at * 120) * 6 * (1 - arrowOut); }
    Rh = lerp2(Rh, [-120 + 8 + pull, -106], aim);
    Rk = 'fist';
  }

  // ---- back layers
  ctx.save();
  ctx.translate(0, hipY);
  ctx.rotate(lean);
  capeBack(ctx, R, t, q);
  quiver(ctx, q, t);
  ctx.restore();

  // ---- legs
  const fyL = kneel > 0 ? lerp(0, -4, kneel) : 0;
  leg(ctx, -14, hipY, lerp(-24, -40, kneel), fyL, { l1: 80, l2: 74, w0: 30, w1: 22, w2: 17, cloth: TROUS, wrap: WRAP, shoe: BOOT, dir: -1, q, bend: 1 });
  leg(ctx, 14, hipY, lerp(24, 36, kneel), 0, { l1: 80, l2: 74, w0: 30, w1: 22, w2: 17, cloth: TROUS, wrap: WRAP, shoe: BOOT, dir: 1, q, bend: -1 });
  // fur boot tops
  if (q > 0) {
    for (const sd of [-1, 1]) {
      const fx = sd * lerp(24, sd < 0 ? 40 : 36, kneel);
      furRoll(ctx, [[fx - 11, -20], [fx, -22], [fx + 11, -20]], 7, '#d9d2c6', { q, seed: 90 + sd, dark: '#a39a8c' });
    }
  }

  // ---- torso
  ctx.save();
  ctx.translate(0, hipY);
  ctx.rotate(lean);
  tunic(ctx, R, q);
  // neck
  limb(ctx, 0, -110, 0, -140, 22, 22, 0);
  paint(ctx, hg(ctx, -11, 11, shade(SKIN, -0.12)), { q, rim: null, lw: 2 });
  capelet(ctx, R, t, q);
  // braid over the right shoulder
  const bs = Math.sin(t * 1.3) * 3 + R.lean * 30 - R.bob * 0.4;
  if (q >= 0) {
    braid(ctx, [[34, -142], [42, -112], [40 + bs * 0.4, -80], [36 + bs, -48]], 15, 10, HAIR, { q, tie: '#2f5c8a', flick: bs * 0.4 });
  }

  // head
  const sh = R.shUp * -1 + R.slump * 4 + R.breath * 1.2;
  ctx.save();
  ctx.translate(s.look.x * 3, -124 + R.headDy + sh * 0.5);
  ctx.rotate(R.tilt + R.chin * -0.06);
  ctx.translate(0, -52);
  ctx.save();
  ctx.translate(0, 0);
  headBack(ctx, s, P, q);
  headFront(ctx, s, P, R, q);
  ctx.restore();
  ctx.restore();

  // arms
  const shY = -108 + sh;
  const sleeve = { skin: SKIN, sleeve: TUNIC, sleeveTo: 'wrist', cuff: { ...TRIM, pattern: 'chevron' }, q, l1: 58, l2: 56, w0: 22, w1: 18, w2: 14, hr: 10.5 };
  const jl = arm(ctx, -44, shY, L[0], L[1], { ...sleeve, side: -1, hand: 'none',
    deco: (c, j, part) => {
      if (part !== 'fore' || q === 0) return;
      // leather bracer on the bow arm
      const a = Math.atan2(j.hy - j.ey, j.hx - j.ex);
      c.save();
      c.translate(j.ex + (j.hx - j.ex) * 0.55, j.ey + (j.hy - j.ey) * 0.55);
      c.rotate(a);
      c.beginPath();
      c.rect(-15, -9.5, 26, 19);
      paint(c, vg(c, -9, 9, LEATHER, 0.3, 0.3), { q, rim: null, lw: 1.8 });
      c.beginPath();
      for (let x = -11; x < 10; x += 6) { c.moveTo(x, -9); c.lineTo(x + 3, 9); }
      c.strokeStyle = '#e3c891';
      c.lineWidth = 1;
      c.stroke();
      c.restore();
    } });
  // bow in the left hand, then the gripping hand over it
  const bowAng = s.action === 'attack' ? 0 : lerp(0.08 + R.armsUp * -0.2, 0.5, kneel) + Math.sin(t * 0.9) * 0.02;
  bow(ctx, jl.hx, jl.hy, bowAng, 236, pull, q, vib);
  hand(ctx, jl.hx, jl.hy, -Math.PI / 2 + bowAng + Math.PI, 10.5, SKIN, Lk, 1, { q });
  if (s.action === 'attack' && arrowOut < 0) {
    arrow(ctx, jl.hx + 8 + pull, jl.hy, jl.hx - 40, jl.hy, q);
  } else if (arrowOut >= 0 && arrowOut < 1) {
    ctx.save();
    ctx.globalAlpha *= 1 - arrowOut;
    const ax = jl.hx - 40 - arrowOut * 700;
    arrow(ctx, ax + 108, jl.hy, ax, jl.hy, q);
    ctx.restore();
  }
  const jr = arm(ctx, 44, shY, Rh[0], Rh[1], { ...sleeve, side: 1, hand: Rk,
    handAng: R.think > 0.5 ? -Math.PI / 2 - 0.3 : undefined });
  void jr;
  // shoulder caps of the fur cape over the arm roots
  for (const sd of [-1, 1]) {
    const pts = [[sd * 30, shY - 12], [sd * 52, shY - 14], [sd * 64, shY + 2], [sd * 60, shY + 22], [sd * 42, shY + 26], [sd * 30, shY + 14]];
    fluff(ctx, pts, 3.5, 7, 70 + sd);
    paint(ctx, rg(ctx, sd * 44, shY, 30, FUR, 0.1, 0.3), { box: [sd * 30 - 32, shY - 14, sd * 30 + 34, shY + 26], q, sw: 10, shade: 0.3, lw: 2 });
    if (q > 0) {
      ctx.save();
      fluff(ctx, pts, 3.5, 7, 70 + sd);
      ctx.clip();
      furFill(ctx, sd * 30 - 36, shY - 16, sd * 30 + 36, shY + 28, { n: 26, len: 7, ang: 1.5 + sd * 0.3, color: 'rgba(100,120,150,0.35)', seed: 80 + sd });
      ctx.restore();
    }
  }
  ctx.restore();

  // the fox companion
  ctx.restore();
  ctx.save();
  ctx.globalAlpha *= R.alpha;
  fox(ctx, s, R, q);
  ctx.restore();
}

export default {
  id: 'halla',
  name: { en: 'Halla the Huntress', sv: 'Halla jägarinnan' },
  title: { en: 'Huntress of Iceland', sv: 'Jägarinna från Island' },
  bio: {
    en: 'Halla tracks foxes across the lava fields and never misses a shot, or a careless move on the board. Her arctic fox Snær has watched a hundred games and still thinks the king is a snack.',
    sv: 'Halla spårar rävar över lavafälten och missar aldrig ett skott, eller ett slarvigt drag på brädet. Hennes fjällräv Snær har sett hundra partier och tror fortfarande att kungen går att äta.',
  },
  lines: {
    greet: {
      en: ['Quiet now. I can hear your king breathing.', 'Snær says you smell of nerves. Shall we play?', 'I have tracked foxes through blizzards. Your pieces will be easy.', 'Welcome to Iceland. Mind the lava, and the corners.', 'One board, two sides, no place to hide.'],
      sv: ['Tyst nu. Jag hör din kung andas.', 'Snær säger att du luktar nervositet. Ska vi spela?', 'Jag har spårat rävar genom snöstormar. Dina pjäser blir lätta.', 'Välkommen till Island. Akta lavan, och hörnen.', 'Ett bräde, två sidor, ingenstans att gömma sig.'],
    },
    taunt: {
      en: ['Right through the gap. Like an arrow.', 'Snær, fetch!', 'Patience is the hunter\'s best friend.', 'You left a trail a blind ptarmigan could follow.', 'Caught in my snare!'],
      sv: ['Rakt genom luckan. Som en pil.', 'Snær, apport!', 'Tålamod är jägarens bästa vän.', 'Du lämnade spår som en blind ripa kunde följa.', 'Fast i min snara!'],
    },
    worried: {
      en: ['Hm. You move like a fox in fresh snow.', 'That was not on my map.', 'Snær, stop wagging. This is serious.', 'A clever shot. I will not miss the next one.', 'The wind just changed.'],
      sv: ['Hm. Du rör dig som en räv i nysnö.', 'Det där stod inte på min karta.', 'Snær, sluta vifta. Det här är allvar.', 'Ett listigt skott. Nästa missar jag inte.', 'Vinden vände nyss.'],
    },
    lose: {
      en: ['The prey outfoxed the hunter. Well played.', 'Snær, we are going home. Quietly.', 'My bowstring is fine. My strategy snapped.', 'You earned this one. Fair and square.', 'Next time I will bring two foxes.'],
      sv: ['Bytet lurade jägaren. Snyggt spelat.', 'Snær, vi går hem. Tyst.', 'Min bågsträng håller. Det var min strategi som brast.', 'Den här vann du ärligt. Rakt och rätt.', 'Nästa gång tar jag med två rävar.'],
    },
    win: {
      en: ['Bullseye.', 'Snær, we eat well tonight!', 'Every hunt ends the same way.', 'You ran. I followed. Simple.', 'Come back when the snow melts. I will be waiting.'],
      sv: ['Mitt i prick.', 'Snær, i kväll äter vi gott!', 'Varje jakt slutar på samma sätt.', 'Du sprang. Jag följde efter. Enkelt.', 'Kom tillbaka när snön har smält. Jag väntar.'],
    },
  },
  color: '#5c9a62',
  boss: false,
  height: 400,
  width: 300,
  head: { x: 0, y: -330, r: 62 },
  draw,
};
