// Hnefa! – film-specific procedural art: the hero (young thrall-born tafl
// prodigy), the völva, longships at sea, ravens, the snowy barrow, the
// fetter Gleipnir, a rune stone, fire, the tafl board, plus fallback scene
// and character painters used when an art module is missing.
//
// Characters drawn here use the same local convention as the art modules:
// centred on x = 0, feet on y = 0, extending upwards.
import {
  TAU, clamp, lerp, smooth, easeOut, easeInOut, easeOutBack, bump, noise1, mix, shade, rgba,
  ellipse, circle, blob, curve, limb, volume, vgrad, contactShadow, eye, brow, mouth, MOOD_FACE,
} from './art/kit.js';
import { hash, RUNE_KEYS, rune, runeRow, toRunes, glowRune, bloom, flicker } from './cinema-fx.js';

const INK = '#1d1410';

// ================================================================= the hero

export const HERO = { height: 400, width: 220, head: { x: 0, y: -316, r: 54 } };
const HC = {
  cloak: '#3f5f3c', cloakD: '#223322', cloakL: '#6b8a55',
  tunic: '#cdb58c', tunicD: '#9c8460', tunicL: '#e6d4ae',
  trim: '#9c3b2b', trim2: '#e2b85a',
  trousers: '#6b5440', trousersD: '#4a3a2c', wrap: '#d9ccb0', wrapD: '#a89878',
  shoe: '#3b2a1f', belt: '#4a3020', bronze: '#c89a46',
  skin: '#f1c6a0', skinD: '#d59a78', skinL: '#ffe2c8', blush: '#e88a7a',
  hair: '#a3482a', hairL: '#d9814a', hairD: '#5e2414', iris: '#5d8a46',
};

/**
 * Draw the hero. s: { t, pose: 'stand'|'walk'|'raise'|'kneel', poseK (0..1 blend into the pose),
 *   mood, look:{x,y}, blink, talk, wind (0..1), board (bool, default true), q (quality), king (raise: holds a king piece) }
 */
export function drawHero(ctx, s) {
  const t = s.t || 0, pose = s.pose || 'stand', k = clamp(s.poseK ?? 1);
  const kneel = pose === 'kneel' ? easeInOut(k) : 0;
  const raise = pose === 'raise' ? easeOutBack(k) : 0;
  const walking = pose === 'walk';
  const wph = t * 6.2;
  const bob = walking ? Math.abs(Math.sin(wph)) * 6 : 0;
  const breath = Math.sin(t * 1.8);
  const wind = s.wind ?? 0.4;
  const drop = kneel * 52 - bob;
  const lean = kneel * 0.08;
  const look = s.look || { x: 0, y: 0 };
  const face = MOOD_FACE[s.mood || 'idle'] || MOOD_FACE.idle;
  ctx.save();
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  contactShadow(ctx, 0, 0, 95, 16, 0.4);

  // ---- cloak behind
  const sw = Math.sin(t * 1.3) * 10 * wind + noise1(t * 0.9, 3) * 8 * wind;
  ctx.save();
  ctx.translate(0, drop);
  const cg = vgrad(ctx, -260, -40, [[0, HC.cloak], [1, HC.cloakD]]);
  blob(ctx, [[-58, -258], [58, -258], [78 + sw * 0.4, -150], [92 + sw, -60 + kneel * 30], [40 + sw * 0.8, -44 + kneel * 20], [-10 + sw * 0.6, -36 + kneel * 18], [-70 + sw * 0.7, -48 + kneel * 22], [-86 + sw * 0.6, -130]], 0.5);
  ctx.fillStyle = cg; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
  ctx.strokeStyle = rgba(HC.cloakD, 0.9); ctx.lineWidth = 3;
  for (const fx of [-50, -15, 30, 62]) { ctx.beginPath(); ctx.moveTo(fx * 0.7, -230); ctx.quadraticCurveTo(fx + sw * 0.3, -140, fx * 1.1 + sw * 0.7, -55 + kneel * 20); ctx.stroke(); }
  ctx.restore();

  // ---- legs
  const legW = 30;
  const drawLeg = (hx, hy, kx, ky, ax, ay, front) => {
    ctx.fillStyle = HC.trousers;
    limb(ctx, hx, hy, kx, ky, legW + 4, legW - 2, 0); ctx.fill(); ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.stroke();
    limb(ctx, kx, ky, ax, ay, legW - 2, legW - 8, 0);
    ctx.fillStyle = HC.wrap; ctx.fill(); ctx.stroke();
    // winingas: diagonal wrap bands
    ctx.save(); limb(ctx, kx, ky, ax, ay, legW - 2, legW - 8, 0); ctx.clip();
    ctx.strokeStyle = HC.wrapD; ctx.lineWidth = 3;
    const n = 6;
    for (let i = 0; i <= n; i++) {
      const yy = lerp(ky, ay, i / n), xx = lerp(kx, ax, i / n);
      ctx.beginPath(); ctx.moveTo(xx - 20, yy - 6); ctx.lineTo(xx + 20, yy + 6); ctx.stroke();
    }
    ctx.restore();
    // shoe
    ellipse(ctx, ax + (front ? 0 : 2), ay + 6, 20, 10);
    ctx.fillStyle = HC.shoe; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.15)'; ellipse(ctx, ax - 5, ay + 2, 8, 3); ctx.fill();
  };
  if (kneel > 0.01) {
    // screen-left leg: knee raised; screen-right: knee on the ground
    const hy = -112 + drop;
    drawLeg(24, hy, lerp(24, 30, kneel), lerp(-58, -6, kneel), lerp(26, 52, kneel), lerp(-12, -4, kneel), false);
    drawLeg(-24, hy, lerp(-24, -36, kneel), lerp(-58, -58, kneel), lerp(-26, -38, kneel), lerp(-12, -8, kneel), true);
  } else {
    const l1 = walking ? Math.max(0, Math.sin(wph)) * 16 : 0, l2 = walking ? Math.max(0, -Math.sin(wph)) * 16 : 0;
    drawLeg(-22, -112 + drop, -24, -58 + drop - l1 * 0.6, -25, -12 - l1, true);
    drawLeg(22, -112 + drop, 24, -58 + drop - l2 * 0.6, 25, -12 - l2, false);
  }

  ctx.save();
  ctx.translate(0, drop);
  ctx.rotate(lean);

  // ---- board arm (screen right) upper part, behind the board
  const board = s.board !== false;
  const shY = -246 + breath * 1.5;
  const boardArm = kneel > 0.5 ? null : true;
  if (boardArm) {
    ctx.fillStyle = HC.tunicD;
    limb(ctx, 60, shY, 84, -186, 30, 26, -4); ctx.fill(); ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.stroke();
  }

  // ---- tunic
  const tg = vgrad(ctx, -262, -92, [[0, HC.tunicL], [0.45, HC.tunic], [1, HC.tunicD]]);
  ctx.beginPath();
  ctx.moveTo(-50, -262 + breath);
  ctx.quadraticCurveTo(0, -270 + breath, 50, -262 + breath);
  ctx.quadraticCurveTo(66, -250, 64, -220);
  ctx.lineTo(58, -166);
  ctx.quadraticCurveTo(72, -120, 78, -94);
  ctx.quadraticCurveTo(0, -82, -78, -94);
  ctx.quadraticCurveTo(-72, -120, -58, -166);
  ctx.lineTo(-64, -220);
  ctx.quadraticCurveTo(-66, -250, -50, -262 + breath);
  ctx.closePath();
  ctx.fillStyle = tg; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
  // folds
  ctx.strokeStyle = rgba(HC.tunicD, 0.85); ctx.lineWidth = 2.5;
  for (const fx of [-40, -14, 16, 42]) { ctx.beginPath(); ctx.moveTo(fx * 0.8, -158); ctx.quadraticCurveTo(fx * 1.05, -128, fx * 1.25, -96); ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(-30, -236); ctx.quadraticCurveTo(-20, -205, -34, -178); ctx.stroke();
  // form shading: shadow side (screen right), wool speckle
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-50, -262 + breath); ctx.quadraticCurveTo(0, -270 + breath, 50, -262 + breath); ctx.quadraticCurveTo(66, -250, 64, -220);
  ctx.lineTo(58, -166); ctx.quadraticCurveTo(72, -120, 78, -94); ctx.quadraticCurveTo(0, -82, -78, -94); ctx.quadraticCurveTo(-72, -120, -58, -166);
  ctx.lineTo(-64, -220); ctx.quadraticCurveTo(-66, -250, -50, -262 + breath); ctx.closePath(); ctx.clip();
  const sg2 = ctx.createLinearGradient(-70, 0, 80, 0);
  sg2.addColorStop(0, 'rgba(255,240,210,0.18)'); sg2.addColorStop(0.55, 'rgba(0,0,0,0)'); sg2.addColorStop(1, 'rgba(60,35,10,0.35)');
  ctx.fillStyle = sg2; ctx.fillRect(-80, -270, 160, 180);
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(-80, -156, 160, 10);
  if ((s.q ?? 2) > 1) {
    ctx.fillStyle = 'rgba(90,70,40,0.18)';
    for (let i = 0; i < 70; i++) ctx.fillRect(-75 + hash(i, 21) * 150, -265 + hash(i, 22) * 170, 2.2, 1.2);
  }
  ctx.restore();
  // hem trim (tablet weave)
  const trim = (y0, x0, x1, curveAmt) => {
    ctx.save();
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(0, y0 + curveAmt, x1, y0);
    ctx.lineWidth = 11; ctx.strokeStyle = HC.trim; ctx.stroke();
    ctx.lineWidth = 1.5; ctx.strokeStyle = INK; ctx.stroke();
    ctx.fillStyle = HC.trim2;
    for (let i = 1; i < 13; i++) {
      const u = i / 13, x = lerp(x0, x1, u), y = y0 + curveAmt * 2 * u * (1 - u);
      ctx.beginPath(); ctx.moveTo(x - 3, y); ctx.lineTo(x, y - 3.5); ctx.lineTo(x + 3, y); ctx.lineTo(x, y + 3.5); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  };
  trim(-100, -76, 76, 12);
  // belt
  ctx.beginPath(); ctx.moveTo(-60, -170); ctx.quadraticCurveTo(0, -160, 60, -170); ctx.lineTo(61, -156); ctx.quadraticCurveTo(0, -146, -61, -156); ctx.closePath();
  ctx.fillStyle = HC.belt; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
  ctx.beginPath(); ctx.rect(-9, -168, 18, 15); ctx.fillStyle = HC.bronze; ctx.fill(); ctx.stroke();
  ctx.fillStyle = shade(HC.bronze, 0.5); ctx.fillRect(-6, -166, 4, 4);
  // belt pouch (swings)
  ctx.save(); ctx.translate(-38, -156); ctx.rotate(Math.sin(t * 2.1) * 0.08 * (walking ? 2 : 1));
  ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(12, 0); ctx.quadraticCurveTo(16, 26, 0, 30); ctx.quadraticCurveTo(-16, 26, -12, 0); ctx.closePath();
  ctx.fillStyle = '#7a5434'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-12, 4); ctx.quadraticCurveTo(0, 14, 12, 4); ctx.stroke();
  ctx.restore();

  // ---- board under the arm
  if (board && boardArm) {
    ctx.save();
    ctx.translate(88, -186); ctx.rotate(0.22 + Math.sin(t * 1.1) * 0.01);
    taflSlab(ctx, 0, 0, 64, 104);
    ctx.restore();
    // forearm over the board
    ctx.fillStyle = HC.tunic;
    limb(ctx, 84, -190, 52, -168, 25, 21, 6); ctx.fill(); ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.stroke();
    cuff(ctx, 56, -169, 52, -168);
    heroHand(ctx, 46, -168, Math.PI * 0.95, 1, 'grip');
  } else if (board && kneel > 0.5) {
    // the board lies on the ground beside the kneeling hero (drawn in parent space)
  }
  // kneeling: the board arm hangs, hand on the ground
  if (!boardArm) {
    ctx.fillStyle = HC.tunicD;
    limb(ctx, 58, shY, 74, -180, 30, 25, 4); ctx.fill(); ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.stroke();
    limb(ctx, 74, -180, 78, -118, 25, 21, 0); ctx.fill(); ctx.stroke();
    cuff(ctx, 77, -124, 78, -118);
    heroHand(ctx, 78, -110, Math.PI / 2, 1, 'rest');
  }

  // ---- free arm (screen left)
  {
    let ex, ey, hx, hy;
    if (raise > 0) {
      ex = lerp(-74, -86, raise); ey = lerp(-186, -310, raise);
      hx = lerp(-70, -66, raise); hy = lerp(-126, -398, raise);
    } else if (kneel > 0) {
      ex = lerp(-74, -70, kneel); ey = lerp(-186, -176, kneel);
      hx = lerp(-70, -40, kneel); hy = lerp(-126, -118, kneel);
    } else {
      const sway = walking ? Math.sin(wph) * 12 : Math.sin(t * 1.2) * 2;
      ex = -74 + sway * 0.3; ey = -186; hx = -72 + sway; hy = -126;
    }
    ctx.fillStyle = HC.tunic;
    limb(ctx, -58, shY, ex, ey, 30, 26, 4); ctx.fill(); ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.stroke();
    limb(ctx, ex, ey, hx, hy, 26, 21, 0); ctx.fillStyle = HC.tunicD; ctx.fill(); ctx.stroke();
    if (raise > 0.3 && s.king !== false) {
      // a golden king piece held high
      kingPiece(ctx, hx, hy - 26, 30, t);
      bloom(ctx, hx, hy - 36, 70 * raise, '#ffd97a', 0.35 * raise);
    }
    cuff(ctx, lerp(ex, hx, 0.82), lerp(ey, hy, 0.82), hx, hy);
    heroHand(ctx, hx, hy, Math.atan2(hy - ey, hx - ex), 1, raise > 0.3 ? 'grip' : 'rest');
  }

  // ---- cloak front edges + ring pin
  ctx.fillStyle = HC.cloak;
  blob(ctx, [[-50, -264], [-66, -250], [-70, -205], [-58, -226], [-36, -246]], 0.4); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
  blob(ctx, [[50, -264], [66, -250], [70, -205], [58, -226], [36, -246]], 0.4); ctx.fill(); ctx.stroke();
  // neckline trim
  ctx.beginPath(); ctx.moveTo(-26, -262); ctx.quadraticCurveTo(0, -236, 26, -262); ctx.lineWidth = 7; ctx.strokeStyle = HC.trim; ctx.stroke();
  ctx.lineWidth = 1.5; ctx.strokeStyle = INK; ctx.stroke();
  // ring pin
  ctx.beginPath(); ctx.arc(-44, -246, 9, 0, TAU); ctx.lineWidth = 3.5; ctx.strokeStyle = HC.bronze; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-50, -262); ctx.lineTo(-36, -228); ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = '#fff3c0'; circle(ctx, -47, -250, 2); ctx.fill();

  // ---- neck + head
  const hx0 = look.x * 3, hy0 = -316 + breath + (kneel > 0 ? kneel * 10 : 0);
  ctx.fillStyle = HC.skinD;
  ctx.beginPath(); ctx.rect(-14, -276 + breath, 28, 22); ctx.fill();
  ctx.save();
  ctx.translate(hx0, hy0);
  ctx.rotate(-look.x * 0.04 + kneel * 0.12 * 0);
  drawHeroHead(ctx, s, face, t, wind, kneel);
  ctx.restore();

  ctx.restore(); // drop/lean
  ctx.restore();
}

function drawHeroHead(ctx, s, face, t, wind, kneel) {
  const look = s.look || { x: 0, y: 0 };
  const lx = look.x * 6, ly = look.y * 4 + kneel * 6;
  const q = s.q ?? 2;
  // back hair
  const hw = Math.sin(t * 1.6) * 3 * wind;
  ctx.fillStyle = HC.hairD;
  blob(ctx, [[-58, 6], [-60, -30], [-44, -62], [-10, -76], [28, -72], [54, -50], [62, -14], [58, 14], [40, 4], [-40, 4]], 0.5);
  ctx.fill(); ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.stroke();
  // ears
  for (const sx of [-1, 1]) {
    ellipse(ctx, sx * 49 + lx * 0.3, 4, 9, 13); ctx.fillStyle = HC.skin; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
    ellipse(ctx, sx * 49 + lx * 0.3, 5, 4, 7); ctx.fillStyle = HC.skinD; ctx.fill();
  }
  // face shape
  blob(ctx, [[-48, -20], [-44, -50], [0, -60], [44, -50], [48, -20], [44, 18], [24, 44], [0, 52], [-24, 44], [-44, 18]], 0.5);
  ctx.fillStyle = volume(ctx, -6, -10, 62, HC.skin, 0.22, 0.2); ctx.fill();
  ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.stroke();
  // cheeks + freckles
  for (const sx of [-1, 1]) {
    const g = ctx.createRadialGradient(sx * 28 + lx, 22, 0, sx * 28 + lx, 22, 16);
    g.addColorStop(0, rgba(HC.blush, 0.55)); g.addColorStop(1, rgba(HC.blush, 0));
    ctx.fillStyle = g; ctx.fillRect(sx * 28 + lx - 16, 6, 32, 32);
  }
  if (q > 0) {
    ctx.fillStyle = 'rgba(150,80,45,0.55)';
    for (let i = 0; i < 14; i++) {
      const fx = (hash(i, 3) - 0.5) * 50 + lx, fy = 12 + hash(i, 4) * 14;
      if (Math.abs(fx - lx) < 6) continue;
      circle(ctx, fx, fy, 1.2 + hash(i, 5)); ctx.fill();
    }
  }
  // eyes
  const blink = s.blink || 0;
  for (const sx of [-1, 1]) {
    eye(ctx, sx * 19 + lx, 2 + ly, {
      r: 10.5, look: { x: look.x, y: look.y + kneel * 0.6 }, blink: Math.max(blink, kneel * 0.55), lidTop: face.lid, irisColor: HC.iris,
      skin: HC.skin, squint: face.squint || 0, ink: INK, lash: false,
    });
    brow(ctx, sx * 19 + lx, -17 + ly, 22, face.brow, face.tilt, sx, HC.hairD, 5);
  }
  // nose
  ctx.beginPath(); ctx.moveTo(lx + 2, 8 + ly); ctx.quadraticCurveTo(lx + 6, 18 + ly, lx - 1, 21 + ly);
  ctx.lineWidth = 2.5; ctx.strokeStyle = shade(HC.skinD, -0.2); ctx.stroke();
  // mouth
  const mood = s.mood || 'idle';
  const mShape = (mood === 'happy' || mood === 'win') && !(s.talk > 0.05) ? 'smile' : face.mouth;
  const mOpen = mood === 'win' ? 0.55 : mood === 'happy' ? 0.32 : (s.talk || 0);
  mouth(ctx, lx, 33 + ly, mood === 'win' ? 26 : 22, mShape, Math.max(mOpen, s.talk || 0), { ink: INK });
  // fringe + tousled locks
  const lock = (x, y, len, ang, wdt) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang + Math.sin(t * 2 + x) * 0.05 * wind);
    ctx.beginPath(); ctx.moveTo(-wdt, 0); ctx.quadraticCurveTo(-wdt * 0.4, len * 0.6, wdt * 0.3, len); ctx.quadraticCurveTo(wdt * 0.3, len * 0.4, wdt, 0); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();
  };
  const hg = vgrad(ctx, -80, -10, [[0, HC.hairL], [1, HC.hair]]);
  ctx.fillStyle = hg; ctx.lineWidth = 2.5; ctx.strokeStyle = INK;
  blob(ctx, [[-52, -22], [-50, -50], [-24, -72], [8, -78], [40, -66], [56, -36], [52, -18], [30, -36], [0, -40], [-28, -34]], 0.55);
  ctx.fill(); ctx.lineWidth = 3.5; ctx.stroke(); ctx.lineWidth = 2.5;
  lock(-40, -36, 30, 0.35, 10); lock(-20, -40, 30, 0.12, 11); lock(2, -42, 26, -0.08, 11); lock(24, -40, 28, -0.3, 10); lock(44, -32, 26, -0.45, 9);
  // soft curls on the crown (wind)
  ctx.fillStyle = HC.hair;
  for (const [cx0, cy0, rr] of [[-30, -66, 13], [-8, -76, 14], [16, -74, 13], [36, -60, 11]]) {
    ellipse(ctx, cx0 + hw * 0.4, cy0, rr, rr * 0.75, -0.3); ctx.fill(); ctx.stroke();
  }
  blob(ctx, [[-50, -40], [-46, -60], [-20, -74], [10, -76], [40, -62], [52, -40], [30, -48], [0, -52], [-28, -48]], 0.5);
  ctx.fillStyle = hg; ctx.fill();
  // highlight strands
  ctx.strokeStyle = rgba('#ffd2a0', 0.55); ctx.lineWidth = 2;
  for (const [a, b, c, d] of [[-30, -60, -12, -48], [-4, -68, 16, -56], [22, -62, 40, -46]]) { ctx.beginPath(); ctx.moveTo(a, b); ctx.quadraticCurveTo((a + c) / 2, b - 6, c, d); ctx.stroke(); }
  // side braid with a bead (screen left)
  ctx.save(); ctx.translate(-52, 2); ctx.rotate(0.08 + Math.sin(t * 1.4) * 0.06 * (wind + 0.3));
  ctx.fillStyle = HC.hair; ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
  for (let i = 0; i < 4; i++) { ellipse(ctx, i % 2 ? 2 : -2, 8 + i * 12, 6.5, 8, i % 2 ? 0.4 : -0.4); ctx.fill(); ctx.stroke(); }
  circle(ctx, 0, 58, 5.5); ctx.fillStyle = '#d7962e'; ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffe6a0'; circle(ctx, -1.5, 56.5, 1.6); ctx.fill();
  ctx.restore();
}

/** A sleeve cuff band (woven trim) across the arm near (x0, y0) pointing to (x1, y1). */
function cuff(ctx, x0, y0, x1, y1) {
  const a = Math.atan2(y1 - y0, x1 - x0);
  ctx.save(); ctx.translate(x0, y0); ctx.rotate(a);
  ctx.beginPath(); ctx.rect(-4, -12, 8, 24);
  ctx.fillStyle = HC.trim; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
  ctx.fillStyle = HC.trim2; for (let i = -1; i <= 1; i++) { ctx.fillRect(-1.5, i * 7 - 1.5, 3, 3); }
  ctx.restore();
}

/** A hand (mitten with thumb and finger lines) at (x, y), pointing along ang. mode: 'rest' | 'grip' | 'open'. */
export function heroHand(ctx, x, y, ang, sz = 1, mode = 'rest', skin = HC.skin) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang - Math.PI / 2); ctx.scale(sz, sz);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const grip = mode === 'grip';
  // palm + fingers (pointing down = +y)
  ctx.beginPath();
  ctx.moveTo(-10, -6);
  ctx.quadraticCurveTo(-13, 6, -11, grip ? 10 : 16);
  ctx.quadraticCurveTo(-4, grip ? 15 : 22, 4, grip ? 14 : 20);
  ctx.quadraticCurveTo(12, grip ? 10 : 14, 11, 2);
  ctx.quadraticCurveTo(10, -7, 0, -9);
  ctx.closePath();
  ctx.fillStyle = volume(ctx, -2, 2, 16, skin, 0.25, 0.25); ctx.fill();
  ctx.lineWidth = 2.8; ctx.strokeStyle = INK; ctx.stroke();
  // finger separations
  ctx.lineWidth = 1.4; ctx.strokeStyle = rgba(HC.skinD, 0.9);
  for (const fx of [-5, 0, 5]) { ctx.beginPath(); ctx.moveTo(fx, grip ? 6 : 10); ctx.lineTo(fx + 0.5, grip ? 12 : 19); ctx.stroke(); }
  // thumb
  ctx.beginPath(); ctx.moveTo(9, -2); ctx.quadraticCurveTo(17, 2, 15, 10); ctx.quadraticCurveTo(12, 12, 9, 6);
  ctx.fillStyle = skin; ctx.fill(); ctx.lineWidth = 2.4; ctx.strokeStyle = INK; ctx.stroke();
  ctx.restore();
}

/** Tafl board seen as a slab (under the arm): w x h centred at (x, y). */
export function taflSlab(ctx, x, y, w, h) {
  ctx.save();
  ctx.translate(x, y);
  // thickness
  ctx.beginPath(); ctx.rect(-w / 2 + 6, -h / 2 + 6, w, h); ctx.fillStyle = '#4a2c16'; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
  ctx.beginPath(); ctx.rect(-w / 2, -h / 2, w, h);
  ctx.fillStyle = vgrad(ctx, -h / 2, h / 2, [[0, '#b77d43'], [1, '#8a5528']]); ctx.fill(); ctx.stroke();
  // grid
  ctx.strokeStyle = 'rgba(60,30,10,0.75)'; ctx.lineWidth = 1.4;
  const n = 7, cw = (w - 10) / n, ch = (h - 10) / n;
  for (let i = 0; i <= n; i++) {
    ctx.beginPath(); ctx.moveTo(-w / 2 + 5 + i * cw, -h / 2 + 5); ctx.lineTo(-w / 2 + 5 + i * cw, h / 2 - 5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-w / 2 + 5, -h / 2 + 5 + i * ch); ctx.lineTo(w / 2 - 5, -h / 2 + 5 + i * ch); ctx.stroke();
  }
  // throne + corners
  ctx.fillStyle = 'rgba(120,40,20,0.6)';
  ctx.fillRect(-cw / 2, -ch / 2, cw, ch);
  // a few pegs
  for (const [i, j, c] of [[3, 3, '#f2d27a'], [3, 1, '#e8dcc0'], [1, 3, '#e8dcc0'], [5, 3, '#e8dcc0'], [0, 3, '#3a2a22'], [6, 3, '#3a2a22'], [3, 6, '#3a2a22']]) {
    circle(ctx, -w / 2 + 5 + (i + 0.5) * cw, -h / 2 + 5 + (j + 0.5) * ch, Math.min(cw, ch) * 0.32);
    ctx.fillStyle = c; ctx.fill(); ctx.lineWidth = 1; ctx.stroke();
  }
  // highlight
  ctx.fillStyle = 'rgba(255,230,180,0.18)'; ctx.fillRect(-w / 2, -h / 2, w, 6);
  ctx.restore();
}

/** Small golden king figurine (hnefi) centred at (x, y) with height hgt. */
export function kingPiece(ctx, x, y, hgt, t = 0) {
  ctx.save(); ctx.translate(x, y);
  const s = hgt / 60;
  ctx.scale(s, s);
  ctx.lineWidth = 3; ctx.strokeStyle = '#3a2208';
  ctx.beginPath(); ctx.moveTo(-18, 30); ctx.lineTo(18, 30); ctx.quadraticCurveTo(14, 6, 9, -6); ctx.lineTo(-9, -6); ctx.quadraticCurveTo(-14, 6, -18, 30); ctx.closePath();
  ctx.fillStyle = vgrad(ctx, -10, 30, [[0, '#ffe7a0'], [0.5, '#e0a83a'], [1, '#8a5a14']]); ctx.fill(); ctx.stroke();
  circle(ctx, 0, -16, 12); ctx.fillStyle = volume(ctx, 0, -16, 12, '#e8b84a', 0.5, 0.4); ctx.fill(); ctx.stroke();
  // crown
  ctx.beginPath(); ctx.moveTo(-11, -24); ctx.lineTo(-11, -36); ctx.lineTo(-5, -30); ctx.lineTo(0, -40); ctx.lineTo(5, -30); ctx.lineTo(11, -36); ctx.lineTo(11, -24); ctx.closePath();
  ctx.fillStyle = '#ffd34a'; ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.85)'; circle(ctx, -4, -20, 3); ctx.fill();
  const sp = 0.5 + 0.5 * Math.sin(t * 5);
  ctx.globalAlpha = sp; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(8, -46); ctx.lineTo(10, -40); ctx.lineTo(16, -38); ctx.lineTo(10, -36); ctx.lineTo(8, -30); ctx.lineTo(6, -36); ctx.lineTo(0, -38); ctx.lineTo(6, -40); ctx.closePath(); ctx.fill();
  ctx.restore();
}

// ================================================================= the völva

export const VOLVA = { height: 430, head: { x: 0, y: -330, r: 50 } };
/** The seeress: hooded blue cloak, bead strings, staff with a bronze basket, one hand raised. s: { t, cast (0..1), fire (light colour) } */
export function drawVolva(ctx, s) {
  const t = s.t || 0, cast = clamp(s.cast ?? 0), fire = s.fire || '#ff9a40';
  const br = Math.sin(t * 1.4) * 2;
  ctx.save();
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  contactShadow(ctx, 0, 0, 130, 18, 0.5);
  // staff (behind, screen right)
  ctx.save(); ctx.translate(92, 0); ctx.rotate(0.05);
  ctx.fillStyle = '#3d2817'; ctx.fillRect(-6, -470, 12, 470);
  ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.strokeRect(-6, -470, 12, 470);
  // bronze basket top
  ctx.translate(0, -488);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI;
    ctx.beginPath(); ctx.moveTo(0, 22); ctx.quadraticCurveTo(Math.cos(a) * 30, -10, 0, -26);
    ctx.lineWidth = 4; ctx.strokeStyle = '#b8873a'; ctx.stroke();
  }
  circle(ctx, 0, -28, 6); ctx.fillStyle = '#e0b058'; ctx.fill();
  bloom(ctx, 0, 0, 60, '#ffd27a', 0.25 + cast * 0.4);
  ctx.restore();
  // cloak body
  const cg = vgrad(ctx, -380, 0, [[0, '#2b3a5e'], [0.6, '#1d2742'], [1, '#121829']]);
  blob(ctx, [[0, -392], [52, -370], [70, -300], [96, -180], [122, -10], [60, 6], [0, 2], [-60, 6], [-124, -10], [-98, -180], [-70, -300], [-52, -370]], 0.45);
  ctx.fillStyle = cg; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
  // fire rim light on the left edge
  ctx.save(); ctx.clip();
  const rg = ctx.createLinearGradient(-130, 0, -40, 0);
  rg.addColorStop(0, rgba(fire, 0.55)); rg.addColorStop(1, rgba(fire, 0));
  ctx.fillStyle = rg; ctx.fillRect(-130, -400, 100, 420);
  // folds
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 4;
  for (const fx of [-70, -30, 20, 60]) { ctx.beginPath(); ctx.moveTo(fx * 0.4, -290); ctx.quadraticCurveTo(fx * 0.9, -150, fx * 1.3, 0); ctx.stroke(); }
  ctx.restore();
  // fur collar
  ctx.fillStyle = '#5c4a3a';
  blob(ctx, [[-64, -296], [-30, -280], [0, -276], [30, -280], [64, -296], [50, -262], [0, -250], [-50, -262]], 0.5); ctx.fill();
  ctx.strokeStyle = '#2a2018'; ctx.lineWidth = 2;
  for (let i = 0; i < 26; i++) { const x = -60 + i * 4.8; ctx.beginPath(); ctx.moveTo(x, -290 + Math.abs(x) * 0.12); ctx.lineTo(x + 2, -262 + Math.abs(x) * 0.05); ctx.stroke(); }
  // bead strings
  const beads = ['#d99a2e', '#3a8fb0', '#c94a3a', '#e8dcc0', '#2f6f4f'];
  for (let r = 0; r < 3; r++) {
    for (let i = 0; i <= 12; i++) {
      const u = i / 12, x = lerp(-40, 40, u), y = -246 + r * 16 + Math.sin(u * Math.PI) * (26 + r * 8) + br * 0.3;
      circle(ctx, x, y, 3.6); ctx.fillStyle = beads[(i + r) % beads.length]; ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.6)'; circle(ctx, x - 1, y - 1, 1.1); ctx.fill();
    }
  }
  // oval brooches
  for (const sx of [-1, 1]) { ellipse(ctx, sx * 42, -250, 13, 18); ctx.fillStyle = volume(ctx, sx * 42, -250, 18, '#c29440'); ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke(); }
  // hood
  blob(ctx, [[0, -420], [44, -404], [64, -350], [58, -290], [30, -300], [0, -304], [-30, -300], [-58, -290], [-64, -350], [-44, -404]], 0.5);
  ctx.fillStyle = vgrad(ctx, -420, -290, [[0, '#33456e'], [1, '#1b2440']]); ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
  // face in shadow, lit from below by the fire
  blob(ctx, [[-32, -370], [32, -370], [38, -330], [26, -300], [0, -292], [-26, -300], [-38, -330]], 0.5);
  const fg = vgrad(ctx, -375, -292, [[0, '#120e14'], [0.45, '#3c2a26'], [1, mix('#c98a5a', fire, 0.3)]]);
  ctx.fillStyle = fg; ctx.fill();
  // eyes: glowing pale when casting
  for (const sx of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(sx * 20 - 8, -340); ctx.quadraticCurveTo(sx * 20, -344, sx * 20 + 8, -340);
    ctx.lineWidth = 2.5; ctx.strokeStyle = '#0a0608'; ctx.stroke();
    if (cast > 0.05) { bloom(ctx, sx * 20, -339, 18, '#bfe6ff', cast * 0.8); circle(ctx, sx * 20, -339, 3); ctx.fillStyle = rgba('#e8f8ff', cast); ctx.fill(); }
  }
  // nose + mouth lit
  ctx.beginPath(); ctx.moveTo(0, -336); ctx.quadraticCurveTo(5, -322, 0, -316); ctx.strokeStyle = 'rgba(30,15,10,0.8)'; ctx.lineWidth = 2.5; ctx.stroke();
  const mo = s.talk ? Math.abs(Math.sin(t * 11)) * 4 : 0;
  ctx.beginPath(); ctx.moveTo(-9, -305); ctx.quadraticCurveTo(0, -303 + mo, 9, -305); ctx.stroke();
  // grey hair strands from the hood
  ctx.strokeStyle = '#a8a6a2'; ctx.lineWidth = 3;
  for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(sx * (34 + i * 4), -360); ctx.quadraticCurveTo(sx * (40 + i * 5), -320, sx * (36 + i * 6) + Math.sin(t + i) * 2, -280 + i * 8); ctx.stroke(); }
  // raised hand (screen left), palm up, casting runes
  const hx = lerp(-60, -118, cast), hy = lerp(-190, -300, cast);
  ctx.fillStyle = '#1d2742';
  limb(ctx, -54, -270, lerp(-80, -110, cast), lerp(-210, -240, cast), 34, 28, 0); ctx.fill(); ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.stroke();
  limb(ctx, lerp(-80, -110, cast), lerp(-210, -240, cast), hx, hy, 28, 20, 0); ctx.fill(); ctx.stroke();
  ellipse(ctx, hx, hy - 6, 13, 10); ctx.fillStyle = mix('#c99a7a', fire, 0.25); ctx.fill(); ctx.stroke();
  // hand on the staff
  circle(ctx, 88, -230, 13); ctx.fillStyle = '#b88a6a'; ctx.fill(); ctx.stroke();
  ctx.restore();
  return { hand: { x: hx, y: hy - 20 } };
}

// ================================================================= fire

/** Layered fire tongues at (x, y) (base), size = height in px. */
export function fire(ctx, x, y, size, t, o = {}) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  bloom(ctx, x, y - size * 0.3, size * 2.2 * flicker(t), o.glow || '#ff8a30', 0.35);
  const layers = [['#a3260f', 1, 0.9], ['#ff6a1a', 0.8, 0.85], ['#ffb43a', 0.6, 0.9], ['#fff1b0', 0.35, 0.95]];
  for (let L = 0; L < layers.length; L++) {
    const [c, sc, al] = layers[L];
    const n = 5;
    for (let i = 0; i < n; i++) {
      const ph = t * (3.2 + i * 0.7) + i * 2.3 + L;
      const fx = x + (i - (n - 1) / 2) * size * 0.16 * sc;
      const hh = size * sc * (0.55 + 0.45 * (0.5 + 0.5 * Math.sin(ph))) * (i === 2 ? 1.2 : 0.85);
      const ww = size * 0.16 * sc;
      const sway = Math.sin(ph * 1.3) * size * 0.06;
      ctx.beginPath();
      ctx.moveTo(fx - ww, y);
      ctx.quadraticCurveTo(fx - ww * 1.1, y - hh * 0.5, fx + sway, y - hh);
      ctx.quadraticCurveTo(fx + ww * 1.1, y - hh * 0.45, fx + ww, y);
      ctx.closePath();
      ctx.globalAlpha = al * 0.55;
      ctx.fillStyle = c; ctx.fill();
    }
  }
  ctx.restore();
}

// ================================================================= sea + ships

/** A band of sea from y0 to the bottom; o: { top, bottom, t, storm, light (colour of sky light), alpha } */
export function sea(ctx, w, h, y0, t, o = {}) {
  const top = o.top || '#2b4a5c', bot = o.bottom || '#0c1a24', light = o.light || '#cfe6ee';
  const storm = o.storm ?? 0, k = Math.min(w, h) / 900, al = o.alpha ?? 1;
  ctx.fillStyle = vgrad(ctx, y0, h, [[0, mix(top, light, 0.25)], [0.15, top], [1, bot]]);
  ctx.fillRect(0, y0, w, h - y0);
  const rows = 14;
  ctx.save();
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  for (let r = 0; r < rows; r++) {
    const u = (r + 1) / rows, y = y0 + Math.pow(u, 1.7) * (h - y0) * 1.02;
    const amp = (1.2 + u * 12) * k * (1 + storm * 1.6);
    const lam = (60 + u * 340) * k * (1 + storm * 0.25);
    const ph = t * (0.7 + storm * 0.7) * (0.7 + u * 0.6) + r * 2.3;
    const step = Math.max(3, lam / 18);
    const wave = (x) => y + amp * (0.7 * Math.sin((x / lam) * TAU + ph) + 0.3 * Math.sin((x / (lam * 0.53)) * TAU - ph * 1.2 + r))
      - amp * 0.5 * storm * Math.pow(0.5 + 0.5 * Math.sin((x / lam) * TAU + ph + 0.6), 6);
    const pts = [];
    for (let x = -step * 2; x <= w + step * 2; x += step) pts.push([x, wave(x)]);
    const trace = () => { ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length - 1; i++) { const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2; ctx.quadraticCurveTo(pts[i][0], pts[i][1], mx, my); } };
    ctx.beginPath(); trace();
    ctx.lineTo(w + step * 3, h + 2); ctx.lineTo(-step * 3, h + 2); ctx.closePath();
    const c0 = mix(top, bot, Math.min(1, u * 0.85));
    const g = ctx.createLinearGradient(0, y - amp, 0, y + amp * 3 + (h - y0) * 0.06);
    g.addColorStop(0, mix(c0, light, 0.1 + storm * 0.05)); g.addColorStop(0.35, c0); g.addColorStop(1, shade(c0, -0.1));
    ctx.fillStyle = g; ctx.fill();
    // broken crest highlights: soft, dashed, only along part of each row
    const dash = lam * (0.25 + 0.2 * hash(r, 9)), gap = lam * (0.35 + 0.4 * hash(r, 10));
    ctx.setLineDash([dash, gap]); ctx.lineDashOffset = -t * lam * 0.08 * (r % 2 ? 1 : -1) + r * 37;
    ctx.strokeStyle = rgba(storm > 0.5 ? '#eef6f8' : light, (0.05 + u * 0.12) * (0.6 + storm * 0.7) * al);
    ctx.lineWidth = Math.max(1, (0.6 + u * 1.8 + storm * u * 2.4) * k);
    ctx.beginPath(); trace(); ctx.stroke();
    ctx.setLineDash([]);
  }
  // scattered foam flecks / glints
  const nF = Math.round(60 * (0.4 + storm));
  for (let i = 0; i < nF; i++) {
    const u = 0.15 + hash(i, 501) * 0.85, x = ((hash(i, 502) * w + t * (8 + 20 * storm) * k * (hash(i, 503) - 0.5)) % w + w) % w;
    const yy = y0 + Math.pow(u, 1.7) * (h - y0), tw = 0.5 + 0.5 * Math.sin(t * (1.5 + hash(i, 504) * 2) + i);
    ctx.fillStyle = rgba(light, (0.08 + 0.18 * storm) * tw * al);
    ellipse(ctx, x, yy, (3 + u * 14) * k * (1 + storm), (0.6 + u * 1.6) * k); ctx.fill();
  }
  ctx.restore();
}

/**
 * Longship in side view, prow to the right, waterline at (x, y), length L.
 * o: { t, sail: [c1, c2] stripes, black (bool: Hrafn's ship), oars, shields:[...], banner (raven banner), torn 0..1,
 *      tint (silhouette colour), tintA (0..1), rock (amplitude rad), wake }
 */
export function longship(ctx, x, y, L, o = {}) {
  const t = o.t || 0, s = L / 600;
  const rock = Math.sin(t * 1.1) * (o.rock ?? 0.03), heave = Math.sin(t * 1.3 + 1) * 6 * s * (o.heave ?? 1);
  ctx.save();
  ctx.translate(x, y + heave);
  ctx.rotate(rock);
  ctx.scale(s, s);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const black = !!o.black;
  const wood = black ? '#1e1a1c' : '#6a4024', woodL = black ? '#3a3236' : '#9a6638', woodD = black ? '#0c0a0c' : '#3a2010';
  // mast + yard + sail (behind hull)
  ctx.fillStyle = woodD; ctx.fillRect(-8, -430, 16, 400);
  const sailW = 300, sailH = 230, sy = -410, torn = clamp(o.torn ?? 0);
  ctx.save();
  ctx.translate(0, sy);
  const belly = 26 + Math.sin(t * 0.9) * 6;
  const sailPath = () => {
    ctx.beginPath();
    ctx.moveTo(-sailW / 2, 0);
    ctx.lineTo(sailW / 2, 0);
    ctx.quadraticCurveTo(sailW / 2 + belly, sailH * 0.55, sailW / 2 - 10, sailH);
    if (torn > 0) {
      for (let i = 1; i <= 8; i++) { const u = i / 8; ctx.lineTo(lerp(sailW / 2 - 10, -sailW / 2 + 10, u), sailH - (i % 2 ? torn * 70 * hash(i, 9) + 10 * torn : 0)); }
    } else ctx.lineTo(-sailW / 2 + 10, sailH);
    ctx.quadraticCurveTo(-sailW / 2 + belly * 0.6, sailH * 0.55, -sailW / 2, 0);
    ctx.closePath();
  };
  sailPath();
  const stripes = o.sail || (black ? ['#1a1618', '#2a2226'] : ['#b23a2e', '#efe3c8']);
  ctx.save(); ctx.clip();
  const nS = 7;
  for (let i = 0; i < nS; i++) {
    ctx.fillStyle = stripes[i % stripes.length];
    ctx.fillRect(-sailW / 2 - 40 + i * (sailW + 80) / nS, -10, (sailW + 80) / nS + 1, sailH + 20);
  }
  // sail shading
  const sg = ctx.createLinearGradient(-sailW / 2, 0, sailW / 2, 0);
  sg.addColorStop(0, 'rgba(0,0,0,0.35)'); sg.addColorStop(0.55, 'rgba(255,255,255,0.08)'); sg.addColorStop(1, 'rgba(0,0,0,0.3)');
  ctx.fillStyle = sg; ctx.fillRect(-sailW, -10, sailW * 2, sailH + 20);
  if (black) {
    // raven emblem on the black sail
    ctx.fillStyle = '#5a1a1a';
    ravenShape(ctx, 0, sailH * 0.48, 1.6, 0.3, 1);
  }
  ctx.restore();
  ctx.lineWidth = 4; ctx.strokeStyle = INK; sailPath(); ctx.stroke();
  // yard
  ctx.fillStyle = woodL; ctx.fillRect(-sailW / 2 - 20, -8, sailW + 40, 12); ctx.strokeRect(-sailW / 2 - 20, -8, sailW + 40, 12);
  ctx.restore();
  // rigging
  ctx.strokeStyle = 'rgba(30,20,10,0.8)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, -432); ctx.lineTo(270, -70); ctx.moveTo(0, -432); ctx.lineTo(-260, -70); ctx.stroke();
  // banner on the mast top
  if (o.banner) {
    ctx.save(); ctx.translate(0, -440);
    const fl = Math.sin(t * 4) * 6;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(40, -6 + fl, 90, 10 + fl); ctx.quadraticCurveTo(50, 30, 0, 50); ctx.closePath();
    ctx.fillStyle = '#e8dcc0'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
    ctx.fillStyle = '#141018'; ravenShape(ctx, 34, 22, 0.42, 0.4 + Math.sin(t * 4) * 0.1, 1);
    ctx.restore();
  }
  // oars
  if (o.oars !== false) {
    ctx.strokeStyle = woodD; ctx.lineWidth = 5;
    for (let i = 0; i < 9; i++) {
      const ox = -200 + i * 46, ph = t * 2.2 + i * 0.15;
      ctx.beginPath(); ctx.moveTo(ox, -46); ctx.lineTo(ox - 60 + Math.sin(ph) * 30, 40 + Math.cos(ph) * 10); ctx.stroke();
    }
  }
  // hull
  const hull = () => {
    ctx.beginPath();
    ctx.moveTo(-300, -120);
    ctx.bezierCurveTo(-282, -40, -250, 10, -170, 16);
    ctx.lineTo(170, 16);
    ctx.bezierCurveTo(250, 10, 282, -40, 300, -120);
    ctx.lineTo(286, -122);
    ctx.bezierCurveTo(260, -70, 230, -54, 160, -52);
    ctx.lineTo(-160, -52);
    ctx.bezierCurveTo(-230, -54, -260, -70, -286, -122);
    ctx.closePath();
  };
  hull();
  ctx.fillStyle = vgrad(ctx, -120, 16, [[0, woodL], [0.5, wood], [1, woodD]]); ctx.fill();
  ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.stroke();
  // strakes
  ctx.save(); hull(); ctx.clip();
  ctx.strokeStyle = rgba(black ? '#000000' : '#2a1408', 0.6); ctx.lineWidth = 2.5;
  for (let i = 1; i < 5; i++) {
    const k = i / 5;
    ctx.beginPath(); ctx.moveTo(-300, lerp(-122, 16, k) - 30 * (1 - k)); ctx.bezierCurveTo(-240, lerp(-60, 16, k), 240, lerp(-60, 16, k), 300, lerp(-122, 16, k) - 30 * (1 - k)); ctx.stroke();
  }
  // rivets
  ctx.fillStyle = 'rgba(220,200,150,0.35)';
  for (let i = 0; i < 24; i++) { circle(ctx, -180 + i * 15.6, -36, 1.8); ctx.fill(); }
  ctx.restore();
  // shields along the rail
  const sh = o.shields || (black ? ['#1a1a1a', '#8a1c1c', '#c8a040'] : ['#b8322a', '#e8c048', '#2e5c8a', '#efe3c8']);
  for (let i = 0; i < 11; i++) {
    const sx = -200 + i * 40;
    circle(ctx, sx, -58, 19); ctx.fillStyle = sh[i % sh.length]; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sx - 19, -58); ctx.lineTo(sx + 19, -58); ctx.moveTo(sx, -77); ctx.lineTo(sx, -39); ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 2; ctx.stroke();
    circle(ctx, sx, -58, 6); ctx.fillStyle = black ? '#9a7a3a' : '#9a9aa0'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke();
  }
  // dragon prow (right) and curled stern (left)
  ctx.save(); ctx.translate(294, -126);
  ctx.beginPath();
  ctx.moveTo(-8, 8); ctx.quadraticCurveTo(10, -40, -4, -80); ctx.quadraticCurveTo(-10, -104, 10, -118);
  ctx.lineTo(40, -112); ctx.lineTo(28, -102); ctx.lineTo(42, -96); ctx.quadraticCurveTo(18, -90, 12, -74);
  ctx.quadraticCurveTo(26, -40, 10, 8); ctx.closePath();
  ctx.fillStyle = woodL; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
  circle(ctx, 14, -108, 3.5); ctx.fillStyle = black ? '#ff4a2a' : '#f2d27a'; ctx.fill();
  if (black) bloom(ctx, 14, -108, 22, '#ff4a2a', 0.6);
  ctx.restore();
  ctx.save(); ctx.translate(-294, -126);
  ctx.beginPath(); ctx.moveTo(8, 8); ctx.quadraticCurveTo(-14, -50, 4, -86); ctx.quadraticCurveTo(22, -104, 2, -112); ctx.quadraticCurveTo(-12, -108, -6, -96);
  ctx.lineWidth = 12; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 7; ctx.strokeStyle = woodL; ctx.stroke();
  ctx.restore();
  // tint (fog / silhouette)
  ctx.restore();
  if (o.wake !== false) {
    ctx.save(); ctx.translate(x, y + heave);
    ctx.strokeStyle = 'rgba(230,240,245,0.35)'; ctx.lineWidth = Math.max(1, 3 * s);
    for (let i = 0; i < 4; i++) {
      ctx.beginPath(); ctx.ellipse(-L * 0.1 * i, 6 * s, L * (0.5 + i * 0.08), 8 * s * (1 + i), 0, 0, Math.PI); ctx.globalAlpha = 0.5 - i * 0.1; ctx.stroke();
    }
    ctx.restore();
  }
}

// ================================================================= ravens

/** Raven silhouette centred at (x, y), scale sc, flap phase f (0 = wings up .. 1 = down), dir (1 right, -1 left). */
export function ravenShape(ctx, x, y, sc, f = 0.5, dir = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(sc * dir, sc);
  const wy = lerp(-36, 30, f);
  const wing = (dx, k) => {
    const yy = wy * k;
    ctx.beginPath();
    ctx.moveTo(10 + dx, -3);
    ctx.quadraticCurveTo(8 + dx, yy * 0.45 - 6, 2 + dx, yy);
    ctx.lineTo(-3 + dx, yy * 0.93); ctx.lineTo(-2 + dx, yy * 0.8); ctx.lineTo(-8 + dx, yy * 0.84); ctx.lineTo(-7 + dx, yy * 0.7);
    ctx.lineTo(-13 + dx, yy * 0.72); ctx.lineTo(-12 + dx, yy * 0.56);
    ctx.quadraticCurveTo(-14 + dx, yy * 0.25, -8 + dx, 0);
    ctx.closePath(); ctx.fill();
  };
  const base = ctx.fillStyle;
  ctx.fillStyle = shade(typeof base === 'string' && base[0] === '#' ? base : '#0d0b12', 0.12);
  wing(-6, 0.85); // far wing
  ctx.fillStyle = base;
  // body
  ctx.beginPath(); ctx.ellipse(0, 0, 21, 7.5, -0.06, 0, TAU); ctx.fill();
  // head + beak
  ctx.beginPath(); ctx.arc(21, -3, 7, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.moveTo(26, -6); ctx.quadraticCurveTo(36, -5, 40, -1); ctx.lineTo(27, 1); ctx.closePath(); ctx.fill();
  // wedge tail
  ctx.beginPath(); ctx.moveTo(-16, -3); ctx.lineTo(-36, -7); ctx.lineTo(-40, 0); ctx.lineTo(-36, 7); ctx.lineTo(-16, 4); ctx.closePath(); ctx.fill();
  wing(0, 1); // near wing
  ctx.restore();
}

/** Flock of ravens crossing the frame. o: { n, from:[x,y], to:[x,y] (fractions), t0, dur, size, color, seed, spread } */
export function ravens(ctx, w, h, t, o = {}) {
  const n = o.n ?? 9, seed = o.seed ?? 4, u = Math.min(w, h);
  const [fx, fy] = o.from || [-0.1, 0.4], [tx, ty] = o.to || [1.1, 0.2];
  const dur = o.dur ?? 4, t0 = o.t0 ?? 0;
  ctx.fillStyle = o.color || '#0d0b12';
  for (let i = 0; i < n; i++) {
    const lt = (t - t0 - hash(i, seed) * dur * 0.35) / dur;
    if (lt < 0 || lt > 1) continue;
    const sp = o.spread ?? 0.15;
    const ox = (hash(i, seed + 1) - 0.5) * sp * w, oy = (hash(i, seed + 2) - 0.5) * sp * h;
    const x = lerp(fx * w, tx * w, lt) + ox + Math.sin(lt * 6 + i) * u * 0.01;
    const y = lerp(fy * h, ty * h, lt) + oy + Math.sin(lt * 9 + i * 2) * u * 0.015;
    const scl = (o.size ?? 1) * u * 0.0011 * (0.6 + hash(i, seed + 3) * 0.7) * lerp(1, o.grow ?? 1, lt);
    const flap = 0.5 + 0.5 * Math.sin(t * (9 + hash(i, seed + 4) * 4) + i);
    ravenShape(ctx, x, y, scl, flap, tx > fx ? 1 : -1);
  }
}

// ================================================================= barrow (burial mound)

/** Outline of the burial mound (path only). */
/** Continue the current path smoothly through pts (lineTo the first point, then Catmull-Rom beziers). */
export function splineTo(ctx, pts, tension = 0.5) {
  ctx.lineTo(pts[0][0], pts[0][1]);
  const t = tension / 3;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    ctx.bezierCurveTo(p1[0] + (p2[0] - p0[0]) * t, p1[1] + (p2[1] - p0[1]) * t, p2[0] - (p3[0] - p1[0]) * t, p2[1] - (p3[1] - p1[1]) * t, p2[0], p2[1]);
  }
}
export function barrowPath(ctx, cx, gy, W) {
  const H = W * 0.28, n = 40, pts = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n, v = 2 * u - 1;
    const prof = Math.pow(Math.max(0, 1 - v * v), 0.62) * (1 - 0.12 * Math.pow(Math.abs(v), 3));
    const bumpy = 1 + 0.025 * Math.sin(u * 11 + 1.3) + 0.012 * Math.sin(u * 29);
    pts.push([cx + v * W / 2, gy - prof * H * bumpy]);
  }
  ctx.moveTo(cx - W / 2 - W * 0.02, gy);
  splineTo(ctx, pts);
  ctx.lineTo(cx + W / 2 + W * 0.02, gy);
  ctx.closePath();
}
function stoneShip(ctx, cx, gy, W, H, glow, gc, back) {
  const n = 14;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + 0.12;
    const sy = Math.sin(a);
    if (back !== (sy < 0)) continue;
    const sx = cx + Math.cos(a) * W * 0.6, syy = gy + sy * W * 0.07 + W * 0.01;
    const depth = (sy + 1) / 2; // 0 back .. 1 front
    const sc = lerp(0.6, 1.1, depth) * (Math.abs(Math.cos(a)) > 0.95 ? 1.5 : 1);
    const sh = H * (0.22 + hash(i, 80) * 0.12) * sc, sw = W * 0.022 * sc;
    ctx.beginPath();
    ctx.moveTo(sx - sw, syy); ctx.lineTo(sx - sw * 0.9, syy - sh * 0.8); ctx.quadraticCurveTo(sx - sw * 0.3, syy - sh * 1.06, sx + sw * 0.6, syy - sh * 0.95); ctx.lineTo(sx + sw, syy); ctx.closePath();
    ctx.fillStyle = vgrad(ctx, syy - sh, syy, [[0, mix('#8d97a8', '#3a404c', 1 - depth)], [0.3, mix('#4c5462', '#2a2e38', 1 - depth)], [1, '#16191f']]); ctx.fill();
    ctx.strokeStyle = '#0a0c10'; ctx.lineWidth = Math.max(1, W * 0.0025); ctx.stroke();
    // snow cap
    ctx.beginPath(); ctx.moveTo(sx - sw * 0.9, syy - sh * 0.82); ctx.quadraticCurveTo(sx - sw * 0.3, syy - sh * 1.1, sx + sw * 0.65, syy - sh * 0.95); ctx.quadraticCurveTo(sx, syy - sh * 0.88, sx - sw * 0.9, syy - sh * 0.82);
    ctx.fillStyle = '#d6e0ee'; ctx.fill();
    if (glow > 0.2) glowRune(ctx, RUNE_KEYS[(i * 3) % RUNE_KEYS.length], sx - sw * 0.35, syy - sh * 0.62, sw * 1.1, gc, (glow - 0.2) * 1.2);
  }
}
/**
 * Snowy burial mound with a stone-ship setting. cx = centre, gy = ground y, W = width.
 * o: { t, crack 0..1, glow 0..1, burst (seconds since the top burst, < 0 none), color, day (lighter palette) }
 */
export function barrow(ctx, cx, gy, W, o = {}) {
  const crack = clamp(o.crack ?? 0), glow = clamp(o.glow ?? 0), burst = o.burst ?? -1;
  const H = W * 0.28, gc = o.color || '#7af0ff', day = !!o.day;
  ctx.save();
  ctx.lineJoin = 'round';
  contactShadow(ctx, cx, gy, W * 0.62, W * 0.06, 0.45);
  stoneShip(ctx, cx, gy, W, H, glow, gc, true);
  const shape = () => { ctx.beginPath(); barrowPath(ctx, cx, gy, W); };
  shape();
  ctx.fillStyle = vgrad(ctx, gy - H, gy, day ? [[0, '#6a7a5a'], [1, '#2e3826']] : [[0, '#3a4048'], [0.6, '#262a30'], [1, '#14161a']]);
  ctx.fill();
  ctx.save(); shape(); ctx.clip();
  // turf texture: grass tufts and stones
  for (let i = 0; i < 160; i++) {
    const px = cx + (hash(i, 61) - 0.5) * W, py = gy - hash(i, 62) * H;
    ctx.strokeStyle = rgba(day ? '#8a9a5a' : '#4a5248', 0.6); ctx.lineWidth = Math.max(1, W * 0.002);
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + W * 0.004, py - W * 0.012); ctx.moveTo(px + W * 0.003, py); ctx.lineTo(px + W * 0.009, py - W * 0.009); ctx.stroke();
  }
  // snow cover on the upper part, softly wavy lower edge
  const edge = [];
  for (let i = 0; i <= 16; i++) {
    const u = 1 - i / 16, x = cx + (u - 0.5) * W * 1.08;
    edge.push([x, gy - H * (0.42 + 0.22 * Math.abs(u - 0.5) * 2) + Math.sin(i * 1.3 + 0.4) * H * 0.045 + (hash(i, 64) - 0.5) * H * 0.04]);
  }
  ctx.beginPath();
  ctx.moveTo(cx - W * 0.6, gy - H * 1.2);
  ctx.lineTo(cx + W * 0.6, gy - H * 1.2);
  splineTo(ctx, edge);
  ctx.closePath();
  ctx.fillStyle = vgrad(ctx, gy - H, gy - H * 0.35, day ? [[0, '#f2f6fa'], [1, '#c8d4e0']] : [[0, '#a7b4c8'], [1, '#64718a']]);
  ctx.fill();
  // soft shadow under the snow lip
  ctx.save(); ctx.translate(0, H * 0.035);
  ctx.beginPath(); ctx.moveTo(edge[0][0], edge[0][1]); splineTo(ctx, edge);
  ctx.strokeStyle = 'rgba(0,0,10,0.25)'; ctx.lineWidth = H * 0.05; ctx.stroke();
  ctx.restore();
  // drifts + footless sparkle
  for (let i = 0; i < 26; i++) {
    const px = cx + (hash(i, 66) - 0.5) * W * 0.9, py = gy - H * (0.35 + hash(i, 67) * 0.5);
    ctx.fillStyle = rgba(day ? '#ffffff' : '#b4c0d4', 0.28); ellipse(ctx, px, py, W * (0.01 + hash(i, 68) * 0.03), H * 0.012); ctx.fill();
  }
  // moonlight / shading from the upper left
  const mg = ctx.createLinearGradient(cx - W / 2, gy - H, cx + W / 2, gy);
  mg.addColorStop(0, day ? 'rgba(255,240,200,0.2)' : 'rgba(190,210,255,0.22)'); mg.addColorStop(0.6, 'rgba(0,0,0,0)'); mg.addColorStop(1, 'rgba(0,0,20,0.45)');
  ctx.fillStyle = mg; ctx.fillRect(cx - W / 2, gy - H * 1.2, W, H * 1.2);
  // glowing cracks
  if (crack > 0) {
    ctx.lineCap = 'round';
    for (let c = 0; c < 6; c++) {
      const len = crack * (0.5 + hash(c, 70) * 0.5);
      let x = cx + (hash(c, 71) - 0.5) * W * 0.16, y = gy - H * 0.97;
      ctx.beginPath(); ctx.moveTo(x, y);
      const steps = Math.ceil(10 * len);
      for (let i = 0; i < steps; i++) {
        x += (hash(i + c * 20, 72) - 0.5) * W * 0.05 + (c - 2.5) * W * 0.012;
        y += H * 0.085;
        ctx.lineTo(x, y);
      }
      ctx.lineWidth = W * 0.014; ctx.strokeStyle = rgba(gc, 0.18 * glow + 0.06); ctx.stroke();
      ctx.lineWidth = W * 0.0045; ctx.strokeStyle = rgba(mix('#0a1418', '#e8ffff', glow), 0.6 + glow * 0.4); ctx.stroke();
    }
  }
  ctx.restore();
  ctx.lineWidth = Math.max(1.5, W * 0.003); ctx.strokeStyle = '#08090c'; shape(); ctx.stroke();
  if (glow > 0) bloom(ctx, cx, gy - H * 0.9, W * 0.45, gc, glow * 0.45);
  stoneShip(ctx, cx, gy, W, H, glow, gc, false);
  // burst: clods of earth and snow flung up
  if (burst >= 0 && burst < 3) {
    for (let i = 0; i < 30; i++) {
      const a = -Math.PI / 2 + (hash(i, 90) - 0.5) * 2.2, v = W * (0.4 + hash(i, 91) * 0.7);
      const px = cx + Math.cos(a) * v * burst, py = gy - H + Math.sin(a) * v * burst + 0.5 * W * 1.6 * burst * burst;
      if (py > gy + 20) continue;
      const r = W * (0.005 + hash(i, 92) * 0.012);
      ctx.fillStyle = i % 3 ? '#d8e2f0' : '#2a2620';
      ctx.save(); ctx.translate(px, py); ctx.rotate(burst * 6 + i);
      ctx.beginPath(); ctx.moveTo(-r, -r * 0.4); ctx.lineTo(r * 0.3, -r * 0.8); ctx.lineTo(r, r * 0.2); ctx.lineTo(-r * 0.2, r * 0.7); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  }
  ctx.restore();
  return { top: { x: cx, y: gy - H }, H };
}

// ================================================================= Gleipnir

/**
 * The magic fetter: a silky glowing ribbon from (ax, ay) to (bx, by).
 * o: { t, tension 0..1 (vibration), snap (seconds since it snapped, -1 = intact), width, color, reveal 0..1 (binding) }
 */
export function gleipnir(ctx, ax, ay, bx, by, o = {}) {
  const t = o.t || 0, ten = o.tension ?? 0, snap = o.snap ?? -1;
  const wd = o.width ?? 10, col = o.color || '#c8f0ff';
  const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
  const sag = (o.sag ?? 0.1) * len * (1 - ten);
  const vib = ten * wd * 0.8;
  const point = (u, side) => {
    // side: 0 = full ribbon; for snapped halves u is remapped
    let x = lerp(ax, bx, u), y = lerp(ay, by, u);
    const s = Math.sin(u * Math.PI) * sag + Math.sin(u * 40 + t * 60) * vib * Math.sin(u * Math.PI);
    x += nx * s; y += ny * s + Math.sin(u * Math.PI) * sag * 0.3;
    return [x, y];
  };
  const drawPart = (u0, u1, whip, dirSign) => {
    const N = 48;
    const pts = [];
    for (let i = 0; i <= N; i++) {
      const u = lerp(u0, u1, i / N);
      let [x, y] = point(u, 0);
      if (whip > 0) {
        // the loose end recoils and falls
        const d = dirSign > 0 ? (u - u0) / (u1 - u0) : (u1 - u) / (u1 - u0); // 0 at anchor, 1 at the broken end
        const k = Math.pow(d, 1.6) * whip;
        x += -dx * 0.25 * k * dirSign * 0 + nx * Math.sin(d * 7 + whip * 8) * wd * 4 * k;
        y += len * 0.5 * k * k + Math.sin(d * 5 + whip * 6) * wd * 2 * k;
        x -= dirSign * dx * 0.15 * k;
      }
      pts.push([x, y]);
    }
    if (o.reveal != null) { const m = Math.max(2, Math.floor(pts.length * clamp(o.reveal))); pts.length = m; }
    // ribbon: twisted width
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const [lw, a, c, comp] of [[wd * 3.2, 0.18, col, 'lighter'], [wd * 1.1, 0.95, mix(col, '#7a9ab8', 0.35), 'source-over'], [wd * 0.5, 0.9, '#ffffff', 'lighter']]) {
      ctx.globalCompositeOperation = comp; ctx.globalAlpha = a; ctx.strokeStyle = c; ctx.lineWidth = lw;
      ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
    }
    // twist highlights + tiny runes along it
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 2; i < pts.length - 2; i += 4) {
      const [x, y] = pts[i];
      const tw = 0.5 + 0.5 * Math.sin(i * 0.9 + t * 3);
      ctx.globalAlpha = 0.35 * tw; ctx.fillStyle = '#ffffff';
      circle(ctx, x, y, wd * 0.5 * tw + 0.5); ctx.fill();
    }
    ctx.restore();
  };
  if (snap < 0) drawPart(0, 1, 0, 1);
  else {
    const wk = clamp(snap / 1.2);
    drawPart(0, 0.5, easeOut(wk), 1);
    drawPart(0.5, 1, easeOut(wk), -1);
  }
}

// ================================================================= rune stone

/** Raised rune stone at (cx, gy) of height hgt: a serpent band carrying the runes of o.text, a tafl board carved inside.
 * o: { text, paint 0..1, glow 0..1, t } */
export function runeStone(ctx, cx, gy, hgt, o = {}) {
  const w = hgt * 0.62, t = o.t || 0;
  ctx.save();
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  contactShadow(ctx, cx, gy, w * 0.8, w * 0.12, 0.5);
  const outline = [];
  for (let i = 0; i <= 36; i++) {
    const a = Math.PI * (i / 36);
    const r = 1 + 0.025 * Math.sin(i * 0.55 + 0.7) + 0.012 * Math.sin(i * 1.3);
    outline.push([cx - Math.cos(a) * w * 0.5 * r * (1 - 0.06 * Math.sin(a)), gy - hgt * 0.42 - Math.sin(a) * hgt * 0.58 * r]);
  }
  const shape = () => {
    ctx.beginPath(); ctx.moveTo(cx - w * 0.47, gy);
    splineTo(ctx, outline);
    ctx.lineTo(cx + w * 0.5, gy); ctx.closePath();
  };
  shape();
  ctx.fillStyle = vgrad(ctx, gy - hgt, gy, [[0, '#a9a69e'], [0.5, '#8a877f'], [1, '#55534e']]); ctx.fill();
  ctx.save(); shape(); ctx.clip();
  for (let i = 0; i < 220; i++) {
    ctx.fillStyle = i % 3 ? 'rgba(40,36,34,0.22)' : 'rgba(235,230,220,0.28)';
    circle(ctx, cx + (hash(i, 40) - 0.5) * w * 1.1, gy - hash(i, 41) * hgt, hgt * 0.0025 * (1 + hash(i, 42) * 2)); ctx.fill();
  }
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = rgba(i % 2 ? '#b8b060' : '#d8a040', 0.3);
    circle(ctx, cx + (hash(i, 43) - 0.5) * w, gy - hgt * (0.05 + hash(i, 44) * 0.9), hgt * 0.018 * (0.5 + hash(i, 45))); ctx.fill();
  }
  const shadeG = ctx.createLinearGradient(cx - w / 2, 0, cx + w / 2, 0);
  shadeG.addColorStop(0, 'rgba(255,240,220,0.2)'); shadeG.addColorStop(0.6, 'rgba(0,0,0,0)'); shadeG.addColorStop(1, 'rgba(0,0,0,0.38)');
  ctx.fillStyle = shadeG; ctx.fillRect(cx - w, gy - hgt * 1.1, w * 2, hgt * 1.1);
  ctx.restore();
  ctx.lineWidth = Math.max(2, hgt * 0.007); ctx.strokeStyle = '#26241f'; shape(); ctx.stroke();
  // serpent band following the outline, inset
  const paint = clamp(o.paint ?? 1);
  const band = [];
  for (let i = 0; i <= 60; i++) {
    const a = Math.PI * (i / 60);
    band.push([cx - Math.cos(a) * w * 0.36, gy - hgt * 0.14 - Math.sin(a) * hgt * 0.7]);
  }
  const bw = hgt * 0.06;
  const red = mix('#6f6b63', '#9c3a2c', paint), redD = mix('#4a4640', '#5a1a12', paint);
  ctx.lineWidth = bw + hgt * 0.012; ctx.strokeStyle = '#3e3a34'; curve(ctx, band, 0.5); ctx.stroke();
  ctx.lineWidth = bw; ctx.strokeStyle = red; curve(ctx, band, 0.5); ctx.stroke();
  ctx.lineWidth = hgt * 0.004; ctx.strokeStyle = redD;
  // band borders (carved lines)
  for (const off of [-0.42, 0.42]) {
    const pts = band.map(([x, y], i) => {
      const [x2, y2] = band[Math.min(band.length - 1, i + 1)], [x0, y0] = band[Math.max(0, i - 1)];
      const dx = x2 - x0, dy = y2 - y0, L = Math.hypot(dx, dy) || 1;
      return [x - dy / L * bw * off, y + dx / L * bw * off];
    });
    curve(ctx, pts, 0.5); ctx.stroke();
  }
  // scale chevrons along the band
  ctx.strokeStyle = rgba(redD, 0.55); ctx.lineWidth = Math.max(1, hgt * 0.003);
  for (let i = 3; i < band.length - 3; i += 2) {
    if (i > 18 && i < 42) continue; // keep the rune field clean
    const [x0, y0] = band[i - 1], [x1, y1] = band[i + 1], [x, y] = band[i];
    const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
    ctx.beginPath(); ctx.moveTo(x + nx * bw * 0.3 - dx / L * bw * 0.12, y + ny * bw * 0.3 - dy / L * bw * 0.12); ctx.lineTo(x + dx / L * bw * 0.12, y + dy / L * bw * 0.12); ctx.lineTo(x - nx * bw * 0.3 - dx / L * bw * 0.12, y - ny * bw * 0.3 - dy / L * bw * 0.12); ctx.stroke();
  }
  // serpent head (bottom right, facing inward) and tapering tail (bottom left)
  {
    const [hx, hy] = band[band.length - 1];
    ctx.save(); ctx.translate(hx, hy); ctx.rotate(Math.PI * 0.62);
    ctx.beginPath();
    ctx.moveTo(-bw * 0.5, 0); ctx.quadraticCurveTo(-bw * 0.8, bw * 0.9, -bw * 0.1, bw * 1.6);
    ctx.quadraticCurveTo(bw * 0.1, bw * 1.9, bw * 0.25, bw * 1.6); ctx.quadraticCurveTo(bw * 0.8, bw * 0.9, bw * 0.5, 0); ctx.closePath();
    ctx.fillStyle = red; ctx.fill(); ctx.lineWidth = hgt * 0.004; ctx.strokeStyle = '#26241f'; ctx.stroke();
    circle(ctx, -bw * 0.22, bw * 0.75, bw * 0.12); ctx.fillStyle = '#1a1210'; ctx.fill();
    ctx.strokeStyle = redD; ctx.beginPath(); ctx.moveTo(-bw * 0.4, bw * 0.4); ctx.quadraticCurveTo(0, bw * 0.55, bw * 0.4, bw * 0.4); ctx.stroke();
    ctx.restore();
  }
  // runes along the band (name), centred on the arch
  const keys = toRunes(o.text || 'hnefa').filter((k, i, arr) => k || (i > 0 && arr[i - 1]));
  const rh = bw * 0.72, n = keys.length;
  const span = Math.min(0.92, n * 0.06);
  ctx.strokeStyle = mix('#3a3630', '#1a100c', paint); ctx.fillStyle = ctx.strokeStyle;
  ctx.lineWidth = Math.max(1.2, rh * 0.13);
  for (let i = 0; i < n; i++) {
    const u = 0.5 + (i - (n - 1) / 2) / Math.max(1, n - 1) * span;
    const a = Math.PI * u;
    const x = cx - Math.cos(a) * w * 0.36, y = gy - hgt * 0.1 - Math.sin(a) * hgt * 0.74;
    const ang = Math.atan2(-Math.cos(a) * hgt * 0.74, Math.sin(a) * w * 0.36);
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    if (keys[i]) {
      rune(ctx, keys[i], -rh * 0.3, -rh / 2, rh);
      if (o.glow) glowRune(ctx, keys[i], -rh * 0.3, -rh / 2, rh, '#ffcf6a', o.glow);
    } else { circle(ctx, 0, -rh * 0.15, rh * 0.06); ctx.fill(); circle(ctx, 0, rh * 0.15, rh * 0.06); ctx.fill(); }
    ctx.restore();
  }
  // a carved tafl board inside the arch, with the king in the corner
  const bs = w * 0.34, bx = cx - bs / 2, by = gy - hgt * 0.5 - bs / 2;
  ctx.lineWidth = Math.max(1, hgt * 0.005); ctx.strokeStyle = 'rgba(40,36,30,0.75)';
  ctx.strokeRect(bx, by, bs, bs);
  for (let i = 1; i < 7; i++) {
    ctx.beginPath(); ctx.moveTo(bx + i * bs / 7, by); ctx.lineTo(bx + i * bs / 7, by + bs); ctx.moveTo(bx, by + i * bs / 7); ctx.lineTo(bx + bs, by + i * bs / 7); ctx.stroke();
  }
  ctx.fillStyle = mix('#5a564e', '#d9a441', paint);
  circle(ctx, bx + bs / 14, by + bs / 14, bs / 22); ctx.fill();
  if (o.glow) bloom(ctx, bx + bs / 14, by + bs / 14, bs * 0.25, '#ffcf6a', 0.5 * o.glow);
  ctx.fillStyle = 'rgba(40,36,30,0.7)';
  for (const [i, j] of [[3, 3], [2, 3], [4, 3], [3, 2], [3, 4], [0, 3], [6, 3], [3, 0], [3, 6]]) { circle(ctx, bx + (i + 0.5) * bs / 7, by + (j + 0.5) * bs / 7, bs / 26); ctx.fill(); }
  ctx.restore();
}

/** Gleipnir wound as a loop (ellipse) around (cx, cy); reveal 0..1 draws it progressively. */
export function gleipnirLoop(ctx, cx, cy, rx, ry, o = {}) {
  const t = o.t || 0, wd = o.width ?? 8, col = o.color || '#c8f0ff', rev = clamp(o.reveal ?? 1);
  if (rev <= 0) return;
  const a0 = o.a0 ?? -0.3, a1 = a0 + TAU * rev;
  ctx.save();
  ctx.lineCap = 'round';
  for (const [lw, a, c, comp] of [[wd * 3.2, 0.18, col, 'lighter'], [wd * 1.1, 0.95, mix(col, '#7a9ab8', 0.35), 'source-over'], [wd * 0.5, 0.9, '#ffffff', 'lighter']]) {
    ctx.globalCompositeOperation = comp; ctx.globalAlpha = a; ctx.strokeStyle = c; ctx.lineWidth = lw;
    ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, o.rot || 0, a0, a1); ctx.stroke();
  }
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 10; i++) {
    const a = a0 + (i / 10) * (a1 - a0);
    ctx.globalAlpha = 0.4 * (0.5 + 0.5 * Math.sin(t * 3 + i));
    ctx.fillStyle = '#ffffff'; circle(ctx, cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, wd * 0.45); ctx.fill();
  }
  ctx.restore();
}

// ================================================================= wolf head (vision / fallback)

/** Wolf head silhouette path facing the viewer, centred at (x, y), size s (width). */
export function wolfHeadPath(ctx, x, y, s) {
  const p = (a, b) => [x + a * s, y + b * s];
  blob(ctx, [
    p(0, -0.3), p(0.12, -0.34), p(0.28, -0.6), p(0.34, -0.58), p(0.4, -0.26), p(0.54, -0.08), p(0.6, 0.12), p(0.42, 0.2),
    p(0.22, 0.28), p(0.13, 0.5), p(0.07, 0.62), p(0, 0.64), p(-0.07, 0.62), p(-0.13, 0.5), p(-0.22, 0.28), p(-0.42, 0.2),
    p(-0.6, 0.12), p(-0.54, -0.08), p(-0.4, -0.26), p(-0.34, -0.58), p(-0.28, -0.6), p(-0.12, -0.34),
  ], 0.3);
}
/** Smoky wolf head (vision): soft dark mass with a faint fiery rim and muzzle. a = alpha. */
export function smokeWolf(ctx, x, y, s, a, t = 0) {
  if (a <= 0) return;
  ctx.save();
  ctx.globalAlpha = a;
  wolfHeadPath(ctx, x, y, s);
  const g = ctx.createRadialGradient(x, y, s * 0.05, x, y, s * 0.62);
  g.addColorStop(0, 'rgba(8,4,4,0.92)'); g.addColorStop(0.7, 'rgba(14,7,6,0.75)'); g.addColorStop(1, 'rgba(30,12,8,0.15)');
  ctx.fillStyle = g; ctx.fill();
  ctx.save(); ctx.clip();
  // fur flicks
  ctx.strokeStyle = 'rgba(255,110,40,0.18)'; ctx.lineWidth = Math.max(1, s * 0.006);
  for (let i = 0; i < 40; i++) {
    const ang = hash(i, 7) * TAU, r0 = s * (0.25 + hash(i, 8) * 0.3);
    const fx = x + Math.cos(ang) * r0, fy = y + Math.sin(ang) * r0 * 0.9;
    ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx + Math.cos(ang) * s * 0.06, fy + Math.sin(ang) * s * 0.06 + Math.sin(t + i) * s * 0.01); ctx.stroke();
  }
  // muzzle bridge + nose
  ctx.fillStyle = 'rgba(40,16,10,0.6)';
  blob(ctx, [[x - s * 0.07, y + s * 0.02], [x + s * 0.07, y + s * 0.02], [x + s * 0.1, y + s * 0.5], [x, y + s * 0.6], [x - s * 0.1, y + s * 0.5]], 0.5); ctx.fill();
  ellipse(ctx, x, y + s * 0.56, s * 0.055, s * 0.035); ctx.fillStyle = 'rgba(0,0,0,0.9)'; ctx.fill();
  ctx.restore();
  ctx.lineWidth = Math.max(1, s * 0.005); ctx.strokeStyle = 'rgba(255,120,50,0.14)';
  wolfHeadPath(ctx, x, y, s); ctx.stroke();
  ctx.restore();
}
/** Burning eyes pair. */
export function burningEyes(ctx, x, y, s, a = 1, t = 0, col = '#ff7a1a') {
  for (const sx of [-1, 1]) {
    const ex = x + sx * s * 0.17, ey = y;
    bloom(ctx, ex, ey, s * 0.22, col, 0.7 * a);
    ctx.save(); ctx.globalAlpha = a;
    ctx.beginPath(); ctx.moveTo(ex - sx * s * 0.07, ey - s * 0.02); ctx.quadraticCurveTo(ex, ey - s * 0.05, ex + sx * s * 0.08, ey + s * 0.01); ctx.quadraticCurveTo(ex, ey + s * 0.03, ex - sx * s * 0.07, ey - s * 0.02);
    ctx.fillStyle = '#fff4c0'; ctx.fill();
    circle(ctx, ex, ey - s * 0.005, s * 0.012); ctx.fillStyle = '#3a0a00'; ctx.fill();
    ctx.restore();
  }
}

// ================================================================= fallbacks

/** Fallback character art (used when a character module failed to load). */
export function fallbackCharacter(id) {
  const boss = ['draugr', 'troll', 'hrafn', 'fenrir'].includes(id);
  const height = id === 'fenrir' ? 640 : id === 'troll' ? 620 : boss ? 540 : 400;
  const cols = { draugr: ['#2a3442', '#7af0ff'], troll: ['#4a5a3a', '#ffb040'], hrafn: ['#141218', '#ff5030'], fenrir: ['#2a1a1a', '#ff7a1a'] };
  const [body, eyeC] = cols[id] || ['#5a4030', '#ffffff'];
  return {
    id, boss, height, width: height * 0.7, head: { x: 0, y: -height * 0.8, r: height * 0.12 }, name: { en: id, sv: id }, color: eyeC, lines: {},
    draw(ctx, s) {
      ctx.save();
      contactShadow(ctx, 0, 0, height * 0.35, height * 0.05, 0.45);
      const br = Math.sin((s.t || 0) * 1.6) * height * 0.005;
      const dy = s.action === 'defeat' ? easeInOut(s.actionT) * height * 0.25 : 0;
      ctx.translate(0, dy);
      if (id === 'fenrir') {
        ctx.fillStyle = body;
        blob(ctx, [[-height * 0.45, 0], [-height * 0.4, -height * 0.5], [-height * 0.15, -height * 0.7], [height * 0.15, -height * 0.7], [height * 0.4, -height * 0.5], [height * 0.45, 0]], 0.5);
        ctx.fill();
        wolfHeadPath(ctx, 0, -height * 0.78 + br, height * 0.42); ctx.fill();
        burningEyes(ctx, 0, -height * 0.8 + br, height * 0.42, 1, s.t);
      } else {
        const g = vgrad(ctx, -height, 0, [[0, shade(body, 0.2)], [1, shade(body, -0.4)]]);
        blob(ctx, [[0, -height + br], [height * 0.16, -height * 0.92], [height * 0.2, -height * 0.74], [height * 0.36, -height * 0.66], [height * 0.34, 0], [-height * 0.34, 0], [-height * 0.36, -height * 0.66], [-height * 0.2, -height * 0.74], [-height * 0.16, -height * 0.92]], 0.4);
        ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = height * 0.008; ctx.strokeStyle = '#0a0808'; ctx.stroke();
        for (const sx of [-1, 1]) { bloom(ctx, sx * height * 0.05, -height * 0.84 + br, height * 0.05, eyeC, 0.8); circle(ctx, sx * height * 0.05, -height * 0.84 + br, height * 0.012); ctx.fillStyle = '#fff'; ctx.fill(); }
      }
      ctx.restore();
    },
  };
}

const FALLBACK_SKY = {
  day: ['#6f9fc8', '#cfe0ea', '#eef0e6'], dusk: ['#3a3a6a', '#d0785a', '#f4c070'], night: ['#060b1a', '#14254a', '#2a3a5a'],
  storm: ['#1a2028', '#3a4450', '#5a6470'], boss: ['#1a0a1e', '#5a1a2a', '#8a3a30'], ragnarok: ['#1a0604', '#8a2a0a', '#ff8a2a'],
};
/** Fallback backdrop painter for a scene id (used when a scene module is missing). */
export function fallbackScene(id, mood) {
  return {
    id, name: { en: id, sv: id }, fallback: true,
    drawBack(ctx, w, h, o) {
      const [a, b, c] = FALLBACK_SKY[o.mood || mood] || FALLBACK_SKY.day;
      const interior = id === 'greathall';
      ctx.fillStyle = vgrad(ctx, 0, h, [[0, a], [0.55, b], [0.72, c], [1, shade(a, -0.3)]]);
      ctx.fillRect(0, 0, w, h);
      const u = Math.min(w, h), r = rng2(o.seed || 1);
      if (interior) {
        ctx.fillStyle = vgrad(ctx, 0, h, [[0, '#120a06'], [0.6, '#3a2010'], [1, '#1a0e08']]); ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 6; i++) {
          const x = w * (0.08 + i * 0.168);
          ctx.fillStyle = vgrad(ctx, 0, h, [[0, '#2a160a'], [1, '#5a3418']]); ctx.fillRect(x - u * 0.025, 0, u * 0.05, h * 0.9);
          circle(ctx, x, h * 0.4, u * 0.05); ctx.fillStyle = ['#8a2a1e', '#c8a040', '#2e5c8a'][i % 3]; ctx.fill();
        }
        ctx.fillStyle = '#2a1a10'; ctx.fillRect(0, h * 0.88, w, h * 0.12);
        return;
      }
      if (o.mood === 'night' || mood === 'night') {
        for (let i = 0; i < 160; i++) { ctx.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.7})`; ctx.fillRect(r() * w, r() * h * 0.55, 1.5, 1.5); }
      }
      const water = ['longship', 'fjord', 'raid'].includes(id);
      const ridges = id === 'valhalla' ? 0 : 3;
      for (let L = 0; L < ridges; L++) {
        const base = h * (0.5 + L * 0.08), amp = h * (id === 'fjord' ? 0.32 : 0.12) / (L + 1);
        ctx.beginPath(); ctx.moveTo(0, h);
        for (let x = 0; x <= w + 20; x += 20) ctx.lineTo(x, base - Math.abs(Math.sin(x / (u * 0.4) + L * 2 + (o.seed || 1))) * amp - (id === 'fjord' ? Math.pow(Math.abs(x / w - 0.5) * 2, 2) * h * 0.3 : 0));
        ctx.lineTo(w, h); ctx.closePath();
        ctx.fillStyle = mix(c, '#0e1418', 0.45 + L * 0.18); ctx.fill();
      }
      if (id === 'valhalla') {
        for (let i = 0; i < 12; i++) { ellipse(ctx, r() * w, h * (0.6 + r() * 0.3), u * (0.2 + r() * 0.2), u * 0.05); ctx.fillStyle = 'rgba(255,230,180,0.25)'; ctx.fill(); }
        ctx.fillStyle = '#c8a040';
        for (let i = 0; i < 14; i++) { circle(ctx, (i + 0.5) / 14 * w, h * 0.06, u * 0.05); ctx.fill(); }
      }
      if (water) { ctx.fillStyle = vgrad(ctx, h * 0.66, h, [[0, shade(b, -0.4)], [1, '#0a1218']]); ctx.fillRect(0, h * 0.66, w, h * 0.34); }
      ctx.fillStyle = id === 'iceland' ? '#1a1a1e' : id === 'raid' ? '#8a7a5a' : '#2a3a22';
      ctx.fillRect(0, h * 0.86, w, h * 0.14);
    },
    drawAnim() {}, drawFront() {},
  };
}
function rng2(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export { INK };
