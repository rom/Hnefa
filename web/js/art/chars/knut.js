// Old Knut the Fisherman of the fjord: very old and very wise, white beard
// tucked into his belt, wool hood, oiled sea-coat, a net over the shoulder
// with a fish that will not stop flopping, a driftwood staff and a bone whistle.
import {
  INK, paint, vg, hg, rg, metal, glint, folds, floorShadow, furEdge, haft,
  trim, trimPath, arm, hand, leg, strands, rig, faceParams, face, nose, ear, sparkles,
  clamp, lerp, smooth, easeOut, bump, shade, rgba, mix, ellipse, circle, limb, curve, TAU,
} from './_kitB.js';

const SKIN = '#e9b48f';
const BEARD = '#f2f0ea', BEARD_S = '#b9b8b4';
const HOOD = '#7c705f';
const COAT = '#6e6a38';
const TROUS = '#5e5e60', WRAP = '#9b8b70', SHOE = '#4a3221';
const NET = '#cdb88a';
const DRIFT = '#a99a84';

// ---------------------------------------------------------------- props

function staff(ctx, x0, y0, x1, y1, q) {
  // gnarled driftwood staff from foot (x0,y0) to top (x1,y1)
  haft(ctx, x0, y0, x1, y1, 11, DRIFT, { q, w1: 13, bend: 4, seed: 8 });
  const dx = x1 - x0, dy = y1 - y0;
  // knots
  for (const u of [0.32, 0.58]) {
    ellipse(ctx, x0 + dx * u + 2, y0 + dy * u, 7, 4.5, Math.atan2(dy, dx));
    paint(ctx, rg(ctx, x0 + dx * u, y0 + dy * u, 7, DRIFT, 0.3, 0.4), { q, rim: null, lw: 1.6 });
  }
  // knobbly top
  ctx.beginPath();
  ctx.ellipse(x1 + 3, y1 - 6, 12, 10, 0.4, 0, TAU);
  paint(ctx, rg(ctx, x1, y1 - 6, 12, DRIFT, 0.35, 0.4), { q, rim: null, lw: 2 });
  if (q > 0) {
    ctx.beginPath();
    ctx.arc(x1 + 3, y1 - 6, 6, 0.5, 3.6);
    ctx.strokeStyle = 'rgba(70,55,40,0.5)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
}

function meshIn(ctx, x0, y0, x1, y1, sp, c, t = 0, wav = 0) {
  ctx.beginPath();
  for (let u = x0 - (y1 - y0); u < x1; u += sp) {
    ctx.moveTo(u, y0);
    ctx.quadraticCurveTo(u + (y1 - y0) * 0.5 + wav, (y0 + y1) / 2, u + (y1 - y0), y1);
    ctx.moveTo(u + (y1 - y0), y0);
    ctx.quadraticCurveTo(u + (y1 - y0) * 0.5 - wav, (y0 + y1) / 2, u, y1);
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.strokeStyle = c;
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

function fish(ctx, x, y, s, q, R) {
  const t = s.t;
  const fit = Math.sin(t * 0.8) > 0.2 || s.mood === 'surprised' || R.flinch > 0 ? 1 : 0.15;
  const flop = Math.sin(t * 11) * 0.45 * fit;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.PI / 2 - 0.25 + flop * 0.4);
  // body (head toward +x)
  ctx.beginPath();
  ctx.moveTo(30, 0);
  ctx.bezierCurveTo(24, -11, 4, -13, -14, -6 + flop * 4);
  ctx.lineTo(-22, -1 + flop * 6);
  ctx.lineTo(-14, 6 + flop * 4);
  ctx.bezierCurveTo(4, 12, 24, 10, 30, 0);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, -12, 0, 12);
  g.addColorStop(0, '#41607c');
  g.addColorStop(0.45, '#9fb8cc');
  g.addColorStop(0.6, '#e8f0f4');
  g.addColorStop(1, '#c9d3da');
  paint(ctx, g, { q, rim: null, lw: 2 });
  if (q > 0) {
    ctx.save();
    ctx.clip();
    ctx.beginPath();
    for (let u = -10; u < 26; u += 5) for (let v = -8; v < 10; v += 5) { ctx.moveTo(u + 2.5, v); ctx.arc(u, v, 2.5, 0, Math.PI); }
    ctx.strokeStyle = 'rgba(40,60,90,0.3)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.restore();
    ctx.beginPath();
    ctx.moveTo(0, -3); ctx.quadraticCurveTo(14, -6, 26, -2);
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  // tail fin
  ctx.beginPath();
  ctx.moveTo(-18, flop * 5);
  ctx.lineTo(-34, -10 + flop * 10);
  ctx.quadraticCurveTo(-28, flop * 8, -34, 10 + flop * 10);
  ctx.closePath();
  paint(ctx, vg(ctx, -10, 10, '#7894ad', 0.2, 0.2), { q, rim: null, lw: 1.8 });
  // dorsal fin
  ctx.beginPath();
  ctx.moveTo(2, -10);
  ctx.quadraticCurveTo(8, -18, 14, -10);
  ctx.closePath();
  paint(ctx, '#6a86a0', { q, rim: null, lw: 1.4 });
  // eye + gill + mouth
  circle(ctx, 22, -2, 3.2);
  ctx.fillStyle = '#fff';
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = INK;
  ctx.stroke();
  circle(ctx, 22.5, -2, 1.6);
  ctx.fillStyle = '#111';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(16, -6); ctx.quadraticCurveTo(13, 0, 16, 6);
  ctx.strokeStyle = 'rgba(30,40,60,0.6)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  const mo = Math.abs(Math.sin(t * 5)) * 3 * (0.4 + fit * 0.6);
  ctx.beginPath();
  ctx.moveTo(30, 0); ctx.lineTo(26, 2 + mo);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();
  // a few water droplets when flopping
  if (fit > 0.5 && q > 0) {
    for (let i = 0; i < 3; i++) {
      const ph = (t * 1.8 + i / 3) % 1;
      circle(ctx, x + (i - 1) * 12 + ph * (i - 1) * 10, y - 10 - ph * 18 + ph * ph * 30, 2.2 * (1 - ph));
      ctx.fillStyle = 'rgba(190,225,255,0.9)';
      ctx.fill();
    }
  }
}

function whistle(ctx, x, y, ang, q) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.beginPath();
  ctx.moveTo(-14, -3.5);
  ctx.lineTo(13, -4.5);
  ctx.quadraticCurveTo(17, 0, 13, 4.5);
  ctx.lineTo(-14, 3.5);
  ctx.quadraticCurveTo(-17, 0, -14, -3.5);
  ctx.closePath();
  paint(ctx, vg(ctx, -5, 5, '#efe4c8', 0.2, 0.3), { q, rim: null, lw: 1.6 });
  if (q > 0) {
    for (const u of [-4, 3]) { circle(ctx, u, -0.5, 1.5); ctx.fillStyle = '#3a2a1a'; ctx.fill(); }
    ctx.beginPath();
    ctx.moveTo(-10, -3); ctx.lineTo(-10, 3);
    ctx.strokeStyle = 'rgba(120,90,50,0.6)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.restore();
}

function toots(ctx, x, y, t, a) {
  if (a < 0.05) return;
  ctx.save();
  ctx.globalAlpha *= a;
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const ph = (t * 2.2 + i / 3) % 1;
    const r = 8 + ph * 26;
    ctx.beginPath();
    ctx.arc(x, y, r, -0.6, 0.6);
    ctx.strokeStyle = `rgba(255,250,225,${(1 - ph) * 0.9})`;
    ctx.lineWidth = 2.6;
    ctx.stroke();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- body parts

function backLayer(ctx, R, t, q) {
  // net bundle hanging behind the right shoulder
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(30, -112);
  ctx.quadraticCurveTo(84, -100, 78, -30);
  ctx.quadraticCurveTo(74, 10, 58, 20);
  ctx.lineTo(40, -40);
  ctx.closePath();
  paint(ctx, rgba(shade(NET, -0.35), 0.6), { q, rim: null, ink: null });
  ctx.clip();
  meshIn(ctx, 20, -120, 90, 30, 9, shade(NET, -0.15), t);
  ctx.restore();
}

function coat(ctx, R, t, q) {
  const b = R.breath * 1.2;
  const sw = Math.sin(t * 1.0) * 2;
  const pts = [[-18, -116 - b], [-50, -108 - b], [-50, -70], [-42, -36], [-46, 0], [-54 + sw, 58], [-24, 64], [0, 60], [24, 64], [54 + sw, 58], [46, 0], [42, -36], [50, -70], [50, -108 - b], [18, -116 - b]];
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i], pr = pts[i - 1];
    ctx.quadraticCurveTo(pr[0], pr[1], (pr[0] + p[0]) / 2, (pr[1] + p[1]) / 2);
  }
  ctx.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
  ctx.closePath();
  paint(ctx, hg(ctx, -54, 54, COAT, 0.2, 0.42), { box: [-54, -116, 54, 64], q, sw: 26, shade: 0.42, rim: '#fff0c8', ra: 0.7 });
  if (q > 0) {
    // oily sheen streaks
    ctx.save();
    ctx.clip();
    ctx.beginPath();
    ctx.moveTo(-34, -80); ctx.bezierCurveTo(-28, -40, -36, 0, -30, 50);
    ctx.moveTo(-14, -20); ctx.bezierCurveTo(-12, 10, -16, 30, -12, 56);
    ctx.moveTo(30, -60); ctx.bezierCurveTo(34, -20, 30, 20, 36, 54);
    ctx.strokeStyle = 'rgba(255,250,200,0.3)';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,240,0.55)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
    folds(ctx, [[[-24, 2], [-30, 30], [-36, 58]], [[4, 4], [6, 30], [4, 58]], [[26, 2], [32, 30], [40, 58]]], 'rgba(20,20,5,0.4)');
    // front opening with toggles
    ctx.beginPath();
    ctx.moveTo(2, -100); ctx.lineTo(4, 60);
    ctx.strokeStyle = 'rgba(20,20,5,0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();
    trimPath(ctx, [[-54 + sw, 58], [-24, 64], [0, 60], [24, 64], [54 + sw, 58]], 6, { base: '#4a4524', fg: '#8a7d4a', pattern: 'step', q });
  }
}

function netFront(ctx, R, t, q) {
  // net draped over the right shoulder down to the hip, with floats and sinkers
  const sw = Math.sin(t * 1.2) * 2;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(22, -118);
  ctx.quadraticCurveTo(50, -122, 62, -100);
  ctx.quadraticCurveTo(70, -50, 66 + sw, 8);
  ctx.lineTo(46 + sw, 12);
  ctx.quadraticCurveTo(44, -50, 34, -92);
  ctx.closePath();
  ctx.fillStyle = rgba(shade(NET, -0.4), 0.25);
  ctx.fill();
  ctx.save();
  ctx.clip();
  meshIn(ctx, 10, -130, 80, 20, 8, NET, t, sw);
  ctx.restore();
  // edge ropes
  ctx.beginPath();
  ctx.moveTo(22, -118);
  ctx.quadraticCurveTo(50, -122, 62, -100);
  ctx.quadraticCurveTo(70, -50, 66 + sw, 8);
  ctx.moveTo(34, -92);
  ctx.quadraticCurveTo(44, -50, 46 + sw, 12);
  ctx.lineWidth = 4.5;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = '#b39a64';
  ctx.stroke();
  ctx.restore();
  // cork floats along the outer rope
  const fl = [[56, -108], [66, -74], [67, -40], [66 + sw, -8]];
  for (const [x, y] of fl) {
    ellipse(ctx, x, y, 5.5, 8, 0.1);
    paint(ctx, rg(ctx, x, y, 8, '#c98a4a', 0.3, 0.35), { q, rim: null, lw: 1.6 });
  }
  // stone sinkers on the inner rope
  for (const [x, y] of [[40, -60], [45 + sw, -20]]) {
    ellipse(ctx, x, y, 5, 4);
    paint(ctx, rg(ctx, x, y, 5, '#8c8a86', 0.3, 0.35), { q, rim: null, lw: 1.4 });
  }
}

function hoodCape(ctx, R, t, q) {
  const b = R.breath * 1.2;
  const pts = [[-24, -128 - b], [-52, -114 - b], [-62, -94], [-58, -72], [-30, -64], [0, -60], [30, -64], [58, -72], [62, -94], [52, -114 - b], [24, -128 - b]];
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i], pr = pts[i - 1];
    ctx.quadraticCurveTo(pr[0], pr[1], (pr[0] + p[0]) / 2, (pr[1] + p[1]) / 2);
  }
  ctx.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
  ctx.closePath();
  paint(ctx, rg(ctx, -16, -110, 80, HOOD, 0.18, 0.35), { box: [-62, -128, 62, -60], q, sw: 18, shade: 0.4, rim: '#ffe9cc' });
  if (q > 0) {
    // knitted / woven wool texture
    ctx.save();
    ctx.clip();
    ctx.beginPath();
    for (let y = -128; y < -58; y += 4) { ctx.moveTo(-64, y); for (let x = -64; x < 64; x += 8) ctx.quadraticCurveTo(x + 2, y + 2, x + 4, y); }
    ctx.strokeStyle = 'rgba(40,30,20,0.18)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
    folds(ctx, [[[-40, -100], [-36, -80], [-42, -68]], [[40, -100], [36, -80], [42, -68]]]);
    // darned patch
    ctx.beginPath();
    ctx.rect(-48, -92, 12, 11);
    paint(ctx, '#8f6f4f', { q, rim: null, lw: 1.2 });
  }
}

function beardLong(ctx, R, t, q, len) {
  // long beard from the chin down, tucked into the belt at y = -30
  const sw = Math.sin(t * 1.3) * 2 + R.lean * 20;
  ctx.beginPath();
  ctx.moveTo(-30, -130);
  ctx.bezierCurveTo(-36, -90, -26 + sw * 0.5, -56, -16 + sw, -30);
  ctx.lineTo(16 + sw, -30);
  ctx.bezierCurveTo(26 + sw * 0.5, -56, 36, -90, 30, -130);
  ctx.closePath();
  paint(ctx, hg(ctx, -36, 36, BEARD, 0.05, 0.3), { box: [-36, -130, 36, -30], q, sw: 14, shade: 0.35, rim: '#ffffff' });
  if (q > 0) {
    strands(ctx, [[-22, -126], [-22, -90], [-12 + sw * 0.6, -50], [-10 + sw, -32]], 6, 24, rgba(BEARD_S, 0.85), 1.1, 0.5);
    strands(ctx, [[-18, -124], [-16, -86], [-6 + sw * 0.6, -48]], 3, 14, 'rgba(255,255,255,0.9)', 1.2, 0.6);
  }
  // the tuft poking out below the belt
  ctx.beginPath();
  ctx.moveTo(-12 + sw, -22);
  ctx.quadraticCurveTo(-14 + sw * 1.4, -4, -4 + sw * 1.6, 2 + len);
  ctx.quadraticCurveTo(0 + sw * 1.5, -6, 4 + sw * 1.6, 4 + len);
  ctx.quadraticCurveTo(14 + sw * 1.3, -6, 12 + sw, -22);
  ctx.closePath();
  paint(ctx, vg(ctx, -22, 4, BEARD, 0.05, 0.3), { q, rim: null, lw: 2 });
  if (q > 0) strands(ctx, [[sw, -22], [sw * 1.4, -8], [sw * 1.6, 0]], 3, 10, rgba(BEARD_S, 0.8), 1, 0.4);
  // leather belt over the beard
  ctx.beginPath();
  ctx.moveTo(-44, -38);
  ctx.quadraticCurveTo(0, -30, 44, -38);
  ctx.lineTo(44, -26);
  ctx.quadraticCurveTo(0, -18, -44, -26);
  ctx.closePath();
  paint(ctx, vg(ctx, -38, -20, '#5a3a22', 0.3, 0.3), { box: [-44, -38, 44, -18], q, sw: 6 });
  ctx.beginPath();
  ctx.rect(14, -37, 13, 14);
  ctx.lineWidth = 4;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = metal(ctx, 14, -37, 27, -23, '#9aa0a8');
  ctx.stroke();
}

function head(ctx, s, P, R, q, blow) {
  const t = s.t;
  // hood back
  ctx.beginPath();
  ctx.moveTo(-56, 40);
  ctx.bezierCurveTo(-66, -10, -58, -60, -8, -70);
  ctx.quadraticCurveTo(30, -76, 48, -52);
  ctx.bezierCurveTo(64, -30, 62, 10, 56, 40);
  ctx.closePath();
  paint(ctx, rg(ctx, -16, -30, 80, HOOD, 0.18, 0.35), { box: [-64, -76, 64, 40], q, sw: 18, shade: 0.35, rim: '#ffe9cc' });
  ellipse(ctx, 0, 2, 46, 54);
  ctx.fillStyle = '#2f2820';
  ctx.fill();
  // ears
  ear(ctx, -40, 6, 14, SKIN, -1, INK, q);
  ear(ctx, 40, 6, 14, SKIN, 1, INK, q);
  // face
  ctx.beginPath();
  ctx.moveTo(0, -46);
  ctx.bezierCurveTo(26, -46, 40, -32, 40, -6);
  ctx.bezierCurveTo(40, 18, 32, 36, 18, 46);
  ctx.quadraticCurveTo(0, 54, -18, 46);
  ctx.bezierCurveTo(-32, 36, -40, 18, -40, -6);
  ctx.bezierCurveTo(-40, -32, -26, -46, 0, -46);
  ctx.closePath();
  const fg = ctx.createRadialGradient(-12, -8, 6, 0, 4, 58);
  fg.addColorStop(0, shade(SKIN, 0.18));
  fg.addColorStop(0.6, SKIN);
  fg.addColorStop(1, shade(SKIN, -0.3));
  paint(ctx, fg, { box: [-40, -46, 40, 54], q, sw: 16, shade: 0.3, rim: '#ffe2c2' });
  if (q > 0) {
    // weathered: forehead lines, crow's feet, bags, spots
    ctx.beginPath();
    for (let i = 0; i < 3; i++) { const y = -30 + i * 6 - P.brow * 3; ctx.moveTo(-18 + i * 2, y); ctx.quadraticCurveTo(0, y - 3, 18 - i * 2, y); }
    for (const sd of [-1, 1]) {
      const x = sd * 31;
      ctx.moveTo(x, -2); ctx.lineTo(x + sd * 8, -6);
      ctx.moveTo(x, 2); ctx.lineTo(x + sd * 9, 2);
      ctx.moveTo(x, 6); ctx.lineTo(x + sd * 8, 10);
      ctx.moveTo(sd * 10, 12); ctx.quadraticCurveTo(sd * 17, 15, sd * 25, 11);
    }
    ctx.strokeStyle = rgba(shade(SKIN, -0.45), 0.55);
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = rgba('#a5643c', 0.35);
    for (const [x, y] of [[-24, -20], [20, -26], [28, -12]]) { circle(ctx, x, y, 2.2); ctx.fill(); }
    // windburnt cheeks
    for (const sd of [-1, 1]) {
      const g = ctx.createRadialGradient(sd * 24, 16, 0, sd * 24, 16, 16);
      g.addColorStop(0, 'rgba(220,90,80,0.35)');
      g.addColorStop(1, 'rgba(220,90,80,0)');
      ctx.fillStyle = g;
      ctx.fillRect(sd * 24 - 16, 0, 32, 32);
    }
  }
  // upper beard (cheeks + chin)
  const bs = Math.sin(t * 1.3) * 1.5;
  ctx.beginPath();
  ctx.moveTo(-40, 0);
  ctx.bezierCurveTo(-40, 30, -34, 56, -22 + bs, 78);
  ctx.quadraticCurveTo(0, 90, 22 + bs, 78);
  ctx.bezierCurveTo(34, 56, 40, 30, 40, 0);
  ctx.bezierCurveTo(34, 18, 24, 22, 14, 22);
  ctx.quadraticCurveTo(0, 18, -14, 22);
  ctx.bezierCurveTo(-24, 22, -34, 18, -40, 0);
  ctx.closePath();
  paint(ctx, hg(ctx, -40, 40, BEARD, 0.05, 0.28), { box: [-40, 0, 40, 88], q, sw: 14, shade: 0.3, rim: '#ffffff' });
  if (q > 0) {
    strands(ctx, [[-32, 14], [-28, 44], [-14 + bs, 76]], 4, 10, rgba(BEARD_S, 0.8), 1.1, 0.5);
    strands(ctx, [[32, 14], [28, 44], [14 + bs, 76]], 4, 10, rgba(BEARD_S, 0.8), 1.1, 0.5);
    strands(ctx, [[0, 40], [bs, 60], [bs, 84]], 5, 20, rgba(BEARD_S, 0.7), 1, 0.4);
  }
  // eyes, brows, mouth
  const F = {
    ex: 16, ey: 0, er: 9, eh: 7, iris: '#7aa6c8', skin: SKIN, lidC: shade(SKIN, -0.12), lash: false, lidBias: 0.38, lowBias: 0.25,
    browC: '#f4f2ee', browW: 26, browT: 6, browY: 11, browArch: 0.6, bushy: true, browDx: 2,
    mouthY: 38, mouthW: 15, lip: '#b0605a', cheekX: 26, cheekY: 18, noVein: false,
  };
  if (s.mood === 'surprised') { F.lidBias = 0; F.lowBias = 0; }
  if (blow > 0.3) { P = { ...P, mouth: 'o', open: 0.1 }; }
  face(ctx, s, P, F);
  // moustache drooping over the mouth
  const mw = Math.sin(t * 2.1) * 1 + (P.mouth === 'grin' ? -3 : 0);
  for (const sd of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(sd * 2, 24);
    ctx.bezierCurveTo(sd * 14, 20, sd * 22, 26, sd * 24, 42 + mw);
    ctx.quadraticCurveTo(sd * 20, 46 + mw, sd * 16, 40);
    ctx.bezierCurveTo(sd * 12, 34, sd * 6, 32, sd * 1, 33);
    ctx.closePath();
    paint(ctx, hg(ctx, sd < 0 ? -24 : 0, sd < 0 ? 0 : 24, BEARD, 0.08, 0.22), { q, rim: null, lw: 1.8 });
    if (q > 0) strands(ctx, [[sd * 4, 26], [sd * 14, 28], [sd * 21, 40 + mw]], 3, 4, rgba(BEARD_S, 0.9), 0.9, 0.4);
  }
  nose(ctx, 0, 18, 16, SKIN, 'big');
  // hood rim around the face (thick folded wool)
  ctx.beginPath();
  ctx.moveTo(-50, 50);
  ctx.bezierCurveTo(-56, 0, -50, -52, 0, -56);
  ctx.bezierCurveTo(50, -52, 56, 0, 50, 50);
  ctx.lineWidth = 17;
  ctx.strokeStyle = INK;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.lineWidth = 13;
  ctx.strokeStyle = shade(HOOD, -0.1);
  ctx.stroke();
  ctx.save();
  ctx.translate(-2, -3);
  ctx.lineWidth = 6;
  ctx.strokeStyle = shade(HOOD, 0.25);
  ctx.stroke();
  ctx.restore();
  if (s.mood === 'win') sparkles(ctx, 0, -30, 86, t, 0.9, 5);
}

// ---------------------------------------------------------------- main draw

function draw(ctx, s) {
  const q = s.quality, t = s.t;
  const R = rig(s);
  const P = faceParams(s, {
    idle: { mouth: 'smile', blush: 0 },
    happy: { mouth: 'grin', happy: 1, open: 0.5 },
    taunt: { mouth: 'smirk', lid: 0.5 },
    angry: { vein: 0.7, mouth: 'teeth' },
  });
  // whistle blow: taunt mood or the place action
  const blow = Math.max(s.mood === 'taunt' ? smooth(s.moodT / 0.4) * (Math.sin(t * 1.5) > -0.3 ? 1 : 0) : 0, R.point > 0 ? smooth(R.point * 1.5) : 0);
  ctx.save();
  floorShadow(ctx, 88, 13, 0.36, R.dx - 10);
  ctx.globalAlpha *= R.alpha;
  ctx.translate(R.dx + R.hitShake + R.shake, 0);
  const kneel = R.kneel;
  const chuckle = s.mood === 'happy' ? Math.abs(Math.sin(t * 9)) * 3 : 0;
  const hipY = -140 + kneel * 66 - R.bob - chuckle + R.slump * 3;
  const lean = 0.06 + R.lean * 0.8;

  // pose targets (torso space)
  const lerp2 = (A, B, k) => [lerp(A[0], B[0], k), lerp(A[1], B[1], k)];
  // staff hand (viewer left): rests on the planted staff
  let L = [-68, -34];
  L = lerp2(L, [-64, -26], clamp(R.slump));
  let staffUp = 0;
  if (R.fists > 0 || R.armsUp > 0 || R.cheer > 0) {
    staffUp = Math.max(R.fists, R.armsUp);
    L = lerp2(L, [-74, -150 - Math.sin(t * (R.fists > 0.5 ? 14 : 6)) * 10], staffUp);
  }
  L = lerp2(L, [-80, -84], R.flinch);
  if (s.action === 'attack') { const a = bump(s.actionT); staffUp = Math.max(staffUp, a); L = lerp2(L, [-100, -150], a); }
  L = lerp2(L, [-66, -6], kneel);
  // free hand (viewer right)
  let Rh = [42, -30], Rk = 'relax';
  Rh = lerp2(Rh, [6, -86 + Math.sin(t * 2.4) * 6], R.think); if (R.think > 0.5) Rk = 'open'; // stroking the beard
  Rh = lerp2(Rh, [70, -80], R.armsOut * (1 - R.armsUp)); if (R.armsOut > 0.5) Rk = 'open';
  Rh = lerp2(Rh, [62, -176], R.armsUp); if (R.armsUp > 0.5) Rk = 'fist';
  Rh = lerp2(Rh, [44, -70], R.fists); if (R.fists > 0.5) Rk = 'fist';
  Rh = lerp2(Rh, [30, -128], blow); if (blow > 0.5) Rk = 'fist';
  Rh = lerp2(Rh, [40, 2], kneel);

  // ---- back
  ctx.save();
  ctx.translate(0, hipY);
  ctx.rotate(lean);
  backLayer(ctx, R, t, q);
  ctx.restore();
  // liripipe tail of the hood
  const lp = Math.sin(t * 1.4) * 6;
  ctx.save();
  ctx.translate(0, hipY);
  ctx.rotate(lean);
  limb(ctx, 14, -206, 62 + lp, -146, 14, 6, -10);
  paint(ctx, hg(ctx, 14, 70, shade(HOOD, -0.1), 0.15, 0.3), { q, rim: null, lw: 2.4 });
  ctx.restore();

  // ---- legs
  const lo = { l1: 72, l2: 68, w0: 30, w1: 22, w2: 17, cloth: TROUS, wrap: WRAP, shoe: SHOE, q };
  leg(ctx, -16, hipY, lerp(-26, -46, kneel), 0, { ...lo, dir: -1, bend: 1 });
  leg(ctx, 16, hipY, lerp(24, 44, kneel), 0, { ...lo, dir: 1, bend: -1 });

  // ---- torso
  ctx.save();
  ctx.translate(0, hipY);
  ctx.rotate(lean);
  coat(ctx, R, t, q);
  netFront(ctx, R, t, q);
  hoodCape(ctx, R, t, q);
  beardLong(ctx, R, t, q, 8);
  // bone whistle on its cord
  const wh = blow > 0.5;
  if (!wh) {
    ctx.beginPath();
    ctx.moveTo(-22, -122);
    ctx.quadraticCurveTo(-10, -80, 2, -76);
    ctx.quadraticCurveTo(14, -80, 22, -122);
    ctx.strokeStyle = '#6a4a2a';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    whistle(ctx, 2, -70, 1.35 + Math.sin(t * 1.6) * 0.12, q);
  }
  // head
  const sh = -R.shUp + R.slump * 4 + R.breath * 1.2;
  ctx.save();
  ctx.translate(s.look.x * 3 + 4, -118 + R.headDy + sh * 0.5 - chuckle);
  ctx.rotate(R.tilt * 0.8 - 0.05 + R.chin * -0.08);
  ctx.translate(0, -44);
  head(ctx, s, P, R, q, blow);
  if (wh) {
    whistle(ctx, 10, 36, 0.05, q);
    toots(ctx, 30, 36, t, blow);
  }
  ctx.restore();

  // arms
  const shY = -106 + sh;
  const sleeve = { skin: SKIN, sleeve: COAT, sleeveTo: 'wrist', q, l1: 56, l2: 52, w0: 24, w1: 19, w2: 15, hr: 11.5 };
  const ja = arm(ctx, 46, shY, Rh[0], Rh[1], { ...sleeve, side: 1, hand: Rk, handAng: R.think > 0.5 ? -Math.PI / 2 - 0.9 : blow > 0.5 ? Math.PI + 0.3 : undefined });
  void ja;
  // fish hanging in the net at the right hip
  fish(ctx, 60, 14, s, q, R);
  const jl = arm(ctx, -46, shY, L[0], L[1], { ...sleeve, side: -1, hand: 'none', l1: 50, l2: 46 });
  ctx.restore();

  // staff in world space: from the ground (or swung up) to the hand
  const c = Math.cos(lean), sn = Math.sin(lean);
  const hx = jl.hx * c - jl.hy * sn, hy = jl.hx * sn + jl.hy * c + hipY;
  let fx = hx - 10, fy = 0;
  if (staffUp > 0) { fx = lerp(fx, hx - 30, staffUp); fy = lerp(0, hy + 140, staffUp); }
  if (kneel > 0) { fx = lerp(fx, hx - 20, kneel); fy = lerp(fy, 0, kneel); }
  const dx = hx - fx, dy = hy - fy, d = Math.hypot(dx, dy) || 1;
  const topX = hx + (dx / d) * 34, topY = hy + (dy / d) * 34;
  staff(ctx, fx, fy, topX, topY, q);
  // the gripping hand over the staff
  ctx.save();
  hand(ctx, hx, hy, Math.atan2(dy, dx) + Math.PI / 2, 11.5, SKIN, 'grip', -1, { q });
  ctx.restore();
  ctx.restore();
}

export default {
  id: 'knut',
  name: { en: 'Old Knut', sv: 'Gamle Knut' },
  title: { en: 'Fisherman of the Fjord', sv: 'Fiskaren vid fjorden' },
  bio: {
    en: 'Knut has fished the fjord for seventy summers and played tafl for seventy winters. He squints like he is half asleep, which is exactly what he wants you to think.',
    sv: 'Knut har fiskat i fjorden i sjuttio somrar och spelat tafl i sjuttio vintrar. Han kisar som om han halvsov, och det är precis vad han vill att du ska tro.',
  },
  lines: {
    greet: {
      en: ['Sit down, young one. My knees thank you.', 'Ah, a visitor. The fish are biting, and so am I.', 'I have played this game since your grandfather was a tadpole.', 'Mind the net. And mind your king.', 'Patience. The fjord teaches patience.'],
      sv: ['Sätt dig, unge. Mina knän tackar dig.', 'Ah, besök. Fisken nappar, och det gör jag med.', 'Jag har spelat det här sedan din farfar var ett grodyngel.', 'Akta nätet. Och akta din kung.', 'Tålamod. Fjorden lär en tålamod.'],
    },
    taunt: {
      en: ['Hooked, gutted and on the drying rack.', 'Heh heh. Slow and steady fills the boat.', 'You swam straight into my net.', 'Old eyes, sharp hooks.', 'That one goes in the stew.'],
      sv: ['Krokad, rensad och upphängd på torkställningen.', 'He he. Sakta men säkert fyller båten.', 'Du simmade rakt in i mitt nät.', 'Gamla ögon, vassa krokar.', 'Den där hamnar i soppan.'],
    },
    worried: {
      en: ['Oh ho! The little fish has teeth.', 'Now that was a wave I did not see coming.', 'Hm. Let me squint at that again.', 'My net has a hole. I shall mend it.', 'Easy now, easy. I am an old man.'],
      sv: ['Oj oj! Den lilla fisken har tänder.', 'Den vågen såg jag inte komma.', 'Hm. Låt mig kisa på det där en gång till.', 'Mitt nät har fått ett hål. Det får jag laga.', 'Sakta i backarna. Jag är en gammal man.'],
    },
    lose: {
      en: ['Well, well. The sea gives, and the sea takes.', 'You fished better today. Tomorrow, we will see.', 'Even old Knut gets wet feet sometimes.', 'Good game. Now help me up.', 'I shall tell the fish. They will laugh.'],
      sv: ['Ja, ja. Havet ger och havet tar.', 'Du fiskade bättre i dag. I morgon får vi se.', 'Till och med gamle Knut blir blöt om fötterna ibland.', 'Bra spelat. Hjälp mig upp nu.', 'Jag ska berätta för fiskarna. De kommer att skratta.'],
    },
    win: {
      en: ['A fine catch! Heh heh heh.', 'Seventy winters, young one. Seventy.', 'The fjord always wins in the end.', 'Fetch the pot. We have a king to cook!', 'Come back when your beard is longer.'],
      sv: ['En fin fångst! He he he.', 'Sjuttio vintrar, unge. Sjuttio.', 'Fjorden vinner alltid till slut.', 'Hämta grytan. Vi har en kung att koka!', 'Kom tillbaka när du har längre skägg.'],
    },
  },
  color: '#6e6a38',
  boss: false,
  height: 385,
  width: 300,
  head: { x: 0, y: -305, r: 62 },
  draw,
};
