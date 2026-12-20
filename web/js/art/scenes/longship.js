// Scene: aboard a Viking longship at sea. The dragon stem rises at the left,
// the striped woollen sail billows overhead at the right, shields line the
// rail, oars dip in rhythm, the fleet sails on the horizon past a far coast.
//
// Layers: drawBack paints a "far" layer (sky, coast, fleet, sea) and a "ship"
// layer (hull, rail, shields, dragon, deck) into offscreen canvases and
// composites them. drawAnim redraws the far layer with a gentle roll and heave,
// animates the sea, the companion ship's oars and gulls, then the ship layer,
// our oars, the billowing sail, mast, yard and sheets.
import {
  TAU, rng, clamp, lerp, noise1, mix, shade, rgba, ellipse, circle,
  pal, tone, qf, sky, cloudscape, rays, ridgePts, fillRidge, mist, strokes, pine, glitter,
  bird, longship, shield, smoke, flames, lightPool, glowDot, grade, moodAnim, moodFront,
  offscreen, storeLayers, getLayers, flashAt, auroraLayer, paintify, dragonHead,
} from './_kitA.js';

// ------------------------------------------------------------------ layout

function layout(w, h) {
  const D = Math.min(w, h * 1.1);
  const port = w < h;
  const hy = h * (port ? 0.47 : 0.5);
  const railBase = h * (port ? 0.755 : 0.735);
  const bowEnd = Math.max(w * 0.38, D * 0.55);
  const x0 = Math.max(D * 0.11, w * 0.06); // stem base
  const railY = (x) => {
    let y = railBase;
    if (x < bowEnd) { const f = Math.min(1.15, 1 - (x - x0) / (bowEnd - x0)); y -= f * f * h * 0.15; }
    if (x > w * 0.78) { const f = (x - w * 0.78) / (w * 0.22); y -= f * f * h * 0.02; }
    return y;
  };
  const deckY = h * (port ? 0.815 : 0.8);
  const headX = Math.max(D * 0.19, w * 0.09), headY = port ? h * 0.27 : Math.max(h * 0.16, D * 0.2);
  const mx = w - Math.max(D * 0.15, w * 0.1);
  const yardY = Math.max(h * 0.045, D * 0.05);
  const sL = port ? w * 0.4 : Math.max(w * 0.48, w - D * 0.78);
  const footY = h * (port ? 0.25 : 0.36);
  return { D, port, hy, railBase, railY, deckY, x0, headX, headY, mx, yardY, sL, footY, U: D / 1000 };
}

function key(w, h, o) { return `longship|${w}x${h}|${o.mood}|${o.seed}|${o.quality}`; }

// ------------------------------------------------------------------ far layer

function drawFar(ctx, w, h, P, R, L, o) {
  const { hy, D, U } = L;
  // margins above and below (the layer heaves in drawAnim)
  ctx.fillStyle = P.sky[0][1]; ctx.fillRect(0, -h * 0.1, w, h * 0.1 + 1);
  ctx.fillStyle = P.sea[2]; ctx.fillRect(0, h - 1, w, h * 0.1);
  const sun = sky(ctx, w, h, P, hy, R, { sunX: P.mood === 'dusk' ? (L.port ? 0.5 : 0.7) : 0.3, sunY: P.mood === 'night' ? 0.22 : 0.25 });
  cloudscape(ctx, w, hy, P, R, sun, U);
  if (sun && P.mood === 'dusk') rays(ctx, sun.x, sun.y, hy * 1.2, P.sun.glow, P.mood === 'dusk' ? 0.12 : 0.06, R, 9, 1.4, Math.PI / 2);

  // distant coast at the right: layered mountains with snow, then a darker headland
  const coastL = w * 0.56;
  const clipCoast = (fn) => { ctx.save(); const g = ctx.createLinearGradient(coastL - D * 0.1, 0, coastL + D * 0.2, 0); fn(g); ctx.restore(); };
  clipCoast(() => {
    ctx.beginPath(); ctx.rect(coastL - D * 0.15, 0, w, hy + 1); ctx.clip();
    const far = ridgePts(w, hy - D * 0.015, D * 0.07, D * 0.22, (o.seed || 1) + 3, 5, 0, 0.5)
      .map(([x, y]) => [x, lerp(hy, y, clamp((x - coastL) / (D * 0.25)))]);
    fillRidge(ctx, far, hy + 1, tone('#6a7a8c', P, 0.72));
    // snow caps on the high ridge
    ctx.save();
    ctx.beginPath(); ctx.moveTo(far[0][0], hy); far.forEach((p) => ctx.lineTo(p[0], p[1])); ctx.lineTo(w + 20, hy); ctx.clip();
    ctx.fillStyle = tone('#f4f6f8', P, 0.55, 0.6);
    for (let i = 1; i < far.length - 1; i++) {
      const [x, y] = far[i];
      if (hy - y > D * 0.04) { ctx.globalAlpha = 0.75; ctx.fillRect(x - 1, y, (far[1][0] - far[0][0]) + 2, (hy - y - D * 0.04) * 0.6 + D * 0.004 * R()); }
    }
    ctx.restore();
    const near = ridgePts(w, hy - D * 0.004, D * 0.035, D * 0.12, (o.seed || 1) + 9, 5)
      .map(([x, y]) => [x, lerp(hy, y, clamp((x - coastL - D * 0.1) / (D * 0.2)))]);
    fillRidge(ctx, near, hy + 1, tone('#3c4a44', P, 0.55));
    // tiny pines along the headland
    for (let i = 0; i < near.length; i += 2) {
      const [x, y] = near[i];
      if (hy - y > D * 0.008 && R() < 0.7) pine(ctx, x, y + 1, D * (0.006 + R() * 0.006), tone('#2a3a32', P, 0.5), R);
    }
  });
  // faint coast far left
  const fl = ridgePts(w, hy - D * 0.004, D * 0.02, D * 0.15, (o.seed || 1) + 21, 4)
    .map(([x, y]) => [x, lerp(y, hy, clamp(x / (w * 0.35)))]);
  fillRidge(ctx, fl, hy + 1, tone('#6a7a88', P, 0.82));
  if (P.mood === 'ragnarok') {
    // the far coast burns on the horizon
    for (let i = 0; i < 14; i++) {
      const x = coastL + R() * (w - coastL), y = hy - D * 0.004;
      const g = ctx.createRadialGradient(x, y, 0, x, y, D * (0.03 + R() * 0.05));
      g.addColorStop(0, 'rgba(255,170,60,0.55)'); g.addColorStop(1, 'rgba(255,60,10,0)');
      ctx.fillStyle = g; ctx.fillRect(x - D * 0.1, y - D * 0.1, D * 0.2, D * 0.12);
      smoke(ctx, x, y - D * 0.01, 3 + i, D * 0.012, '#2a0a06', 6, 0.6, 0.5);
    }
  }
  mist(ctx, w, hy - D * 0.004, D * 0.02, P.fog, 0.55);

  // sea
  const sg = ctx.createLinearGradient(0, hy, 0, h);
  sg.addColorStop(0, mix(P.sea[0], P.haze, 0.45)); sg.addColorStop(0.12, P.sea[0]); sg.addColorStop(0.45, P.sea[1]); sg.addColorStop(1, P.sea[2]);
  ctx.fillStyle = sg; ctx.fillRect(0, hy, w, h - hy);
  // horizon line sharpness
  ctx.fillStyle = rgba(P.seaHi, 0.18); ctx.fillRect(0, hy, w, Math.max(1, D * 0.0015));
  // sky reflection tint near the horizon
  const rg = ctx.createLinearGradient(0, hy, 0, hy + h * 0.12);
  rg.addColorStop(0, rgba(P.sky[P.sky.length - 1][1], 0.35)); rg.addColorStop(1, rgba(P.sky[P.sky.length - 1][1], 0));
  ctx.fillStyle = rg; ctx.fillRect(0, hy, w, h * 0.12);
  // wave texture: rows of troughs and crests in perspective
  const rough = P.mood === 'storm' ? 2 : P.mood === 'ragnarok' || P.mood === 'boss' ? 1.4 : 1;
  const rows = Math.round(70 * qf(o));
  for (let r = 0; r < rows; r++) {
    const f = Math.pow(r / rows, 1.9), y = hy + f * (h - hy) * 1.02 + 1;
    const sc = 0.04 + f * 1.3;
    const n = Math.round(w / (D * 0.05 * sc + 3)) + 2;
    const len = D * 0.05 * sc * rough, th = Math.max(0.6, D * 0.006 * sc * rough);
    ctx.lineCap = 'round';
    ctx.strokeStyle = rgba(shade(P.sea[2], -0.3), 0.32 + f * 0.25); ctx.lineWidth = th;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const x = (i + R()) * (w / n), yy = y + (R() - 0.5) * th * 3;
      ctx.moveTo(x - len * 0.5, yy + th); ctx.quadraticCurveTo(x, yy - th * 0.2, x + len * 0.5, yy + th);
    }
    ctx.stroke();
    ctx.strokeStyle = rgba(mix(P.seaHi, P.sea[0], 0.4), (0.12 + f * 0.25) * (P.mood === 'night' ? 0.6 : 1)); ctx.lineWidth = th * 0.7;
    ctx.beginPath();
    for (let i = 0; i < n * 0.7; i++) {
      const x = R() * w, yy = y - th * 1.2 + (R() - 0.5) * th * 2;
      ctx.moveTo(x - len * 0.3, yy); ctx.quadraticCurveTo(x, yy - th * 0.8, x + len * 0.35, yy + th * 0.2);
    }
    ctx.stroke();
    if (rough > 1.2 && R() < 0.8) {
      ctx.strokeStyle = rgba(P.foam, 0.3 + f * 0.3); ctx.lineWidth = Math.max(0.6, th * 0.5);
      ctx.beginPath();
      for (let i = 0; i < n * 0.3; i++) { const fx = R() * w, fy = y - th; for (let j = 0; j < 3; j++) { const ox = (R() - 0.5) * len * 0.5; ctx.moveTo(fx + ox, fy + j * th * 0.4); ctx.lineTo(fx + ox + len * (0.1 + R() * 0.25), fy + j * th * 0.4 + (R() - 0.5) * th); } }
      ctx.stroke();
    }
  }
  // glitter path under the sun / moon
  if (sun) {
    const gc = P.mood === 'night' ? '#cfe0ff' : P.mood === 'boss' ? '#ff6a40' : P.sun.glow;
    glitter(ctx, sun.x, hy + 1, h, D * 0.12, gc, R, Math.round(900 * qf(o)), P.mood === 'day' ? 0.5 : 0.85);
    const gg = ctx.createRadialGradient(sun.x, hy, 0, sun.x, hy, D * 0.4);
    gg.addColorStop(0, rgba(gc, 0.3)); gg.addColorStop(1, rgba(gc, 0));
    ctx.fillStyle = gg; ctx.fillRect(sun.x - D * 0.4, hy, D * 0.8, D * 0.2);
  }

  // fleet on the horizon (avoid the centre)
  const spots = [0.06, 0.17, 0.36, 0.63, 0.74, 0.9];
  spots.forEach((u, i) => {
    if (R() < 0.18) return;
    const d = 0.55 + R() * 0.25;
    const Ls = D * (0.035 + (1 - d) * 0.12);
    const y = hy + D * (0.004 + (1 - d) * 0.03);
    longship(ctx, w * u, y, Ls, P, R, { d, dir: -1, sail: 1, stripes: i, belly: 7, shields: Ls > D * 0.05 });
    // tiny wake
    ctx.fillStyle = rgba(P.foam, 0.35 * (1 - d));
    ellipse(ctx, w * u + Ls * 0.4, y + Ls * 0.01, Ls * 0.4, Ls * 0.02); ctx.fill();
  });

  // companion ship at mid distance (oars animated in drawAnim)
  const cs = companion(w, h, L);
  // wake and bow wave
  ctx.fillStyle = rgba(P.foam, 0.45);
  for (let i = 0; i < 30; i++) {
    const f = i / 30;
    ellipse(ctx, cs.x - cs.L * 0.45 + f * cs.L * 1.5 + R() * cs.L * 0.1, cs.y + cs.L * (0.01 + f * 0.03 * R()), cs.L * (0.05 + f * 0.08), cs.L * 0.006 * (1 + f)); ctx.fill();
  }
  // reflection
  ctx.save(); ctx.globalAlpha = 0.25; ctx.translate(0, cs.y * 2 + cs.L * 0.03); ctx.scale(1, -0.5);
  longship(ctx, cs.x, cs.y, cs.L, P, rng(5), { d: 0.35, dir: -1, sail: 1, stripes: 2, belly: 9 });
  ctx.restore();
  longship(ctx, cs.x, cs.y, cs.L, P, R, { d: cs.d, dir: -1, sail: 1, stripes: 0, belly: 9, vane: true });
  ctx.fillStyle = rgba(P.foam, 0.6);
  ellipse(ctx, cs.x - cs.L * 0.47, cs.y + cs.L * 0.005, cs.L * 0.06, cs.L * 0.012); ctx.fill();
}

function companion(w, h, L) {
  const { hy, D } = L;
  const Ls = Math.min(w * 0.3, D * 0.36);
  return { x: L.port ? w * 0.5 : Math.max(w * 0.3, Ls * 0.55 + L.x0 + D * 0.1), y: hy + (L.railBase - hy) * 0.2, L: Ls, d: 0.38 };
}

// ------------------------------------------------------------------ ship layer

function drawShip(ctx, w, h, P, R, L, o) {
  const { D, U, railY, deckY, x0 } = L;
  const oak = '#6e4a2c', oakD = '#3a2616', oakL = '#a07448', tar = '#1c120c';
  const lit = P.mood === 'night' ? 0.1 : 0.45;
  // ---- inner hull face between rail and deck
  ctx.beginPath();
  ctx.moveTo(-5, railY(-5));
  for (let x = 0; x <= w + 5; x += 6) ctx.lineTo(x, railY(x));
  ctx.lineTo(w + 5, h + 5); ctx.lineTo(-5, h + 5); ctx.closePath();
  const hg = ctx.createLinearGradient(0, L.railBase - h * 0.08, 0, deckY);
  hg.addColorStop(0, tone(oakL, P, 0, lit)); hg.addColorStop(0.25, tone(oak, P, 0, lit * 0.6)); hg.addColorStop(1, tone(oakD, P));
  ctx.fillStyle = hg; ctx.fill();
  ctx.save(); ctx.clip();
  // strakes (lapstrake planks) following the sheer
  const nStr = 5;
  for (let s = 0; s <= nStr; s++) {
    const f = s / nStr;
    ctx.beginPath();
    for (let x = -5; x <= w + 5; x += 8) {
      const top = railY(x), y = lerp(top + D * 0.012, deckY + D * 0.004, f);
      x === -5 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.strokeStyle = tone(tar, P); ctx.lineWidth = Math.max(1, D * 0.003); ctx.stroke();
    ctx.translate(0, Math.max(1, D * 0.003));
    ctx.strokeStyle = tone(oakL, P, 0, lit); ctx.globalAlpha = 0.4; ctx.lineWidth = Math.max(1, D * 0.0015); ctx.stroke();
    ctx.globalAlpha = 1; ctx.translate(0, -Math.max(1, D * 0.003));
  }
  // the inner bow is in shade
  const bs = ctx.createLinearGradient(0, 0, x0 + D * 0.5, 0);
  bs.addColorStop(0, 'rgba(10,5,2,0.55)'); bs.addColorStop(1, 'rgba(10,5,2,0)');
  ctx.fillStyle = bs; ctx.fillRect(0, 0, x0 + D * 0.5, h);
  // wood grain
  strokes(ctx, 0, L.railBase - h * 0.2, w, deckY - L.railBase + h * 0.15, R, [tone(oakD, P), tone(oakL, P, 0, lit)], Math.round(1400 * qf(o)), D * 0.03, 0, Math.max(0.6, D * 0.0012), 0.08, 0.35);
  // rivets
  ctx.fillStyle = tone('#2a2a2a', P);
  for (let s = 0; s <= nStr; s++) {
    for (let x = R() * D * 0.03; x < w; x += D * 0.035) {
      const y = lerp(railY(x) + D * 0.012, deckY, s / nStr) + D * 0.004;
      circle(ctx, x, y, Math.max(0.8, D * 0.0018)); ctx.fill();
    }
  }
  ctx.restore();

  // ---- deck planks
  const dg = ctx.createLinearGradient(0, deckY, 0, h);
  dg.addColorStop(0, tone('#5a3e26', P, 0, lit * 0.6)); dg.addColorStop(0.4, tone('#7a5634', P, 0, lit)); dg.addColorStop(1, tone('#4a3220', P));
  ctx.fillStyle = dg; ctx.fillRect(0, deckY, w, h - deckY);
  const nP = 9;
  for (let i = 0; i <= nP; i++) {
    const f = Math.pow(i / nP, 1.35), y = deckY + f * (h - deckY) * 1.05;
    const ph = D * 0.02 * (0.3 + f * 1.4);
    ctx.fillStyle = rgba(tone(tar, P), 0.7); ctx.fillRect(0, y, w, Math.max(1, ph * 0.12));
    ctx.fillStyle = rgba(tone(oakL, P, 0, lit), 0.25); ctx.fillRect(0, y + ph * 0.12, w, Math.max(1, ph * 0.08));
    // butt joints with trenails
    for (let x = R() * D * 0.4; x < w; x += D * (0.35 + R() * 0.3)) {
      ctx.fillStyle = rgba(tone(tar, P), 0.6); ctx.fillRect(x, y, Math.max(1, D * 0.002), ph * 1.6);
      ctx.fillStyle = tone('#2a1a10', P);
      circle(ctx, x - D * 0.008, y + ph * 0.6, Math.max(1, D * 0.0022 * (0.5 + f))); ctx.fill();
      circle(ctx, x + D * 0.008, y + ph * 0.6, Math.max(1, D * 0.0022 * (0.5 + f))); ctx.fill();
    }
  }
  ctx.save(); ctx.beginPath(); ctx.rect(0, deckY, w, h - deckY); ctx.clip();
  strokes(ctx, 0, deckY, w, h - deckY, R, [tone('#2e1e12', P), tone('#9a7048', P, 0, lit)], Math.round(2600 * qf(o)), D * 0.05, 0, Math.max(0.6, D * 0.0014), 0.05, 0.3);
  // worn, sun-bleached paths
  const wg = ctx.createRadialGradient(w * 0.5, h * 1.05, 0, w * 0.5, h * 1.05, w * 0.6);
  wg.addColorStop(0, rgba(tone('#c09a70', P, 0, lit), 0.18)); wg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = wg; ctx.fillRect(0, deckY, w, h - deckY);
  ctx.restore();
  // the sail's soft shadow across the deck at the right, warm light at the left
  if (P.mood !== 'storm') {
    const sx0 = L.sL, sh = ctx.createLinearGradient(sx0 - D * 0.15, 0, sx0 + D * 0.2, 0);
    sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, `rgba(10,4,0,${0.28 * P.lightAmt})`);
    ctx.fillStyle = sh; ctx.fillRect(sx0 - D * 0.15, deckY, w, h - deckY);
    const lp = ctx.createRadialGradient(w * 0.25, h, 0, w * 0.25, h, D * 0.6);
    lp.addColorStop(0, rgba(P.light, 0.18 * P.lightAmt)); lp.addColorStop(1, rgba(P.light, 0));
    ctx.fillStyle = lp; ctx.fillRect(0, deckY, w, h - deckY);
  }
  // shadow under the rail on the deck
  const shg = ctx.createLinearGradient(0, deckY - D * 0.01, 0, deckY + D * 0.06);
  shg.addColorStop(0, 'rgba(0,0,0,0.45)'); shg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = shg; ctx.fillRect(0, deckY - D * 0.01, w, D * 0.07);

  // ---- deck clutter: sea chests, rope coil, barrel, mast fish
  seaChest(ctx, x0 + D * 0.2, deckY + D * 0.035, D * 0.09, P, lit);
  if (!L.port) seaChest(ctx, w * 0.68, deckY + D * 0.03, D * 0.08, P, lit);
  ropeCoil(ctx, L.mx - D * 0.12, deckY + D * 0.06, D * 0.045, P, lit, R);
  barrel(ctx, w - D * 0.05, deckY + D * 0.02, D * 0.05, P, lit);
  // mast fish (carved block at the mast step)
  const mf = D * 0.12;
  ctx.fillStyle = tone(oakD, P);
  ctx.beginPath(); ctx.moveTo(L.mx - mf, deckY + D * 0.055); ctx.quadraticCurveTo(L.mx - mf * 0.5, deckY + D * 0.01, L.mx, deckY + D * 0.01);
  ctx.quadraticCurveTo(L.mx + mf * 0.5, deckY + D * 0.01, L.mx + mf, deckY + D * 0.055); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = tone(oakL, P, 0, lit); ctx.lineWidth = Math.max(1, D * 0.002); ctx.stroke();
  // carved spiral ends of the mast fish
  ctx.strokeStyle = tone(tar, P); ctx.lineWidth = Math.max(1, D * 0.0025);
  [-1, 1].forEach((s) => { ctx.beginPath(); ctx.arc(L.mx + s * mf * 0.78, deckY + D * 0.042, D * 0.009, 0, TAU * 0.85); ctx.stroke(); });

  // ---- gunwale cap (rail)
  ctx.beginPath();
  for (let x = -5; x <= w + 5; x += 6) { const y = railY(x) - D * 0.004; x === -5 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
  for (let x = w + 5; x >= -5; x -= 6) ctx.lineTo(x, railY(x) + D * 0.016);
  ctx.closePath();
  const cg = ctx.createLinearGradient(0, L.railBase - D * 0.004, 0, L.railBase + D * 0.016);
  cg.addColorStop(0, tone('#c89a68', P, 0, lit * 1.4)); cg.addColorStop(0.5, tone(oak, P, 0, lit)); cg.addColorStop(1, tone(tar, P));
  ctx.fillStyle = cg; ctx.fill();
  // oar ports
  ctx.fillStyle = tone('#0a0604', P);
  for (const px of oarXs(w, L)) { ellipse(ctx, px, railY(px) + D * 0.026, D * 0.009, D * 0.006); ctx.fill(); }

  // ---- shields along the rail (overlapping, painted)
  const cols = [['#b02a20', '#e8d6a8', 'quarter'], ['#e0b648', '#22324e', 'swirl'], ['#28466e', '#e8d6a8', 'half'],
    ['#e8d6a8', '#b02a20', 'cross'], ['#2a5a36', '#e0b648', 'ring'], ['#7a2a5a', '#e8d6a8', 'half']];
  const sr = D * 0.036, sp = sr * 1.75;
  let i = 0;
  for (let x = x0 + D * 0.24; x < w + sr; x += sp, i++) {
    const c = cols[(i * 7 + (o.seed || 1)) % cols.length];
    const y = railY(x) - sr * 0.15;
    // shield hanging shadow on the hull
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ellipse(ctx, x + sr * 0.15, y + sr * 0.25, sr, sr); ctx.fill();
    shield(ctx, x, y, sr, c[0], c[1], c[2], P, 0, lit + 0.2);
    // detailed boss ring + plank lines + edge binding nails
    ctx.save(); circle(ctx, x, y, sr * 0.95); ctx.clip();
    ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = Math.max(0.6, D * 0.001);
    ctx.beginPath(); for (let k = -3; k <= 3; k++) { ctx.moveTo(x + k * sr * 0.28, y - sr); ctx.lineTo(x + k * sr * 0.28, y + sr); } ctx.stroke();
    ctx.restore();
    ctx.fillStyle = tone('#d8d0c0', P, 0, lit);
    for (let k = 0; k < 12; k++) { const a = k / 12 * TAU; circle(ctx, x + Math.cos(a) * sr * 0.9, y + Math.sin(a) * sr * 0.9, Math.max(0.6, sr * 0.035)); ctx.fill(); }
    // wear: chips, scratches, grime at the bottom
    ctx.save(); circle(ctx, x, y, sr * 0.97); ctx.clip();
    const gr = ctx.createLinearGradient(0, y - sr, 0, y + sr);
    gr.addColorStop(0, 'rgba(255,240,210,0.08)'); gr.addColorStop(0.6, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(30,15,5,0.35)');
    ctx.fillStyle = gr; ctx.fillRect(x - sr, y - sr, sr * 2, sr * 2);
    ctx.strokeStyle = 'rgba(40,25,15,0.35)'; ctx.lineWidth = Math.max(0.6, D * 0.0012);
    ctx.beginPath();
    for (let k = 0; k < 6; k++) { const ax = x + (R() - 0.5) * sr * 1.6, ay = y + (R() - 0.5) * sr * 1.6, an = R() * TAU, ln = sr * (0.1 + R() * 0.3); ctx.moveTo(ax, ay); ctx.lineTo(ax + Math.cos(an) * ln, ay + Math.sin(an) * ln); }
    ctx.stroke();
    ctx.fillStyle = rgba(tone('#c8a878', P), 0.5);
    for (let k = 0; k < 5; k++) { ellipse(ctx, x + (R() - 0.5) * sr * 1.7, y + (R() - 0.5) * sr * 1.7, sr * 0.06 * (1 + R()), sr * 0.04, R() * 3); ctx.fill(); }
    ctx.restore();
    // specular on the boss
    ctx.fillStyle = rgba(P.light, 0.45); circle(ctx, x - sr * 0.07, y - sr * 0.08, sr * 0.07); ctx.fill();
  }

  // ---- the dragon stem
  stem(ctx, w, h, P, R, L, lit);
  // rigging that does not move: forestay and shrouds
  ctx.strokeStyle = tone('#2a2018', P); ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(1.2, D * 0.004);
  const top = { x: L.mx, y: -D * 0.05 };
  ctx.beginPath(); ctx.moveTo(top.x, top.y); ctx.quadraticCurveTo((top.x + L.headX) / 2, D * 0.06, L.headX + D * 0.12, L.headY + D * 0.12); ctx.stroke();
  ctx.lineWidth = Math.max(1, D * 0.003);
  [-0.16, -0.09, 0.07].forEach((dx) => {
    const bx = L.mx + dx * D * 1.2, by = railY(bx) + D * 0.004;
    ctx.beginPath(); ctx.moveTo(top.x, top.y); ctx.lineTo(bx, by); ctx.stroke();
    // deadeye / lashing
    ctx.fillStyle = tone('#5a4028', P, 0, lit); ellipse(ctx, bx, by - D * 0.015, D * 0.006, D * 0.01); ctx.fill();
  });
}

function oarXs(w, L) {
  const out = [], sp = L.D * 0.036 * 1.75;
  for (let x = L.x0 + L.D * 0.24 + sp * 0.5; x < w; x += sp * 2) out.push(x);
  return out;
}

function seaChest(ctx, x, y, s, P, lit) {
  const wd = s * 1.6, ht = s * 0.7;
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ellipse(ctx, x, y + ht * 0.05, wd * 0.6, ht * 0.18); ctx.fill();
  const g = ctx.createLinearGradient(0, y - ht, 0, y);
  g.addColorStop(0, tone('#8a5e36', P, 0, lit)); g.addColorStop(1, tone('#4a301c', P));
  ctx.fillStyle = g; ctx.fillRect(x - wd / 2, y - ht, wd, ht);
  // sloping lid
  ctx.beginPath(); ctx.moveTo(x - wd / 2 - s * 0.03, y - ht); ctx.lineTo(x - wd / 2 + s * 0.05, y - ht - s * 0.18); ctx.lineTo(x + wd / 2 - s * 0.05, y - ht - s * 0.18); ctx.lineTo(x + wd / 2 + s * 0.03, y - ht); ctx.closePath();
  ctx.fillStyle = tone('#9a6c40', P, 0, lit * 1.3); ctx.fill();
  // iron straps
  ctx.fillStyle = tone('#2e2c2a', P);
  [-0.35, 0.35].forEach((f) => ctx.fillRect(x + f * wd - s * 0.04, y - ht - s * 0.16, s * 0.08, ht + s * 0.16));
  ctx.fillRect(x - s * 0.09, y - ht * 0.75, s * 0.18, s * 0.2);
  ctx.strokeStyle = tone('#1a100a', P); ctx.lineWidth = Math.max(1, s * 0.02); ctx.strokeRect(x - wd / 2, y - ht, wd, ht);
}
function ropeCoil(ctx, x, y, r, P, lit, R) {
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ellipse(ctx, x, y + r * 0.1, r * 1.2, r * 0.35); ctx.fill();
  for (let i = 0; i < 7; i++) {
    const rr = r * (1 - i * 0.11);
    ellipse(ctx, x, y - i * r * 0.07, rr, rr * 0.32);
    ctx.lineWidth = Math.max(1, r * 0.12); ctx.strokeStyle = tone('#5e4a30', P); ctx.stroke();
    ctx.lineWidth = Math.max(0.5, r * 0.04); ctx.strokeStyle = tone('#b89a68', P, 0, lit); ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(x + r, y - r * 0.4); ctx.quadraticCurveTo(x + r * 1.8, y - r * 0.2, x + r * 2.2, y + r * 0.3);
  ctx.lineWidth = Math.max(1, r * 0.12); ctx.strokeStyle = tone('#6e5838', P, 0, lit); ctx.stroke();
}
function barrel(ctx, x, y, s, P, lit) {
  const wd = s * 0.9, ht = s * 1.3;
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ellipse(ctx, x, y + s * 0.02, wd * 0.7, s * 0.12); ctx.fill();
  const g = ctx.createLinearGradient(x - wd / 2, 0, x + wd / 2, 0);
  g.addColorStop(0, tone('#3a2616', P)); g.addColorStop(0.35, tone('#9a6e40', P, 0, lit)); g.addColorStop(1, tone('#2e1c10', P));
  ctx.beginPath(); ctx.moveTo(x - wd * 0.42, y); ctx.quadraticCurveTo(x - wd * 0.58, y - ht / 2, x - wd * 0.42, y - ht);
  ctx.lineTo(x + wd * 0.42, y - ht); ctx.quadraticCurveTo(x + wd * 0.58, y - ht / 2, x + wd * 0.42, y); ctx.closePath();
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = tone('#2a2a2c', P); ctx.lineWidth = Math.max(1, s * 0.06);
  [0.15, 0.85].forEach((f) => { ctx.beginPath(); ctx.moveTo(x - wd * 0.5, y - ht * f); ctx.quadraticCurveTo(x, y - ht * f + s * 0.05, x + wd * 0.5, y - ht * f); ctx.stroke(); });
  ellipse(ctx, x, y - ht, wd * 0.42, s * 0.1); ctx.fillStyle = tone('#6a4a2c', P, 0, lit); ctx.fill();
}

// ---- dragon stem post and head
function stem(ctx, w, h, P, R, L, lit) {
  const { D, x0, headX, headY, railY } = L;
  const by = railY(x0) + D * 0.05;
  const B = [[x0 + D * 0.03, by], [x0 - D * 0.07, by - (by - headY) * 0.5], [headX + D * 0.16, headY + D * 0.24], [headX + D * 0.07, headY + D * 0.03]];
  const at = (t) => {
    const u = 1 - t;
    return [u * u * u * B[0][0] + 3 * u * u * t * B[1][0] + 3 * u * t * t * B[2][0] + t * t * t * B[3][0],
      u * u * u * B[0][1] + 3 * u * u * t * B[1][1] + 3 * u * t * t * B[2][1] + t * t * t * B[3][1]];
  };
  const N = 60, left = [], right = [], cen = [], nor = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, p = at(t), q = at(Math.min(1, t + 0.01)), r0 = at(Math.max(0, t - 0.01));
    const dx = q[0] - r0[0], dy = q[1] - r0[1], l = Math.hypot(dx, dy) || 1;
    const nx = -dy / l, ny = dx / l, wd = D * lerp(0.062, 0.036, Math.pow(t, 0.8));
    cen.push(p); nor.push([nx, ny, wd]);
    left.push([p[0] + nx * wd, p[1] + ny * wd]); right.push([p[0] - nx * wd, p[1] - ny * wd]);
  }
  // stem body
  const wood = tone('#6a4428', P, 0, lit), woodL = tone('#b4844e', P, 0, lit * 1.5), woodD = tone('#2a180c', P);
  ctx.beginPath();
  left.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
  for (let i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i][0], right[i][1]);
  ctx.closePath();
  const g = ctx.createLinearGradient(x0 - D * 0.1, 0, x0 + D * 0.12, 0);
  g.addColorStop(0, woodD); g.addColorStop(0.45, wood); g.addColorStop(0.7, woodL); g.addColorStop(1, woodD);
  ctx.fillStyle = g; ctx.fill();
  ctx.save(); ctx.clip();
  // carved scales along the neck
  for (let i = 4; i < N - 3; i += 2) {
    const [px, py] = cen[i], [nx, ny, wd] = nor[i];
    for (let k = -1; k <= 1; k++) {
      const sx = px + nx * wd * k * 0.55, sy = py + ny * wd * k * 0.55;
      ctx.beginPath(); ctx.arc(sx, sy, wd * 0.33, Math.atan2(ny, nx) - 0.2 + Math.PI * 0.5, Math.atan2(ny, nx) + Math.PI * 1.3);
      ctx.strokeStyle = rgba(tone('#1a0e06', P), 0.65); ctx.lineWidth = Math.max(0.8, D * 0.002); ctx.stroke();
      ctx.strokeStyle = rgba(tone('#e0b070', P, 0, lit), 0.35); ctx.lineWidth = Math.max(0.5, D * 0.001);
      ctx.beginPath(); ctx.arc(sx + nx * 1, sy + ny * 1, wd * 0.3, Math.atan2(ny, nx) + Math.PI * 0.6, Math.atan2(ny, nx) + Math.PI * 1.1); ctx.stroke();
    }
  }
  ctx.restore();
  // painted bands: red and ochre stripes with interlace borders
  const band = (side, col, off, wdt) => {
    ctx.beginPath();
    cen.forEach((p, i) => { const [nx, ny, wd] = nor[i]; const x = p[0] + nx * wd * side * off, y = p[1] + ny * wd * side * off; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
    ctx.strokeStyle = col; ctx.lineWidth = wdt; ctx.stroke();
  };
  band(1, tone('#a8281a', P, 0, lit), 0.82, D * 0.009);
  band(-1, tone('#a8281a', P, 0, lit), 0.82, D * 0.009);
  band(1, tone('#d8a440', P, 0, lit * 1.4), 0.96, D * 0.004);
  band(-1, tone('#d8a440', P, 0, lit * 1.4), 0.96, D * 0.004);
  // rim light on the sun side
  ctx.beginPath(); left.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
  ctx.strokeStyle = rgba(P.light, 0.35 * P.lightAmt); ctx.lineWidth = Math.max(1, D * 0.003); ctx.stroke();
  // outline
  ctx.beginPath(); left.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
  for (let i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i][0], right[i][1]);
  ctx.strokeStyle = woodD; ctx.lineWidth = Math.max(1, D * 0.002); ctx.stroke();

  // head (local space: neck joint at origin, facing left)
  const end = cen[N], [nx, ny] = nor[N];
  const ang = Math.atan2(ny, nx) - Math.PI / 2;
  dragonHead(ctx, end[0] - D * 0.01, end[1] - D * 0.0, D / 1000 * 1.3, P, R, lit, ang * 0.25);
}

// ------------------------------------------------------------------ animated parts

function sailShape(L, w, t, P) {
  const { D, yardY, sL, footY } = L;
  const gust = P.mood === 'storm' ? 1.8 : P.mood === 'ragnarok' ? 1.3 : 1;
  const b = D * (0.03 + 0.008 * Math.sin(t * 0.9) * gust + 0.006 * noise1(t * 0.7, 3) * gust);
  const sR = w + D * 0.1;
  // param (u across 0..1 from left, v down 0..1) -> point
  return {
    b, sR,
    pt(u, v) {
      const x0 = lerp(sL, sR, u);
      const sag = Math.sin(Math.PI * Math.min(1, u * 1.15)) * b * 0.9;
      const y = lerp(yardY, footY + sag - b * 0.5 * (1 - u), v);
      const bul = Math.sin(Math.PI * v * 0.95) * b * Math.pow(1 - u, 2) * 1.2;
      return [x0 - bul + Math.sin(v * Math.PI) * b * 0.2, y];
    },
  };
}

function drawSail(ctx, w, h, t, P, L, ropes = true, cloth = true, map = null) {
  const S = sailShape(L, w, t, P), D = L.D;
  if (!cloth) { if (ropes) sailRopes(ctx, S, P, L, map); return S; }
  const lit = P.mood === 'night' ? 0.2 : 0.55;
  const cols = [tone('#a8261c', P, 0, lit), tone('#e8d8b4', P, 0, lit)];
  const n = 12, steps = 8;
  ctx.save();
  // shadow of the sail on the sky side? (none) - stripes
  for (let i = 0; i < n; i++) {
    const u0 = i / n, u1 = (i + 1) / n;
    ctx.beginPath();
    for (let k = 0; k <= steps; k++) { const p = S.pt(u0, k / steps); k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }
    for (let k = steps; k >= 0; k--) { const p = S.pt(u1, k / steps); ctx.lineTo(p[0] + 0.6, p[1]); }
    ctx.closePath();
    ctx.fillStyle = cols[i % 2]; ctx.fill();
  }
  // outline path of the whole sail for shading
  ctx.beginPath();
  for (let k = 0; k <= steps; k++) { const p = S.pt(0, k / steps); k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }
  for (let k = 0; k <= 10; k++) { const p = S.pt(k / 10, 1); ctx.lineTo(p[0], p[1]); }
  ctx.lineTo(S.sR, L.yardY);
  ctx.closePath();
  ctx.save(); ctx.clip();
  // billow shading: dark at the yard and the leading edge, light in the belly
  const p0 = S.pt(0, 0.5);
  const g = ctx.createLinearGradient(p0[0], 0, p0[0] + D * 0.5, 0);
  g.addColorStop(0, 'rgba(20,8,6,0.45)'); g.addColorStop(0.25, 'rgba(255,240,210,0.1)'); g.addColorStop(0.7, 'rgba(0,0,0,0.05)'); g.addColorStop(1, 'rgba(0,0,0,0.25)');
  ctx.fillStyle = g; ctx.fillRect(p0[0] - D * 0.1, 0, w, L.footY + D * 0.1);
  if (P.dark > 0.3) { ctx.fillStyle = `rgba(6,10,22,${P.dark * 0.4})`; ctx.fillRect(0, 0, w, L.footY + D * 0.1); }
  const vg = ctx.createLinearGradient(0, L.yardY, 0, L.footY);
  vg.addColorStop(0, 'rgba(0,0,0,0.35)'); vg.addColorStop(0.2, 'rgba(0,0,0,0)'); vg.addColorStop(0.75, 'rgba(255,255,255,0.06)'); vg.addColorStop(1, 'rgba(0,0,0,0.25)');
  ctx.fillStyle = vg; ctx.fillRect(0, L.yardY, w, L.footY - L.yardY + D * 0.05);
  // wool panel seams and rope lattice
  ctx.strokeStyle = 'rgba(40,20,10,0.22)'; ctx.lineWidth = Math.max(0.8, D * 0.0015);
  ctx.beginPath();
  for (let k = 1; k < 6; k++) { for (let i = 0; i <= 10; i++) { const p = S.pt(i / 10, k / 6); i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); } }
  ctx.stroke();
  ctx.strokeStyle = rgba(tone('#d8c49a', P, 0, lit), 0.3); ctx.lineWidth = Math.max(0.8, D * 0.002);
  ctx.beginPath();
  for (let i = -6; i <= 12; i++) {
    for (let k = 0; k <= 8; k++) { const u = (i + k * 0.75) / 12, v = k / 8; if (u < 0 || u > 1) continue; const p = S.pt(u, v); k && u - 0.75 / 12 >= 0 ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }
    for (let k = 0; k <= 8; k++) { const u = (i - k * 0.75) / 12 + 0.75, v = k / 8; if (u < 0 || u > 1) continue; const p = S.pt(u, v); k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }
  }
  ctx.stroke();
  // fold creases radiating from the yard corners
  ctx.strokeStyle = 'rgba(30,12,6,0.25)'; ctx.lineWidth = Math.max(1, D * 0.004);
  for (let i = 0; i < 4; i++) {
    const a = S.pt(0.02 + i * 0.07, 0), b = S.pt(0.15 + i * 0.12, 0.45 + i * 0.08);
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo((a[0] + b[0]) / 2 - S.b * 0.3, (a[1] + b[1]) / 2, b[0], b[1]); ctx.stroke();
  }
  // light glowing through the wool from behind (dusk/ragnarok)
  if (P.mood === 'dusk' || P.mood === 'ragnarok' || P.mood === 'boss') {
    ctx.globalCompositeOperation = 'lighter';
    const c = S.pt(0.25, 0.65);
    const lg = ctx.createRadialGradient(c[0], c[1], 0, c[0], c[1], D * 0.45);
    lg.addColorStop(0, rgba(P.light, 0.28)); lg.addColorStop(1, rgba(P.light, 0));
    ctx.fillStyle = lg; ctx.fillRect(c[0] - D * 0.5, c[1] - D * 0.5, D, D);
  }
  ctx.restore();
  // bolt rope edges
  ctx.strokeStyle = tone('#3a2a1a', P); ctx.lineWidth = Math.max(1.2, D * 0.004);
  ctx.beginPath();
  for (let k = 0; k <= steps; k++) { const p = S.pt(0, k / steps); k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }
  for (let k = 0; k <= 10; k++) { const p = S.pt(k / 10, 1); ctx.lineTo(p[0], p[1]); }
  ctx.stroke();
  if (ropes) sailRopes(ctx, S, P, L, map);
  ctx.restore();
  return S;
}

function sailRopes(ctx, S, P, L, map) {
  const D = L.D, M = map || ((p) => p);
  ctx.save();
  // sheets from the clews down to the rail, and the brace
  const clew = M(S.pt(0, 1)), foot2 = M(S.pt(0.5, 1));
  ctx.strokeStyle = tone('#2e2218', P); ctx.lineWidth = Math.max(1, D * 0.003);
  const rx = clew[0] - D * 0.08;
  ctx.beginPath(); ctx.moveTo(clew[0], clew[1]); ctx.quadraticCurveTo(clew[0] - D * 0.02, (clew[1] + L.railY(rx)) / 2, rx, L.railY(rx)); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(foot2[0], foot2[1]); ctx.lineTo(foot2[0] - D * 0.02, L.railY(foot2[0] - D * 0.02)); ctx.stroke();
  const yl = M(S.pt(0, 0));
  ctx.beginPath(); ctx.moveTo(yl[0], yl[1]); ctx.quadraticCurveTo(yl[0] - D * 0.1, L.yardY + D * 0.2, L.x0 + D * 0.35, L.railY(L.x0 + D * 0.35)); ctx.stroke();
  ctx.restore();
}

function drawMast(ctx, w, h, t, P, L, S) {
  const { D, mx, yardY } = L;
  const lit = P.mood === 'night' ? 0.15 : 0.5;
  const mw = D * 0.028;
  const g = ctx.createLinearGradient(mx - mw, 0, mx + mw, 0);
  g.addColorStop(0, tone('#2a1a0e', P)); g.addColorStop(0.3, tone('#b08050', P, 0, lit * 1.3)); g.addColorStop(0.55, tone('#6a4628', P, 0, lit)); g.addColorStop(1, tone('#1e120a', P));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(mx - mw * 0.8, -5); ctx.lineTo(mx + mw * 0.8, -5); ctx.lineTo(mx + mw, L.deckY + D * 0.03); ctx.lineTo(mx - mw, L.deckY + D * 0.03); ctx.closePath(); ctx.fill();
  // iron bands and a lashing
  ctx.fillStyle = tone('#2a2a2e', P);
  [0.35, 0.6].forEach((f) => ctx.fillRect(mx - mw, lerp(yardY, L.deckY, f), mw * 2, D * 0.008));
  // yard (in front of the mast), tapered spar
  const yl = S.pt(0, 0)[0] - D * 0.03;
  const yg = ctx.createLinearGradient(0, yardY - D * 0.014, 0, yardY + D * 0.014);
  yg.addColorStop(0, tone('#b08050', P, 0, lit * 1.3)); yg.addColorStop(0.6, tone('#5a3a20', P)); yg.addColorStop(1, tone('#1e120a', P));
  ctx.fillStyle = yg;
  ctx.beginPath(); ctx.moveTo(yl, yardY - D * 0.006); ctx.lineTo(w + 10, yardY - D * 0.014); ctx.lineTo(w + 10, yardY + D * 0.014); ctx.lineTo(yl, yardY + D * 0.006); ctx.closePath(); ctx.fill();
  // robands tying the sail to the yard
  ctx.strokeStyle = tone('#d8c49a', P, 0, lit); ctx.lineWidth = Math.max(1, D * 0.002);
  ctx.beginPath(); for (let x = yl + D * 0.03; x < w; x += D * 0.04) { ctx.moveTo(x, yardY - D * 0.012); ctx.lineTo(x + D * 0.006, yardY + D * 0.014); } ctx.stroke();
  // lantern at night / boss
  if (P.fire > 0.6) {
    const lx = mx - mw * 1.4, ly = lerp(yardY, L.deckY, 0.42);
    const fl = 0.85 + 0.15 * noise1(t * 7, 2);
    const gd = glowDot('#ffb050');
    if (gd) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.55 * fl; const r = D * 0.22; ctx.drawImage(gd, lx - r, ly - r, r * 2, r * 2);
      ctx.globalAlpha = 0.35 * fl; ctx.drawImage(gd, lx - D * 0.5, L.deckY - D * 0.03, D * 1.0, D * 0.3);
      ctx.restore();
    }
    ctx.strokeStyle = tone('#1a1a1a', P); ctx.lineWidth = Math.max(1, D * 0.002);
    ctx.beginPath(); ctx.moveTo(lx, ly - D * 0.04); ctx.lineTo(lx, ly - D * 0.02); ctx.stroke();
    ctx.fillStyle = `rgba(255,${180 + fl * 40},90,${0.9})`;
    ctx.fillRect(lx - D * 0.01, ly - D * 0.02, D * 0.02, D * 0.03);
    ctx.strokeRect(lx - D * 0.01, ly - D * 0.02, D * 0.02, D * 0.03);
    ctx.beginPath(); ctx.moveTo(lx - D * 0.013, ly - D * 0.02); ctx.lineTo(lx, ly - D * 0.03); ctx.lineTo(lx + D * 0.013, ly - D * 0.02); ctx.fillStyle = tone('#2a2a2a', P); ctx.fill();
  }
}

function drawOars(ctx, w, t, P, L) {
  const { D, railY } = L;
  const ph = t * 1.5;
  const lit = P.mood === 'night' ? 0.15 : 0.5;
  const sweep = Math.sin(ph) * D * 0.05, lift = Math.max(0, Math.cos(ph)) * D * 0.03;
  const dip = Math.max(0, -Math.cos(ph));
  const xs = oarXs(w, L);
  const shaftC = tone('#9a7448', P, 0, lit), shaftD = tone('#3a2614', P);
  for (const px of xs) {
    const py = railY(px) + D * 0.02;
    const bx = px - sweep - D * 0.2, by = railY(px) - D * 0.075 - lift;
    // splash ring where the blade enters the water
    if (dip > 0.05) {
      ctx.fillStyle = rgba(P.foam, 0.45 * dip);
      ellipse(ctx, bx + D * 0.005, railY(px) - D * 0.075 + D * 0.006, D * 0.03 * (0.6 + dip), D * 0.006); ctx.fill();
    } else {
      // drips falling from the lifted blade
      ctx.fillStyle = rgba(P.foam, 0.6);
      for (let k = 0; k < 3; k++) { const dy = ((t * 3 + k * 0.33) % 1) * lift; ctx.fillRect(bx - D * 0.01 + k * D * 0.008, by + dy, 1.2, 2.4); }
    }
    ctx.lineCap = 'round';
    ctx.strokeStyle = shaftD; ctx.lineWidth = Math.max(1.4, D * 0.007);
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(bx, by); ctx.stroke();
    ctx.strokeStyle = shaftC; ctx.lineWidth = Math.max(0.8, D * 0.003);
    ctx.beginPath(); ctx.moveTo(px - 0.5, py - 1); ctx.lineTo(bx - 0.5, by - 1); ctx.stroke();
    // blade
    const a = Math.atan2(by - py, bx - px);
    ctx.save(); ctx.translate(bx, by); ctx.rotate(a);
    ellipse(ctx, D * 0.012, 0, D * 0.022, D * 0.007); ctx.fillStyle = shaftC; ctx.fill();
    ctx.strokeStyle = shaftD; ctx.lineWidth = 1; ctx.stroke();
    ctx.restore();
  }
}

function companionOars(ctx, t, P, L, w, h) {
  const cs = companion(w, h, L), k = cs.L / 100;
  const ph = t * 1.5 + 0.8;
  ctx.save();
  ctx.translate(cs.x, cs.y); ctx.scale(-k, k);
  ctx.strokeStyle = tone('#7a5a3a', P, cs.d, 0.3); ctx.lineWidth = Math.max(0.7, 0.7 / k * 1.2);
  ctx.beginPath();
  const a = Math.sin(ph) * 7, lift = Math.max(0, Math.cos(ph)) * 3.5;
  for (let ox = -33; ox <= 33; ox += 5.4) { ctx.moveTo(ox + 2.7, -7); ctx.lineTo(ox + 2.7 - a, 6 - lift); }
  ctx.stroke();
  if (Math.cos(ph) < 0) {
    ctx.fillStyle = rgba(P.foam, 0.5 * -Math.cos(ph));
    for (let ox = -33; ox <= 33; ox += 5.4) { ellipse(ctx, ox + 2.7 - a, 6.5, 2.5, 0.6); ctx.fill(); }
  }
  ctx.restore();
}

function animSea(ctx, w, h, t, P, L, o) {
  const { hy, D, railBase } = L;
  const rough = P.mood === 'storm' ? 2 : P.mood === 'boss' || P.mood === 'ragnarok' ? 1.4 : 1;
  ctx.save();
  ctx.lineCap = 'round';
  const rows = Math.round(14 * qf(o));
  const hi = rgba(P.seaHi, P.mood === 'night' ? 0.35 : 0.55);
  ctx.strokeStyle = hi;
  for (let r = 0; r < rows; r++) {
    const f = Math.pow((r + 0.5) / rows, 1.6), y0 = hy + f * (railBase - hy);
    const sc = 0.06 + f * 1.1, n = Math.round(w / (D * 0.12 * sc + 8));
    const len = D * 0.05 * sc * rough;
    ctx.lineWidth = Math.max(0.6, D * 0.0035 * sc);
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const seed = (i * 0.7548776 + r * 0.5698) % 1;
      const life = (t * (0.25 + seed * 0.2) + seed * 7) % 1;
      const x = ((seed * w + t * D * 0.02 * sc * (0.5 + seed)) % (w + 40)) - 20;
      const a = Math.sin(life * Math.PI);
      if (a < 0.2) continue;
      const y = y0 + Math.sin(t * 1.2 + i) * D * 0.003 * sc;
      ctx.moveTo(x - len * 0.5 * a, y); ctx.quadraticCurveTo(x, y - len * 0.12 * a, x + len * 0.5 * a, y);
    }
    ctx.stroke();
  }
  if (rough > 1.3) {
    // whitecaps blooming and fading
    ctx.fillStyle = rgba(P.foam, 0.5);
    for (let i = 0; i < 40 * qf(o); i++) {
      const s = (i * 0.618) % 1, f = Math.pow((i * 0.381) % 1, 1.3);
      const life = (t * 0.35 + s * 5) % 1, a = Math.sin(life * Math.PI);
      const y = hy + f * (railBase - hy), x = ((s * w + t * D * 0.03) % w);
      ctx.globalAlpha = a * 0.7; ellipse(ctx, x, y, D * 0.03 * (0.2 + f) * a, D * 0.004 * (0.3 + f)); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function gulls(ctx, w, h, t, P, L) {
  if (P.mood === 'boss' || P.mood === 'ragnarok' || P.mood === 'night') return;
  const { D, hy } = L;
  for (let i = 0; i < 6; i++) {
    const sp = 0.012 + (i % 3) * 0.006;
    const u = ((i * 0.27 + t * sp) % 1.3) - 0.15;
    const x = u * w, y = hy * (0.35 + ((i * 0.41) % 1) * 0.45) + Math.sin(t * 0.6 + i * 2) * D * 0.03;
    const s = D * (0.014 + ((i * 0.53) % 1) * 0.016);
    const flap = Math.sin(t * 5 + i * 3) * (Math.sin(t * 0.4 + i) > 0.3 ? 1 : 0.15);
    bird(ctx, x, y, s, flap, 'gull', 1, P.mood === 'storm' ? '#d8dcdc' : P.mood === 'dusk' ? '#ffe6c8' : undefined);
  }
}

// ------------------------------------------------------------------ module

export default {
  id: 'longship',
  name: { en: 'The Longship', sv: 'Långskeppet' },
  palette: { bg: '#1c2a36', accent: '#d8a440', ink: '#f6efe0' },
  musicStyle: 'longship',

  drawBack(ctx, w, h, o = {}) {
    const P = pal(o.mood), L = layout(w, h);
    const seed = (o.seed || 1) * 7919 + 11;
    const M = Math.ceil(h * 0.05);
    const [farC, farX] = offscreen(ctx, w, h + 2 * M);
    if (farX) { farX.translate(0, M); farX.fillStyle = '#000'; }
    const [shipC, shipX] = offscreen(ctx, w, h);
    const far = farX || ctx;
    drawFar(far, w, h, P, rng(seed), L, o);
    if (o.quality !== 0) { far.save(); far.translate(0, -M); paintify(far, w, h + 2 * M, rng(seed + 9), { alpha: 0.55 }); far.restore(); }
    if (farC) { ctx.drawImage(farC, 0, -M, w, h + 2 * M); }
    const ship = shipX || ctx;
    drawShip(ship, w, h, P, rng(seed + 1), L, o);
    if (o.quality !== 0) paintify(ship, w, h, rng(seed + 10), { alpha: 0.5, y: L.headY - L.D * 0.3, h: h });
    if (shipC) {
      // mood grade applied to the ship layer too, so both layers match
      grade(shipX, w, h, { ...P, vig: 0, atop: true });
      ctx.drawImage(shipC, 0, 0, w, h);
    }
    if (farC && P.grade) { farX.save(); farX.translate(0, -M); grade(farX, w, h + 2 * M, { ...P, vig: 0 }); farX.restore(); }
    // the sail cloth is pre-rendered once; drawAnim breathes it with a transform anchored at the yard
    const [sailC, sailX] = offscreen(ctx, w, h);
    const S = drawSail(sailX || ctx, w, h, 0, P, L, false, true);
    if (sailC && P.grade) grade(sailX, w, h, { ...P, vig: 0, atop: true });
    if (sailC) ctx.drawImage(sailC, 0, 0, w, h);
    drawSail(ctx, w, h, 0, P, L, true, false);
    drawMast(ctx, w, h, 0, P, L, S);
    grade(ctx, w, h, { ...P, grade: null });
    storeLayers(key(w, h, o), { farC, M, shipC, sailC, S, L, aur: P.mood === 'night' ? auroraLayer(ctx, w, L.hy, seed + 5, L.U) : null });
  },

  drawAnim(ctx, w, h, t, o = {}) {
    const P = pal(o.mood), lay = getLayers(key(w, h, o));
    const L = lay ? lay.L : layout(w, h);
    const D = L.D, U = L.U;
    if (lay && lay.farC) {
      const amp = P.mood === 'storm' ? 0.03 : P.mood === 'ragnarok' || P.mood === 'boss' ? 0.016 : 0.009;
      const roll = Math.sin(t * 0.45) * amp + noise1(t * 0.3, 7) * amp * 0.3;
      const heave = Math.sin(t * 0.45 + 1.3) * h * amp * 0.6;
      ctx.save();
      const M = lay.M || 0;
      if (o.roll) { ctx.translate(w / 2, L.hy); ctx.rotate(roll); ctx.scale(1.04, 1.04); ctx.translate(-w / 2, -L.hy + heave); ctx.drawImage(lay.farC, 0, -M, w, h + 2 * M); }
      else {
        // heave only: an integer-pixel blit (cheap on every renderer); the far layer has a margin to cover
        const dy = clamp(Math.round(heave * 1.4 + roll * w * 0.08), -M, M);
        ctx.drawImage(lay.farC, 0, dy - M, w, h + 2 * M);
        ctx.translate(0, dy);
      }
      animSea(ctx, w, h, t, P, L, o);
      companionOars(ctx, t, P, L, w, h);
      moodAnim(ctx, w, h, t, P, U, L.hy, o.seed || 1, { crowX: 0.6, aur: lay.aur });
      gulls(ctx, w, h, t, P, L);
      ctx.restore();
      drawOars(ctx, w, t, P, L);
      ctx.drawImage(lay.shipC, 0, 0, w, h);
    } else {
      moodAnim(ctx, w, h, t, P, U, L.hy, o.seed || 1, { crowX: 0.6 });
    }
    let S;
    if (lay && lay.sailC) {
      const gust = P.mood === 'storm' ? 1.8 : P.mood === 'ragnarok' ? 1.3 : 1;
      const k = 1 + (0.022 * Math.sin(t * 0.9) + 0.01 * noise1(t * 0.7, 3)) * gust, ky = 1 + (k - 1) * 0.5;
      const bx0 = Math.max(0, L.sL - D * 0.2), by1 = Math.min(h, L.footY + D * 0.12), sc = lay.sailC.width / w;
      ctx.save(); ctx.translate(w, L.yardY); ctx.scale(k, ky); ctx.translate(-w, -L.yardY);
      ctx.drawImage(lay.sailC, bx0 * sc, 0, (w - bx0) * sc, by1 * sc, bx0, 0, w - bx0, by1);
      ctx.restore();
      S = lay.S;
      drawSail(ctx, w, h, 0, P, L, true, false, (p) => [w + (p[0] - w) * k, L.yardY + (p[1] - L.yardY) * ky]);
    } else S = drawSail(ctx, w, h, t, P, L);
    drawMast(ctx, w, h, t, P, L, S);
    if (P.mood === 'storm') {
      const f = flashAt(t, (o.seed || 1) % 5);
      if (f > 0) { ctx.fillStyle = `rgba(210,225,255,${0.12 * f})`; ctx.fillRect(0, 0, w, h); }
    }
  },

  drawFront(ctx, w, h, t, o = {}) {
    const P = pal(o.mood), L = layout(w, h);
    if (P.mood === 'storm') {
      // spray bursting over the rail now and then
      const c = Math.floor(t / 3.1), f = t / 3.1 - c;
      if (f < 0.35) {
        const R = rng(c * 31 + 7), x = w * (R() < 0.5 ? 0.1 + R() * 0.2 : 0.7 + R() * 0.25);
        ctx.fillStyle = rgba(P.foam, 0.5 * (1 - f / 0.35));
        for (let i = 0; i < 40; i++) {
          const a = -Math.PI / 2 + (R() - 0.5) * 1.6, sp = L.D * (0.1 + R() * 0.25) * f / 0.35;
          circle(ctx, x + Math.cos(a) * sp, L.railY(x) + Math.sin(a) * sp + sp * sp / L.D * 2, L.D * 0.003 * (1 + R() * 2)); ctx.fill();
        }
      }
    }
    moodFront(ctx, w, h, t, P, L.U, o, { wind: -0.35 });
  },
};
