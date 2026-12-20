// Megaboss, level 40: the giant wolf Fenrir at Ragnarök. An enormous sitting
// black-grey wolf with smouldering, ember-lit fur full of star specks,
// burning orange eyes, sparks dripping from his jaws, and the broken silken
// chain Gleipnir around his neck and paws. Terrifying silhouette, but
// stylised and family friendly. When defeated, Gleipnir binds him again and
// he lies down.
import { TAU, clamp, lerp, smooth, easeOut, easeInOut, bump, mix, shade, rgba, blob, curve, limb, contactShadow, glow } from '../kit.js';
import { randTable, seg, actions, faceBlend, paint, particles, mist, glint, moodTable, toward, glowEye, crack } from './_kitBoss.js';

const INK = '#07060a';
const FUR = '#2b2a33', FUR_D = '#111016', FUR_L = '#5d5c6c', FUR_P = '#8c8a9a';
const EMBER = '#ff6a1a', EMBER_L = '#ffc25a', EMBER_D = '#b8300a';
const EYE = '#ff8a1c';
const RIB = '#f2e6ff', RIB_G = '#c9a8ff', RIB_D = '#8a6ad8';
const STAR = '#dfe8ff';
const RS = randTable(4001, 240), RE = randTable(4002, 160), RK = randTable(4003, 120), RM = randTable(4004, 60), RD = randTable(4005, 80);

const FACE = {
  idle: { ears: 0.85, eye: 0.7, browT: 0.25, snarl: 0.15, jaw: 0.18, tongue: 0.6, tilt: 0, up: 0, grin: 0.1 },
  think: { ears: 0.6, eye: 0.42, browT: -0.1, snarl: 0, jaw: 0, tongue: 0, tilt: 0.16, up: 0, grin: 0 },
  happy: { ears: 0.95, eye: 0.45, browT: -0.15, snarl: 0, jaw: 0.55, tongue: 1, tilt: -0.06, up: 0.1, grin: 0.6 },
  sad: { ears: 0.05, eye: 0.5, browT: -0.55, snarl: 0, jaw: 0, tongue: 0, tilt: 0.12, up: -0.3, grin: 0 },
  angry: { ears: 0.2, eye: 0.85, browT: 0.75, snarl: 1, jaw: 0.42, tongue: 0, tilt: 0, up: -0.1, grin: 0 },
  taunt: { ears: 1, eye: 0.55, browT: 0.35, snarl: 0.55, jaw: 0.12, tongue: 0, tilt: -0.1, up: 0.05, grin: 1 },
  surprised: { ears: 1.1, eye: 1.1, browT: -0.25, snarl: 0, jaw: 0.45, tongue: 0, tilt: 0.04, up: 0.1, grin: 0 },
  win: { ears: 0.9, eye: 0.25, browT: 0, snarl: 0.1, jaw: 0.85, tongue: 0.2, tilt: -0.05, up: 1, grin: 0.3 },
  lose: { ears: 0, eye: 0.35, browT: -0.6, snarl: 0, jaw: 0.08, tongue: 0, tilt: -0.1, up: -0.6, grin: 0 },
};
const BODY = {
  idle: { crouch: 0, paw: 0 },
  think: { crouch: 0.05, paw: 0 },
  happy: { crouch: -0.05, paw: 0 },
  sad: { crouch: 0.25, paw: 0 },
  angry: { crouch: 0.2, paw: 0 },
  taunt: { crouch: 0.05, paw: 0 },
  surprised: { crouch: -0.1, paw: 0 },
  win: { crouch: -0.1, paw: 0 },
  lose: { crouch: 0.3, paw: 0 },
};

/** Build a furry closed path through pts: tufts pointing outward (orientation sign dir). */
function furPath(ctx, pts, spike, dir, t, seed = 0, closed = true) {
  const n = pts.length;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % n];
    const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1;
    const nx = (dy / L) * dir, ny = (-dx / L) * dir;
    const k = Math.max(1, Math.round(L / (spike * 2.1)));
    for (let j = 0; j < k; j++) {
      const f0 = j / k, f1 = (j + 1) / k, fm = (f0 + f1) / 2 + 0.12;
      const r = RS[(seed + i * 7 + j) % RS.length];
      const sp = spike * (0.6 + r * 0.8) * (1 + Math.sin(t * 2.2 + i + j) * 0.08);
      const mx = ax + dx * fm + nx * sp, my = ay + dy * fm + ny * sp;
      ctx.quadraticCurveTo(ax + dx * (f0 + 0.05) + nx * sp * 0.2, ay + dy * (f0 + 0.05) + ny * sp * 0.2, mx, my);
      ctx.quadraticCurveTo(ax + dx * (f1 - 0.15) + nx * sp * 0.1, ay + dy * (f1 - 0.15) + ny * sp * 0.1, ax + dx * f1, ay + dy * f1);
    }
  }
  if (closed) ctx.closePath();
}

/** Ember veins, fur strokes and cosmic star specks inside the current clip. */
function furInterior(ctx, x, y, w, h, t, E, q, seed, dirAng = Math.PI / 2) {
  if (q === 0) return;
  const n = q > 1 ? 26 : 12;
  // dark fur strokes
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 2.2;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const r1 = RE[(seed + i * 3) % 160], r2 = RE[(seed + i * 3 + 1) % 160], r3 = RE[(seed + i * 3 + 2) % 160];
    const px = x + r1 * w, py = y + r2 * h, l = 18 + r3 * 26, a = dirAng + (r3 - 0.5) * 0.6;
    ctx.moveTo(px, py); ctx.quadraticCurveTo(px + Math.cos(a) * l * 0.5 + 4, py + Math.sin(a) * l * 0.5, px + Math.cos(a) * l, py + Math.sin(a) * l);
  }
  ctx.stroke();
  // light fur strokes
  ctx.strokeStyle = rgba(FUR_L, 0.5); ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const r1 = RE[(seed + i * 5 + 40) % 160], r2 = RE[(seed + i * 5 + 41) % 160], r3 = RE[(seed + i * 5 + 42) % 160];
    const px = x + r1 * w, py = y + r2 * h, l = 14 + r3 * 20, a = dirAng + (r3 - 0.5) * 0.5;
    ctx.moveTo(px, py); ctx.quadraticCurveTo(px + Math.cos(a) * l * 0.5 - 3, py + Math.sin(a) * l * 0.5, px + Math.cos(a) * l, py + Math.sin(a) * l);
  }
  ctx.stroke();
  // ember veins: glowing strands that pulse
  const ve = q > 1 ? 9 : 5;
  for (let i = 0; i < ve; i++) {
    const r1 = RE[(seed + i * 4 + 90) % 160], r2 = RE[(seed + i * 4 + 91) % 160], r3 = RE[(seed + i * 4 + 92) % 160];
    const px = x + r1 * w, py = y + r2 * h, l = 22 + r3 * 34, a = dirAng + (r3 - 0.5) * 0.8;
    const pulse = 0.5 + 0.5 * Math.sin(t * (1.5 + r3) + i * 1.7);
    const al = E * (0.25 + 0.55 * pulse);
    ctx.strokeStyle = rgba(EMBER, al * 0.35); ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(px, py); ctx.quadraticCurveTo(px + Math.cos(a) * l * 0.5 + 6, py + Math.sin(a) * l * 0.5, px + Math.cos(a) * l, py + Math.sin(a) * l); ctx.stroke();
    ctx.strokeStyle = rgba(EMBER_L, al); ctx.lineWidth = 1.8; ctx.stroke();
  }
  // star specks (twinkling)
  const ns = q > 1 ? 22 : 10;
  for (let i = 0; i < ns; i++) {
    const r1 = RS[(seed + i * 3 + 7) % 240], r2 = RS[(seed + i * 3 + 8) % 240], r3 = RS[(seed + i * 3 + 9) % 240];
    const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * (0.8 + r3 * 2) + i));
    const px = x + r1 * w, py = y + r2 * h;
    ctx.fillStyle = rgba(STAR, tw * 0.9);
    ctx.beginPath(); ctx.arc(px, py, 0.8 + r3 * 1.6, 0, TAU); ctx.fill();
    if (r3 > 0.8) glint(ctx, px, py, 5 * tw, STAR, tw * 0.8);
  }
}

/** A silken ribbon (Gleipnir) along a polyline with a soft glow; width w; twist gives shading. */
function ribbon(ctx, pts, w, t, alpha = 1, glowA = 1) {
  if (pts.length < 2 || alpha <= 0.01) return;
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  curve(ctx, pts, 0.5);
  ctx.strokeStyle = rgba(RIB_G, 0.22 * glowA * alpha); ctx.lineWidth = w * 3.2; ctx.stroke();
  ctx.strokeStyle = rgba(INK, 0.9 * alpha); ctx.lineWidth = w + 3; ctx.stroke();
  ctx.strokeStyle = rgba(RIB_D, alpha); ctx.lineWidth = w; ctx.stroke();
  ctx.strokeStyle = rgba(RIB, alpha); ctx.lineWidth = w * 0.55; ctx.stroke();
  // woven shimmer: moving dashes
  ctx.setLineDash([6, 10]); ctx.lineDashOffset = -t * 30;
  ctx.strokeStyle = rgba('#ffffff', 0.85 * alpha); ctx.lineWidth = w * 0.22; ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}
/** A broken open chain link made of ribbon. */
function brokenLink(ctx, x, y, ang, sz, t, alpha = 1) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
  const pts = [];
  for (let i = 0; i <= 10; i++) { const a = 0.5 + i / 10 * (TAU - 1.0); pts.push([Math.cos(a) * sz, Math.sin(a) * sz * 0.55]); }
  ribbon(ctx, pts, sz * 0.32, t, alpha, 0.8);
  ctx.restore();
}

function eyeShape(ctx, x, y, side, F, s, E, q) {
  const open = clamp(F.eye * (1 - s.blink * 0.95), 0.04, 1.2);
  const rx = 21, ry = 10 * open + 1;
  const rot = side * (0.28 + F.browT * 0.18);
  // dark socket fur
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  ctx.beginPath(); ctx.ellipse(0, 0, rx + 8, ry + 9, 0, 0, TAU); ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.fill();
  ctx.restore();
  glowEye(ctx, x + s.look.x * 3, y + s.look.y * 2, rx, ry, rot, EYE, EMBER, clamp(E * 1.1, 0, 1.3), q > 0 ? 48 + E * 20 : 0.1);
  // slit pupil
  if (ry > 3) {
    ctx.save(); ctx.translate(x + s.look.x * 6, y + s.look.y * 3); ctx.rotate(rot);
    ctx.beginPath(); ctx.ellipse(0, 0, 3.4, ry * 0.85, 0, 0, TAU); ctx.fillStyle = 'rgba(40,6,0,0.9)'; ctx.fill();
    ctx.restore();
  }
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, TAU); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
  ctx.restore();
}

function head(ctx, s, F, A, E, dmg, q, wave) {
  const t = s.t;
  const jaw = clamp(F.jaw + s.talk * 0.35 + (F.tongue > 0.5 ? Math.sin(t * 7) * 0.05 : 0), 0, 1.1);
  const jd = jaw * 62;
  // ears (behind the ruff)
  for (const sd of [-1, 1]) {
    const up = F.ears, tw = Math.max(0, Math.sin(t * 0.9 + sd * 1.3) - 0.94) * 4 * (sd > 0 ? 1 : 0.6);
    ctx.save(); ctx.translate(sd * 62, -66); ctx.rotate(sd * (lerp(1.05, 0.12, clamp(up)) + tw * 0.3 - A.hit * 0.5));
    ctx.beginPath(); ctx.moveTo(-34, 14); ctx.quadraticCurveTo(-26, -60, sd * 6, -112 * (0.8 + up * 0.2)); ctx.quadraticCurveTo(30, -50, 36, 14); ctx.closePath();
    paint(ctx, { fill: FUR, ink: INK, lw: 3.4, rim: EMBER, rimA: 0.5 * E, dark: '#000', darkA: 0.4, cx: 0, cy: -40, R: 60, band: 10, ang: Math.PI / 2 });
    ctx.beginPath(); ctx.moveTo(-18, 8); ctx.quadraticCurveTo(-14, -44, sd * 4, -84 * (0.8 + up * 0.2)); ctx.quadraticCurveTo(18, -38, 20, 8); ctx.closePath();
    const ig = ctx.createLinearGradient(0, 8, 0, -80);
    ig.addColorStop(0, rgba(EMBER_D, 0.9 * E + 0.1)); ig.addColorStop(1, rgba(EMBER, 0.6 * E));
    ctx.fillStyle = ig; ctx.fill();
    if (q > 0) { ctx.strokeStyle = rgba(FUR_P, 0.8); ctx.lineWidth = 1.5; ctx.beginPath(); for (let i = 0; i < 5; i++) { ctx.moveTo(-14 + i * 7, 10); ctx.lineTo(-10 + i * 5, -18 - i * 3); } ctx.stroke(); }
    ctx.restore();
  }
  // cheek ruff (big furry halo around the face)
  const ruff = [[0, -84], [56, -80], [104, -48], [138, 0], [134, 52], [104, 100], [60, 132], [0, 150], [-60, 132], [-104, 100], [-134, 52], [-138, 0], [-104, -48], [-56, -80]];
  furPath(ctx, ruff, 22, -1, wave, 3);
  const rg = ctx.createRadialGradient(0, 10, 20, 0, 20, 160);
  rg.addColorStop(0, FUR_L); rg.addColorStop(0.55, FUR); rg.addColorStop(1, FUR_D);
  paint(ctx, { fill: rg, ink: INK, lw: 3.6, rim: EMBER, rimA: 0.55 * E, dark: '#000', darkA: 0.35, cx: 0, cy: 30, R: 150, band: 18, ang: Math.PI / 2 + 0.3 });
  ctx.save(); furPath(ctx, ruff, 22, -1, wave, 3); ctx.clip();
  furInterior(ctx, -140, -80, 280, 230, t, E, q, 11, Math.PI / 2);
  ctx.restore();
  // face mask (forehead + muzzle column)
  const face = () => {
    ctx.beginPath();
    ctx.moveTo(-70, -60); ctx.quadraticCurveTo(0, -78, 70, -60);
    ctx.quadraticCurveTo(92, -10, 74, 26); ctx.quadraticCurveTo(52, 40, 46, 70);
    ctx.lineTo(42, 100); ctx.quadraticCurveTo(0, 112, -42, 100); ctx.lineTo(-46, 70);
    ctx.quadraticCurveTo(-52, 40, -74, 26); ctx.quadraticCurveTo(-92, -10, -70, -60); ctx.closePath();
  };
  face();
  const fg = ctx.createRadialGradient(0, 40, 10, 0, 10, 110);
  fg.addColorStop(0, '#6e6c7c'); fg.addColorStop(0.55, '#4a4956'); fg.addColorStop(1, rgba(FUR, 0.0));
  ctx.fillStyle = fg; ctx.fill();
  ctx.save(); face(); ctx.clip();
  // pale markings above the eyes and on the muzzle
  for (const sd of [-1, 1]) {
    ctx.beginPath(); ctx.ellipse(sd * 40, -34, 16, 8, sd * 0.4, 0, TAU); ctx.fillStyle = rgba(FUR_P, 0.6); ctx.fill();
  }
  const mg = ctx.createRadialGradient(0, 80, 4, 0, 70, 60);
  mg.addColorStop(0, rgba('#b4b2c0', 0.8)); mg.addColorStop(1, rgba('#b4b2c0', 0));
  ctx.fillStyle = mg; ctx.fillRect(-60, 20, 120, 100);
  // forehead stripe, fur strokes
  ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 2;
  ctx.beginPath(); for (let i = 0; i < 9; i++) { const x = -32 + i * 8; ctx.moveTo(x, -70); ctx.quadraticCurveTo(x * 0.6, -40, x * 0.25, -14); } ctx.stroke();
  // snarl wrinkles on the muzzle
  if (F.snarl > 0.05) {
    ctx.strokeStyle = rgba(INK, F.snarl * 0.9); ctx.lineWidth = 2.6;
    ctx.beginPath();
    for (let i = 0; i < 3; i++) { const y = 20 + i * 11; ctx.moveTo(-24 + i * 2, y); ctx.quadraticCurveTo(0, y - 8 - F.snarl * 4, 24 - i * 2, y); }
    ctx.stroke();
  }
  if (dmg > 0.3) crack(ctx, 50, -60, 2.0, 46, 811, (dmg - 0.3) * 1.6, rgba(EMBER_L, 0.9), 1.8, EMBER);
  ctx.restore();
  // brows: dark tufts
  for (const sd of [-1, 1]) {
    ctx.save(); ctx.translate(sd * 42, -26); ctx.rotate(sd * F.browT * 0.45 - sd * 0.2);
    ctx.beginPath(); ctx.moveTo(-sd * 26, 4); ctx.quadraticCurveTo(0, -12, sd * 26, -2); ctx.lineTo(sd * 30, -10); ctx.quadraticCurveTo(0, -20, -sd * 26, -4); ctx.closePath();
    ctx.fillStyle = '#121118'; ctx.fill();
    ctx.restore();
  }
  eyeShape(ctx, -42, -6, -1, F, s, E, q);
  eyeShape(ctx, 42, -6, 1, F, s, E, q);
  // mouth: lower jaw drops; fiery inside, fangs, tongue
  const cy = 98, cornerY = cy + 4 - F.grin * 10 - F.snarl * 4, cornerX = 46 + F.grin * 8;
  if (jaw > 0.03 || F.snarl > 0.2) {
    const mouthPath = () => {
      ctx.beginPath(); ctx.moveTo(-cornerX, cornerY);
      ctx.quadraticCurveTo(0, cy - 6 - F.snarl * 8, cornerX, cornerY);
      ctx.quadraticCurveTo(cornerX * 0.6, cy + jd + 18, 0, cy + jd + 20);
      ctx.quadraticCurveTo(-cornerX * 0.6, cy + jd + 18, -cornerX, cornerY); ctx.closePath();
    };
    mouthPath();
    const mi = ctx.createRadialGradient(0, cy + jd * 0.6, 2, 0, cy + jd * 0.5, 60);
    mi.addColorStop(0, rgba(EMBER_L, 0.95 * E + 0.05)); mi.addColorStop(0.45, rgba(EMBER_D, 0.9)); mi.addColorStop(1, '#2a0604');
    ctx.fillStyle = mi; ctx.fill();
    ctx.save(); mouthPath(); ctx.clip();
    // tongue
    if (F.tongue > 0.05 || jaw > 0.3) {
      ctx.beginPath(); ctx.ellipse(0, cy + jd + 8, 26, 14 + jaw * 8, 0, 0, TAU);
      ctx.fillStyle = '#c8504a'; ctx.fill();
      ctx.strokeStyle = 'rgba(90,10,10,0.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, cy + jd - 4); ctx.lineTo(0, cy + jd + 18); ctx.stroke();
    }
    // incisors
    ctx.fillStyle = '#f2ead8';
    for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(i * 7 - 3, cy - 4 - F.snarl * 6); ctx.lineTo(i * 7 + 3, cy - 4 - F.snarl * 6); ctx.lineTo(i * 7, cy + 5); ctx.closePath(); ctx.fill(); }
    if (jaw > 0.25) for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(i * 7 - 3, cy + jd + 18); ctx.lineTo(i * 7 + 3, cy + jd + 18); ctx.lineTo(i * 7, cy + jd + 10); ctx.closePath(); ctx.fill(); }
    ctx.restore();
    mouthPath(); ctx.lineWidth = 3.6; ctx.strokeStyle = INK; ctx.stroke();
    if (jaw > 0.2 && q > 0) glow(ctx, 0, cy + jd * 0.5, 70, EMBER, 0.35 * E * jaw);
  } else {
    ctx.beginPath(); ctx.moveTo(-cornerX, cornerY); ctx.quadraticCurveTo(0, cy + 8, cornerX, cornerY); ctx.lineWidth = 3.6; ctx.strokeStyle = INK; ctx.stroke();
  }
  // tongue lolling out (panting / happy)
  if (F.tongue > 0.3 && jaw > 0.12) {
    const lol = (F.tongue - 0.3) * 1.4, sw = Math.sin(t * 7) * 3;
    ctx.beginPath(); ctx.moveTo(-18, cy + jd + 4); ctx.quadraticCurveTo(-22, cy + jd + 30 * lol, sw, cy + jd + 42 * lol); ctx.quadraticCurveTo(22, cy + jd + 30 * lol, 18, cy + jd + 4); ctx.closePath();
    paint(ctx, { fill: '#d45a52', ink: INK, lw: 2.6, rim: '#ffb090', rimA: 0.7, cx: 0, cy: cy + jd + 20, R: 24, band: 6, ang: -0.8 });
    ctx.strokeStyle = 'rgba(110,20,20,0.6)'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(0, cy + jd + 6); ctx.lineTo(sw * 0.5, cy + jd + 34 * lol); ctx.stroke();
  }
  // fangs (always visible, longer when snarling / grinning)
  const fl = 22 + F.snarl * 10 + F.grin * 6;
  for (const sd of [-1, 1]) {
    const fx = sd * 30, fy = cy - 2 - F.snarl * 6;
    ctx.beginPath(); ctx.moveTo(fx - 7, fy); ctx.quadraticCurveTo(fx - 4, fy + fl * 0.7, fx + sd * 2, fy + fl); ctx.quadraticCurveTo(fx + 6, fy + fl * 0.5, fx + 7, fy); ctx.closePath();
    paint(ctx, { fill: '#f6efdc', ink: INK, lw: 2.2, rim: '#ffffff', rimA: 0.9, dark: '#b8a888', darkA: 0.7, cx: fx, cy: fy + fl / 2, R: 14, band: 4, ang: -1.2 });
    if (jaw > 0.25) {
      const ly = cy + jd + 18;
      ctx.beginPath(); ctx.moveTo(sd * 24 - 6, ly); ctx.quadraticCurveTo(sd * 24 - 3, ly - 14, sd * 24 + sd * 2, ly - 20); ctx.quadraticCurveTo(sd * 24 + 5, ly - 10, sd * 24 + 6, ly); ctx.closePath();
      paint(ctx, { fill: '#f0e8d4', ink: INK, lw: 2 });
    }
  }
  // lower jaw fur (chin) follows the jaw
  if (jaw > 0.04) {
  ctx.beginPath(); ctx.moveTo(-cornerX + 4, cornerY + 6); ctx.quadraticCurveTo(-30, cy + jd + 34, 0, cy + jd + 38); ctx.quadraticCurveTo(30, cy + jd + 34, cornerX - 4, cornerY + 6);
  ctx.quadraticCurveTo(cornerX * 0.6, cy + jd + 22, 0, cy + jd + 24); ctx.quadraticCurveTo(-cornerX * 0.6, cy + jd + 22, -cornerX + 4, cornerY + 6); ctx.closePath();
  paint(ctx, { fill: '#6e6c7c', ink: INK, lw: 2.2 });
  }
  // upper lips (black) over the teeth
  for (const sd of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(0, 84); ctx.quadraticCurveTo(sd * 20, 90 - F.snarl * 8, sd * cornerX, cornerY); ctx.lineTo(sd * (cornerX - 4), cornerY - 8); ctx.quadraticCurveTo(sd * 18, 80 - F.snarl * 8, 0, 78); ctx.closePath();
    ctx.fillStyle = '#16141c'; ctx.fill();
  }
  // nose: big, black, glossy, smoking
  ctx.beginPath(); ctx.moveTo(-24, 64); ctx.quadraticCurveTo(0, 54, 24, 64); ctx.quadraticCurveTo(26, 80, 6, 86); ctx.quadraticCurveTo(0, 90, -6, 86); ctx.quadraticCurveTo(-26, 80, -24, 64); ctx.closePath();
  paint(ctx, { fill: '#121016', ink: INK, lw: 2.6, rim: '#d0d0ff', rimA: 0.5, cx: 0, cy: 72, R: 24, band: 6, ang: -1.3 });
  ctx.fillStyle = 'rgba(220,220,255,0.6)'; ctx.beginPath(); ctx.ellipse(-8, 64, 8, 3.5, -0.2, 0, TAU); ctx.fill();
  ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse(-10, 78, 6, 3.5, 0.5, 0, TAU); ctx.ellipse(10, 78, 6, 3.5, -0.5, 0, TAU); ctx.fill();
  ctx.fillStyle = rgba(EMBER, 0.5 * E); ctx.beginPath(); ctx.ellipse(-10, 79, 3, 1.5, 0.5, 0, TAU); ctx.ellipse(10, 79, 3, 1.5, -0.5, 0, TAU); ctx.fill();
  // whisker dots
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  for (const sd of [-1, 1]) for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(sd * (20 + i * 7), 92 - i * 4, 1.6, 0, TAU); ctx.fill(); }
  return { jaw, jd, cy, cornerX, cornerY };
}

// ------------------------------------------------------------------ main

function draw(ctx, s) {
  const t = s.t, q = s.quality, A = actions(s), dmg = 1 - clamp(s.hp);
  const F = faceBlend(s, FACE, 4.5);
  const B = moodTable(s, BODY, 3);
  const atk = s.action === 'attack', at = A.t;
  const p1 = atk ? easeInOut(seg(at, 0, 0.4)) : 0, p2 = atk ? easeOut(seg(at, 0.4, 0.5)) : 0, p3 = atk ? smooth(seg(at, 0.72, 1)) : 0;
  const lunge = Math.max(0, p2 - p3);
  const crouch = B.crouch + p1 * (1 - p2) * 0.35;
  const lie = easeInOut(seg(A.defeat, 0.25, 0.85));
  const bind = smooth(seg(A.defeat, 0, 0.6));
  const ent = A.enter;
  const mAngry = s.mood === 'angry' ? smooth(s.moodT * 4) : 0;
  let E = (0.55 + 0.45 * (1 - dmg)) * (1 - A.defeat * 0.7) * (1 + mAngry * 0.25 + A.windup * 0.4 + lunge * 0.4) * (1 - A.hit * 0.4);
  if (dmg > 0.6) E *= 0.8 + 0.2 * Math.sin(t * 17) * Math.sin(t * 5.3);
  // attack and howl override the face
  if (atk) { F.jaw = lerp(F.jaw, 0.5, p1 * (1 - p2)); F.jaw = lerp(F.jaw, 1, lunge); F.snarl = Math.max(F.snarl, p1); F.ears = lerp(F.ears, 0.15, p1); F.browT = Math.max(F.browT, p1 * 0.7); }
  if (A.cheer > 0) { F.up = lerp(F.up, 1, A.cheer); F.jaw = lerp(F.jaw, 0.85, A.cheer); F.eye = lerp(F.eye, 0.3, A.cheer); }
  if (A.hit > 0) { F.ears = lerp(F.ears, 0, A.hit); F.eye = lerp(F.eye, 1.1, A.hit); F.jaw = lerp(F.jaw, 0.3, A.hit); }
  if (lie > 0) { F.eye = lerp(F.eye, 0.08, lie); F.jaw = lerp(F.jaw, 0, lie); F.ears = lerp(F.ears, 0.1, lie); F.up = lerp(F.up, 0, lie); F.tongue *= 1 - lie; F.snarl *= 1 - lie; }
  const wave = t * 1.3;

  ctx.save();
  // entrance: emerges from smoke
  if (ent > 0) ctx.globalAlpha = clamp(1 - ent * 1.1, 0, 1);
  const ga = ctx.globalAlpha;

  // ground glow (molten), shadow
  glow(ctx, 0, -10, 340, EMBER, 0.22 * E);
  contactShadow(ctx, 0, 0, 300, 34, 0.6);
  if (q > 0) mist(ctx, RM, t, 0, -40, 640, 90, q > 1 ? 6 : 3, '#3a2a2a', 0.35, 10);

  ctx.translate(A.shake * 12, 0);
  // lying down: the body squashes toward the ground and stretches
  const sx = 1 + lie * 0.12 + lunge * 0.06, sy = 1 - lie * 0.5 - crouch * 0.06 + lunge * 0.04;
  ctx.save();
  ctx.scale(sx, sy);
  const by = -s.breath * 4;

  // -------- tail (curls around the right side toward the front)
  const tsw = Math.sin(t * 1.1) * 18 + (s.mood === 'happy' || s.mood === 'win' ? Math.sin(t * 8) * 22 : 0);
  const tail = [[200, -90], [280, -110], [320, -60], [300, -10], [230, 8 + tsw * 0.1], [150 + tsw, 2], [120 + tsw, -14], [170 + tsw * 0.6, -30], [250, -40], [270, -70], [220, -60]];
  furPath(ctx, tail, 16, -1, wave, 41);
  const tg = ctx.createLinearGradient(120, 0, 320, 0);
  tg.addColorStop(0, rgba(EMBER, 0.9)); tg.addColorStop(0.25, FUR); tg.addColorStop(1, FUR_D);
  paint(ctx, { fill: tg, ink: INK, lw: 3, rim: EMBER, rimA: 0.5 * E, cx: 220, cy: -40, R: 110, band: 12, ang: Math.PI / 2 });

  // -------- haunches
  for (const sd of [-1, 1]) {
    const hx = sd * 172, hy = -150;
    const pts = []; for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; pts.push([hx + Math.cos(a) * 118, hy + Math.sin(a) * 142]); }
    furPath(ctx, pts, 11, -1, wave, 50 + sd);
    const hg = ctx.createRadialGradient(hx - sd * 30, hy - 60, 10, hx, hy, 160);
    hg.addColorStop(0, FUR_L); hg.addColorStop(0.5, FUR); hg.addColorStop(1, FUR_D);
    paint(ctx, { fill: hg, ink: INK, lw: 3.6, rim: EMBER, rimA: 0.6 * E, dark: '#000', darkA: 0.4, cx: hx, cy: hy, R: 140, band: 16, ang: Math.PI / 2 });
    ctx.save(); furPath(ctx, pts, 11, -1, wave, 50 + sd); ctx.clip();
    furInterior(ctx, hx - 120, hy - 140, 240, 280, t, E, q, 60 + sd * 20, Math.PI / 2 + sd * 0.5);
    ctx.restore();
    // hind paw in front of the haunch
    const px = sd * 222, py = -22;
    ctx.beginPath(); ctx.ellipse(px, py, 58, 26, 0, 0, TAU);
    paint(ctx, { fill: FUR, ink: INK, lw: 3, rim: EMBER, rimA: 0.4 * E, cx: px, cy: py, R: 58, band: 8, ang: Math.PI / 2 });
    for (let i = 0; i < 4; i++) { const tx = px - 36 + i * 24; ctx.beginPath(); ctx.moveTo(tx, py - 12); ctx.lineTo(tx, py + 10); ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 2; ctx.stroke(); }
  }

  // -------- torso
  const torso = [[-150, -470 + by], [-168, -360], [-150, -230], [-118, -110], [-60, -60], [60, -60], [118, -110], [150, -230], [168, -360], [150, -470 + by], [0, -500 + by]];
  furPath(ctx, torso, 18, -1, wave, 70);
  const bg = ctx.createRadialGradient(-30, -380, 20, 0, -300, 260);
  bg.addColorStop(0, FUR_L); bg.addColorStop(0.45, FUR); bg.addColorStop(1, FUR_D);
  paint(ctx, { fill: bg, ink: INK, lw: 4, rim: EMBER, rimA: 0.55 * E, dark: '#000', darkA: 0.45, cx: 0, cy: -280, R: 230, band: 22, ang: Math.PI / 2 + 0.2 });
  ctx.save(); furPath(ctx, torso, 18, -1, wave, 70); ctx.clip();
  furInterior(ctx, -170, -500, 340, 440, t, E, q, 90, Math.PI / 2);
  // smoulder from below: underlight
  const ul = ctx.createLinearGradient(0, -60, 0, -260);
  ul.addColorStop(0, rgba(EMBER, 0.22 * E)); ul.addColorStop(1, rgba(EMBER, 0));
  ctx.fillStyle = ul; ctx.fillRect(-170, -260, 340, 200);
  if (dmg > 0.15) { crack(ctx, -60, -420, 1.2, 120, 821, dmg * 1.3, rgba(EMBER_L, 0.95), 2.4, EMBER); crack(ctx, 80, -260, 2.1, 100, 822, dmg * 1.3 - 0.3, rgba(EMBER_L, 0.95), 2.2, EMBER); }
  ctx.restore();

  // -------- front legs and paws (one paw lifts to slam for 'place')
  const pawLift = A.place > 0 ? (s.actionT < 0.55 ? easeOut(s.actionT / 0.55) : 1 - easeInOut(seg(s.actionT, 0.55, 0.68))) : 0;
  for (const sd of [-1, 1]) {
    const lift = sd > 0 ? pawLift * 90 : 0;
    const x0 = sd * 78, y0 = -310, x1 = sd * (82 + lift * 0.3), y1 = -36 - lift;
    const leg = [[x0 - 36, y0], [x0 + 36, y0], [x1 + 30, y1 - 20], [x1 + 32, y1], [x1 - 32, y1], [x1 - 30, y1 - 20]];
    furPath(ctx, leg, 10, -1, wave, 80 + sd);
    const lg = ctx.createLinearGradient(x0 - 36, 0, x0 + 36, 0);
    lg.addColorStop(0, sd < 0 ? FUR_D : FUR); lg.addColorStop(0.5, FUR_L); lg.addColorStop(1, sd < 0 ? FUR : FUR_D);
    paint(ctx, { fill: lg, ink: INK, lw: 3.4, rim: EMBER, rimA: 0.45 * E, cx: x0, cy: -170, R: 140, band: 10, ang: Math.PI / 2 });
    ctx.save(); furPath(ctx, leg, 10, -1, wave, 80 + sd); ctx.clip();
    furInterior(ctx, x0 - 40, y0, 80, (y1 - y0), t, E, q, 100 + sd * 10, Math.PI / 2);
    ctx.restore();
    // paw with toes and claws
    const pX = x1, pY = y1 + 10;
    ctx.beginPath(); ctx.ellipse(pX, pY - 6, 50, 26, 0, 0, TAU);
    paint(ctx, { fill: FUR, ink: INK, lw: 3.2, rim: EMBER, rimA: 0.5 * E, dark: '#000', darkA: 0.4, cx: pX, cy: pY - 6, R: 50, band: 8, ang: Math.PI / 2 });
    for (let i = 0; i < 4; i++) {
      const tx = pX - 33 + i * 22, ty = pY + 2;
      ctx.beginPath(); ctx.ellipse(tx, ty, 12, 13, 0, 0, TAU);
      paint(ctx, { fill: FUR_L, ink: INK, lw: 2.4, rim: EMBER_L, rimA: 0.35 * E, cx: tx, cy: ty, R: 12, band: 4, ang: Math.PI / 2 });
      ctx.beginPath(); ctx.moveTo(tx - 4, ty + 8); ctx.quadraticCurveTo(tx, ty + 22, tx + 3, ty + 20); ctx.lineTo(tx + 4, ty + 8); ctx.closePath();
      ctx.fillStyle = '#e8dcc0'; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = INK; ctx.stroke();
    }
    // Gleipnir shackle at the wrist + broken end on the ground
    const wy = y1 - 46;
    ribbon(ctx, [[x1 - 34, wy - 6], [x1, wy + 4], [x1 + 34, wy - 6]], 9, t, 1 - 0, 1);
    const fl = Math.sin(t * 2 + sd) * 10;
    ribbon(ctx, [[x1 + sd * 30, wy - 2], [x1 + sd * 60, wy + 20 + fl * 0.3], [x1 + sd * 90 + fl, wy + 10], [x1 + sd * 118 + fl, wy + 26 + fl * 0.5]], 7, t, 1, 0.8);
    brokenLink(ctx, x1 + sd * 132 + fl, wy + 32 + fl * 0.5, sd * 0.6 + Math.sin(t) * 0.2, 13, t);
  }
  // slam burst when the paw lands
  if (A.place > 0 && s.actionT > 0.6) {
    const k = easeOut(seg(s.actionT, 0.6, 1)), a = 1 - k;
    glow(ctx, 82, -20, 60 + k * 120, EMBER, 0.7 * a);
    ctx.strokeStyle = rgba(EMBER_L, a); ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(82, -10, 40 + k * 140, 10 + k * 26, 0, 0, TAU); ctx.stroke();
  }

  // -------- chest ruff (pale bib) and the broken collar of Gleipnir
  const bib = [[-130, -420 + by], [-104, -330], [-70, -260], [-36, -214], [0, -190], [36, -214], [70, -260], [104, -330], [130, -420 + by], [0, -440 + by]];
  furPath(ctx, bib, 22, -1, wave, 120);
  const cg = ctx.createLinearGradient(0, -440, 0, -190);
  cg.addColorStop(0, FUR); cg.addColorStop(0.5, FUR_L); cg.addColorStop(1, '#7a7888');
  paint(ctx, { fill: cg, ink: INK, lw: 3.4, rim: EMBER_L, rimA: 0.35 * E, dark: '#000', darkA: 0.3, cx: 0, cy: -380, R: 150, band: 14, ang: Math.PI / 2 });
  ctx.save(); furPath(ctx, bib, 22, -1, wave, 120); ctx.clip();
  furInterior(ctx, -130, -440, 260, 250, t, E, q, 130, Math.PI / 2);
  ctx.restore();
  // collar ribbon around the neck with broken links trailing in the hot air
  ribbon(ctx, [[-150, -330 + by], [-80, -292 + by], [0, -280 + by], [80, -292 + by], [150, -330 + by]], 14, t, 1, 1);
  for (const sd of [-1, 1]) {
    const w1 = Math.sin(t * 1.7 + sd) * 14, w2 = Math.sin(t * 2.3 + sd * 2) * 18;
    const ex = sd * 150, ey = -330 + by;
    ribbon(ctx, [[ex, ey], [ex + sd * 34, ey + 10 + w1 * 0.4], [ex + sd * 66, ey + 4 + w1], [ex + sd * 92 + w2 * 0.3, ey + 22 + w2 * 0.6]], 10, t, 1, 0.9);
    brokenLink(ctx, ex + sd * 106 + w2 * 0.3, ey + 34 + w2 * 0.6, 1.2 * sd + Math.sin(t * 1.3) * 0.3, 15, t);
    brokenLink(ctx, ex + sd * 126 + w2 * 0.5, ey + 12 + w2 * 0.9, -0.6 * sd + Math.sin(t * 1.1) * 0.4, 12, t, 0.75);
  }

  // -------- Gleipnir binds again (defeat): glowing bands wrap the body
  if (bind > 0.02) {
    const n = 4;
    for (let i = 0; i < n; i++) {
      const k = smooth(seg(bind, i * 0.15, i * 0.15 + 0.4));
      if (k <= 0) continue;
      const y = lerp(-380, -90, i / (n - 1));
      const w = 190 * k + 10;
      ribbon(ctx, [[-w, y - 10], [-w * 0.5, y + 8], [0, y + 12], [w * 0.5, y + 8], [w, y - 10]], 10, t, k, 1.2);
    }
    glow(ctx, 0, -240, 300, RIB_G, 0.18 * bind);
  }

  // -------- head
  const hx = 0, hy0 = -500 + by;
  const headUp = F.up;
  const headY = hy0 + crouch * 40 + lunge * 60 - headUp * 30 + lie * 0; // lying: handled by the squash + extra drop below
  ctx.save();
  ctx.translate(hx + s.look.x * 6, headY + s.look.y * 6);
  // compensate the body squash so the head keeps its shape, then drop it toward the paws
  ctx.scale(1 / sx, 1 / sy);
  ctx.translate(0, lie * 30);
  ctx.rotate(F.tilt + s.look.x * 0.05 + Math.sin(t * 0.6) * 0.02 - A.hit * 0.15 * Math.sin(A.t * 10));
  const hs = 1.42 + lunge * 0.18;
  ctx.scale(hs, hs * (1 - headUp * 0.08));
  ctx.translate(0, -headUp * 20);
  const M = head(ctx, s, F, A, E, dmg, q, wave);
  // re-binding: ribbon around the muzzle
  if (bind > 0.4) ribbon(ctx, [[-50, 50], [0, 62], [50, 50]], 9, t, smooth(seg(bind, 0.4, 1)), 1);
  // sparks dripping from the jaws
  if (M.jaw > 0.1 && q > 0 && lie < 0.5) {
    for (const sd of [-1, 1]) particles(ctx, RK.subarray(sd > 0 ? 0 : 60), { n: 6, x: sd * (M.cornerX - 6), y: M.cornerY + 8, w: 14, h: 120, speed: -0.6, size: 2.6, color: EMBER_L, glow: EMBER, alpha: E, t, shape: 'spark' });
  }
  // smoke from the nostrils
  if (q > 0) {
    const ph = (t * 0.45) % 1;
    for (const sd of [-1, 1]) {
      const px = sd * (10 + ph * 30), py = 74 - ph * 60, r = 6 + ph * 24, a = Math.sin(ph * Math.PI) * 0.3;
      const g = ctx.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, rgba('#6a5a5a', a)); g.addColorStop(1, rgba('#6a5a5a', 0));
      ctx.fillStyle = g; ctx.fillRect(px - r, py - r, r * 2, r * 2);
    }
  }
  // fiery breath on the lunge
  if (atk && A.release > 0) {
    const k = easeOut(seg(A.release, 0, 0.5)), a = 1 - smooth(seg(A.release, 0.3, 1));
    const oy = M.cy + M.jd * 0.5;
    for (let i = 0; i < 14; i++) {
      const u = i / 14, d = 30 + u * 260 * k, spread = 20 + u * 110 * k;
      const fx = Math.sin(i * 2.4 + t * 9) * spread * 0.6, fy = oy + d;
      const r = 20 + u * 50;
      const g = ctx.createRadialGradient(fx, fy, 0, fx, fy, r);
      g.addColorStop(0, rgba(u < 0.4 ? '#fff2c0' : EMBER_L, 0.75 * a * (1 - u * 0.5)));
      g.addColorStop(0.5, rgba(EMBER, 0.5 * a * (1 - u * 0.5)));
      g.addColorStop(1, rgba(EMBER_D, 0));
      ctx.fillStyle = g; ctx.fillRect(fx - r, fy - r, r * 2, r * 2);
    }
  }
  ctx.restore();
  ctx.restore(); // squash

  ctx.globalAlpha = ga;
  // howl: sound rings rising from the raised head
  const howl = Math.max(A.cheer, s.mood === 'win' ? smooth(s.moodT * 3) : 0);
  if (howl > 0.05 && q > 0) {
    ctx.save(); ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const ph = (t * 0.9 + i / 3) % 1, r = 60 + ph * 160;
      ctx.strokeStyle = rgba(EMBER_L, howl * (1 - ph) * 0.7); ctx.lineWidth = 5 * (1 - ph) + 1;
      ctx.beginPath(); ctx.arc(0, -560, r, -Math.PI * 0.8, -Math.PI * 0.2); ctx.stroke();
    }
    ctx.restore();
  }
  // -------- fx: rising embers, star dust
  particles(ctx, RK, { n: q > 1 ? 26 : q > 0 ? 14 : 6, x: 0, y: -40, w: 620, h: 700, speed: 0.12, size: 2.8, color: EMBER_L, glow: EMBER, alpha: E * 0.9, sway: 40, t, shape: 'spark' });
  if (A.cheer > 0 || s.mood === 'win') particles(ctx, RD, { n: 20, x: 0, y: -500, w: 400, h: 500, speed: 0.5, size: 3.4, color: '#fff0b0', glow: EMBER, alpha: Math.max(A.cheer, s.mood === 'win' ? 0.7 : 0), t, shape: 'spark' });
  if (s.action === 'hit') {
    const k = easeOut(A.t), a = 1 - A.t;
    for (let i = 0; i < 16; i++) {
      const an = -Math.PI + i * 0.21, d = 60 + k * 160;
      ctx.fillStyle = rgba(EMBER_L, a); ctx.beginPath(); ctx.arc(Math.cos(an) * d, -420 + Math.sin(an) * d * 0.7 + k * k * 90, 3.5, 0, TAU); ctx.fill();
    }
    glow(ctx, 0, -420, 200 * k + 40, EMBER, 0.45 * a);
  }
  // entrance smoke: eyes burn through before the body
  ctx.globalAlpha = 1;
  if (ent > 0.02) {
    mist(ctx, RM, t * 2, 0, -320, 700, 520, q > 0 ? 8 : 4, '#1a1418', 0.85 * ent, 20);
    const ey = -510;
    for (const sd of [-1, 1]) glowEye(ctx, sd * 60, ey, 28, 12, sd * 0.3, EYE, EMBER, ent, 80);
  }
  ctx.restore();
  void bump; void mix; void shade; void blob; void limb; void lerp; void toward;
}

export default {
  id: 'fenrir',
  name: { en: 'Fenrir the Wolf', sv: 'Fenrisulven' },
  title: { en: 'Breaker of Gleipnir, Herald of Ragnarök', sv: 'Han som sliter Gleipner, Ragnaröks förebud' },
  bio: {
    en: 'The gods bound the giant wolf with Gleipnir, a ribbon woven from impossible things, but at Ragnarök the ribbon snapped. Now Fenrir waits at the last board of all, his fur smouldering with the fires of the world\'s end.',
    sv: 'Gudarna band den väldiga ulven med Gleipner, ett band vävt av omöjliga ting, men vid Ragnarök brast det. Nu väntar Fenrisulven vid det allra sista brädet, med pälsen pyrande av världens sista eld.',
  },
  lines: {
    greet: {
      en: ['So. The little hero climbed forty steps to reach my jaws.', 'Gleipnir is broken. So is your luck.', 'Sit. Good. Now we play.', 'The sun is my snack. You are a crumb.', 'I have waited since the dawn of time. Make it interesting.'],
      sv: ['Jaså. Den lilla hjälten klättrade fyrtio steg för att nå mina käftar.', 'Gleipner är bruten. Det är din tur också.', 'Sitt. Duktig. Nu spelar vi.', 'Solen är mitt mellanmål. Du är en smula.', 'Jag har väntat sedan tidens början. Gör det spännande.'],
    },
    taunt: {
      en: ['SNAP! Gone.', 'Did you hear that crunch? That was your plan.', 'Run, little piece. I like it when they run.', 'Ragnarök has room for one more.', 'Grrrheh. Too easy.'],
      sv: ['KNAPP! Borta.', 'Hörde du knastret? Det var din plan.', 'Spring, lilla pjäs. Jag gillar när de springer.', 'Det finns plats för en till i Ragnarök.', 'Grrrheh. För lätt.'],
    },
    worried: {
      en: ['Grr... that ribbon feeling again.', 'You bite back? Interesting.', 'Careful, hero. A cornered wolf is the worst kind.', 'Who taught you that? Tyr?', 'My fire flickers... no matter!'],
      sv: ['Grr ... den där bandkänslan igen.', 'Du biter tillbaka? Intressant.', 'Försiktigt, hjälte. En trängd ulv är den värsta sorten.', 'Vem lärde dig det där? Tyr?', 'Min eld fladdrar ... strunt samma!'],
    },
    lose: {
      en: ['Gleipnir... again? Not the ribbon...', 'Bound once more. Well played, little hero.', 'The fire sleeps. For now.', 'Fine. I will lie down. But I will not sit, stay or roll over.', 'Ragnarök is postponed. Tell the gods.'],
      sv: ['Gleipner ... igen? Inte bandet ...', 'Bunden en gång till. Bra spelat, lilla hjälte.', 'Elden sover. Än så länge.', 'Okej. Jag lägger mig. Men jag tänker inte sitta, stanna eller rulla runt.', 'Ragnarök är uppskjutet. Hälsa gudarna.'],
    },
    win: {
      en: ['AROOOOO! The world ends with a howl!', 'Even Odin lasted longer.', 'Your board is mine. The sun is next.', 'Run home, hero. Fast.', 'The ribbon is broken, and so are you.'],
      sv: ['AUUUUU! Världen går under med ett ylande!', 'Till och med Oden höll längre.', 'Ditt bräde är mitt. Solen står på tur.', 'Spring hem, hjälte. Fort.', 'Bandet är brutet, och det är du med.'],
    },
  },
  color: '#ff7a2a',
  boss: true,
  height: 700,
  width: 640,
  head: { x: 0, y: -480, r: 100 },
  draw,
};
