// Eirik the Skald of the mead hall.
// Slim, long dark hair, a curled moustache, an embroidered green tunic and a
// red cloak with a ring-pin, a lyre he strums (fingers and strings move), a
// drinking horn on his belt, and very theatrical expressions.
import {
  INK, rig, begin, upper, shape, crossGrad, fold, metalGrad, sparkle, shaft, weave, braid, chain, strands, brooch,
  armPts, ik, arm, hand, leg, legPts, face, ear, headPath, skinHead, neck, woolPat, linenPat, rngA, impact,
  TAU, clamp, lerp, smooth, bump, mix, shade, rgba, ellipse, circle, blob, curve, limb, noise1,
} from './_kitA.js';

const C = {
  skin: '#efc29c', hair: '#3a261c', hairL: '#7a5440', hairD: '#1a100b', tunic: '#2f7d4c', tunicD: '#174a2b', tunicL: '#62b07c',
  gold: '#e0b04a', cloak: '#a8302a', cloakD: '#5e1612', trousers: '#7d889c', wrap: '#e8e0cc', shoe: '#4a2c1a',
  wood: '#a06a3a', woodD: '#5a3418', silver: '#d4d9e0', iris: '#7a4e26', lip: '#b8605a', horn: '#efe2c0',
};
function vg(ctx, y0, y1, a, b) { const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, a); g.addColorStop(1, b); return g; }

// ------------------------------------------------------------------ props

/** Lyre in local coords: centred, length 150 along -y (top), width 64. strum 0..1 string vibration, clash = discord. */
function lyre(ctx, P, vib, clash) {
  const q = P.q, t = P.t;
  const W = 32, H = 76;
  const outer = () => {
    ctx.beginPath();
    ctx.moveTo(-W + 6, H); ctx.quadraticCurveTo(-W, H, -W, H - 10);
    ctx.lineTo(-W + 2, -H + 8); ctx.quadraticCurveTo(-W + 2, -H, -W + 12, -H);
    ctx.lineTo(W - 12, -H); ctx.quadraticCurveTo(W - 2, -H, W - 2, -H + 8);
    ctx.lineTo(W, H - 10); ctx.quadraticCurveTo(W, H, W - 6, H); ctx.closePath();
  };
  // back thickness
  ctx.save(); ctx.translate(4, 3); outer(); ctx.fillStyle = C.woodD; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke(); ctx.restore();
  // body with hand-hole
  ctx.save();
  outer();
  ctx.moveTo(W - 12, -H + 14); ctx.lineTo(-W + 12, -H + 14); ctx.lineTo(-W + 12, -H + 52); ctx.quadraticCurveTo(0, -H + 60, W - 12, -H + 52); ctx.closePath();
  const g = ctx.createLinearGradient(-W, 0, W, 0); g.addColorStop(0, shade(C.wood, 0.35)); g.addColorStop(0.5, C.wood); g.addColorStop(1, shade(C.wood, -0.35));
  ctx.fillStyle = g; ctx.fill('evenodd'); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
  ctx.restore();
  // soundboard (lighter spruce) with grain
  const sb = () => { ctx.beginPath(); ctx.moveTo(-W + 7, -H + 58); ctx.quadraticCurveTo(0, -H + 66, W - 7, -H + 58); ctx.lineTo(W - 6, H - 9); ctx.quadraticCurveTo(0, H - 4, -W + 6, H - 9); ctx.closePath(); };
  sb(); ctx.fillStyle = vg(ctx, -H + 58, H, '#e4c08a', '#b88a52'); ctx.fill(); ctx.lineWidth = 1.8; ctx.strokeStyle = INK; ctx.stroke();
  if (q > 0) {
    ctx.save(); sb(); ctx.clip();
    ctx.beginPath(); for (let i = -5; i <= 5; i++) { ctx.moveTo(i * 5.5, -H + 50); ctx.bezierCurveTo(i * 5.5 + 2, -10, i * 5.5 - 2, 30, i * 5.5 + 1, H); }
    ctx.strokeStyle = rgba('#8a5a2a', 0.35); ctx.lineWidth = 0.9; ctx.stroke();
    // sound hole (rosette)
    circle(ctx, 0, -6, 7); ctx.fillStyle = '#2a170c'; ctx.fill();
    circle(ctx, 0, -6, 10); ctx.strokeStyle = C.woodD; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.restore();
  }
  // carved knotwork on the arms
  if (q > 1) {
    ctx.save(); ctx.strokeStyle = rgba(C.woodD, 0.75); ctx.lineWidth = 1.2;
    for (const sd of [-1, 1]) { ctx.beginPath(); for (let k = 0; k < 4; k++) { const y0 = -H + 16 + k * 10; ctx.moveTo(sd * (W - 4), y0); ctx.quadraticCurveTo(sd * (W - 12), y0 + 5, sd * (W - 4), y0 + 10); ctx.moveTo(sd * (W - 12), y0); ctx.quadraticCurveTo(sd * (W - 4), y0 + 5, sd * (W - 12), y0 + 10); } ctx.stroke(); }
    ctx.beginPath(); for (let k = -3; k <= 3; k++) { ctx.moveTo(k * 6, -H + 3); ctx.lineTo(k * 6 + 3, -H + 11); } ctx.stroke();
    ctx.restore();
  }
  // tuning pegs on the yoke
  for (let i = 0; i < 6; i++) { const x = -15 + i * 6; circle(ctx, x, -H + 7, 2.6); ctx.fillStyle = '#f0e0c0'; ctx.fill(); ctx.lineWidth = 1.1; ctx.strokeStyle = INK; ctx.stroke(); }
  // tailpiece + bridge
  ctx.beginPath(); ctx.moveTo(-14, H - 14); ctx.lineTo(14, H - 14); ctx.lineTo(8, H - 4); ctx.lineTo(-8, H - 4); ctx.closePath(); ctx.fillStyle = C.woodD; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = INK; ctx.stroke();
  ctx.beginPath(); ctx.rect(-17, H - 34, 34, 5); ctx.fillStyle = '#f2e6cc'; ctx.fill(); ctx.lineWidth = 1.4; ctx.stroke();
  // strings (vibrating)
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const x0 = -15 + i * 6, x1 = -10 + i * 4;
    const amp = vib * (1.5 + (i % 3)) * Math.sin(t * (60 + i * 7));
    ctx.beginPath(); ctx.moveTo(x0, -H + 7);
    if (clash > 0.2) { for (let k = 1; k <= 6; k++) { const u = k / 6; ctx.lineTo(lerp(x0, x1, u) + (k % 2 ? 1 : -1) * clash * 2.5, lerp(-H + 7, H - 14, u)); } }
    else ctx.quadraticCurveTo((x0 + x1) / 2 + amp, 0, x1, H - 14);
    ctx.strokeStyle = rgba('#3a2010', 0.6); ctx.lineWidth = 1.8; ctx.stroke();
    ctx.strokeStyle = i % 2 ? '#f5ecd8' : '#e2d2b0'; ctx.lineWidth = 0.9; ctx.stroke();
  }
  // varnish highlight
  if (q > 1) { ctx.beginPath(); ctx.moveTo(-W + 5, -H + 20); ctx.lineTo(-W + 6, H - 16); ctx.strokeStyle = rgba('#fff3d8', 0.5); ctx.lineWidth = 2; ctx.stroke(); }
}

function drinkingHorn(ctx, x, y, P) {
  const q = P.q, sw = Math.sin(P.t * 1.6) * 0.06 + P.jump * 0.004;
  ctx.save(); ctx.translate(x, y); ctx.rotate(0.15 + sw);
  // strap
  ctx.beginPath(); ctx.moveTo(-14, -14); ctx.lineTo(-8, 2); ctx.moveTo(18, -14); ctx.lineTo(20, 4); ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.stroke(); ctx.strokeStyle = '#6a3e22'; ctx.lineWidth = 2.2; ctx.stroke();
  const hp = () => { ctx.beginPath(); ctx.moveTo(-14, 0); ctx.bezierCurveTo(-12, 30, 10, 52, 34, 46); ctx.quadraticCurveTo(38, 44, 36, 40); ctx.bezierCurveTo(16, 40, 10, 24, 14, 0); ctx.closePath(); };
  const g = ctx.createLinearGradient(-14, 0, 36, 46); g.addColorStop(0, C.horn); g.addColorStop(0.55, '#c8a46a'); g.addColorStop(1, '#4a2a14');
  shape(ctx, hp, { fill: g, q, lw: 2.4, rim: rgba('#ffffff', 0.5), rw: 2 });
  if (q > 0) { ctx.save(); hp(); ctx.clip(); ctx.beginPath(); for (let i = 1; i < 6; i++) { ctx.moveTo(-14 + i * 3, i * 7); ctx.quadraticCurveTo(i * 4, i * 7 + 3, 14 + i * 3, i * 6); } ctx.strokeStyle = rgba('#7a5428', 0.4); ctx.lineWidth = 1; ctx.stroke(); ctx.restore(); }
  // silver rim and tip
  ctx.beginPath(); ctx.rect(-16, -4, 32, 7); ctx.fillStyle = metalGrad(ctx, -16, -4, 16, 3, C.silver); ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = INK; ctx.stroke();
  if (q > 1) { ctx.beginPath(); for (let i = 0; i < 8; i++) { ctx.moveTo(-13 + i * 4, -3); ctx.lineTo(-11 + i * 4, 2); } ctx.strokeStyle = rgba(INK, 0.4); ctx.lineWidth = 0.8; ctx.stroke(); }
  ctx.save(); ctx.translate(35, 43); ctx.rotate(-0.4); ctx.beginPath(); ctx.moveTo(-3, -4); ctx.lineTo(4, -4); ctx.lineTo(9, 0); ctx.lineTo(4, 4); ctx.lineTo(-3, 4); ctx.closePath();
  ctx.fillStyle = metalGrad(ctx, -3, -4, 9, 4, C.silver); ctx.fill(); ctx.lineWidth = 1.3; ctx.strokeStyle = INK; ctx.stroke(); circle(ctx, 11, 0, 2.6); ctx.fill(); ctx.stroke(); ctx.restore();
  ctx.restore();
}

// ------------------------------------------------------------------ head

function head(ctx, P, hx, hy, r, singing) {
  const q = P.q, F = P.face, t = P.t;
  const turn = P.look.x * r * 0.1;
  const hw = Math.sin(t * 1.3) * 2 + P.jump * 0.1;
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(P.headTilt);
  // long hair behind (to the shoulders), wavy
  const back = () => blob(ctx, [[0, -r * 1.12], [r * 0.95, -r * 0.8], [r * 1.18, -r * 0.05], [r * 1.22 + hw, r * 0.7], [r * 1.12 + hw * 1.5, r * 1.45], [r * 0.82 + hw, r * 1.55], [r * 0.55, r * 1.05], [-r * 0.55, r * 1.05], [-r * 0.82 + hw, r * 1.55], [-r * 1.12 + hw * 1.5, r * 1.45], [-r * 1.22 + hw, r * 0.7], [-r * 1.18, -r * 0.05], [-r * 0.95, -r * 0.8]], 0.5);
  shape(ctx, back, { fill: vg(ctx, -r, r * 1.5, C.hair, C.hairD), shadow: rgba('#000000', 0.35), sd: 8, rim: rgba('#c89a7a', 0.6), rw: 2.5, q, lw: 3 });
  if (q > 0) {
    ctx.save(); back(); ctx.clip(); ctx.beginPath();
    for (let i = 0; i < (q > 1 ? 10 : 5); i++) { const sd = i % 2 ? 1 : -1, u = (i >> 1) / 5; ctx.moveTo(sd * r * (0.6 + u * 0.4), -r * 0.6); ctx.bezierCurveTo(sd * r * (1.1 + u * 0.1) + hw, r * 0.2, sd * r * (0.9 + u * 0.2) + hw, r * 0.9, sd * r * (0.85 + u * 0.3) + hw * 1.5, r * 1.5); }
    ctx.strokeStyle = rgba(C.hairL, 0.55); ctx.lineWidth = 1.2; ctx.stroke(); ctx.restore();
  }
  ear(ctx, -r * 0.92 + turn * 0.4, r * 0.05, r * 0.24, -1, C.skin, q);
  ear(ctx, r * 0.92 + turn * 0.4, r * 0.05, r * 0.24, 1, C.skin, q);
  skinHead(ctx, () => headPath(ctx, r, 0.45, 1.1, 0.92), r, C.skin, q);
  // light stubble on the jaw
  if (q > 1) {
    ctx.save(); headPath(ctx, r, 0.45, 1.1, 0.92); ctx.clip();
    const g = ctx.createRadialGradient(turn, r * 0.75, r * 0.1, turn, r * 0.75, r * 0.55); g.addColorStop(0, rgba('#3a2a24', 0.16)); g.addColorStop(1, rgba('#3a2a24', 0));
    ctx.fillStyle = g; ctx.fillRect(-r, r * 0.2, r * 2, r);
    ctx.restore();
  }
  const F2 = Object.assign({}, F);
  if (singing) { F2.blink = Math.max(F2.blink, 0.95); }
  P.face = F2;
  face(ctx, P, r, {
    skin: C.skin, iris: C.iris, browColor: C.hairD, browT: r * 0.1, nose: 'long', eyeR: 0.17,
    mouthW: 0.42, mouthY: 0.56, lip: C.lip, turn, blushC: '#e07a6a',
  });
  P.face = F;
  // moustache: long, drooping, curled at the ends
  const mo = Math.sin(t * 1.9) * 1.5;
  const lift = (F.mouth === 'grin' || F.mouth === 'smile') ? -3 : (F.mouth === 'frown' || F.mouth === 'wail') ? 4 : 0;
  for (const sd of [-1, 1]) {
    ctx.save(); ctx.translate(turn * 1.3, r * 0.34); ctx.scale(sd, 1);
    const mp = () => { ctx.beginPath(); ctx.moveTo(0, -r * 0.03); ctx.bezierCurveTo(r * 0.2, -r * 0.1, r * 0.38, -r * 0.02, r * 0.42, r * 0.26 + lift); ctx.bezierCurveTo(r * 0.44, r * 0.42 + lift + mo, r * 0.32, r * 0.48 + lift + mo, r * 0.3, r * 0.36 + lift + mo); ctx.bezierCurveTo(r * 0.36, r * 0.36 + lift, r * 0.32, r * 0.1, 0, r * 0.08); ctx.closePath(); };
    shape(ctx, mp, { fill: vg(ctx, -r * 0.1, r * 0.4, C.hairL, C.hairD), q, lw: 2.2 });
    ctx.restore();
  }
  // braided goatee with a silver bead
  const gb = chain(turn * 1.2, r * 0.9, 26, 3, { ang: P.headTilt * -1, swing: 0.2, t, speed: 2.4 });
  braid(ctx, gb, { w0: 11, w1: 7, color: C.hair, light: C.hairL, dark: C.hairD, q, tie: C.silver, tail: 7 });
  // front hair: side-swept fringe
  const hf = () => {
    ctx.beginPath();
    ctx.moveTo(-r * 0.2 + turn, -r * 1.06);
    ctx.bezierCurveTo(-r * 0.75, -r * 1.05, -r * 1.05, -r * 0.6, -r * 1.0, r * 0.25);
    ctx.quadraticCurveTo(-r * 0.86, -r * 0.3, -r * 0.55, -r * 0.55);
    ctx.quadraticCurveTo(-r * 0.3, -r * 0.5, -r * 0.18 + turn, -r * 0.78);
    ctx.quadraticCurveTo(r * 0.2, -r * 0.5, r * 0.72, -r * 0.48);
    ctx.quadraticCurveTo(r * 0.9, -r * 0.2, r * 0.95, r * 0.2);
    ctx.bezierCurveTo(r * 1.1, -r * 0.5, r * 0.7, -r * 1.1, -r * 0.2 + turn, -r * 1.06);
    ctx.closePath();
  };
  shape(ctx, hf, { fill: vg(ctx, -r * 1.1, -r * 0.2, C.hairL, C.hair), shadow: rgba('#000000', 0.4), sd: 6, rim: rgba('#d8aa8a', 0.6), rw: 2, q, lw: 2.8 });
  if (q > 0) {
    ctx.save(); hf(); ctx.clip(); ctx.beginPath();
    for (let i = 0; i < 8; i++) { const u = i / 7; ctx.moveTo(-r * 0.2, -r * 1.05); ctx.quadraticCurveTo(r * (-0.9 + u * 1.8), -r * 1.0, r * (-1.0 + u * 1.9), -r * (0.3 - 0.1 * u)); }
    ctx.strokeStyle = rgba('#a07858', 0.55); ctx.lineWidth = 1; ctx.stroke();
    ellipse(ctx, -r * 0.3, -r * 0.88, r * 0.3, r * 0.07, -0.25); ctx.fillStyle = rgba('#ffffff', 0.22); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

// ------------------------------------------------------------------ draw

function draw(ctx, s) {
  const P = rig(s, { face: {
    idle: { mouth: 'smile', brow: 0.35, asym: 0.4 },
    happy: { brow: 1, mouth: 'grin' },
    sad: { brow: 0.7, tilt: -0.7, lid: 0.55 },
    angry: { brow: -0.9, tilt: 0.65 },
    taunt: { brow: 0.8, asym: 1.2, lid: 0.5, mouth: 'smirk' },
    surprised: { brow: 1.4 },
    think: { brow: 0.6, asym: 1 },
    lose: { brow: 0.8, tilt: -0.7 },
  } });
  const q = P.q, t = P.t, m = P.mood;
  const singing = (m === 'happy' || m === 'win') && Math.sin(t * 0.8) > -0.3;
  if (singing) P.face.open = Math.max(P.face.open, 0.35 + 0.35 * Math.abs(Math.sin(t * 5)));
  if (m === 'happy' || m === 'win') P.headTilt += Math.sin(t * 2.6) * 0.08;
  if (m === 'taunt') P.headTilt += 0.06;
  const hipY = -152 + P.y + P.kneel * 62;
  const sy = hipY - 106 - P.breath * 1.4 + P.droop * 6 + P.bow * 6;
  begin(ctx, P, { shadowW: 110 });

  // strumming tempo per mood
  let tempo = { idle: 3, think: 0, happy: 7, sad: 1.6, angry: 9, taunt: 5, surprised: 0, win: 8, lose: 0.8 }[m] ?? 3;
  let strumAmt = tempo > 0 ? 1 : 0;
  const clash = m === 'angry' ? 1 : P.strike > 0.3 ? P.strike : 0;
  const ph = Math.sin(t * tempo);
  // lyre pose (body coords)
  let lyX = 12, lyY = sy + 104, lyR = -0.42, lyS = 0.8;
  if (m === 'surprised') { lyY -= 10 * smooth(P.moodT / 0.2); lyR -= 0.15; }
  if (m === 'win') { const k = smooth(P.moodT / 0.3); lyY = lerp(lyY, sy + 20 + Math.sin(t * 4) * 6, k); lyX = lerp(lyX, -78, k); lyR = lerp(lyR, -0.55, k); }
  const pl = P.place, wu = P.windup, st = P.strike, ch = P.cheer, hi = P.hit, df = P.defeat;
  lyY = lerp(lyY, sy + 70, hi); lyR = lerp(lyR, -0.1, hi);
  lyY = lerp(lyY, sy - 20, ch); lyX = lerp(lyX, -96, ch); lyR = lerp(lyR, -0.6, ch);
  lyY = lerp(lyY, sy + 110, df); lyR = lerp(lyR, -0.7, df);
  // the left hand holds the lyre arm (top), the right hand strums the strings
  const cr = Math.cos(lyR), sr = Math.sin(lyR);
  const L2W = (lx, ly) => [lyX + (lx * cr - ly * sr) * lyS, lyY + (lx * sr + ly * cr) * lyS];
  const shL = [-46, sy + 10], shR = [46, sy + 10];
  const topGrip = L2W(-30, -50);
  let LA = ik(shL[0], shL[1], topGrip[0], topGrip[1], 54, 50, -1, 1);
  let strumX = 14 + ph * 10 * strumAmt, strumY = 10 + Math.cos(t * tempo) * 4;
  let rT = L2W(strumX, strumY);
  let rHand = 'open';
  if (m === 'think') { const k = smooth(P.moodT / 0.4); rT = [lerp(rT[0], 22, k), lerp(rT[1], sy - 2, k)]; rHand = k > 0.5 ? 'fist' : 'open'; }
  if (m === 'win') { const k = smooth(P.moodT / 0.3); rT = [lerp(rT[0], 80, k), lerp(rT[1], sy - 72 + Math.sin(t * 4) * 6, k)]; if (k > 0.5) rHand = 'fist'; }
  if (pl > 0) { rT = [lerp(rT[0], 120, pl), lerp(rT[1], sy + 20, pl)]; }
  if (wu > 0 || st > 0) { rT = [lerp(lerp(rT[0], 90, wu), L2W(10, 40)[0], st), lerp(lerp(rT[1], sy - 70, wu), L2W(10, 40)[1], st)]; }
  if (ch > 0) { rT = [lerp(rT[0], 78, ch), lerp(rT[1], sy - 80, ch)]; rHand = ch > 0.5 ? 'fist' : rHand; }
  if (P.wave > 0) { rT = [lerp(rT[0], 70, P.wave), lerp(rT[1], sy - 60 + Math.sin(t * 14) * 8, P.wave)]; }
  if (df > 0) rT = [lerp(rT[0], 50, df), lerp(rT[1], sy + 120, df)];
  const RA = ik(shR[0], shR[1], rT[0], rT[1], 54, 50, 1, 1);
  const vib = clamp(Math.abs(Math.cos(t * tempo)) * strumAmt * (m === 'sad' ? 0.6 : 1) + st, 0, 2);
  const curlR = [0, 1, 2, 3].map((i) => clamp(0.35 + 0.45 * Math.sin(t * tempo * 2 + i * 0.9) * strumAmt, 0, 1));

  // ---- cloak behind (red, from the shoulders)
  const cw = Math.sin(t * 1.1) * 4 + P.walk * Math.sin(t * 11) * 6;
  const cloak = () => blob(ctx, [[-44, sy - 6], [44, sy - 6], [60, sy + 40], [66 + cw * 0.5, hipY + 40], [70 + cw, hipY + 92 - P.kneel * 30], [20, hipY + 98 - P.kneel * 30], [-30, hipY + 96 - P.kneel * 30], [-74 + cw, hipY + 88 - P.kneel * 30], [-66 + cw * 0.5, hipY + 40], [-60, sy + 40]], 0.4);
  shape(ctx, cloak, { fill: vg(ctx, sy, hipY + 100, shade(C.cloak, -0.1), C.cloakD), shadow: rgba('#2a0806', 0.5), sd: 12, rim: rgba('#ff9a80', 0.45), q, lw: 3.2, tex: woolPat(ctx) });

  // ---- legs
  for (const sd of [-1, 1]) {
    const L = legPts(P, sd, hipY + 6, { hipX: 19, footX: 25 });
    leg(ctx, L, { trousers: C.trousers, wrap: C.wrap, shoe: C.shoe, w: 31, q, side: sd, tex: woolPat(ctx), hideFoot: L.hideFoot });
  }

  ctx.save();
  upper(ctx, P, hipY);
  // ---- tunic (long, embroidered)
  const hemY = hipY + 66 - P.kneel * 20, sw = Math.sin(t * 1.4) * 2;
  const tunic = () => blob(ctx, [[-22, sy - 8], [22, sy - 8], [44, sy + 2], [50, sy + 30], [40, sy + 75], [38, hipY - 6], [52 + sw, hemY], [0, hemY + 5], [-52 + sw, hemY], [-38, hipY - 6], [-40, sy + 75], [-50, sy + 30], [-44, sy + 2]], 0.45);
  shape(ctx, tunic, { fill: vg(ctx, sy, hemY, shade(C.tunic, 0.1), shade(C.tunic, -0.3)), shadow: rgba(C.tunicD, 0.65), sd: 12, rim: rgba('#b8ffd0', 0.45), q, lw: 3.2, tex: woolPat(ctx) });
  if (q > 0) {
    for (const fx of [-30, -10, 12, 32]) fold(ctx, [[fx * 0.8, hipY + 8], [fx + sw * 0.5, hipY + 36], [fx * 1.15 + sw, hemY - 6]], rgba(C.tunicD, 0.8), rgba(C.tunicL, 0.4), 1.8);
  }
  weave(ctx, [[-52 + sw, hemY - 3], [-20, hemY + 2], [20, hemY + 2], [52 + sw, hemY - 3]], { w: 10, bg: '#7a2018', a: C.gold, b: '#f2e8cc', motif: 'hook', q, step: 10 });
  weave(ctx, [[-46, sy + 14], [-24, sy + 30], [0, sy + 35], [24, sy + 30], [46, sy + 14]], { w: 9, bg: '#1e5a34', a: C.gold, b: '#f2e8cc', motif: 'chevron', q, step: 8 });
  if (q > 1) { ctx.fillStyle = C.gold; for (let i = -3; i <= 3; i++) { const x = i * 11, y = sy + 46 - Math.abs(i) * 3.2; ctx.beginPath(); ctx.moveTo(x - 3, y); ctx.lineTo(x + 3, y); ctx.lineTo(x, y + 5); ctx.closePath(); ctx.fill(); } }
  weave(ctx, [[-22, sy - 8], [-12, sy + 8], [0, sy + 14], [12, sy + 8], [22, sy - 8]], { w: 9, bg: '#7a2018', a: C.gold, b: '#f2e8cc', motif: 'diamond', q, step: 8 });
  // belt with silver mounts + drinking horn
  const bY = hipY - 8;
  ctx.beginPath(); ctx.moveTo(-40, bY - 4); ctx.quadraticCurveTo(0, bY + 5, 40, bY - 4); ctx.lineTo(41, bY + 4); ctx.quadraticCurveTo(0, bY + 13, -41, bY + 4); ctx.closePath();
  ctx.fillStyle = vg(ctx, bY - 4, bY + 12, '#6a4026', '#3a2010'); ctx.fill(); ctx.lineWidth = 2.2; ctx.strokeStyle = INK; ctx.stroke();
  for (let x = -34; x <= 34; x += 11) { ctx.beginPath(); ctx.rect(x - 2.5, bY - 1 + (1 - (x / 40) ** 2) * 4.5, 5, 6); ctx.fillStyle = metalGrad(ctx, x - 3, bY, x + 3, bY + 6, C.silver); ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = INK; ctx.stroke(); }
  drinkingHorn(ctx, 34, bY + 8, P);

  // ---- head
  const hx = P.look.x * 3, hy = sy - 58 + P.headY;
  neck(ctx, hx * 0.5, sy + 2, hy + 30, 22, C.skin, q);
  head(ctx, P, hx, hy, 48, singing);
  // cloak fold over the left shoulder + ring-pin on the right shoulder
  const fold1 = () => { ctx.beginPath(); ctx.moveTo(-22, sy - 9); ctx.quadraticCurveTo(-48, sy - 10, -56, sy + 16); ctx.quadraticCurveTo(-46, sy + 40, -34, sy + 46); ctx.quadraticCurveTo(-8, sy + 26, 30, sy + 4); ctx.quadraticCurveTo(10, sy + 2, -22, sy - 9); ctx.closePath(); };
  shape(ctx, fold1, { fill: vg(ctx, sy - 10, sy + 46, shade(C.cloak, 0.15), shade(C.cloak, -0.2)), shadow: rgba('#2a0806', 0.4), sd: 6, rim: rgba('#ffb09a', 0.5), q, lw: 2.8, tex: woolPat(ctx) });
  if (q > 0) fold(ctx, [[-40, sy + 4], [-24, sy + 22], [4, sy + 16]], rgba(C.cloakD, 0.7), rgba('#ff9a80', 0.35), 1.6);
  ctx.save(); ctx.translate(30, sy + 4);
  ctx.beginPath(); ctx.arc(0, 0, 9, 0.5, TAU - 0.5); ctx.strokeStyle = INK; ctx.lineWidth = 5.5; ctx.stroke(); ctx.strokeStyle = metalGrad(ctx, -9, -9, 9, 9, C.silver); ctx.lineWidth = 3; ctx.stroke();
  for (const a of [0.5, -0.5]) { circle(ctx, Math.cos(a) * 9, Math.sin(a) * 9, 2.6); ctx.fillStyle = C.silver; ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = INK; ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(-6, -12); ctx.lineTo(10, 20); ctx.strokeStyle = INK; ctx.lineWidth = 3.4; ctx.stroke(); ctx.strokeStyle = C.silver; ctx.lineWidth = 1.6; ctx.stroke();
  if (q > 1) sparkle(ctx, -5, -6, 4, 0.7);
  ctx.restore();

  // ---- lyre and arms
  const armO = { sleeve: C.tunic, skin: C.skin, w: 25, q, sleeveEnd: 0.85, cuff: { bg: '#7a2018', a: C.gold, b: '#f2e8cc' }, tex: woolPat(ctx), rimC: rgba('#b8ffd0', 0.4) };
  arm(ctx, LA, Object.assign({}, armO, { hand: false }));
  ctx.save(); ctx.translate(lyX, lyY); ctx.rotate(lyR); ctx.scale(lyS, lyS);
  lyre(ctx, P, vib, clash);
  ctx.restore();
  // left fingers over the lyre arm
  hand(ctx, LA.hx, LA.hy, LA.ang, 15, 'grip', C.skin, q, { side: -1 });
  arm(ctx, RA, Object.assign({}, armO, { hand: rHand, curl: curlR, ring: C.silver, handSize: 15 }));
  // music ribbons
  if (q > 0 && (vib > 0.2 || singing)) {
    ctx.save(); ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const u = ((t * 0.45 + i / 3) % 1), a = 1 - u;
      const x0 = lyX + 30 + u * 70 + Math.sin(t * 2 + i) * 8, y0 = lyY - 30 - u * 110;
      ctx.globalAlpha = a * 0.85 * clamp(vib + (singing ? 0.5 : 0));
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.bezierCurveTo(x0 + 10, y0 - 10, x0 - 6, y0 - 18, x0 + 6, y0 - 28);
      ctx.strokeStyle = clash > 0.2 ? '#ff8a5a' : C.gold; ctx.lineWidth = 3; ctx.stroke();
      sparkle(ctx, x0 + 6, y0 - 30, 4, 1);
    }
    ctx.restore();
  }
  // sound waves on the big strum
  if (st > 0.1) {
    ctx.save(); ctx.globalAlpha *= st; ctx.strokeStyle = '#fff2c0'; ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) { ctx.lineWidth = 4 - i; ctx.beginPath(); ctx.arc(lyX, lyY, 70 + i * 22 + (1 - st) * 30, -0.7, 0.7); ctx.stroke(); }
    ctx.restore();
  }
  if (hi > 0) impact(ctx, hx + 30, hy - 26, 40, hi);
  ctx.restore();
  ctx.restore();
}

export default {
  id: 'eirik',
  name: { en: 'Eirik the Skald', sv: 'Erik skalden' },
  title: { en: 'Voice of the Mead Hall', sv: 'Mjödhallens röst' },
  bio: {
    en: 'Eirik can turn any game of tafl into a forty-verse saga, and usually does. He plays with flair, strums between moves and rhymes every capture.',
    sv: 'Erik kan göra en saga på fyrtio verser av vilket taflparti som helst, och det gör han oftast också. Han spelar med stil, knäpper på lyran mellan dragen och rimmar på varje slag.',
  },
  lines: {
    greet: {
      en: ['Hail, hero! Shall our battle be sung for ages?', 'A new verse begins! Sit, sit!', 'Ahem. *strum* Behold, a worthy foe!', 'Welcome to my hall, where every move rhymes.', 'Let the skalds remember this day!'],
      sv: ['Hell dig, hjälte! Ska vår strid besjungas i evigheter?', 'En ny vers börjar! Sitt, sitt!', 'Ehum. *pling* Se, en värdig motståndare!', 'Välkommen till min hall, där varje drag rimmar.', 'Må skalderna minnas denna dag!'],
    },
    taunt: {
      en: ['Your piece is caught, alas, alack! It shall not ever wander back!', 'Oh, the drama! The tragedy! *strum*', 'That move deserves a mocking verse.', 'A captured piece, a happy skald!', 'Even the lyre is laughing!'],
      sv: ['Din pjäs är tagen, ack och ve! Den kommer aldrig mer att le!', 'Åh, dramatiken! Tragedin! *pling*', 'Det draget förtjänar en nidvisa.', 'En tagen pjäs, en glad skald!', 'Till och med lyran skrattar!'],
    },
    worried: {
      en: ['A sour note! A sour note!', 'This was not in my saga!', 'Oh no, oh woe, my hero falls...', 'I shall have to rewrite verse nine.', 'Clever! Too clever for a rhyme!'],
      sv: ['En falsk ton! En falsk ton!', 'Det här stod inte i min saga!', 'Ack och ve, min hjälte faller...', 'Nu får jag skriva om vers nio.', 'Listigt! För listigt för ett rim!'],
    },
    lose: {
      en: ['Alas! A tragedy in three acts!', 'I shall sing of YOUR victory, then. Grudgingly.', 'The king escapes, the skald laments...', 'Bravo! Even I could not have written it better.', 'My lyre weeps. Well, it twangs sadly.'],
      sv: ['Ack! En tragedi i tre akter!', 'Då får jag sjunga om DIN seger. Motvilligt.', 'Kungen flyr, skalden klagar...', 'Bravo! Inte ens jag kunde ha diktat det bättre.', 'Min lyra gråter. Nåja, den klingar sorgset.'],
    },
    win: {
      en: ['And so the saga ends: in my favour!', 'Sing, hall, sing! Eirik wins again!', 'A triumph worthy of forty verses!', 'Bow, bow, thank you, thank you!', 'Your king is trapped, my song is done!'],
      sv: ['Och så slutar sagan: till min fördel!', 'Sjung, hall, sjung! Erik vinner igen!', 'En triumf värd fyrtio verser!', 'Tack, tack, tack så mycket!', 'Din kung är fast, min sång är klar!'],
    },
  },
  color: '#2f7d4c',
  boss: false,
  height: 400,
  width: 300,
  head: { x: 0, y: -316, r: 60 },
  draw,
};
