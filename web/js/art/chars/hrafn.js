// Boss, level 30: Jarl Hrafn the Sea-King. A tall warlord in black mail with
// gold trim, a raven-feather cloak, a gilded spectacle helmet, a Dane axe,
// the raven banner, and his two ravens (Huginn and Muninn) on his shoulders.
import { TAU, clamp, lerp, smooth, easeOut, easeInOut, bump, mix, shade, rgba, blob, limb, contactShadow, glow, eye, brow } from '../kit.js';
import { randTable, seg, actions, faceBlend, paint, mailRings, crack, particles, glint, weaveBand, mouthP, moodTable, elbowOut, toward, wavyStrands } from './_kitBoss.js';

const INK = '#0a0b10';
const SKIN = '#d4a684', SKIN_L = '#f3d2b4', SKIN_D = '#8a5a44';
const MAIL = '#2b303a', MAIL_D = '#0f1218', MAIL_L = '#6f7a8c';
const GOLD = '#d4a640', GOLD_L = '#fbe7a0', GOLD_D = '#6a4a14';
const IRON = '#3a3f4a', IRON_L = '#9aa4b4';
const FEATH = '#161a24', FEATH_L = '#3e4a6e', SHEEN = '#6a7ad8';
const HAIR = '#1c1c24', HAIR_L = '#6a7290';
const SILVER = '#d8dde6';
const WOOL = '#262a30', LEATHER = '#3a2a20';
const RIM = '#bcd2ff';
const RF = randTable(3001, 200), RC = randTable(3002, 80), RP = randTable(3003, 120);

const FACE = {
  idle: { browR: -0.15, browT: 0.25, lid: 0.32, curve: -0.1, open: 0.02, asym: 0.15, teeth: 0.4, round: 0, squint: 0.15, tilt: 0 },
  think: { browR: 0.1, browT: -0.15, lid: 0.45, curve: -0.2, open: 0, asym: -0.5, teeth: 0, round: 0, squint: 0.35, tilt: 0.07 },
  happy: { browR: 0.25, browT: 0.05, lid: 0.15, curve: 0.75, open: 0.25, asym: 0.2, teeth: 1, round: 0, squint: 0.45, tilt: -0.04 },
  sad: { browR: 0.2, browT: -0.45, lid: 0.5, curve: -0.6, open: 0.04, asym: 0, teeth: 0, round: 0, squint: 0, tilt: 0.08 },
  angry: { browR: -0.8, browT: 0.6, lid: 0.3, curve: -0.6, open: 0.55, asym: 0, teeth: 1, round: 0, squint: 0.2, tilt: 0 },
  taunt: { browR: 0.35, browT: 0.35, lid: 0.45, curve: 0.55, open: 0.12, asym: 0.9, teeth: 1, round: 0, squint: 0.35, tilt: -0.08 },
  surprised: { browR: 0.9, browT: -0.1, lid: 0, curve: 0, open: 0.55, asym: 0, teeth: 0.3, round: 0.8, squint: 0, tilt: 0.02 },
  win: { browR: 0.4, browT: 0.2, lid: 0.1, curve: 0.9, open: 0.7, asym: 0, teeth: 1, round: 0, squint: 0.4, tilt: -0.08 },
  lose: { browR: 0.3, browT: -0.55, lid: 0.55, curve: -0.7, open: 0.25, asym: 0, teeth: 0.2, round: 0.2, squint: 0, tilt: 0.12 },
};
// right hand (viewer's left) holds the Dane axe: grip pos, angle, grip offset along the haft
// left hand (viewer's right) rests on the banner pole or gestures
const BODY = {
  idle: { ax: -118, ay: -300, aa: -Math.PI / 2, lx: 132, ly: -340, lc: 0.9, lp: 0, la: -1.57, onPole: 1, lean: 0 },
  think: { ax: -118, ay: -300, aa: -Math.PI / 2, lx: 26, ly: -470, lc: 0.85, lp: 0, la: -2.4, onPole: 0, lean: 0.02 },
  happy: { ax: -118, ay: -300, aa: -Math.PI / 2 - 0.05, lx: 132, ly: -340, lc: 0.9, lp: 0, la: -1.57, onPole: 1, lean: -0.02 },
  sad: { ax: -112, ay: -290, aa: -Math.PI / 2 + 0.08, lx: 128, ly: -320, lc: 0.9, lp: 0, la: -1.57, onPole: 1, lean: 0.04 },
  angry: { ax: -100, ay: -340, aa: -Math.PI / 2 - 0.25, lx: 150, ly: -410, lc: 1, lp: 0, la: -1.2, onPole: 0, lean: 0.03 },
  taunt: { ax: -118, ay: -300, aa: -Math.PI / 2, lx: 150, ly: -440, lc: 0.85, lp: 1, la: -0.9, onPole: 0, lean: -0.03 },
  surprised: { ax: -124, ay: -310, aa: -Math.PI / 2 - 0.1, lx: 150, ly: -450, lc: 0.1, lp: 0, la: -1.3, onPole: 0, lean: -0.04 },
  win: { ax: -110, ay: -500, aa: -Math.PI / 2 + 0.1, lx: 132, ly: -340, lc: 0.9, lp: 0, la: -1.57, onPole: 1, lean: -0.03 },
  lose: { ax: -110, ay: -290, aa: -Math.PI / 2 + 0.12, lx: 120, ly: -300, lc: 0.7, lp: 0, la: -1.57, onPole: 0.5, lean: 0.05 },
};

// ------------------------------------------------------------------ parts

function glove(ctx, x, y, ang, curl, point, sc = 1) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.scale(sc, sc);
  const p = (fn) => { fn(); paint(ctx, { fill: LEATHER, ink: INK, lw: 2.2, rim: '#c8a890', rimA: 0.45, dark: '#120a06', darkA: 0.6, cx: 8, cy: 0, R: 18, band: 5, ang: -1.1 }); };
  for (let i = 0; i < 4; i++) {
    const oy = -9 + i * 6;
    const c = i === 0 ? curl * (1 - point) : curl;
    const a1 = c * 1.2, a2 = a1 + c * 1.4;
    const l1 = 11 - Math.abs(i - 1.2) * 1, l2 = 9 - Math.abs(i - 1.2) * 0.8;
    const x1 = 10 + Math.cos(a1) * l1, y1 = oy + Math.sin(a1) * l1;
    p(() => limb(ctx, 9, oy, x1, y1, 7, 6.4));
    p(() => limb(ctx, x1, y1, x1 + Math.cos(a2) * l2, y1 + Math.sin(a2) * l2, 6.4, 5.4));
  }
  p(() => { ctx.beginPath(); ctx.ellipse(2, 0, 12, 13, 0, 0, TAU); });
  const ta = -0.9 + curl * 0.9;
  p(() => limb(ctx, 0, -9, Math.cos(ta) * 12, -9 + Math.sin(ta) * 12, 8, 6.5));
  ctx.restore();
}

/** Dane axe. Local +x from the grip toward the head; g = distance from grip to the top. flip: blade side. */
function axe(ctx, x, y, ang, t, flip, shine, q, dmg) {
  const top = 220, butt = -290;
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang); if (flip) ctx.scale(1, -1);
  // haft (ash wood)
  ctx.beginPath(); ctx.rect(butt, -6, top - butt + 6, 12);
  const hg = ctx.createLinearGradient(0, -6, 0, 6);
  hg.addColorStop(0, '#c49a64'); hg.addColorStop(0.5, '#8a6236'); hg.addColorStop(1, '#4a3018');
  paint(ctx, { fill: hg, ink: INK, lw: 2.4 });
  ctx.strokeStyle = 'rgba(50,28,10,0.55)'; ctx.lineWidth = 1;
  ctx.beginPath(); for (let i = 0; i < 5; i++) { const yy = -4 + i * 2; ctx.moveTo(butt + i * 23, yy); ctx.bezierCurveTo(-60, yy + 1.5, 60, yy - 1.5, top - i * 9, yy); } ctx.stroke();
  // leather wrap at the grips + iron butt cap
  for (const [u, w] of [[-30, 70], [-210, 60]]) {
    ctx.beginPath(); ctx.rect(u - w / 2, -7.5, w, 15); paint(ctx, { fill: '#2c1e16', ink: INK, lw: 2 });
    ctx.strokeStyle = 'rgba(150,110,80,0.6)'; ctx.lineWidth = 1.2; ctx.beginPath(); for (let k = u - w / 2; k < u + w / 2; k += 6) { ctx.moveTo(k, -7.5); ctx.lineTo(k + 5, 7.5); } ctx.stroke();
  }
  ctx.beginPath(); ctx.rect(butt - 6, -7.5, 14, 15); paint(ctx, { fill: IRON, ink: INK, lw: 2, rim: IRON_L, rimA: 0.8, cx: butt, cy: 0, R: 10, band: 4, ang: -1.5 });
  // head: socket with gold inlay, long bearded blade toward -y
  ctx.beginPath();
  ctx.moveTo(top - 46, -8); ctx.lineTo(top - 40, -22);
  ctx.quadraticCurveTo(top - 70, -48, top - 92, -96); // lower beard sweeping down along the haft
  ctx.quadraticCurveTo(top - 20, -112, top + 40, -98); // cutting edge (curved)
  ctx.quadraticCurveTo(top + 22, -60, top + 14, -22); ctx.lineTo(top + 10, -8); ctx.closePath();
  const bg = ctx.createLinearGradient(top, -20, top, -110);
  bg.addColorStop(0, '#2e333c'); bg.addColorStop(0.55, '#646d7a'); bg.addColorStop(0.85, '#c8d2de'); bg.addColorStop(1, '#f4f8ff');
  paint(ctx, { fill: bg, ink: INK, lw: 2.6, rim: RIM, rimA: 0.6, cx: top - 20, cy: -60, R: 70, band: 10, ang: Math.PI / 2 });
  // polished edge bevel + shine sweep
  ctx.beginPath(); ctx.moveTo(top - 88, -92); ctx.quadraticCurveTo(top - 20, -104, top + 36, -92);
  ctx.strokeStyle = rgba('#ffffff', 0.7); ctx.lineWidth = 3; ctx.stroke();
  glint(ctx, top - 10 + Math.sin(t * 0.9) * 30, -96, 10 + shine * 12, '#ffffff', 0.5 + shine * 0.5);
  if (dmg > 0.4) { ctx.fillStyle = INK; ctx.beginPath(); ctx.moveTo(top - 30, -103); ctx.lineTo(top - 24, -95); ctx.lineTo(top - 18, -104); ctx.fill(); }
  // gold inlaid socket (Mammen style tendrils)
  ctx.beginPath(); ctx.rect(top - 48, -12, 62, 24);
  paint(ctx, { fill: IRON, ink: INK, lw: 2.2, rim: IRON_L, rimA: 0.7, cx: top - 17, cy: 0, R: 30, band: 6, ang: -Math.PI / 2 });
  ctx.strokeStyle = GOLD; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(top - 44, 6); ctx.bezierCurveTo(top - 34, -10, top - 24, 12, top - 14, -4); ctx.bezierCurveTo(top - 6, -12, top + 2, 8, top + 10, -6);
  ctx.moveTo(top - 40, -8); ctx.quadraticCurveTo(top - 30, -2, top - 22, -8); ctx.stroke();
  ctx.fillStyle = GOLD; for (const u of [top - 44, top + 10]) { ctx.beginPath(); ctx.arc(u, 0, 2.4, 0, TAU); ctx.fill(); }
  ctx.restore();
}

function raven(ctx, x, y, side, t, o, q) {
  // o: { caw 0..1, flap 0..1, lift px, look -1..1, droop 0..1 }
  ctx.save(); ctx.translate(x, y - o.lift); ctx.scale(side * 1.35, 1.35);
  const flap = o.flap, ph = t * 18 + side;
  // spread wings (behind the body)
  if (flap > 0.02) {
    for (const w of [-1, 1]) {
      const up = Math.sin(ph) * 0.9 * flap;
      ctx.save(); ctx.translate(-4, -10); ctx.rotate(w < 0 ? -2.2 + up : -0.9 - up); ctx.scale(1, w);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(30 * flap, -26, 76 * flap, -16);
      for (let k = 0; k < 6; k++) ctx.lineTo((76 - k * 10) * flap, -16 + k * 5 + (k % 2 ? 6 : 0));
      ctx.quadraticCurveTo(18, 12, 0, 6); ctx.closePath();
      paint(ctx, { fill: FEATH, ink: INK, lw: 2, rim: SHEEN, rimA: 0.6, cx: 30, cy: -6, R: 40, band: 8, ang: -1.2 });
      ctx.strokeStyle = rgba(FEATH_L, 0.8); ctx.lineWidth = 1.2;
      ctx.beginPath(); for (let k = 0; k < 5; k++) { ctx.moveTo(10, 0); ctx.lineTo((70 - k * 10) * flap, -10 + k * 5); } ctx.stroke();
      ctx.restore();
    }
  }
  // tail
  ctx.beginPath(); ctx.moveTo(-14, 6); ctx.lineTo(-48, 26 + o.droop * 8); ctx.lineTo(-44, 34 + o.droop * 8); ctx.lineTo(-38, 30 + o.droop * 8); ctx.lineTo(-10, 14); ctx.closePath();
  paint(ctx, { fill: FEATH, ink: INK, lw: 2, rim: SHEEN, rimA: 0.5, cx: -30, cy: 20, R: 20, band: 5, ang: -1.2 });
  // body
  ctx.beginPath(); ctx.ellipse(0, 0, 28, 19, -0.35 + o.droop * 0.2, 0, TAU);
  const g = ctx.createRadialGradient(6, -8, 2, 0, 0, 30);
  g.addColorStop(0, '#3a4258'); g.addColorStop(0.5, '#171b26'); g.addColorStop(1, '#07080c');
  paint(ctx, { fill: g, ink: INK, lw: 2.4, rim: SHEEN, rimA: 0.75, dark: '#000000', darkA: 0.5, cx: 0, cy: 0, R: 28, band: 7, ang: -1.0 });
  // folded wing with layered primaries
  if (flap < 0.5) {
    ctx.beginPath(); ctx.moveTo(14, -10); ctx.quadraticCurveTo(-6, -16, -36, 16); ctx.lineTo(-30, 20); ctx.lineTo(-24, 14); ctx.lineTo(-18, 20); ctx.quadraticCurveTo(0, 12, 14, 6); ctx.closePath();
    paint(ctx, { fill: '#10131c', ink: INK, lw: 1.8, rim: SHEEN, rimA: 0.6, cx: -6, cy: 2, R: 24, band: 5, ang: -1.1 });
    ctx.strokeStyle = rgba('#5664a0', 0.55); ctx.lineWidth = 1;
    ctx.beginPath(); for (let k = 0; k < 4; k++) { ctx.moveTo(8 - k * 5, -6 + k * 2); ctx.quadraticCurveTo(-8 - k * 4, 2 + k * 2, -26 - k, 14 + k); } ctx.stroke();
  }
  // legs gripping the shoulder
  ctx.strokeStyle = '#1a1a1a'; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.moveTo(2, 16); ctx.lineTo(4, 26 + o.lift * 0.2); ctx.moveTo(10, 14); ctx.lineTo(12, 26 + o.lift * 0.2); ctx.stroke();
  // head: bobbing, turns, caws
  const bob = Math.sin(t * 2.6 + side) * 2 + o.caw * 4;
  const hx = 24 + o.caw * 6, hy = -16 + bob + o.droop * 10;
  ctx.save(); ctx.translate(hx, hy); ctx.rotate(o.look * 0.25 - o.caw * 0.35 + o.droop * 0.6);
  // shaggy throat hackles
  ctx.beginPath(); ctx.moveTo(-8, 4); ctx.lineTo(-2, 16); ctx.lineTo(2, 10); ctx.lineTo(6, 17); ctx.lineTo(10, 8); ctx.lineTo(8, 2); ctx.closePath();
  ctx.fillStyle = '#0e1016'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.beginPath(); ctx.ellipse(0, 0, 14, 12, 0, 0, TAU);
  paint(ctx, { fill: '#141822', ink: INK, lw: 2.2, rim: SHEEN, rimA: 0.75, cx: 0, cy: 0, R: 14, band: 5, ang: -1.0 });
  // beak (opens when cawing)
  const op = o.caw * 0.45;
  ctx.save(); ctx.translate(10, 1); ctx.rotate(-op);
  ctx.beginPath(); ctx.moveTo(0, -6); ctx.quadraticCurveTo(14, -8, 24, -1); ctx.lineTo(0, 1); ctx.closePath();
  paint(ctx, { fill: '#2a2e36', ink: INK, lw: 1.8, rim: '#c0c8d8', rimA: 0.7, cx: 10, cy: -3, R: 12, band: 3, ang: -1.4 });
  ctx.restore();
  ctx.save(); ctx.translate(10, 2); ctx.rotate(op * 0.6);
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(20, 0); ctx.quadraticCurveTo(10, 5, 0, 5); ctx.closePath();
  paint(ctx, { fill: '#1e2128', ink: INK, lw: 1.6 });
  ctx.restore();
  // eye
  ctx.fillStyle = '#05060a'; ctx.beginPath(); ctx.arc(3, -3, 3.4, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(4.2, -4.2, 1.2, 0, TAU); ctx.fill();
  ctx.restore();
  // caw marks
  if (o.caw > 0.3 && q > 0) {
    ctx.strokeStyle = rgba('#e8ecff', o.caw * 0.8); ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    ctx.beginPath();
    for (let k = 0; k < 3; k++) { const a = -0.7 + k * 0.45; ctx.moveTo(hx + 34 + Math.cos(a) * 8, hy + Math.sin(a) * 8); ctx.lineTo(hx + 34 + Math.cos(a) * 20, hy + Math.sin(a) * 20); }
    ctx.stroke();
  }
  ctx.restore();
}

function banner(ctx, x, y, t, dmg, q, fall) {
  // pole
  ctx.save(); ctx.translate(x, 0); ctx.rotate(fall * 0.5);
  ctx.beginPath(); ctx.rect(-6, y, 12, -y);
  const pg = ctx.createLinearGradient(-6, 0, 6, 0); pg.addColorStop(0, '#4a3018'); pg.addColorStop(0.4, '#9a7244'); pg.addColorStop(1, '#3a2410');
  paint(ctx, { fill: pg, ink: INK, lw: 2.4 });
  // gilded finial (a little raven/spear point)
  ctx.beginPath(); ctx.moveTo(-8, y); ctx.lineTo(0, y - 34); ctx.lineTo(8, y); ctx.closePath();
  paint(ctx, { fill: GOLD, ink: INK, lw: 2, rim: GOLD_L, rimA: 1, dark: GOLD_D, cx: 0, cy: y - 14, R: 14, band: 5, ang: -0.6 });
  // flag: triangular with a curved outer edge and fringe, flapping in the storm
  const L = 170, H = 130, n = 10;
  const wave = (u) => Math.sin(t * 4.2 - u * 5) * 10 * u + Math.sin(t * 7.1 - u * 9) * 3 * u;
  const topY = y + 8;
  const P = [];
  for (let i = 0; i <= n; i++) { const u = i / n; P.push([u * L, topY + u * H * 0.18 + wave(u)]); }
  const B = [];
  for (let i = n; i >= 0; i--) { const u = i / n; const yy = topY + H - u * H * 0.82 + Math.sin(u * Math.PI) * 18; B.push([u * L, yy + wave(u)]); }
  const path = () => { ctx.beginPath(); ctx.moveTo(0, topY); for (const p of P) ctx.lineTo(p[0], p[1]); for (const p of B) ctx.lineTo(p[0], p[1]); ctx.closePath(); };
  // fringe (behind)
  if (q > 0) {
    ctx.strokeStyle = '#8a1e1e'; ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 1; i < B.length - 1; i++) {
      const [bx, by2] = B[i];
      ctx.moveTo(bx, by2); ctx.lineTo(bx + 3 + Math.sin(t * 5 + i) * 3, by2 + 14);
    }
    ctx.stroke();
  }
  path();
  const fg = ctx.createLinearGradient(0, topY, L, topY + H);
  fg.addColorStop(0, '#f0e6cc'); fg.addColorStop(1, '#bfae88');
  paint(ctx, { fill: fg, ink: INK, lw: 3 });
  ctx.save(); path(); ctx.clip();
  // fold shading following the wave
  for (let i = 0; i < 5; i++) {
    const u = i / 5 + 0.1, s = Math.sin(t * 4.2 - u * 5);
    ctx.fillStyle = rgba(s > 0 ? '#ffffff' : '#5a4020', Math.abs(s) * 0.25);
    ctx.fillRect(u * L - 10, topY - 20, 22, H + 40);
  }
  // red border
  ctx.strokeStyle = '#a02424'; ctx.lineWidth = 7; path(); ctx.stroke();
  // the raven emblem, wings spread
  const cx = L * 0.34, cy = topY + H * 0.42 + wave(0.34);
  ctx.translate(cx, cy);
  ctx.beginPath();
  ctx.moveTo(-6, -2); ctx.quadraticCurveTo(-24, -26, -40, -20); ctx.lineTo(-30, -12); ctx.lineTo(-38, -8); ctx.lineTo(-26, -4); ctx.quadraticCurveTo(-14, 0, -8, 8);
  ctx.lineTo(-10, 24); ctx.lineTo(-2, 18); ctx.lineTo(4, 26); ctx.lineTo(6, 10);
  ctx.quadraticCurveTo(14, 2, 26, -2); ctx.lineTo(36, -8); ctx.lineTo(28, -12); ctx.lineTo(38, -20); ctx.quadraticCurveTo(22, -24, 8, -6);
  ctx.lineTo(10, -14); ctx.lineTo(18, -16); ctx.lineTo(8, -20); ctx.quadraticCurveTo(0, -18, -6, -2); ctx.closePath();
  ctx.fillStyle = '#121218'; ctx.fill();
  ctx.restore();
  // tears with damage
  if (dmg > 0.3) {
    ctx.fillStyle = '#05050a';
    const [tx, ty] = P[7];
    ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx + 8, ty + 30 * dmg); ctx.lineTo(tx - 6, ty + 18 * dmg); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

function head(ctx, s, F, A, dmg, q) {
  const t = s.t, jaw = F.open * 7 + s.talk * 6;
  // mail aventail (behind the face)
  ctx.beginPath();
  ctx.moveTo(-50, -30); ctx.lineTo(-58, 40); ctx.quadraticCurveTo(-40, 70, 0, 74); ctx.quadraticCurveTo(40, 70, 58, 40); ctx.lineTo(50, -30); ctx.closePath();
  paint(ctx, { fill: MAIL, ink: INK, lw: 2.4 });
  ctx.save(); ctx.clip(); mailRings(ctx, -60, -30, 120, 110, 3.6, 'rgba(5,6,10,0.85)', q > 0 ? 'rgba(150,170,210,0.45)' : null); ctx.restore();
  // face
  const pts = [[0, -50], [30, -46], [40, -22], [40, 6], [34, 28], [20, 46 + jaw], [0, 52 + jaw], [-20, 46 + jaw], [-34, 28], [-40, 6], [-40, -22], [-30, -46]];
  blob(ctx, pts, 0.55);
  const fg = ctx.createRadialGradient(-10, -14, 4, 0, 0, 60);
  fg.addColorStop(0, SKIN_L); fg.addColorStop(0.55, SKIN); fg.addColorStop(1, SKIN_D);
  paint(ctx, { fill: fg, ink: INK, lw: 2.8, rim: RIM, rimA: 0.55, dark: '#3a1a10', darkA: 0.45, cx: 0, cy: 0, R: 50, band: 10, ang: -0.75 });
  ctx.save(); blob(ctx, pts, 0.55); ctx.clip();
  // cheekbone shadows, scar
  for (const sd of [-1, 1]) {
    const g = ctx.createRadialGradient(sd * 28, 20, 0, sd * 28, 20, 16);
    g.addColorStop(0, 'rgba(90,40,30,0.35)'); g.addColorStop(1, 'rgba(90,40,30,0)');
    ctx.fillStyle = g; ctx.fillRect(sd * 28 - 16, 4, 32, 32);
  }
  ctx.strokeStyle = 'rgba(140,70,60,0.8)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(22, -8); ctx.lineTo(32, 20); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,230,210,0.5)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(23, -6); ctx.lineTo(33, 19); ctx.stroke();
  ctx.restore();
  // eyes: icy grey, narrowed
  for (const sd of [-1, 1]) {
    eye(ctx, sd * 16, -6, { r: 8.5, iris: 0.6, pupil: 0.38, irisColor: '#9db6c8', look: s.look, blink: s.blink, lidTop: F.lid, lidAngle: F.browT * 0.55 * sd, skin: SKIN, ink: INK, sclera: '#f4f6fa', squint: F.squint });
  }
  // icy glint in the stare
  if (q > 0) for (const sd of [-1, 1]) glint(ctx, sd * 16 + s.look.x * 3 + 3, -9, 5 + Math.sin(t * 3 + sd) * 1.5, '#e8f6ff', 0.55);
  // nose under the nasal
  ctx.beginPath(); ctx.moveTo(-3, -6); ctx.lineTo(-7, 14); ctx.quadraticCurveTo(0, 20, 7, 14); ctx.lineTo(3, -6);
  paint(ctx, { fill: SKIN, ink: INK, lw: 2, dark: SKIN_D, darkA: 0.6, cx: 0, cy: 6, R: 12, band: 4, ang: -0.6 });
  // brows: heavy, black
  for (const sd of [-1, 1]) brow(ctx, sd * 17, -19, 24, F.browR, F.browT, sd, HAIR, 6);
  // beard: black, braided, silver rings
  const bs = Math.sin(t * 1.2) * 3 + A.hit * 6;
  ctx.beginPath();
  ctx.moveTo(-40, 0); ctx.quadraticCurveTo(-40, 30, -30, 46 + jaw); ctx.quadraticCurveTo(-14, 64 + jaw, 0, 64 + jaw); ctx.quadraticCurveTo(14, 64 + jaw, 30, 46 + jaw); ctx.quadraticCurveTo(40, 30, 40, 0);
  ctx.quadraticCurveTo(36, 22, 22, 28); ctx.quadraticCurveTo(0, 22, -22, 28); ctx.quadraticCurveTo(-36, 22, -40, 0); ctx.closePath();
  paint(ctx, { fill: HAIR, ink: INK, lw: 2.4, rim: HAIR_L, rimA: 0.8, cx: 0, cy: 40, R: 44, band: 8, ang: -0.8 });
  if (q > 0) wavyStrands(ctx, -32, 30, 32, 30, 30, 10, 2, t, rgba(HAIR_L, 0.55), 1.1, bs * 0.3);
  // two braids
  for (const sd of [-1, 1]) {
    const x0 = sd * 12, y0 = 58 + jaw, segs = 7;
    let px = x0, py = y0;
    for (let i = 0; i < segs; i++) {
      const nx = x0 + sd * i * 0.6 + bs * (i / segs) * 1.4, ny = y0 + (i + 1) * 11;
      ctx.beginPath(); ctx.ellipse((px + nx) / 2, (py + ny) / 2, 7.5 - i * 0.5, 7, (i % 2 ? 0.5 : -0.5), 0, TAU);
      paint(ctx, { fill: HAIR, ink: INK, lw: 1.8, rim: HAIR_L, rimA: 0.9, cx: (px + nx) / 2, cy: (py + ny) / 2, R: 8, band: 3, ang: -0.9 });
      if (i === 2 || i === 5) {
        ctx.beginPath(); ctx.rect((px + nx) / 2 - 8, (py + ny) / 2 - 3.5, 16, 7);
        paint(ctx, { fill: SILVER, ink: INK, lw: 1.6, rim: '#ffffff', rimA: 1, dark: '#6a707c', darkA: 0.8, cx: (px + nx) / 2, cy: (py + ny) / 2, R: 8, band: 3, ang: -1.2 });
        glint(ctx, (px + nx) / 2 - 3, (py + ny) / 2 - 2, 4.5, '#ffffff', 0.5 + 0.5 * Math.sin(t * 2 + i + sd));
      }
      px = nx; py = ny;
    }
    ctx.beginPath(); ctx.moveTo(px - 4, py); ctx.lineTo(px + bs * 0.4, py + 12); ctx.lineTo(px + 4, py); ctx.closePath(); ctx.fillStyle = HAIR; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.stroke();
  }
  // mouth + moustache
  mouthP(ctx, 0, 30 + jaw * 0.4, 26, { curve: F.curve, open: F.open + s.talk * 0.4, asym: F.asym, teeth: F.teeth, round: F.round, lowTeeth: 1 },
    { ink: INK, inside: '#3a1212', tongue: '#b04a4a', tooth: '#f4ecd8', lw: 2.4 });
  for (const sd of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(0, 18); ctx.quadraticCurveTo(sd * 14, 16, sd * 18, 26); ctx.quadraticCurveTo(sd * 22, 38, sd * 18, 46 + jaw * 0.5); ctx.quadraticCurveTo(sd * 14, 32, sd * 6, 26); ctx.quadraticCurveTo(sd * 2, 24, 0, 24); ctx.closePath();
    paint(ctx, { fill: HAIR, ink: INK, lw: 1.8, rim: HAIR_L, rimA: 0.8, cx: sd * 12, cy: 28, R: 14, band: 4, ang: -0.9 });
  }
  // helmet: gilded spangenhelm with spectacle guard (no horns)
  const helm = () => { ctx.beginPath(); ctx.moveTo(-46, -24); ctx.quadraticCurveTo(-48, -74, -6, -104); ctx.lineTo(6, -104); ctx.quadraticCurveTo(48, -74, 46, -24); ctx.quadraticCurveTo(0, -34, -46, -24); ctx.closePath(); };
  helm();
  const hg = ctx.createRadialGradient(-14, -70, 4, 0, -50, 70);
  hg.addColorStop(0, '#7a8294'); hg.addColorStop(0.45, IRON); hg.addColorStop(1, '#14161c');
  paint(ctx, { fill: hg, ink: INK, lw: 3, rim: RIM, rimA: 0.7, dark: '#000000', darkA: 0.4, cx: 0, cy: -60, R: 50, band: 10, ang: -0.8 });
  ctx.save(); helm(); ctx.clip();
  // gilded bands (spangen) with rivets
  const band = (pts, w) => { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); ctx.quadraticCurveTo(pts[1][0], pts[1][1], pts[2][0], pts[2][1]); ctx.lineWidth = w + 3; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = w; ctx.strokeStyle = GOLD; ctx.stroke(); ctx.lineWidth = w * 0.3; ctx.strokeStyle = rgba(GOLD_L, 0.9); ctx.stroke(); };
  band([[0, -30], [0, -80], [0, -106]], 9);
  band([[-30, -28], [-30, -70], [-6, -100]], 7);
  band([[30, -28], [30, -70], [6, -100]], 7);
  ctx.fillStyle = GOLD_L;
  for (const [rx, ry] of [[0, -50], [0, -72], [0, -92], [-29, -46], [-24, -72], [29, -46], [24, -72]]) { ctx.beginPath(); ctx.arc(rx, ry, 2, 0, TAU); ctx.fill(); }
  ctx.restore();
  // rim band
  ctx.beginPath(); ctx.moveTo(-48, -22); ctx.quadraticCurveTo(0, -34, 48, -22); ctx.lineTo(47, -32); ctx.quadraticCurveTo(0, -44, -47, -32); ctx.closePath();
  paint(ctx, { fill: GOLD, ink: INK, lw: 2.2, rim: GOLD_L, rimA: 1, dark: GOLD_D, darkA: 0.8, cx: 0, cy: -30, R: 48, band: 5, ang: -0.9 });
  ctx.strokeStyle = 'rgba(90,60,10,0.8)'; ctx.lineWidth = 1;
  ctx.beginPath(); for (let x = -44; x < 44; x += 6) { const yy = -30 + (x * x) * 0.0035; ctx.moveTo(x, yy - 3); ctx.lineTo(x + 3, yy + 3); } ctx.stroke();
  // spectacle guard around the eyes + nasal: an iron plate with gilded edges
  const guard = () => {
    ctx.beginPath();
    ctx.moveTo(-44, -26); ctx.quadraticCurveTo(0, -36, 44, -26);
    ctx.quadraticCurveTo(38, -6, 30, 6); ctx.quadraticCurveTo(18, 12, 6, 6); ctx.lineTo(4, 14); ctx.lineTo(-4, 14); ctx.lineTo(-6, 6);
    ctx.quadraticCurveTo(-18, 12, -30, 6); ctx.quadraticCurveTo(-38, -6, -44, -26); ctx.closePath();
    for (const sd of [-1, 1]) { ctx.moveTo(sd * 16 + 12, -6); ctx.ellipse(sd * 16, -6, 12, 9.5, 0, 0, TAU, sd > 0); }
  };
  guard();
  ctx.save(); ctx.fillStyle = '#2a2e38'; ctx.fill('evenodd');
  const gg2 = ctx.createLinearGradient(0, -34, 0, 14); gg2.addColorStop(0, 'rgba(160,175,200,0.45)'); gg2.addColorStop(1, 'rgba(0,0,0,0.3)');
  ctx.fillStyle = gg2; ctx.fill('evenodd');
  ctx.lineWidth = 4.5; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 2.6; ctx.strokeStyle = GOLD; ctx.stroke();
  ctx.restore();
  // engraved gold brows on the guard
  ctx.strokeStyle = GOLD_L; ctx.lineWidth = 1.4;
  ctx.beginPath(); for (const sd of [-1, 1]) { ctx.moveTo(sd * 6, -20); ctx.quadraticCurveTo(sd * 18, -26, sd * 32, -20); } ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-4, -28); ctx.lineTo(-3.5, 16); ctx.quadraticCurveTo(0, 19, 3.5, 16); ctx.lineTo(4, -28); ctx.closePath();
  paint(ctx, { fill: GOLD, ink: INK, lw: 2, rim: GOLD_L, rimA: 1, dark: GOLD_D, cx: 0, cy: -8, R: 18, band: 4, ang: -1.2 });
  glint(ctx, -16 + Math.sin(t * 0.8) * 10, -62, 9, '#fffbe0', 0.6 + 0.3 * Math.sin(t * 1.7));
  // dents with damage
  if (dmg > 0.2) crack(ctx, 24, -86, 2.2, 30, 401, dmg * 1.3, '#05060a', 1.6);
}

// ------------------------------------------------------------------ main

function draw(ctx, s) {
  const t = s.t, q = s.quality, A = actions(s), dmg = 1 - clamp(s.hp);
  const F = faceBlend(s, FACE, 5);
  const B = moodTable(s, BODY, 4);
  const atk = s.action === 'attack', at = A.t;
  const p1 = atk ? easeInOut(seg(at, 0, 0.4)) : 0, p2 = atk ? easeOut(seg(at, 0.4, 0.52)) : 0, p3 = atk ? smooth(seg(at, 0.75, 1)) : 0;
  const kneel = easeInOut(seg(A.defeat, 0, 0.55));
  let flip = false, twoHand = 0;
  if (atk) {
    toward(B, { ax: -30, ay: -520, aa: -Math.PI / 2 - 1.15, onPole: 0, lean: -0.06 }, p1);
    toward(B, { ax: 40, ay: -330, aa: 0.55, lean: 0.1 }, p2);
    toward(B, BODY[s.mood] || BODY.idle, p3);
    flip = p1 > 0.5 && p3 < 0.5;
    twoHand = clamp(Math.min(p1 * 2, 1) * (1 - p3));
  }
  toward(B, { ax: -100, ay: -540, aa: -Math.PI / 2 + 0.05, onPole: 0, lx: 170, ly: -520, lc: 1, la: -1.4 }, A.cheer);
  toward(B, { onPole: 0, lx: 200, ly: -330, lc: 0.85, lp: 1, la: 0.4 }, A.place);
  toward(B, { onPole: 0, lx: 70, ly: -480, lc: 0.4, la: -2.4, lean: -0.08 }, A.hit);
  toward(B, { ax: -112, ay: -250, aa: -Math.PI / 2 + 0.06, onPole: 0, lx: 70, ly: -170, lc: 0.5, la: 1.4, lean: 0.1 }, kneel);

  ctx.save();
  const ent = A.enter;
  const stride = ent > 0 ? Math.abs(Math.sin(A.t * Math.PI * 3)) * 12 * ent : 0;
  ctx.translate(-ent * 420, -stride);
  contactShadow(ctx, 0, 0, 170, 24, 0.5);

  // banner on its pole (planted behind his left side)
  const poleX = 132, poleTop = -640;
  banner(ctx, poleX, poleTop, t, dmg, q, A.defeat > 0.5 ? smooth(seg(A.defeat, 0.5, 1)) * 0.25 : 0);

  const lean = B.lean + Math.sin(t * 0.6) * 0.012;
  ctx.translate(A.shake * 9, 0);
  const sink = kneel * 105;
  const by = -s.breath * 2.5;
  const wind = Math.sin(t * 1.6) * 8 + Math.sin(t * 2.9) * 4 + ent * 30 + A.hit * 12;

  // -------- feather cloak (back)
  ctx.save();
  ctx.translate(0, sink); ctx.rotate(lean);
  const tear = 10 + dmg * 34;
  const cloakPath = () => {
    ctx.beginPath();
    ctx.moveTo(-96, -470 + by);
    ctx.bezierCurveTo(-140, -380, -160 + wind * 0.3, -200, -176 + wind, -14 - sink * 0.9);
    const n = 16;
    for (let i = 0; i <= n; i++) {
      const u = i / n, x = lerp(-176, 176, u) + wind * (1 - Math.abs(u - 0.5)) * 1.2;
      const y = -14 - sink * 0.9 + Math.sin(t * 2 + i) * 4 + (i % 2 ? 22 : 0) - (i % 4 === 1 ? RC[i] * tear : 0);
      ctx.lineTo(x, y);
    }
    ctx.bezierCurveTo(160 + wind * 0.3, -200, 140, -380, 96, -470 + by);
    ctx.closePath();
  };
  cloakPath();
  const cg = ctx.createLinearGradient(-176, 0, 176, 0);
  cg.addColorStop(0, '#05060a'); cg.addColorStop(0.35, FEATH); cg.addColorStop(0.7, '#20263a'); cg.addColorStop(1, '#05060a');
  paint(ctx, { fill: cg, ink: INK, lw: 3, rim: RIM, rimA: 0.35, cx: 0, cy: -250, R: 240, band: 18, ang: -0.6 });
  if (q > 0) {
    ctx.save(); cloakPath(); ctx.clip();
    // rows of overlapping feathers with an iridescent sheen
    const rows = q > 1 ? 10 : 6, cols = 12;
    for (let r = 0; r < rows; r++) {
      const yy = -440 + r * (440 / rows);
      for (let c = 0; c < cols; c++) {
        if (dmg > 0.5 && RF[r * 12 + c] < (dmg - 0.5) * 0.8) continue; // missing feathers
        const xx = -180 + c * 32 + (r % 2) * 16 + wind * (r / rows) + Math.sin(t * 2 + r + c) * 1.5;
        const sh = Math.sin(t * 1.3 + c * 0.7 + r * 0.9) * 0.5 + 0.5;
        ctx.beginPath(); ctx.moveTo(xx - 16, yy); ctx.quadraticCurveTo(xx - 18, yy + 40, xx, yy + 64); ctx.quadraticCurveTo(xx + 18, yy + 40, xx + 16, yy); ctx.closePath();
        const fgr = ctx.createLinearGradient(xx - 16, yy, xx + 16, yy + 60);
        fgr.addColorStop(0, mix('#0a0c12', FEATH_L, sh * 0.6)); fgr.addColorStop(1, '#07080c');
        ctx.fillStyle = fgr; ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.75)'; ctx.lineWidth = 1.4; ctx.stroke();
        ctx.strokeStyle = rgba(SHEEN, 0.15 + sh * 0.35); ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(xx, yy + 2); ctx.quadraticCurveTo(xx + 2, yy + 34, xx, yy + 60);
        ctx.moveTo(xx - 10, yy + 10); ctx.quadraticCurveTo(xx - 12, yy + 36, xx - 2, yy + 56); ctx.stroke();
      }
    }
    ctx.restore();
  }
  ctx.restore();

  // -------- legs (trousers, leg wraps, boots); kneel on one knee when defeated
  const hipY = -210 + sink + by * 0.2;
  const legs = [
    { sd: -1, kx: lerp(-44, -50, kneel), ky: lerp(-110, -10, kneel), fx: lerp(-48, -90, kneel), fy: lerp(-8, -8, kneel) },
    { sd: 1, kx: lerp(44, 70, kneel), ky: lerp(-110, -130, kneel), fx: lerp(48, 74, kneel), fy: -8 },
  ];
  for (const L of legs) {
    const hx = L.sd * 36;
    limb(ctx, hx, hipY, L.kx, L.ky, 48, 40);
    paint(ctx, { fill: WOOL, ink: INK, lw: 2.6, rim: RIM, rimA: 0.3, dark: '#000', darkA: 0.4, cx: L.kx, cy: (hipY + L.ky) / 2, R: 40, band: 10, ang: -0.8 });
    limb(ctx, L.kx, L.ky, L.fx, L.fy - 20, 38, 32);
    paint(ctx, { fill: '#5a4a3a', ink: INK, lw: 2.6, dark: '#1a120a', darkA: 0.6, cx: L.kx, cy: (L.ky + L.fy) / 2, R: 40, band: 9, ang: -0.8 });
    // winingas: criss-cross wraps
    ctx.save(); limb(ctx, L.kx, L.ky, L.fx, L.fy - 20, 38, 32); ctx.clip();
    ctx.strokeStyle = 'rgba(25,15,8,0.7)'; ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (let k = 0; k < 8; k++) { const u = k / 8; const x = lerp(L.kx, L.fx, u), y = lerp(L.ky, L.fy - 20, u); ctx.moveTo(x - 24, y - 6); ctx.lineTo(x + 24, y + 8); }
    ctx.stroke();
    ctx.restore();
    // boot
    ctx.beginPath(); ctx.moveTo(L.fx - 20, L.fy - 28); ctx.lineTo(L.fx + 18, L.fy - 28); ctx.quadraticCurveTo(L.fx + 22, L.fy - 8, L.fx + L.sd * 34, L.fy - 4); ctx.quadraticCurveTo(L.fx + L.sd * 38, L.fy + 8, L.fx + L.sd * 20, L.fy + 8); ctx.lineTo(L.fx - L.sd * 24, L.fy + 8); ctx.quadraticCurveTo(L.fx - L.sd * 26, L.fy - 10, L.fx - 20, L.fy - 28); ctx.closePath();
    paint(ctx, { fill: LEATHER, ink: INK, lw: 2.6, rim: '#d0b090', rimA: 0.4, cx: L.fx, cy: L.fy - 10, R: 30, band: 6, ang: -0.8 });
  }

  // -------- torso (black mail hauberk, gold trim)
  ctx.save();
  ctx.translate(0, sink); ctx.rotate(lean - p1 * 0.03 + p2 * 0.06);
  const hem = [];
  for (let i = 0; i <= 10; i++) { const u = i / 10; hem.push([lerp(-74, 74, u), -170 + Math.sin(u * Math.PI) * 10 + (i === 5 ? -24 : 0) + Math.sin(t * 2 + i) * 1.5]); }
  const torsoPath = () => {
    ctx.beginPath();
    ctx.moveTo(-98, -466 + by); ctx.quadraticCurveTo(-104, -420, -86, -360); ctx.quadraticCurveTo(-64, -300, -62, -250); ctx.quadraticCurveTo(-72, -210, -74, -170);
    for (const p of hem) ctx.lineTo(p[0], p[1]);
    ctx.quadraticCurveTo(72, -210, 62, -250); ctx.quadraticCurveTo(64, -300, 86, -360); ctx.quadraticCurveTo(104, -420, 98, -466 + by);
    ctx.quadraticCurveTo(0, -490 + by, -98, -466 + by); ctx.closePath();
  };
  torsoPath();
  const tg = ctx.createLinearGradient(-100, 0, 100, 0);
  tg.addColorStop(0, MAIL_D); tg.addColorStop(0.4, MAIL); tg.addColorStop(0.65, '#3c4454'); tg.addColorStop(1, MAIL_D);
  paint(ctx, { fill: tg, ink: INK, lw: 3.2, rim: RIM, rimA: 0.5, dark: '#000000', darkA: 0.5, cx: 0, cy: -320, R: 170, band: 16, ang: -0.7 });
  ctx.save(); torsoPath(); ctx.clip();
  mailRings(ctx, -110, -490, 220, 330, q > 1 ? 4.6 : 6.5, 'rgba(0,0,0,0.85)', q > 0 ? 'rgba(130,150,190,0.5)' : null, t * 0.1);
  // pectoral volume + specular sheen
  const pg = ctx.createRadialGradient(-30, -400, 4, -10, -380, 110);
  pg.addColorStop(0, 'rgba(170,190,230,0.3)'); pg.addColorStop(1, 'rgba(170,190,230,0)');
  ctx.fillStyle = pg; ctx.fillRect(-120, -500, 240, 260);
  // broken rings with damage
  if (dmg > 0.2) { crack(ctx, -40, -420, 1.1, 70, 77, dmg * 1.2, '#000', 3); crack(ctx, 30, -300, 2.0, 60, 78, dmg * 1.2 - 0.3, '#000', 3); }
  ctx.restore();
  weaveBand(ctx, hem.map((p) => [p[0], p[1] - 4]), 10, GOLD_D, GOLD_L, INK, 0);
  // belt with gold buckle, strap end, a seax in its sheath
  ctx.beginPath(); ctx.moveTo(-66, -262); ctx.quadraticCurveTo(0, -250, 66, -262); ctx.lineTo(66, -244); ctx.quadraticCurveTo(0, -232, -66, -244); ctx.closePath();
  paint(ctx, { fill: '#1e1612', ink: INK, lw: 2.4 });
  for (let x = -56; x <= 56; x += 14) { ctx.beginPath(); ctx.rect(x - 3, -258 + (x * x) * 0.001, 6, 10); paint(ctx, { fill: GOLD, ink: INK, lw: 1 }); }
  ctx.save(); ctx.translate(30, -236); ctx.rotate(-0.12);
  ctx.beginPath(); ctx.moveTo(-70, -6); ctx.lineTo(30, -6); ctx.quadraticCurveTo(50, -2, 60, 6); ctx.lineTo(-70, 8); ctx.closePath();
  paint(ctx, { fill: '#3a2618', ink: INK, lw: 2.2, rim: '#b08a6a', rimA: 0.4, cx: -10, cy: 0, R: 60, band: 4, ang: -1.5 });
  ctx.strokeStyle = GOLD; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-60, 1); ctx.lineTo(40, 1); ctx.stroke();
  ctx.beginPath(); ctx.rect(-100, -5, 32, 11); paint(ctx, { fill: '#3a2a1e', ink: INK, lw: 2 });
  ctx.beginPath(); ctx.ellipse(-104, 0, 6, 8, 0, 0, TAU); paint(ctx, { fill: GOLD, ink: INK, lw: 1.6 });
  ctx.restore();
  ctx.beginPath(); ctx.rect(-14, -266, 28, 26); paint(ctx, { fill: GOLD, ink: INK, lw: 2.2, rim: GOLD_L, rimA: 1, dark: GOLD_D, darkA: 0.8, cx: 0, cy: -253, R: 18, band: 5, ang: -0.8 });
  ctx.strokeStyle = GOLD_D; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(-8, -260); ctx.bezierCurveTo(-2, -250, 2, -258, 8, -246); ctx.stroke();
  const se = Math.sin(t * 1.5) * 0.08 + A.hit * 0.4;
  ctx.save(); ctx.translate(-22, -240); ctx.rotate(se);
  ctx.beginPath(); ctx.rect(-4, 0, 8, 40); paint(ctx, { fill: '#1e1612', ink: INK, lw: 1.8 });
  ctx.beginPath(); ctx.moveTo(-5, 34); ctx.lineTo(5, 34); ctx.lineTo(4, 52); ctx.quadraticCurveTo(0, 58, -4, 52); ctx.closePath();
  paint(ctx, { fill: GOLD, ink: INK, lw: 1.6, rim: GOLD_L, rimA: 1, cx: 0, cy: 44, R: 10, band: 3 });
  ctx.restore();

  // -------- feather mantle around the shoulders
  const mantle = () => {
    ctx.beginPath(); ctx.moveTo(-116, -440 + by);
    for (let i = 0; i <= 12; i++) {
      const u = i / 12, x = lerp(-116, 116, u), y = -404 + by + Math.sin(u * Math.PI) * 26 + (i % 2 ? 14 : 0) + Math.sin(t * 2.2 + i) * 2;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(116, -440 + by); ctx.quadraticCurveTo(90, -500 + by, 0, -494 + by); ctx.quadraticCurveTo(-90, -500 + by, -116, -440 + by); ctx.closePath();
  };
  mantle();
  paint(ctx, { fill: FEATH, ink: INK, lw: 2.8, rim: SHEEN, rimA: 0.6, dark: '#000', darkA: 0.4, cx: 0, cy: -450, R: 120, band: 12, ang: -0.8 });
  ctx.save(); mantle(); ctx.clip();
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 12; c++) {
      const xx = -112 + c * 20 + (r % 2) * 10, yy = -488 + by + r * 22 + Math.sin(c / 11 * Math.PI) * 10 * r;
      const sh = Math.sin(t * 1.4 + c * 0.8 + r * 2) * 0.5 + 0.5;
      ctx.beginPath(); ctx.moveTo(xx, yy); ctx.quadraticCurveTo(xx + 10, yy + 16, xx + 2, yy + 34); ctx.quadraticCurveTo(xx - 8, yy + 16, xx, yy);
      ctx.fillStyle = mix('#10131c', FEATH_L, sh * 0.55); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,0.65)'; ctx.lineWidth = 1; ctx.stroke();
      ctx.strokeStyle = rgba(SHEEN, 0.2 + sh * 0.35); ctx.beginPath(); ctx.moveTo(xx, yy + 3); ctx.lineTo(xx + 2, yy + 30); ctx.stroke();
    }
  }
  ctx.restore();
  // gold ring-pin brooch on the mantle
  ctx.beginPath(); ctx.arc(-52, -440 + by, 13, 0, TAU); ctx.lineWidth = 6; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 4; ctx.strokeStyle = GOLD; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-60, -462 + by); ctx.lineTo(-40, -400 + by); ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 3; ctx.strokeStyle = GOLD; ctx.stroke();
  glint(ctx, -58, -448 + by, 6, '#fff8d0', 0.7 + 0.3 * Math.sin(t * 2));

  // -------- axe arm (viewer's left)
  const ang = B.aa, dirx = Math.cos(ang), diry = Math.sin(ang);
  const shine = A.windup + moodAmt2(s, 'angry') * 0.4;
  if (atk && p2 > 0 && p3 < 1) {
    ctx.save(); ctx.lineCap = 'round';
    const a1 = lerp(-Math.PI / 2 - 1.15, 0.55, p2), a0 = Math.max(-Math.PI / 2 - 1.15, a1 - 1.4);
    for (let k = 0; k < 4; k++) {
      ctx.beginPath(); ctx.arc(-10, -420, 300 - k * 30, a0 + k * 0.12, a1);
      ctx.lineWidth = 12 - k * 2.5; ctx.strokeStyle = rgba(k ? RIM : '#ffffff', (0.45 - k * 0.09) * (1 - p3)); ctx.stroke();
    }
    ctx.restore();
  }
  const armR = (sx, sy, hx, hy, side, sleeve = true) => {
    const [ex, ey] = elbowOut(sx, sy, hx, hy, 92, 90, side, 0.5);
    limb(ctx, sx, sy, ex, ey, 42, 34, side * 3);
    paint(ctx, { fill: MAIL, ink: INK, lw: 2.6, rim: RIM, rimA: 0.5, dark: '#000', darkA: 0.5, cx: (sx + ex) / 2, cy: (sy + ey) / 2, R: 40, band: 10, ang: -0.8 });
    if (q > 0) { ctx.save(); limb(ctx, sx, sy, ex, ey, 42, 34, side * 3); ctx.clip(); mailRings(ctx, Math.min(sx, ex) - 30, Math.min(sy, ey) - 30, Math.abs(ex - sx) + 60, Math.abs(ey - sy) + 60, 4.2, 'rgba(0,0,0,0.8)', 'rgba(130,150,190,0.4)'); ctx.restore(); }
    // gold sleeve trim at the elbow
    const ua = Math.atan2(ey - sy, ex - sx);
    weaveBand(ctx, [[ex - Math.sin(ua) * 18, ey + Math.cos(ua) * 18], [ex + Math.sin(ua) * 18, ey - Math.cos(ua) * 18]], 8, GOLD_D, GOLD_L, INK);
    // forearm: leather bracer + silver arm rings
    limb(ctx, ex, ey, hx, hy, 32, 24);
    paint(ctx, { fill: '#3a2a20', ink: INK, lw: 2.4, rim: '#c8a888', rimA: 0.4, dark: '#0a0604', darkA: 0.6, cx: (ex + hx) / 2, cy: (ey + hy) / 2, R: 40, band: 8, ang: -0.8 });
    const fa = Math.atan2(hy - ey, hx - ex);
    for (const u of [0.55, 0.68]) {
      const rx = lerp(ex, hx, u), ry = lerp(ey, hy, u);
      ctx.save(); ctx.translate(rx, ry); ctx.rotate(fa);
      ctx.beginPath(); ctx.ellipse(0, 0, 4, 15, 0, 0, TAU);
      paint(ctx, { fill: SILVER, ink: INK, lw: 1.8, rim: '#ffffff', rimA: 1, dark: '#6a707c', darkA: 0.8, cx: 0, cy: 0, R: 14, band: 4, ang: -Math.PI / 2 });
      ctx.restore();
    }
    void sleeve;
    return fa;
  };
  // the axe: behind the hand
  axe(ctx, B.ax, B.ay, ang, t, flip, clamp(shine), q, dmg);
  armR(-96, -452 + by, B.ax, B.ay, -1);
  glove(ctx, B.ax, B.ay, ang + Math.PI / 2, 1, 0, 1.35);

  // -------- head
  const nod = kneel * 0.3 - A.cheer * 0.1 + p2 * 0.06 - A.hit * 0.08;
  ctx.save();
  ctx.translate(0, -486 + by);
  ctx.rotate(F.tilt + s.look.x * 0.05 + Math.sin(t * 0.5) * 0.015);
  ctx.translate(s.look.x * 3, -50 + nod * 40 + s.look.y * 3);
  ctx.scale(1.3, 1.3);
  head(ctx, s, F, A, dmg, q);
  ctx.restore();

  // -------- free arm (viewer's right): on the banner pole, or gesturing / helping on the axe
  let lx = B.lx, ly = B.ly, la = B.la, lc = B.lc, lp = B.lp;
  if (B.onPole > 0.01) { lx = lerp(lx, poleX - 4, B.onPole); ly = lerp(ly, -340 + Math.sin(t * 0.6) * 3, B.onPole); la = lerp(la, -Math.PI, B.onPole); lc = lerp(lc, 1, B.onPole); }
  if (twoHand > 0) {
    const gx = B.ax - dirx * 70, gy = B.ay - diry * 70;
    lx = lerp(lx, gx, twoHand); ly = lerp(ly, gy, twoHand); la = lerp(la, ang + Math.PI / 2, twoHand); lc = lerp(lc, 1, twoHand); lp = lerp(lp, 0, twoHand);
  }
  if (s.mood === 'taunt') la += Math.sin(t * 5) * 0.15;
  armR(96, -452 + by, lx, ly, 1);
  glove(ctx, lx, ly, la, lc, lp, 1.35);

  // -------- ravens on the shoulders
  const cawCycle = (ph) => clamp((Math.sin(t * 0.9 + ph) - 0.86) * 8);
  const excite = A.cheer + A.windup * 0.5 + A.hit + (s.mood === 'win' ? 1 : 0) + (s.mood === 'taunt' ? 0.5 : 0);
  const flyOff = A.attack;
  for (const side of [-1, 1]) {
    const ph = side > 0 ? 0 : 2.4;
    const caw = clamp(cawCycle(ph) + excite * Math.abs(Math.sin(t * 6 + ph)));
    const flap = clamp(Math.max(clamp((Math.sin(t * 0.37 + ph * 1.3) - 0.92) * 14), excite * 0.8, flyOff));
    const lift = A.hit * 40 + flyOff * (70 + side * 10) + A.cheer * 16 * Math.abs(Math.sin(t * 5 + ph)) + flap * 6;
    const rx = side * 92 + flyOff * side * 70, ry = -500 + by - (side > 0 ? 4 : 0);
    raven(ctx, rx, ry, side, t + ph, { caw, flap, lift, look: Math.sin(t * 0.7 + ph) * (1 - kneel), droop: kneel }, q);
  }
  ctx.restore(); // body transform
  ctx.restore();

  // -------- fx
  // falling feathers (torn cloak)
  const nf = Math.floor(dmg * 10) + (s.action === 'hit' ? 6 : 0);
  if (nf > 0) particles(ctx, RP, { n: nf, x: 0, y: -520, w: 320, h: 520, speed: -0.18, size: 6, color: '#202638', alpha: 0.95, sway: 40, t, shape: 'shard' });
  // storm sparks off the axe edge on the blow
  if (atk && A.release > 0) {
    const k = easeOut(seg(A.release, 0, 0.6)), a = 1 - smooth(seg(A.release, 0.2, 1));
    const hx = 40 + Math.cos(0.55) * 220, hy = -330 + Math.sin(0.55) * 220;
    glow(ctx, hx, hy, 50 + k * 90, '#cfe0ff', 0.6 * a);
    ctx.strokeStyle = rgba('#ffffff', a); ctx.lineWidth = 2; ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < 12; i++) { const an = -0.6 + i * 0.25, d0 = 20 + k * 60, d1 = d0 + 20 + k * 40; ctx.moveTo(hx + Math.cos(an) * d0, hy + Math.sin(an) * d0); ctx.lineTo(hx + Math.cos(an) * d1, hy + Math.sin(an) * d1); }
    ctx.stroke();
  }
  // a lightning flicker of rim light when he cheers (storm answers him)
  if (A.cheer > 0.3 && Math.sin(t * 23) > 0.6) glow(ctx, 0, -560, 240, '#dfe8ff', 0.18 * A.cheer);
  void bump; void shade;
}
function moodAmt2(s, m) { const k = smooth(s.moodT * 5); return (s.mood === m ? k : 0) + (s.prevMood === m && s.mood !== m ? 1 - k : 0); }

export default {
  id: 'hrafn',
  name: { en: 'Jarl Hrafn the Sea-King', sv: 'Jarl Hrafn sjökungen' },
  title: { en: 'Master of the Raven Banner', sv: 'Herre över korpbaneret' },
  bio: {
    en: 'Hrafn rules the storm-whipped sea lanes from the deck of his black longship, and his two ravens whisper every secret of the board into his ears. No crew has ever taken his banner.',
    sv: 'Hrafn härskar över de stormpiskade farlederna från däcket på sitt svarta långskepp, och hans två korpar viskar brädets alla hemligheter i hans öron. Ingen besättning har någonsin tagit hans baner.',
  },
  lines: {
    greet: {
      en: ['The ravens told me you would come. They are never wrong.', 'Kneel or play. Most choose to kneel.', 'Welcome aboard. Mind the storm. It answers to me.', 'Huginn sees your thoughts. Muninn remembers your mistakes.', 'Twenty-nine victories behind you? Cute.'],
      sv: ['Korparna sa att du skulle komma. De har aldrig fel.', 'Knäfall eller spela. De flesta väljer att knäfalla.', 'Välkommen ombord. Akta dig för stormen. Den lyder mig.', 'Hugin ser dina tankar. Munin minns dina misstag.', 'Tjugonio segrar i bagaget? Gulligt.'],
    },
    taunt: {
      en: ['The ravens feast... on your strategy.', 'Another one for the sea.', 'Predictable. Huginn yawned.', 'My axe barely had to move.', 'Caw! Even the birds are laughing.'],
      sv: ['Korparna kalasar ... på din strategi.', 'Ännu en till havet.', 'Förutsägbart. Hugin gäspade.', 'Min yxa behövde knappt röra sig.', 'Kraa! Till och med fåglarna skrattar.'],
    },
    worried: {
      en: ['What? The ravens did not see that coming.', 'A bold move. Bold moves sink ships.', 'Muninn, remember this one. Carefully.', 'Hmph. The wind is turning.', 'You fight like a jarl. Do not let it go to your head.'],
      sv: ['Vad? Det såg inte korparna komma.', 'Ett djärvt drag. Djärva drag sänker skepp.', 'Munin, kom ihåg den här. Noga.', 'Hmpf. Vinden vänder.', 'Du slåss som en jarl. Låt det inte stiga dig åt huvudet.'],
    },
    lose: {
      en: ['My banner falls... but the ravens will remember you.', 'The Sea-King bows. Take my ship. You have earned it.', 'Huginn, Muninn... fly home. It is over.', 'Well fought. Even a storm must end.', 'Beaten on my own deck. The skalds will love this.'],
      sv: ['Mitt baner faller ... men korparna kommer att minnas dig.', 'Sjökungen bugar. Ta mitt skepp. Du har förtjänat det.', 'Hugin, Munin ... flyg hem. Det är över.', 'Väl kämpat. Även en storm måste ta slut.', 'Slagen på mitt eget däck. Det kommer skalderna att älska.'],
    },
    win: {
      en: ['The raven banner flies high once more!', 'Kneel. Then try again. I enjoy this.', 'The sea takes everything in the end.', 'Thirty levels for this? The ravens are disappointed.', 'Sing of this, skalds! Hrafn stands unbroken!'],
      sv: ['Korpbaneret vajar högt igen!', 'Knäfall. Försök sedan igen. Jag njuter av det här.', 'Havet tar allt till slut.', 'Trettio nivåer för det här? Korparna är besvikna.', 'Sjung om detta, skalder! Hrafn står obruten!'],
    },
  },
  color: '#d4a640',
  boss: true,
  height: 640,
  width: 440,
  head: { x: 0, y: -545, r: 70 },
  draw,
};
