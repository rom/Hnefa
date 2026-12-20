// Hnefa! – film title cards, name cards, place labels and the film-only
// static paintings (völva's hut, storm sky, troll cliff, tafl board top view).
import { TAU, clamp, lerp, smooth, easeOut, easeOutBack, easeInOut, mix, shade, rgba, vgrad, circle, ellipse, blob } from './art/kit.js';
import {
  hash, env, seg, goldText, glowRune, RUNE_KEYS, softText, fitSize, knotBand, runeRing, embers, bloom, FONT_TITLE, FONT_DECO, FONT_BODY, vignette, flicker,
} from './cinema-fx.js';
import { kingPiece } from './cinema-props.js';

// ---------------------------------------------------------------- title card

/** The "Hnefa!" title: rune ring, gold carved letters, shine sweep. lt = seconds since the card began. */
export function titleCard(F, lt, o = {}) {
  const { ctx, w, h } = F;
  const cx = w / 2, cy = o.cy ?? h * (F.portrait ? 0.4 : 0.42);
  const a = smooth(lt / 1.2);
  const size0 = fitSize(ctx, 'Hnefa!', (s) => `900 ${s}px ${FONT_TITLE}`, Math.min(h * 0.24, w * 0.3), w * (F.portrait ? 0.84 : 0.62));
  const size = size0 * (o.scale ?? 1);
  // rune ring behind
  const R0 = Math.min(size * 1.5, w * 0.44, h * 0.3);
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
  const ctx = F.ctx, fam = o.font || FONT_DECO, maxW = F.w * 0.9;
  ctx.save(); ctx.font = `400 ${size}px ${fam}`;
  const m = ctx.measureText(text).width + size * 0.06 * text.length;
  ctx.restore();
  if (m > maxW) size *= maxW / m;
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
  const fs = clamp(Math.min(w * (portrait ? 0.1 : 0.05), h * 0.075), 26, 150);
  const maxW = portrait ? w * 0.9 : w * 0.44;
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
  const nfs = fitSize(ctx, o.name, (s) => `900 ${s}px ${FONT_TITLE}`, fs, maxW);
  ctx.font = `900 ${nfs}px ${FONT_TITLE}`;
  const nw = ctx.measureText(o.name).width;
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
  const cy = o.cy ?? h * 0.42, cx = o.cx ?? w / 2;
  const fs0 = Math.min(h * 0.17, w * 0.2) * (o.size ?? 1);
  const fs = fitSize(ctx, o.text, (s) => `900 ${s}px ${FONT_TITLE}`, fs0, o.maxW ?? w * 0.86);
  ctx.save();
  // radiant burst behind
  if (o.rays !== false) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const R = Math.max(w, h) * 0.7;
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * TAU + lt * 0.12;
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
      g.addColorStop(0, rgba(o.ray || '#ffd27a', 0.22 * a)); g.addColorStop(1, rgba(o.ray || '#ffd27a', 0));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, R, ang - 0.07, ang + 0.07); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  bloom(ctx, cx, cy, fs * 3, o.ray || '#ffb347', 0.3 * a);
  const k = easeOutBack(clamp(lt / 0.7));
  ctx.globalAlpha = a;
  ctx.translate(cx, cy); ctx.scale(lerp(0.6, 1, k), lerp(0.6, 1, k)); ctx.translate(-cx, -cy);
  goldText(ctx, o.text, cx, cy, fs, { shine: (lt - 0.6) / 1.2, gold: o.gold, depth: 0.06 });
  ctx.restore();
  if (o.sub) softText(ctx, o.sub, cx, cy + fs * 0.85, fs * 0.28, { font: FONT_DECO, weight: 400, color: '#f2e2c0', alpha: a * clamp((lt - 0.4) / 0.5), letter: fs * 0.02 });
  if (o.sub2) softText(ctx, o.sub2, cx, cy + fs * 1.3, fs * 0.22, { font: FONT_BODY, weight: 700, color: o.sub2Color || '#ffd27a', alpha: a * clamp((lt - 0.9) / 0.5), letter: fs * 0.02 });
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

/** The troll cliff: a faceted rock face on the right with ledges, moss, lichen and pines (transparent elsewhere). */
export function paintCliff(ctx, w, h) {
  const u = Math.min(w, h);
  const x0 = w * (w > h ? 0.56 : 0.5);
  const edge = [];
  for (let i = 0; i <= 24; i++) {
    const y = h * 1.02 - (i / 24) * h * 1.06;
    const k = i / 24;
    edge.push([x0 + Math.sin(k * 9.3) * u * 0.025 + (hash(i, 3) - 0.5) * u * 0.03 + k * k * u * 0.12, y]);
  }
  const path = () => { ctx.beginPath(); edge.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.lineTo(w * 1.02, -h * 0.04); ctx.lineTo(w * 1.02, h * 1.02); ctx.closePath(); };
  path();
  ctx.fillStyle = vgrad(ctx, 0, h, [[0, '#30363c'], [0.5, '#23282d'], [1, '#121518']]); ctx.fill();
  ctx.save(); path(); ctx.clip();
  const cols = 9, rows = 8;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const id = i + j * 13;
      const fx = lerp(x0 - u * 0.05, w, (i + hash(id, 4) * 0.5) / cols), fy = (j + hash(id, 5) * 0.5) / rows * h;
      const fw = (w - x0) / cols * (1 + hash(id, 6) * 0.8), fh = h / rows * (1 + hash(id, 7) * 0.7);
      const sk = (hash(id, 8) - 0.5) * fw * 0.4;
      ctx.beginPath(); ctx.moveTo(fx + sk, fy); ctx.lineTo(fx + fw, fy + fh * 0.1); ctx.lineTo(fx + fw - sk * 0.5, fy + fh); ctx.lineTo(fx, fy + fh * 0.92); ctx.closePath();
      const g = ctx.createLinearGradient(fx, 0, fx + fw, 0);
      const base = mix('#3a4148', '#252a30', hash(id, 9));
      g.addColorStop(0, shade(base, 0.22)); g.addColorStop(0.35, base); g.addColorStop(1, shade(base, -0.35));
      ctx.fillStyle = g; ctx.fill();
      ctx.strokeStyle = 'rgba(6,8,10,0.75)'; ctx.lineWidth = Math.max(1.2, u * 0.003); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(fx + sk, fy); ctx.lineTo(fx + fw, fy + fh * 0.1);
      ctx.strokeStyle = rgba('#9aa6b0', 0.25); ctx.lineWidth = Math.max(1, u * 0.002); ctx.stroke();
      if (hash(id, 10) > 0.45) {
        ctx.beginPath(); ctx.moveTo(fx + sk + fw * 0.1, fy + u * 0.004); ctx.quadraticCurveTo(fx + fw * 0.5, fy + fh * 0.05 + u * 0.012, fx + fw * 0.85, fy + fh * 0.1);
        ctx.strokeStyle = rgba('#3e5a30', 0.85); ctx.lineWidth = u * 0.008; ctx.stroke();
        ctx.strokeStyle = rgba('#6a8a40', 0.5); ctx.lineWidth = u * 0.003; ctx.stroke();
      }
    }
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = Math.max(1, u * 0.0025);
  for (let i = 0; i < 18; i++) {
    let x = lerp(x0, w, hash(i, 11)), y = hash(i, 12) * h;
    ctx.beginPath(); ctx.moveTo(x, y);
    for (let k = 0; k < 4; k++) { x += (hash(i * 7 + k, 13) - 0.5) * u * 0.03; y += u * 0.03; ctx.lineTo(x, y); }
    ctx.stroke();
  }
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = rgba(i % 3 ? '#b8a050' : '#d88a3a', 0.35);
    circle(ctx, lerp(x0, w, hash(i, 14)), hash(i, 15) * h, u * (0.002 + hash(i, 16) * 0.004)); ctx.fill();
  }
  const { fx, fy } = cliffFace(w, h);
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  blob(ctx, [[fx - u * 0.15, fy - u * 0.02], [fx - u * 0.06, fy - u * 0.07], [fx, fy - u * 0.05], [fx + u * 0.06, fy - u * 0.07], [fx + u * 0.15, fy - u * 0.02], [fx + u * 0.1, fy + u * 0.012], [fx, fy - u * 0.02], [fx - u * 0.1, fy + u * 0.012]], 0.5); ctx.fill();
  ctx.fillStyle = 'rgba(170,185,200,0.14)';
  blob(ctx, [[fx - u * 0.022, fy - u * 0.01], [fx + u * 0.02, fy - u * 0.01], [fx + u * 0.05, fy + u * 0.11], [fx, fy + u * 0.13], [fx - u * 0.05, fy + u * 0.11]], 0.5); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = u * 0.006;
  ctx.beginPath(); ctx.moveTo(fx - u * 0.1, fy + u * 0.19); ctx.quadraticCurveTo(fx, fy + u * 0.22, fx + u * 0.11, fy + u * 0.18); ctx.stroke();
  const lg = ctx.createLinearGradient(x0, 0, x0 + u * 0.2, 0);
  lg.addColorStop(0, 'rgba(160,180,200,0.22)'); lg.addColorStop(1, 'rgba(160,180,200,0)');
  ctx.fillStyle = lg; ctx.fillRect(x0 - u * 0.05, 0, u * 0.3, h);
  ctx.restore();
  ctx.lineWidth = Math.max(2, u * 0.004); ctx.strokeStyle = '#06080a'; path(); ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const x = x0 + u * 0.12 + i * u * 0.075 + hash(i, 17) * u * 0.03, y = h * 0.03 + hash(i, 18) * h * 0.05, ph = u * (0.12 + hash(i, 19) * 0.07);
    ctx.fillStyle = '#0c1410';
    ctx.beginPath(); ctx.moveTo(x, y - ph);
    for (let k = 0; k < 6; k++) { const yy = y - ph + (k + 1) * ph / 6; ctx.lineTo(x + ph * 0.08 * (k + 1) * 0.7, yy); ctx.lineTo(x + ph * 0.03, yy - ph * 0.04); }
    for (let k = 5; k >= 0; k--) { const yy = y - ph + (k + 1) * ph / 6; ctx.lineTo(x - ph * 0.03, yy - ph * 0.04); ctx.lineTo(x - ph * 0.08 * (k + 1) * 0.7, yy); }
    ctx.closePath(); ctx.fill();
  }
}
export function cliffFace(w, h) {
  const u = Math.min(w, h), x0 = w * (w > h ? 0.56 : 0.5);
  return { fx: x0 + (w - x0) * 0.45, fy: h * 0.4, u };
}

/** A rugged boulder with glowing carved runes (Gleipnir's anchor). */
export function boulder(ctx, x, y, r, t = 0, glow = 0.6) {
  // rugged rock: smooth irregular silhouette, flat base, faceted shading, cracks, lichen, rim light
  const pts = [];
  const n = 22;
  for (let i = 0; i <= n; i++) {
    const a = Math.PI + (i / n) * Math.PI;
    const rr = r * (0.9 + 0.07 * Math.sin(i * 0.62 + 0.5) + 0.035 * (hash(i, 31) - 0.5) + 0.06 * Math.exp(-Math.pow(i - 8, 2) / 6));
    pts.push([x + Math.cos(a) * rr * 1.15, y + Math.min(0, Math.sin(a) * rr * 0.85)]);
  }
  const path = () => {
    ctx.beginPath(); ctx.moveTo(pts[0][0], y);
    const t3 = 0.5 / 3;
    ctx.lineTo(pts[0][0], pts[0][1]);
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
      ctx.bezierCurveTo(p1[0] + (p2[0] - p0[0]) * t3, p1[1] + (p2[1] - p0[1]) * t3, p2[0] - (p3[0] - p1[0]) * t3, p2[1] - (p3[1] - p1[1]) * t3, p2[0], p2[1]);
    }
    ctx.closePath();
  };
  ctx.save();
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  // ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.4)'; ellipse(ctx, x + r * 0.1, y, r * 1.35, r * 0.12); ctx.fill();
  path();
  const rg = ctx.createRadialGradient(x - r * 0.35, y - r * 0.75, r * 0.1, x, y - r * 0.3, r * 1.4);
  rg.addColorStop(0, '#6a605a'); rg.addColorStop(0.45, '#3c3432'); rg.addColorStop(1, '#141010');
  ctx.fillStyle = rg; ctx.fill();
  ctx.save(); path(); ctx.clip();
  // broad facets: soft-edged planes (lighter upper-left, darker lower-right)
  for (let i = 0; i < 6; i++) {
    const fx = x + (hash(i, 32) - 0.5) * r * 1.8, fy = y - r * (0.15 + hash(i, 33) * 0.75), fr = r * (0.35 + hash(i, 34) * 0.3);
    const light = fx < x && fy < y - r * 0.4;
    const fg = ctx.createRadialGradient(fx, fy, 0, fx, fy, fr);
    fg.addColorStop(0, light ? 'rgba(150,140,130,0.22)' : 'rgba(0,0,0,0.25)'); fg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = fg; ctx.fillRect(fx - fr, fy - fr, fr * 2, fr * 2);
  }
  // cracks
  ctx.strokeStyle = 'rgba(8,4,4,0.7)'; ctx.lineWidth = Math.max(1, r * 0.012);
  for (let c = 0; c < 4; c++) {
    let cx2 = x + (hash(c, 35) - 0.5) * r * 1.6, cy2 = y - r * (0.5 + hash(c, 36) * 0.4);
    ctx.beginPath(); ctx.moveTo(cx2, cy2);
    for (let i = 0; i < 4; i++) { cx2 += (hash(c * 9 + i, 37) - 0.4) * r * 0.25; cy2 += r * (0.08 + hash(c * 9 + i, 38) * 0.1); ctx.lineTo(cx2, cy2); }
    ctx.stroke();
  }
  // lichen and grit
  for (let i = 0; i < 40; i++) {
    const px = x + (hash(i, 39) - 0.5) * r * 2.2, py = y - hash(i, 40) * r;
    ctx.fillStyle = i % 4 === 0 ? 'rgba(170,160,90,0.28)' : (i % 2 ? 'rgba(0,0,0,0.25)' : 'rgba(200,190,180,0.14)');
    circle(ctx, px, py, r * (0.008 + hash(i, 41) * (i % 4 === 0 ? 0.05 : 0.015))); ctx.fill();
  }
  // warm fire rim from the right, cool sky top
  const g = ctx.createLinearGradient(x + r * 1.2, 0, x + r * 0.3, 0); g.addColorStop(0, 'rgba(255,110,40,0.4)'); g.addColorStop(1, 'rgba(255,110,40,0)');
  ctx.fillStyle = g; ctx.fillRect(x, y - r, r * 1.3, r);
  ctx.restore();
  ctx.lineWidth = Math.max(1.5, r * 0.018); ctx.strokeStyle = '#0a0606'; path(); ctx.stroke();
  // carved runes in a gentle arc, glowing
  for (let i = 0; i < 4; i++) {
    const rx = x - r * 0.62 + i * r * 0.36, ry = y - r * 0.6 - Math.sin((i + 0.5) / 4 * Math.PI) * r * 0.08;
    glowRune(ctx, RUNE_KEYS[(i * 5 + 2) % RUNE_KEYS.length], rx, ry, r * 0.24, '#9fd8ff', glow * (0.6 + 0.4 * Math.sin(t * 2 + i)));
  }
  ctx.restore();
}

// ---------------------------------------------------------------- tafl board, top view

const TB_N = 9;
/** Static part of the top-view tafl board (wood, grid, carved border, special squares). */
export function paintTaflTop(ctx, w, h) {
  const u = Math.min(w, h);
  ctx.fillStyle = vgrad(ctx, 0, h, [[0, '#2a1608'], [1, '#120904']]); ctx.fillRect(0, 0, w, h);
  // table planks
  const pn = Math.max(6, Math.round(w / (u * 0.16)));
  for (let i = 0; i < pn; i++) {
    const x = (i / pn) * w;
    ctx.fillStyle = mix('#3a2210', '#4e2e16', hash(i, 2)); ctx.fillRect(x + 1, 0, w / pn - 2, h);
    ctx.strokeStyle = 'rgba(20,10,4,0.35)'; ctx.lineWidth = 1;
    for (let k = 0; k < 6; k++) { const gx = x + (k + 0.5) * w / pn / 6; ctx.beginPath(); ctx.moveTo(gx, 0); ctx.bezierCurveTo(gx + 6, h * 0.3, gx - 6, h * 0.6, gx + 3, h); ctx.stroke(); }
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
  const bs = Math.min(w, h) * (w > h ? 0.84 : 0.94);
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
