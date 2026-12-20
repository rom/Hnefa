// Hnefa! – film title cards, name cards, place labels and the film-only
// static paintings (völva's hut, storm sky, troll cliff, tafl board top view).
import { TAU, clamp, lerp, smooth, easeOut, easeOutBack, easeInOut, mix, shade, rgba, vgrad, circle, ellipse, blob } from './art/kit.js';
import {
  hash, env, seg, goldText, softText, fitSize, knotBand, runeRing, embers, bloom, FONT_TITLE, FONT_DECO, FONT_BODY, vignette, flicker,
} from './cinema-fx.js';
import { kingPiece } from './cinema-props.js';

// ---------------------------------------------------------------- title card

/** The "Hnefa!" title: rune ring, gold carved letters, shine sweep. lt = seconds since the card began. */
export function titleCard(F, lt, o = {}) {
  const { ctx, w, h } = F;
  const cx = w / 2, cy = o.cy ?? h * (F.portrait ? 0.42 : 0.44);
  const a = smooth(lt / 1.2);
  const size0 = fitSize(ctx, 'Hnefa!', (s) => `900 ${s}px ${FONT_TITLE}`, Math.min(h * 0.24, w * 0.3), w * (F.portrait ? 0.84 : 0.62));
  const size = size0 * (o.scale ?? 1);
  // rune ring behind
  const R0 = Math.min(size * 2.05, w * 0.46, h * 0.4);
  ctx.save();
  ctx.globalAlpha = a;
  const rr = R0 * lerp(1.15, 1, easeOut(lt / 2));
  bloom(ctx, cx, cy, rr * 1.4, '#b8662a', 0.25);
  ctx.lineWidth = Math.max(1, size * 0.02); ctx.strokeStyle = rgba('#e8b85a', 0.35 * a);
  ctx.beginPath(); ctx.arc(cx, cy, rr * 1.08, 0, TAU); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, rr * 0.86, 0, TAU); ctx.stroke();
  runeRing(ctx, cx, cy, rr * 0.97, lt, { n: 28, size: rr * 0.11, color: '#ffcf6a', glow: true, alpha: a * 0.85, reveal: clamp(lt / 1.6), spin: 0.04 });
  ctx.restore();
  // letters: drop in with a slight overshoot
  const k = easeOutBack(clamp((lt - 0.2) / 1.1));
  ctx.save();
  ctx.globalAlpha = clamp((lt - 0.2) / 0.5);
  ctx.translate(cx, cy); ctx.scale(lerp(1.4, 1, k), lerp(1.4, 1, k)); ctx.translate(-cx, -cy);
  goldText(ctx, 'Hnefa!', cx, cy, size, { shine: o.shine ?? (lt - 1.6) / 1.4, depth: 0.06, letter: size * 0.02 });
  ctx.restore();
  return { cx, cy, size, ring: R0 };
}

/** Tagline text under the title. */
export function tagline(F, text, y, a, size, o = {}) {
  if (a <= 0) return;
  softText(F.ctx, text, F.w / 2, y, size, { font: o.font || FONT_DECO, weight: 400, color: o.color || '#f0dcb0', alpha: a, letter: size * 0.06 });
}

// ---------------------------------------------------------------- name card (boss)

/**
 * Boss name card at the top of the frame. lt = seconds since it appeared, out = 0..1 fade out.
 * o: { name, title, level, color }
 */
export function nameCard(F, lt, o) {
  const { ctx, w, h } = F;
  const a = smooth(lt / 0.6) * (1 - (o.out || 0));
  if (a <= 0) return;
  const portrait = F.portrait;
  const fs = clamp(Math.min(w * (portrait ? 0.1 : 0.06), h * 0.1), 26, 150);
  const x = portrait ? w / 2 : F.safe.x + fs * 0.4;
  const y0 = F.safe.y + fs * 0.75;
  const slide = (1 - easeOut(lt / 0.8)) * fs * 1.2;
  ctx.save();
  ctx.globalAlpha = a;
  // small caps line
  softText(ctx, o.level, x + (portrait ? 0 : -slide), y0, fs * 0.3, { font: FONT_DECO, weight: 400, align: portrait ? 'center' : 'left', color: o.color || '#ff9a6a', letter: fs * 0.05 });
  // name
  ctx.save();
  ctx.font = `900 ${fs}px ${FONT_TITLE}`;
  const nw = Math.min(ctx.measureText(o.name).width, w * 0.9);
  const nfs = fitSize(ctx, o.name, (s) => `900 ${s}px ${FONT_TITLE}`, fs, w * 0.9);
  ctx.restore();
  const nx = portrait ? w / 2 : x + nw / 2 + slide * 0.4;
  goldText(ctx, o.name, nx, y0 + fs * 0.72, nfs, { shine: (lt - 0.5) / 1.2, depth: 0.05 });
  // knot band wipe
  const bw = Math.max(nw, fs * 4) * easeInOut(clamp((lt - 0.3) / 0.9));
  const bx0 = portrait ? w / 2 - bw / 2 : x;
  if (bw > 4) knotBand(ctx, bx0, bx0 + bw, y0 + fs * 1.38, fs * 0.16, '#d9a441', a, lt * 2);
  // title
  softText(ctx, o.title, portrait ? w / 2 : x, y0 + fs * 1.85, fs * 0.36, { font: FONT_BODY, weight: 500, italic: true, align: portrait ? 'center' : 'left', color: '#efe3cc', alpha: clamp((lt - 0.6) / 0.6) });
  ctx.restore();
}

// ---------------------------------------------------------------- place label

/** Montage place label (top left / top centre). */
export function placeLabel(F, text, lt, d) {
  const { ctx, w } = F;
  const a = Math.min(smooth((lt - 0.15) / 0.5), smooth((d - lt) / 0.4));
  if (a <= 0 || !text) return;
  const fs = clamp(F.u * 0.04, 16, 64);
  const x = F.portrait ? w / 2 : F.safe.x + fs * 0.2, y = F.safe.y + fs * 0.6;
  softText(ctx, text.toUpperCase(), x, y, fs, { font: FONT_DECO, weight: 400, align: F.portrait ? 'center' : 'left', color: '#f3dca4', alpha: a, letter: fs * 0.14 });
  ctx.save(); ctx.font = `400 ${fs}px ${FONT_DECO}`;
  try { ctx.letterSpacing = fs * 0.14 + 'px'; } catch (e) { /* ignore */ }
  const tw = ctx.measureText(text.toUpperCase()).width; ctx.restore();
  const bw = tw * easeOut(clamp(lt / 0.8));
  const bx = F.portrait ? w / 2 - bw / 2 : x;
  knotBand(ctx, bx, bx + bw, y + fs * 0.85, fs * 0.22, '#c9963a', a * 0.9, lt * 1.5);
}

// ---------------------------------------------------------------- big centre card (victory / defeat / the end)

export function bigCard(F, lt, o) {
  const { ctx, w, h } = F;
  const a = smooth(lt / 0.5) * (1 - (o.out || 0));
  if (a <= 0) return;
  const cy = o.cy ?? h * 0.42;
  const fs0 = Math.min(h * 0.17, w * 0.2);
  const fs = fitSize(ctx, o.text, (s) => `900 ${s}px ${FONT_TITLE}`, fs0, w * 0.86);
  ctx.save();
  // radiant burst behind
  if (o.rays !== false) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const R = Math.max(w, h) * 0.7;
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * TAU + lt * 0.12;
      const g = ctx.createRadialGradient(w / 2, cy, 0, w / 2, cy, R);
      g.addColorStop(0, rgba(o.ray || '#ffd27a', 0.22 * a)); g.addColorStop(1, rgba(o.ray || '#ffd27a', 0));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(w / 2, cy); ctx.arc(w / 2, cy, R, ang - 0.07, ang + 0.07); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  bloom(ctx, w / 2, cy, fs * 3, o.ray || '#ffb347', 0.3 * a);
  const k = easeOutBack(clamp(lt / 0.7));
  ctx.globalAlpha = a;
  ctx.translate(w / 2, cy); ctx.scale(lerp(0.6, 1, k), lerp(0.6, 1, k)); ctx.translate(-w / 2, -cy);
  goldText(ctx, o.text, w / 2, cy, fs, { shine: (lt - 0.6) / 1.2, gold: o.gold, depth: 0.06 });
  ctx.restore();
  if (o.sub) softText(ctx, o.sub, w / 2, cy + fs * 0.85, fs * 0.28, { font: FONT_DECO, weight: 400, color: '#f2e2c0', alpha: a * clamp((lt - 0.4) / 0.5), letter: fs * 0.02 });
  if (o.sub2) softText(ctx, o.sub2, w / 2, cy + fs * 1.3, fs * 0.22, { font: FONT_BODY, weight: 700, color: o.sub2Color || '#ffd27a', alpha: a * clamp((lt - 0.9) / 0.5), letter: fs * 0.02 });
}

// ---------------------------------------------------------------- paintings (cached by the runtime)

/** Inside the völva's hut: timber walls, carved posts, hanging herbs, an earthen floor. */
export function paintHut(ctx, w, h) {
  const u = Math.min(w, h);
  ctx.fillStyle = vgrad(ctx, 0, h, [[0, '#0b0605'], [0.55, '#1e120b'], [0.8, '#2c1a0f'], [1, '#140b06']]);
  ctx.fillRect(0, 0, w, h);
  // back wall planks lit around the fire
  const pw = u * 0.09;
  for (let x = -pw; x < w + pw; x += pw) {
    const d = Math.abs(x + pw / 2 - w / 2) / (w / 2);
    const lit = clamp(1 - d) * 0.5;
    ctx.fillStyle = mix('#1a0e08', '#5a3218', lit);
    ctx.fillRect(x + 2, h * 0.12, pw - 4, h * 0.62);
    ctx.fillStyle = rgba('#000000', 0.4); ctx.fillRect(x, h * 0.12, 3, h * 0.62);
    // grain
    ctx.strokeStyle = rgba('#000000', 0.25); ctx.lineWidth = 1;
    for (let i = 0; i < 4; i++) { const gx = x + pw * (0.2 + i * 0.2) + Math.sin(i * 3 + x) * 3; ctx.beginPath(); ctx.moveTo(gx, h * 0.12); ctx.bezierCurveTo(gx + 4, h * 0.3, gx - 4, h * 0.5, gx + 2, h * 0.74); ctx.stroke(); }
  }
  // wall bench + beam
  ctx.fillStyle = vgrad(ctx, h * 0.06, h * 0.14, [[0, '#2a170c'], [1, '#120a05']]); ctx.fillRect(0, h * 0.06, w, h * 0.08);
  ctx.fillStyle = '#20120a'; ctx.fillRect(0, h * 0.7, w, h * 0.05);
  // floor
  ctx.fillStyle = vgrad(ctx, h * 0.74, h, [[0, '#3a2414'], [1, '#160c06']]); ctx.fillRect(0, h * 0.74, w, h * 0.26);
  for (let i = 0; i < 60; i++) { ctx.fillStyle = rgba(i % 2 ? '#000000' : '#6a4a2a', 0.18); ellipse(ctx, hash(i, 3) * w, h * (0.76 + hash(i, 4) * 0.22), u * 0.02 * (0.5 + hash(i, 5)), u * 0.004); ctx.fill(); }
  // hanging herb bundles + a drum, a shield
  for (let i = 0; i < 9; i++) {
    const x = w * (0.08 + i * 0.105 + (hash(i, 7) - 0.5) * 0.03), len = h * (0.08 + hash(i, 8) * 0.08);
    if (Math.abs(x - w / 2) < w * 0.12) continue;
    ctx.strokeStyle = '#120a06'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, h * 0.14); ctx.lineTo(x, h * 0.14 + len * 0.4); ctx.stroke();
    ctx.fillStyle = mix('#2a3018', '#4a3a1a', hash(i, 9));
    blob(ctx, [[x - u * 0.012, h * 0.14 + len * 0.4], [x + u * 0.012, h * 0.14 + len * 0.4], [x + u * 0.025, h * 0.14 + len], [x, h * 0.14 + len * 1.1], [x - u * 0.025, h * 0.14 + len]], 0.5); ctx.fill();
  }
  // carved posts
  for (const px of [0.13, 0.87]) {
    const x = w * px, pw2 = u * 0.08;
    ctx.fillStyle = vgrad(ctx, 0, h, [[0, '#1a0e07'], [0.6, '#3a2010'], [1, '#1a0e07']]);
    ctx.fillRect(x - pw2 / 2, 0, pw2, h);
    const lg = ctx.createLinearGradient(x - pw2 / 2, 0, x + pw2 / 2, 0);
    const toFire = px < 0.5 ? 1 : 0;
    lg.addColorStop(toFire, 'rgba(255,140,60,0.28)'); lg.addColorStop(1 - toFire, 'rgba(0,0,0,0.4)');
    ctx.fillStyle = lg; ctx.fillRect(x - pw2 / 2, 0, pw2, h);
    // carved interlace
    ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = Math.max(1.5, u * 0.004);
    for (let y = h * 0.2; y < h * 0.7; y += pw2 * 0.8) {
      ctx.beginPath(); ctx.ellipse(x, y, pw2 * 0.3, pw2 * 0.36, 0.5, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(x, y + pw2 * 0.4, pw2 * 0.3, pw2 * 0.36, -0.5, 0, TAU); ctx.stroke();
    }
  }
  // stones around the fire pit
  for (let i = 0; i < 11; i++) {
    const a = Math.PI * (0.05 + (i / 10) * 0.9);
    const x = w / 2 + Math.cos(a) * u * 0.2, y = h * 0.88 + Math.sin(a) * u * 0.035;
    ellipse(ctx, x, y, u * 0.03, u * 0.018); ctx.fillStyle = vgrad(ctx, y - u * 0.02, y + u * 0.02, [[0, '#7a6a5a'], [1, '#2a2420']]); ctx.fill();
  }
}

/** Dark storm sky over the sea (horizon at hy * h). Variant 'dawn' for the clearing storm. */
export function paintStormSky(variant = 'storm', hy = 0.58) {
  return (ctx, w, h) => {
    const u = Math.min(w, h);
    const dawn = variant === 'dawn';
    ctx.fillStyle = vgrad(ctx, 0, h * hy, dawn
      ? [[0, '#2a3048'], [0.5, '#7a6a80'], [0.85, '#f0a070'], [1, '#ffd8a0']]
      : [[0, '#0b0f16'], [0.5, '#1e2834'], [0.85, '#3a4a58'], [1, '#5a6a74']]);
    ctx.fillRect(0, 0, w, h * hy + 2);
    if (dawn) bloom(ctx, w * 0.7, h * hy, u * 0.6, '#ffd090', 0.6);
    // cloud masses
    for (let L = 0; L < 3; L++) {
      for (let i = 0; i < 18; i++) {
        const x = hash(i + L * 40, 11) * w * 1.2 - w * 0.1, y = h * (0.04 + L * 0.13 + hash(i + L * 40, 12) * 0.14);
        const rx = u * (0.18 + hash(i, 13 + L) * 0.25), ry = rx * 0.32;
        const g = ctx.createRadialGradient(x, y - ry * 0.3, 0, x, y, rx);
        const base = dawn ? mix('#3a3a58', '#b88070', L / 3) : mix('#0a0e14', '#2a3440', L / 3);
        g.addColorStop(0, rgba(shade(base, 0.15), 0.85)); g.addColorStop(0.6, rgba(base, 0.6)); g.addColorStop(1, rgba(base, 0));
        ctx.fillStyle = g;
        ctx.save(); ctx.translate(x, y); ctx.scale(1, ry / rx); ctx.translate(-x, -y);
        ctx.fillRect(x - rx, y - rx, rx * 2, rx * 2); ctx.restore();
        if (dawn) { ctx.fillStyle = rgba('#ffc890', 0.12); ellipse(ctx, x, y + ry * 0.6, rx * 0.7, ry * 0.25); ctx.fill(); }
      }
    }
    // distant rain curtains
    if (!dawn) {
      for (let i = 0; i < 5; i++) {
        const x = hash(i, 19) * w, ww = u * (0.1 + hash(i, 20) * 0.2);
        const g = ctx.createLinearGradient(0, h * 0.2, 0, h * hy);
        g.addColorStop(0, 'rgba(120,140,160,0)'); g.addColorStop(1, 'rgba(120,140,160,0.18)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.moveTo(x, h * 0.2); ctx.lineTo(x + ww, h * 0.2); ctx.lineTo(x + ww - u * 0.08, h * hy); ctx.lineTo(x - u * 0.08, h * hy); ctx.closePath(); ctx.fill();
      }
    }
  };
}

/** The troll cliff: a rock face on the right with moss, strata and pines (transparent elsewhere). */
export function paintCliff(ctx, w, h) {
  const u = Math.min(w, h);
  const x0 = w * (w > h ? 0.56 : 0.42);
  const pts = [[x0, h * 1.02], [x0 + u * 0.02, h * 0.8], [x0 - u * 0.03, h * 0.62], [x0 + u * 0.05, h * 0.42], [x0 + u * 0.02, h * 0.28], [x0 + u * 0.12, h * 0.12], [x0 + u * 0.1, -h * 0.02], [w * 1.02, -h * 0.02], [w * 1.02, h * 1.02]];
  const path = () => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); };
  path();
  ctx.fillStyle = vgrad(ctx, 0, h, [[0, '#2a3036'], [0.5, '#1e2328'], [1, '#101316']]); ctx.fill();
  ctx.save(); path(); ctx.clip();
  // strata and blocks
  ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = Math.max(1.5, u * 0.004);
  for (let i = 0; i < 16; i++) {
    const y = h * (i / 16) + hash(i, 5) * h * 0.03;
    ctx.beginPath(); ctx.moveTo(x0 - u * 0.1, y); ctx.bezierCurveTo(x0 + u * 0.2, y + u * 0.02, w * 0.85, y - u * 0.03, w * 1.05, y + u * 0.01); ctx.stroke();
  }
  for (let i = 0; i < 40; i++) {
    const x = lerp(x0, w, hash(i, 6)), y = hash(i, 7) * h;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (hash(i, 8) - 0.5) * u * 0.02, y + u * 0.05); ctx.stroke();
  }
  // highlights on edges (cold light from the left)
  const lg = ctx.createLinearGradient(x0, 0, x0 + u * 0.25, 0);
  lg.addColorStop(0, 'rgba(150,170,190,0.25)'); lg.addColorStop(1, 'rgba(150,170,190,0)');
  ctx.fillStyle = lg; ctx.fillRect(x0 - u * 0.05, 0, u * 0.3, h);
  // moss + lichen
  for (let i = 0; i < 70; i++) {
    const x = lerp(x0, w, Math.pow(hash(i, 9), 1.5)), y = hash(i, 10) * h;
    ctx.fillStyle = rgba(i % 4 ? '#3a5a2a' : '#a0a050', 0.35 + hash(i, 11) * 0.3);
    ellipse(ctx, x, y, u * (0.008 + hash(i, 12) * 0.03), u * (0.005 + hash(i, 13) * 0.012)); ctx.fill();
  }
  // the brow ridge and nose of the hidden troll face
  const fx = x0 + (w - x0) * 0.42, fy = h * 0.42;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  blob(ctx, [[fx - u * 0.14, fy - u * 0.03], [fx, fy - u * 0.07], [fx + u * 0.14, fy - u * 0.03], [fx + u * 0.1, fy], [fx, fy - u * 0.035], [fx - u * 0.1, fy]], 0.5); ctx.fill();
  ctx.fillStyle = 'rgba(160,180,200,0.12)';
  blob(ctx, [[fx - u * 0.03, fy], [fx + u * 0.02, fy], [fx + u * 0.04, fy + u * 0.12], [fx - u * 0.05, fy + u * 0.12]], 0.5); ctx.fill();
  ctx.restore();
  ctx.lineWidth = Math.max(2, u * 0.004); ctx.strokeStyle = '#06080a'; path(); ctx.stroke();
  // pines on top
  for (let i = 0; i < 7; i++) {
    const x = x0 + u * 0.1 + i * u * 0.07 + hash(i, 14) * u * 0.03, y = h * 0.02 + hash(i, 15) * h * 0.05, ph = u * (0.12 + hash(i, 16) * 0.06);
    ctx.fillStyle = '#0c1410';
    ctx.beginPath(); ctx.moveTo(x, y - ph);
    for (let k = 0; k < 5; k++) { const yy = y - ph + (k + 1) * ph / 5; ctx.lineTo(x + ph * 0.1 * (k + 1) * 0.6, yy); ctx.lineTo(x + ph * 0.04, yy - ph * 0.05); }
    for (let k = 4; k >= 0; k--) { const yy = y - ph + (k + 1) * ph / 5; ctx.lineTo(x - ph * 0.04, yy - ph * 0.05); ctx.lineTo(x - ph * 0.1 * (k + 1) * 0.6, yy); }
    ctx.closePath(); ctx.fill();
  }
  return { fx, fy };
}
export function cliffFace(w, h) {
  const u = Math.min(w, h), x0 = w * (w > h ? 0.56 : 0.42);
  return { fx: x0 + (w - x0) * 0.42, fy: h * 0.42, u };
}

/** A big boulder with carved runes (Gleipnir's anchor). */
export function boulder(ctx, x, y, r) {
  blob(ctx, [[x - r, y], [x - r * 0.9, y - r * 0.6], [x - r * 0.4, y - r * 0.95], [x + r * 0.3, y - r * 0.9], [x + r * 0.9, y - r * 0.5], [x + r, y]], 0.5);
  ctx.fillStyle = vgrad(ctx, y - r, y, [[0, '#5a4a48'], [0.5, '#2e2424'], [1, '#140e0e']]); ctx.fill();
  ctx.lineWidth = Math.max(2, r * 0.02); ctx.strokeStyle = '#0a0606'; ctx.stroke();
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createLinearGradient(x + r, 0, x, 0); g.addColorStop(0, 'rgba(255,110,40,0.35)'); g.addColorStop(1, 'rgba(255,110,40,0)');
  ctx.fillStyle = g; ctx.fillRect(x, y - r, r, r); ctx.restore();
}

// ---------------------------------------------------------------- tafl board, top view

const TB_N = 9;
/** Static part of the top-view tafl board (wood, grid, carved border, special squares). */
export function paintTaflTop(ctx, w, h) {
  const u = Math.max(w, h);
  ctx.fillStyle = vgrad(ctx, 0, h, [[0, '#2a1608'], [1, '#120904']]); ctx.fillRect(0, 0, w, h);
  // table planks
  for (let i = 0; i < 12; i++) {
    const y = (i / 12) * h;
    ctx.fillStyle = mix('#3a2210', '#4a2c14', hash(i, 2)); ctx.fillRect(0, y + 1, w, h / 12 - 2);
  }
  const { bx, by, bs } = taflGeom(w, h);
  ctx.save();
  ctx.translate(w / 2, h / 2); ctx.rotate(-0.08); ctx.translate(-w / 2, -h / 2);
  ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(bx + bs * 0.02, by + bs * 0.03, bs, bs);
  ctx.fillStyle = vgrad(ctx, by, by + bs, [[0, '#c48a4e'], [1, '#8e5a2c']]); ctx.fillRect(bx, by, bs, bs);
  // wood grain
  ctx.strokeStyle = 'rgba(90,50,20,0.35)'; ctx.lineWidth = Math.max(1, u * 0.0012);
  for (let i = 0; i < 40; i++) {
    const y = by + (i / 40) * bs;
    ctx.beginPath(); ctx.moveTo(bx, y);
    for (let k = 1; k <= 10; k++) ctx.lineTo(bx + (k / 10) * bs, y + Math.sin(k * 1.3 + i) * bs * 0.004);
    ctx.stroke();
  }
  // border band with carved runes
  const m = bs * 0.07;
  ctx.strokeStyle = '#4a2a10'; ctx.lineWidth = Math.max(2, bs * 0.006); ctx.strokeRect(bx + m * 0.5, by + m * 0.5, bs - m, bs - m);
  ctx.strokeRect(bx + m, by + m, bs - 2 * m, bs - 2 * m);
  const cs = (bs - 2 * m) / TB_N;
  for (let i = 0; i < TB_N; i++) for (let j = 0; j < TB_N; j++) {
    const special = (i === 4 && j === 4) || ((i === 0 || i === 8) && (j === 0 || j === 8));
    ctx.fillStyle = special ? 'rgba(130,40,20,0.55)' : (i + j) % 2 ? 'rgba(255,230,190,0.06)' : 'rgba(60,30,10,0.06)';
    ctx.fillRect(bx + m + i * cs, by + m + j * cs, cs, cs);
    if (special) { ctx.strokeStyle = 'rgba(255,210,140,0.35)'; ctx.beginPath(); ctx.moveTo(bx + m + i * cs + cs * 0.2, by + m + j * cs + cs * 0.2); ctx.lineTo(bx + m + (i + 0.8) * cs, by + m + (j + 0.8) * cs); ctx.moveTo(bx + m + (i + 0.8) * cs, by + m + j * cs + cs * 0.2); ctx.lineTo(bx + m + i * cs + cs * 0.2, by + m + (j + 0.8) * cs); ctx.stroke(); }
  }
  ctx.strokeStyle = 'rgba(50,25,8,0.8)'; ctx.lineWidth = Math.max(1, bs * 0.003);
  for (let i = 0; i <= TB_N; i++) {
    ctx.beginPath(); ctx.moveTo(bx + m + i * cs, by + m); ctx.lineTo(bx + m + i * cs, by + bs - m); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(bx + m, by + m + i * cs); ctx.lineTo(bx + bs - m, by + m + i * cs); ctx.stroke();
  }
  ctx.restore();
}
export function taflGeom(w, h) {
  const bs = Math.max(w, h) * 0.86;
  return { bs, bx: w / 2 - bs / 2, by: h / 2 - bs / 2, m: bs * 0.07, cs: (bs * 0.86) / TB_N };
}

/** A tafl piece seen from above-front (figurine-like peg). kind: 'a' | 'd' | 'k'. tip: 0..1 toppled. */
export function taflPiece(ctx, x, y, r, kind, tip = 0, t = 0) {
  const col = kind === 'a' ? ['#3a2a24', '#5a463c', '#1a120e'] : kind === 'd' ? ['#efe2c4', '#fff6e0', '#a89470'] : ['#e8b040', '#fff0a0', '#8a5a10'];
  ctx.save();
  ctx.translate(x, y);
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.4)'; ellipse(ctx, r * 0.25 + tip * r * 0.8, r * 0.35, r * (1 + tip * 0.8), r * 0.55); ctx.fill();
  ctx.rotate(tip * 1.25);
  const hgt = r * (kind === 'k' ? 1.7 : 1.25) * (1 - tip * 0.35);
  // base + body
  ellipse(ctx, 0, 0, r, r * 0.55); ctx.fillStyle = col[2]; ctx.fill();
  ctx.beginPath(); ctx.moveTo(-r * 0.85, 0); ctx.lineTo(-r * 0.5, -hgt); ctx.lineTo(r * 0.5, -hgt); ctx.lineTo(r * 0.85, 0); ctx.closePath();
  const g = ctx.createLinearGradient(-r, 0, r, 0); g.addColorStop(0, col[1]); g.addColorStop(0.5, col[0]); g.addColorStop(1, col[2]);
  ctx.fillStyle = g; ctx.fill();
  ctx.lineWidth = Math.max(1, r * 0.08); ctx.strokeStyle = 'rgba(20,10,5,0.8)'; ctx.stroke();
  // head
  circle(ctx, 0, -hgt - r * 0.3, r * 0.48); ctx.fillStyle = volumeLite(ctx, 0, -hgt - r * 0.3, r * 0.48, col[0], col[1], col[2]); ctx.fill(); ctx.stroke();
  if (kind === 'k') {
    ctx.beginPath(); ctx.moveTo(-r * 0.4, -hgt - r * 0.6); ctx.lineTo(-r * 0.4, -hgt - r * 1.05); ctx.lineTo(-r * 0.15, -hgt - r * 0.8); ctx.lineTo(0, -hgt - r * 1.15); ctx.lineTo(r * 0.15, -hgt - r * 0.8); ctx.lineTo(r * 0.4, -hgt - r * 1.05); ctx.lineTo(r * 0.4, -hgt - r * 0.6); ctx.closePath();
    ctx.fillStyle = '#ffd34a'; ctx.fill(); ctx.stroke();
  }
  if (kind === 'a') { ctx.fillStyle = '#8a2a1e'; ellipse(ctx, 0, -hgt * 0.45, r * 0.5, r * 0.32); ctx.fill(); }
  if (kind === 'd') { ctx.fillStyle = '#2e5c8a'; ellipse(ctx, 0, -hgt * 0.45, r * 0.5, r * 0.32); ctx.fill(); }
  ctx.restore();
}
function volumeLite(ctx, x, y, r, base, light, dark) {
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.05, x, y, r * 1.05);
  g.addColorStop(0, light); g.addColorStop(0.55, base); g.addColorStop(1, dark); return g;
}

export { env, seg };
