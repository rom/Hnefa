// Static artwork of the 2D board (painted once into an offscreen canvas by
// Board2D): the carved board in the theme's material, the Urnes-style
// interlace border with corner bosses, engraved coordinates, the throne and
// refuge emblems, lighting, bevel and the drop shadow.
import { TAU, rng, clamp, lerp, noise1, mix, shade, rgba } from './art/kit.js';

/** Board geometry inside a rect (CSS px). Pure; also used by pick(). */
export function boardGeom(rect, n) {
  const S = Math.max(40, Math.floor(Math.min(rect.w, rect.h)));
  const B = Math.round(S * (n <= 7 ? 0.068 : n >= 19 ? 0.062 : 0.072));
  const sq = (S - 2 * B) / n;
  const x = Math.round(rect.x + (rect.w - S) / 2), y = Math.round(rect.y + (rect.h - S) / 2);
  return { S, B, n, sq, x, y, gx: x + B, gy: y + B };
}

const FONT = (px) => `700 ${px}px Cinzel, "Trajan Pro", Georgia, serif`;

/**
 * Paint the static board into ctx (already scaled to CSS px). The board's
 * top-left corner is at (m, m); G from boardGeom.
 */
export function paintBoard(ctx, G, m, theme, spec, q) {
  const { S, B, n, sq } = G;
  const bd = theme.board;
  const mat = theme.material || 'wood';
  const R = rng(1234 + n * 7 + mat.length);
  const x0 = m, y0 = m, gx = m + B, gy = m + B, F = S - 2 * B;
  const rad = Math.max(3, S * 0.018);
  const frame = mat === 'stone' ? mix(bd.edge, bd.base, 0.55) : mat === 'iron' ? mix(bd.base, bd.edge, 0.3) : mat === 'ivory' ? bd.base : mix(bd.base, bd.edge, 0.35);

  // ---------------------------------------------------------- shadow
  ctx.save();
  rr(ctx, x0, y0, S, S, rad);
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = S * 0.05; ctx.shadowOffsetX = S * 0.012; ctx.shadowOffsetY = S * 0.028;
  ctx.fillStyle = frame; ctx.fill();
  ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = S * 0.008; ctx.shadowOffsetX = S * 0.002; ctx.shadowOffsetY = S * 0.006;
  ctx.fill();
  ctx.restore();

  // ---------------------------------------------------------- frame
  ctx.save();
  rr(ctx, x0, y0, S, S, rad); ctx.clip();
  ctx.fillStyle = frame; ctx.fillRect(x0, y0, S, S);
  texture(ctx, x0, y0, S, S, frame, mat, R, q, 'frame', sq);
  // recessed band carrying the interlace
  const bo = B * 0.13, bw = B * 0.5;
  bandRecess(ctx, x0 + bo, y0 + bo, S - 2 * bo, S - 2 * bo, bw, frame, rad * 0.6);
  interlace(ctx, x0 + bo, y0 + bo, S - 2 * bo, bw, frame, bd, mat, q);
  // inner coordinate strip edge (a fine carved line)
  const ci = bo + bw + B * 0.04;
  ctx.strokeStyle = rgba(shade(frame, -0.55), 0.6); ctx.lineWidth = Math.max(1, B * 0.025);
  ctx.strokeRect(x0 + ci, y0 + ci, S - 2 * ci, S - 2 * ci);
  ctx.strokeStyle = rgba(shade(frame, 0.45), 0.35); ctx.lineWidth = Math.max(0.6, B * 0.012);
  ctx.strokeRect(x0 + ci + 1, y0 + ci + 1, S - 2 * ci, S - 2 * ci);
  // corner bosses
  const cr = B * 0.36;
  for (const [cx, cy] of [[x0 + bo + bw / 2, y0 + bo + bw / 2], [x0 + S - bo - bw / 2, y0 + bo + bw / 2], [x0 + bo + bw / 2, y0 + S - bo - bw / 2], [x0 + S - bo - bw / 2, y0 + S - bo - bw / 2]]) {
    cornerBoss(ctx, cx, cy, cr, frame, bd, mat, q);
  }
  ctx.restore();
  // outer bevel
  ctx.save();
  rr(ctx, x0 + 1, y0 + 1, S - 2, S - 2, rad);
  const bev = ctx.createLinearGradient(x0, y0, x0 + S, y0 + S);
  bev.addColorStop(0, 'rgba(255,255,255,0.45)'); bev.addColorStop(0.5, 'rgba(255,255,255,0.05)'); bev.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.lineWidth = Math.max(1.5, S * 0.004); ctx.strokeStyle = bev; ctx.stroke();
  rr(ctx, x0, y0, S, S, rad); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.stroke();
  ctx.restore();

  // ---------------------------------------------------------- coordinates
  coords(ctx, G, m, frame, bd, mat);

  // ---------------------------------------------------------- playing field
  ctx.save();
  ctx.beginPath(); ctx.rect(gx, gy, F, F); ctx.clip();
  const fieldBase = mix(bd.light, bd.dark, 0.5);
  ctx.fillStyle = fieldBase; ctx.fillRect(gx, gy, F, F);
  texture(ctx, gx, gy, F, F, fieldBase, mat, R, q, 'field', sq, bd);
  // gentle checker so lines are easy to follow
  for (let yy = 0; yy < n; yy++) for (let xx = 0; xx < n; xx++) {
    ctx.fillStyle = (xx + yy) % 2 ? rgba(bd.dark, mat === 'ivory' ? 0.0 : 0.22) : rgba(bd.light, mat === 'ivory' ? 0.0 : 0.16);
    ctx.fillRect(gx + xx * sq, gy + yy * sq, sq, sq);
  }
  // special squares
  const c = (n - 1) >> 1;
  const escape = spec.escape || 'corner';
  if (escape === 'edge') {
    ctx.fillStyle = rgba(bd.edge === bd.base ? bd.accent : mix(bd.accent, bd.corner, 0.5), 0.13);
    ctx.fillRect(gx, gy, F, sq); ctx.fillRect(gx, gy + F - sq, F, sq);
    ctx.fillRect(gx, gy + sq, sq, F - 2 * sq); ctx.fillRect(gx + F - sq, gy + sq, sq, F - 2 * sq);
  }
  if (spec.throne !== false) throneSquare(ctx, gx + c * sq, gy + c * sq, sq, bd, mat, q);
  if (escape === 'corner' && spec.corners !== false) {
    for (const [xx, yy] of [[0, 0], [n - 1, 0], [0, n - 1], [n - 1, n - 1]]) refugeSquare(ctx, gx + xx * sq, gy + yy * sq, sq, bd, mat, q, xx, yy, n);
  }
  // engraved grid
  grid(ctx, gx, gy, sq, n, bd, mat, q);
  // light from the upper left, vignette
  const lg = ctx.createLinearGradient(gx, gy, gx + F, gy + F);
  lg.addColorStop(0, 'rgba(255,248,230,0.16)'); lg.addColorStop(0.45, 'rgba(255,248,230,0)'); lg.addColorStop(1, 'rgba(0,0,0,0.18)');
  ctx.fillStyle = lg; ctx.fillRect(gx, gy, F, F);
  const vg = ctx.createRadialGradient(gx + F * 0.45, gy + F * 0.42, F * 0.25, gx + F / 2, gy + F / 2, F * 0.78);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.32)');
  ctx.fillStyle = vg; ctx.fillRect(gx, gy, F, F);
  ctx.restore();
  // recess bevel around the field (shadow on the top/left inner edge, light on bottom/right)
  ctx.save();
  const e = Math.max(1.5, B * 0.07);
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath(); ctx.moveTo(gx - e, gy - e); ctx.lineTo(gx + F + e, gy - e); ctx.lineTo(gx + F, gy); ctx.lineTo(gx, gy); ctx.lineTo(gx, gy + F); ctx.lineTo(gx - e, gy + F + e); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,240,210,0.22)';
  ctx.beginPath(); ctx.moveTo(gx + F + e, gy - e); ctx.lineTo(gx + F + e, gy + F + e); ctx.lineTo(gx - e, gy + F + e); ctx.lineTo(gx, gy + F); ctx.lineTo(gx + F, gy + F); ctx.lineTo(gx + F, gy); ctx.closePath(); ctx.fill();
  // inner shadow inside the field
  const sh = ctx.createLinearGradient(gx, gy, gx, gy + sq * 0.35);
  sh.addColorStop(0, 'rgba(0,0,0,0.35)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sh; ctx.fillRect(gx, gy, F, sq * 0.35);
  const sh2 = ctx.createLinearGradient(gx, gy, gx + sq * 0.3, gy);
  sh2.addColorStop(0, 'rgba(0,0,0,0.28)'); sh2.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sh2; ctx.fillRect(gx, gy, sq * 0.3, F);
  ctx.restore();
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

// ------------------------------------------------------------------ material textures

function texture(ctx, x, y, w, h, col, mat, R, q, part, sq, bd) {
  const dense = q >= 2 ? 1 : q === 1 ? 0.6 : 0.3;
  if (mat === 'wood') woodPlanks(ctx, x, y, w, h, col, R, dense, part, sq, bd);
  else if (mat === 'stone') stoneTex(ctx, x, y, w, h, col, R, dense, part);
  else if (mat === 'ivory') ivoryTex(ctx, x, y, w, h, col, R, dense, part, sq, bd);
  else if (mat === 'amber') amberTex(ctx, x, y, w, h, col, R, dense, part);
  else if (mat === 'iron') ironTex(ctx, x, y, w, h, col, R, dense, part, sq);
  else if (mat === 'ice') iceTex(ctx, x, y, w, h, col, R, dense, part);
}

function grain(ctx, x, y, w, h, col, R, dense, horiz = true) {
  const lines = Math.round((horiz ? h : w) / 2.6 * dense);
  const seed = R() * 100;
  for (let i = 0; i < lines; i++) {
    const o = (i + R() * 0.8) / lines;
    ctx.beginPath();
    const steps = 36;
    for (let s = 0; s <= steps; s++) {
      const u = s / steps;
      const along = horiz ? x + u * w : y + u * h;
      const wob = noise1(u * 5 + i * 0.13, seed) * (horiz ? h : w) * 0.06 + noise1(u * 17 + i * 0.7, seed + 3) * 1.2;
      const px = horiz ? along : x + o * w + wob, py = horiz ? y + o * h + wob : along;
      s ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    const dark = R() < 0.7;
    ctx.strokeStyle = dark ? rgba(shade(col, -0.45), 0.08 + R() * 0.16) : rgba(shade(col, 0.4), 0.06 + R() * 0.1);
    ctx.lineWidth = 0.5 + R() * 1.1;
    ctx.stroke();
  }
}

function woodPlanks(ctx, x, y, w, h, col, R, dense, part, sq, bd) {
  if (part === 'frame') { grain(ctx, x, y, w, h, col, R, dense, true); return; }
  const n = Math.max(3, Math.round(h / Math.max(sq * 1.6, 40)));
  const ph = h / n;
  for (let i = 0; i < n; i++) {
    const py = y + i * ph;
    const tone = mix(bd.light, bd.dark, 0.25 + R() * 0.5);
    ctx.fillStyle = tone; ctx.fillRect(x, py, w, ph);
    // grain band shading across the plank
    const g = ctx.createLinearGradient(0, py, 0, py + ph);
    g.addColorStop(0, rgba(shade(tone, 0.12), 0.6)); g.addColorStop(0.5, rgba(tone, 0)); g.addColorStop(1, rgba(shade(tone, -0.18), 0.6));
    ctx.fillStyle = g; ctx.fillRect(x, py, w, ph);
    ctx.save(); ctx.beginPath(); ctx.rect(x, py, w, ph); ctx.clip();
    grain(ctx, x, py, w, ph, tone, R, dense, true);
    // knots
    if (R() < 0.75) {
      const kx = x + w * (0.1 + R() * 0.8), ky = py + ph * (0.3 + R() * 0.4), kr = ph * (0.08 + R() * 0.07);
      for (let k = 5; k >= 1; k--) {
        ctx.beginPath(); ctx.ellipse(kx, ky, kr * k * 0.9, kr * k * 0.38, 0, 0, TAU);
        ctx.strokeStyle = rgba(shade(tone, -0.5), 0.1 + (5 - k) * 0.04); ctx.lineWidth = 0.8; ctx.stroke();
      }
      ctx.beginPath(); ctx.ellipse(kx, ky, kr * 0.9, kr * 0.45, 0, 0, TAU);
      ctx.fillStyle = rgba(shade(tone, -0.55), 0.6); ctx.fill();
    }
    ctx.restore();
    // seam
    if (i > 0) {
      ctx.fillStyle = rgba(shade(tone, -0.7), 0.7); ctx.fillRect(x, py - 1, w, 1.5);
      ctx.fillStyle = rgba(shade(tone, 0.4), 0.35); ctx.fillRect(x, py + 0.6, w, 1);
    }
    // butt joint and dowels on some planks
    if (R() < 0.6) {
      const jx = x + w * (0.2 + R() * 0.6);
      ctx.fillStyle = rgba(shade(tone, -0.7), 0.6); ctx.fillRect(jx, py, 1.4, ph);
      for (const dy of [0.3, 0.7]) {
        const dr = Math.max(1.5, ph * 0.06);
        for (const dx of [-dr * 2.2, dr * 2.2]) {
          ctx.beginPath(); ctx.arc(jx + dx, py + ph * dy, dr, 0, TAU);
          ctx.fillStyle = shade(tone, -0.22); ctx.fill();
          ctx.lineWidth = 0.8; ctx.strokeStyle = rgba(shade(tone, -0.65), 0.7); ctx.stroke();
          ctx.beginPath(); ctx.arc(jx + dx - dr * 0.2, py + ph * dy - dr * 0.2, dr * 0.45, 0, TAU);
          ctx.fillStyle = rgba(shade(tone, 0.3), 0.4); ctx.fill();
        }
      }
    }
  }
}

function speckle(ctx, x, y, w, h, R, n, colA, colB, s0, s1) {
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = R() < 0.5 ? colA : colB;
    const s = s0 + R() * (s1 - s0);
    ctx.fillRect(x + R() * w, y + R() * h, s, s);
  }
}
function mottle(ctx, x, y, w, h, R, n, col, a, rmin, rmax) {
  for (let i = 0; i < n; i++) {
    const cx = x + R() * w, cy = y + R() * h, r = rmin + R() * (rmax - rmin);
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    const c = R() < 0.5 ? shade(col, -0.35) : shade(col, 0.3);
    g.addColorStop(0, rgba(c, a)); g.addColorStop(1, rgba(c, 0));
    ctx.fillStyle = g; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  }
}
function cracks(ctx, x, y, w, h, R, n, col, a, lw) {
  for (let i = 0; i < n; i++) {
    let px = x + R() * w, py = y + R() * h, ang = R() * TAU;
    ctx.beginPath(); ctx.moveTo(px, py);
    const len = 8 + R() * 18;
    for (let s = 0; s < len; s++) {
      ang += (R() - 0.5) * 0.9;
      px += Math.cos(ang) * w * 0.012; py += Math.sin(ang) * h * 0.012;
      ctx.lineTo(px, py);
      if (R() < 0.06) { const bx = px, by = py; ctx.moveTo(bx, by); ctx.lineTo(bx + Math.cos(ang + 1) * w * 0.02, by + Math.sin(ang + 1) * h * 0.02); ctx.moveTo(px, py); }
    }
    ctx.strokeStyle = rgba(col, a); ctx.lineWidth = lw; ctx.stroke();
  }
}

function stoneTex(ctx, x, y, w, h, col, R, dense, part) {
  mottle(ctx, x, y, w, h, R, Math.round(160 * dense), col, 0.12, w * 0.02, w * 0.09);
  speckle(ctx, x, y, w, h, R, Math.round(w * h / 90 * dense), rgba(shade(col, -0.5), 0.35), rgba(shade(col, 0.5), 0.3), 0.6, 1.8);
  cracks(ctx, x, y, w, h, R, Math.round(5 * dense) + 1, shade(col, -0.6), 0.45, 0.8);
  // lichen
  const lich = ['#b8b35a', '#c98a3a', '#9aa86a'];
  for (let i = 0; i < Math.round(14 * dense); i++) {
    const cx = x + (R() < 0.5 ? R() * w * 0.15 : w * (0.85 + R() * 0.15)), cy = y + R() * h;
    const c = lich[i % 3];
    for (let k = 0; k < 14; k++) {
      ctx.beginPath(); ctx.arc(cx + (R() - 0.5) * w * 0.03, cy + (R() - 0.5) * h * 0.03, 0.6 + R() * w * 0.004, 0, TAU);
      ctx.fillStyle = rgba(c, 0.18 + R() * 0.2); ctx.fill();
    }
  }
}

function ivoryTex(ctx, x, y, w, h, col, R, dense, part, sq, bd) {
  if (part === 'frame') {
    // dark wood/jet frame with fine grain
    grain(ctx, x, y, w, h, col, R, dense * 0.8, true);
    return;
  }
  // ivory tiles set in jet
  const n = Math.round(w / sq);
  const gap = Math.max(1, sq * 0.05);
  ctx.fillStyle = shade(bd.line, -0.1); ctx.fillRect(x, y, w, h);
  for (let yy = 0; yy < n; yy++) for (let xx = 0; xx < n; xx++) {
    const tx = x + xx * sq + gap / 2, ty = y + yy * sq + gap / 2, ts = sq - gap;
    const tone = (xx + yy) % 2 ? bd.dark : bd.light;
    const g = ctx.createLinearGradient(tx, ty, tx + ts, ty + ts);
    g.addColorStop(0, shade(tone, 0.18)); g.addColorStop(0.6, tone); g.addColorStop(1, shade(tone, -0.15));
    ctx.fillStyle = g; ctx.fillRect(tx, ty, ts, ts);
    if (dense > 0.5) {
      // growth lines
      ctx.save(); ctx.beginPath(); ctx.rect(tx, ty, ts, ts); ctx.clip();
      ctx.beginPath();
      const off = R() * ts;
      for (let k = 0; k < 5; k++) { const yy2 = ty + ((off + k * ts * 0.23) % ts); ctx.moveTo(tx, yy2); ctx.bezierCurveTo(tx + ts * 0.3, yy2 - ts * 0.08, tx + ts * 0.6, yy2 + ts * 0.08, tx + ts, yy2); }
      ctx.strokeStyle = rgba(shade(tone, -0.3), 0.18); ctx.lineWidth = 0.7; ctx.stroke();
      ctx.restore();
    }
    // gloss
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(tx, ty, ts, ts * 0.12);
  }
}

function amberTex(ctx, x, y, w, h, col, R, dense, part) {
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, shade(col, 0.2)); g.addColorStop(0.5, col); g.addColorStop(1, shade(col, -0.3));
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  for (let i = 0; i < Math.round(50 * dense); i++) {
    const cx = x + R() * w, cy = y + R() * h, r = w * (0.03 + R() * 0.1);
    const gg = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    const c = R() < 0.6 ? '#ffe6a0' : shade(col, -0.45);
    gg.addColorStop(0, rgba(c, 0.18)); gg.addColorStop(1, rgba(c, 0));
    ctx.fillStyle = gg; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  }
  // flow lines
  grain(ctx, x, y, w, h, col, R, dense * 0.35, R() < 0.5);
  // bubbles & inclusions
  for (let i = 0; i < Math.round(60 * dense); i++) {
    const cx = x + R() * w, cy = y + R() * h, r = 0.6 + R() * Math.max(1, w * 0.004);
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU);
    ctx.strokeStyle = 'rgba(255,250,220,0.45)'; ctx.lineWidth = 0.6; ctx.stroke();
    ctx.beginPath(); ctx.arc(cx - r * 0.3, cy - r * 0.3, r * 0.3, 0, TAU); ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fill();
  }
  for (let i = 0; i < Math.round(6 * dense); i++) {
    const cx = x + R() * w, cy = y + R() * h;
    ctx.beginPath(); ctx.moveTo(cx, cy);
    for (let k = 0; k < 4; k++) ctx.lineTo(cx + (R() - 0.5) * w * 0.02, cy + (R() - 0.5) * w * 0.02);
    ctx.strokeStyle = rgba(shade(col, -0.7), 0.5); ctx.lineWidth = 0.7; ctx.stroke();
  }
}

function ironTex(ctx, x, y, w, h, col, R, dense, part, sq) {
  // brushed metal
  ctx.beginPath();
  for (let i = 0; i < Math.round(h / 1.6 * dense); i++) { const yy = y + R() * h, xx = x + R() * w * 0.6; ctx.moveTo(xx, yy); ctx.lineTo(xx + w * (0.2 + R() * 0.4), yy + (R() - 0.5)); }
  ctx.strokeStyle = 'rgba(255,255,255,0.05)'; ctx.lineWidth = 0.7; ctx.stroke();
  ctx.beginPath();
  for (let i = 0; i < Math.round(h / 2.2 * dense); i++) { const yy = y + R() * h, xx = x + R() * w * 0.6; ctx.moveTo(xx, yy); ctx.lineTo(xx + w * (0.2 + R() * 0.4), yy + (R() - 0.5)); }
  ctx.strokeStyle = 'rgba(0,0,0,0.12)'; ctx.stroke();
  mottle(ctx, x, y, w, h, R, Math.round(50 * dense), col, 0.1, w * 0.02, w * 0.08);
  // rust & pitting
  for (let i = 0; i < Math.round(30 * dense); i++) {
    const cx = x + R() * w, cy = y + R() * h, r = 1 + R() * w * 0.012;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, 'rgba(140,70,30,0.25)'); g.addColorStop(1, 'rgba(140,70,30,0)');
    ctx.fillStyle = g; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  }
  if (part === 'frame') {
    // rivets along the frame
    const step = Math.max(14, sq * 0.7);
    for (let s = step / 2; s < w; s += step) for (const [rx, ry] of [[x + s, y + h * 0.04], [x + s, y + h * 0.96], [x + w * 0.04, y + s], [x + w * 0.96, y + s]]) rivet(ctx, rx, ry, Math.max(1.5, sq * 0.06), col);
  }
}
function rivet(ctx, x, y, r, col) {
  ctx.beginPath(); ctx.arc(x + r * 0.25, y + r * 0.3, r, 0, TAU); ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fill();
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, 0, x, y, r);
  g.addColorStop(0, shade(col, 0.7)); g.addColorStop(0.5, shade(col, 0.1)); g.addColorStop(1, shade(col, -0.5));
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = g; ctx.fill();
}

function iceTex(ctx, x, y, w, h, col, R, dense, part) {
  const g = ctx.createLinearGradient(x, y, x + w * 0.6, y + h);
  g.addColorStop(0, shade(col, 0.3)); g.addColorStop(0.5, col); g.addColorStop(1, shade(col, -0.25));
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  mottle(ctx, x, y, w, h, R, Math.round(90 * dense), col, 0.14, w * 0.02, w * 0.1);
  // frost
  speckle(ctx, x, y, w, h, R, Math.round(w * h / 140 * dense), 'rgba(255,255,255,0.35)', 'rgba(220,245,255,0.2)', 0.5, 1.5);
  cracks(ctx, x, y, w, h, R, Math.round(8 * dense) + 2, '#ffffff', 0.45, 0.8);
  cracks(ctx, x, y, w, h, R, Math.round(4 * dense) + 1, shade(col, -0.5), 0.35, 0.7);
  // depth streaks
  ctx.beginPath();
  for (let i = 0; i < Math.round(20 * dense); i++) { const xx = x + R() * w, yy = y + R() * h; ctx.moveTo(xx, yy); ctx.lineTo(xx + w * 0.08, yy + h * 0.08); }
  ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 2; ctx.stroke();
}

// ------------------------------------------------------------------ border ornament

function bandRecess(ctx, x, y, w, h, bw, col, r) {
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.rect(x + bw, y + bw, w - 2 * bw, h - 2 * bw);
  ctx.fillStyle = rgba(shade(col, -0.35), 0.55); ctx.fill('evenodd');
  // groove edges
  ctx.lineWidth = Math.max(1, bw * 0.05);
  ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  ctx.strokeStyle = rgba(shade(col, 0.45), 0.45); ctx.strokeRect(x + bw - 0.5, y + bw - 0.5, w - 2 * bw + 1, h - 2 * bw + 1);
  ctx.strokeStyle = rgba(shade(col, 0.45), 0.35); ctx.strokeRect(x + 1.5, y + 1.5 + 0, w - 3, 0.01);
  ctx.restore();
}

/** Two ribbons plaited around the band, with over-under crossings. */
function interlace(ctx, x, y, size, bw, frame, bd, mat, q) {
  const painted = mat === 'stone';
  const fill = painted ? bd.carve : mat === 'ivory' ? mix(bd.light, '#ffffff', 0.2) : mat === 'iron' ? bd.carve : mat === 'amber' ? mix(bd.accent, frame, 0.25) : mat === 'ice' ? mix(bd.light, '#ffffff', 0.35) : shade(frame, 0.32);
  const groove = painted ? shade(frame, -0.55) : shade(frame, -0.6);
  const rw = bw * 0.2;
  const A = bw * 0.27;
  const L = size - bw; // ribbon path length per side (centre line)
  const per = Math.max(2, Math.round(L / (bw * 1.55)));
  const P = L / per;
  const sides = [
    [x + bw / 2, y + bw / 2, 1, 0], [x + size - bw / 2, y + bw / 2, 0, 1],
    [x + size - bw / 2, y + size - bw / 2, -1, 0], [x + bw / 2, y + size - bw / 2, 0, -1],
  ];
  const pts = (sx, sy, dx, dy, sign, s0, s1) => {
    const out = [];
    const steps = Math.max(6, Math.ceil((s1 - s0) / 2));
    for (let i = 0; i <= steps; i++) {
      const s = lerp(s0, s1, i / steps);
      const off = sign * A * Math.sin((s / P) * Math.PI * 2) * Math.min(1, s / (bw * 0.45), (L - s) / (bw * 0.45));
      out.push([sx + dx * s - dy * off, sy + dy * s + dx * off]);
    }
    return out;
  };
  const strokeRib = (p) => {
    ctx.beginPath(); ctx.moveTo(p[0][0], p[0][1]);
    for (let i = 1; i < p.length; i++) ctx.lineTo(p[i][0], p[i][1]);
    ctx.lineCap = 'butt'; ctx.lineJoin = 'round';
    ctx.lineWidth = rw + Math.max(1.6, rw * 0.5); ctx.strokeStyle = groove; ctx.stroke();
    ctx.lineWidth = rw; ctx.strokeStyle = fill; ctx.stroke();
    if (q >= 1) {
      ctx.save(); ctx.translate(-rw * 0.12, -rw * 0.14);
      ctx.lineWidth = Math.max(0.6, rw * 0.22); ctx.strokeStyle = rgba(shade(fill, 0.5), painted ? 0.35 : 0.55); ctx.stroke();
      ctx.restore();
      ctx.lineWidth = Math.max(0.5, rw * 0.1); ctx.strokeStyle = rgba(groove, 0.5);
      ctx.save(); ctx.setLineDash([rw * 0.12, rw * 0.9]); ctx.stroke(); ctx.restore();
    }
  };
  for (const [sx, sy, dx, dy] of sides) {
    strokeRib(pts(sx, sy, dx, dy, 1, 0, L));
    strokeRib(pts(sx, sy, dx, dy, -1, 0, L));
    // re-draw ribbon A over B at every other crossing
    for (let k = 1; k < per * 2; k += 2) {
      const s = (k * P) / 2;
      strokeRib(pts(sx, sy, dx, dy, 1, s - P * 0.16, s + P * 0.16));
    }
    // little gilt pellets in the eyes of the plait (Urnes style)
    if (q >= 1) {
      for (let k = 0; k < per * 2; k++) {
        const s = ((k + 0.5) * P) / 2;
        if (s < bw * 0.5 || s > L - bw * 0.5) continue;
        const cx = sx + dx * s, cy = sy + dy * s;
        ctx.beginPath(); ctx.arc(cx, cy, Math.max(0.8, rw * 0.32), 0, TAU);
        ctx.fillStyle = painted ? shade(frame, 0.3) : bd.accent; ctx.fill();
        ctx.lineWidth = 0.6; ctx.strokeStyle = rgba(groove, 0.8); ctx.stroke();
      }
    }
  }
}

function cornerBoss(ctx, cx, cy, r, frame, bd, mat, q) {
  const metal = mat === 'stone' ? shade(frame, 0.15) : mat === 'iron' ? bd.accent : bd.accent;
  // backing plate
  ctx.beginPath(); ctx.arc(cx + r * 0.08, cy + r * 0.12, r * 1.05, 0, TAU); ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fill();
  const g = ctx.createRadialGradient(cx - r * 0.4, cy - r * 0.45, r * 0.05, cx, cy, r);
  g.addColorStop(0, shade(metal, 0.6)); g.addColorStop(0.45, metal); g.addColorStop(1, shade(metal, -0.5));
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fillStyle = g; ctx.fill();
  ctx.lineWidth = Math.max(1, r * 0.08); ctx.strokeStyle = shade(metal, -0.6); ctx.stroke();
  // triquetra knot engraved in the boss
  ctx.save(); ctx.translate(cx, cy);
  const kr = r * 0.52;
  ctx.lineWidth = Math.max(1, r * 0.13); ctx.lineCap = 'round';
  for (let pass = 0; pass < 2; pass++) {
    ctx.strokeStyle = pass ? rgba(shade(metal, 0.55), 0.8) : shade(metal, -0.6);
    ctx.lineWidth = pass ? Math.max(0.6, r * 0.05) : Math.max(1, r * 0.14);
    for (let i = 0; i < 3; i++) {
      const a = -Math.PI / 2 + (i * TAU) / 3;
      const px = Math.cos(a) * kr * 0.55, py = Math.sin(a) * kr * 0.55;
      ctx.beginPath(); ctx.arc(px, py, kr * 0.55, a + Math.PI * 0.62, a - Math.PI * 0.62 + TAU);
      ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(0, 0, kr * 0.62, 0, TAU); ctx.stroke();
  }
  ctx.restore();
  // rivets on the rim
  if (q >= 1) for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.3;
    ctx.beginPath(); ctx.arc(cx + Math.cos(a) * r * 0.82, cy + Math.sin(a) * r * 0.82, Math.max(0.6, r * 0.07), 0, TAU);
    ctx.fillStyle = shade(metal, 0.65); ctx.fill();
  }
  ctx.beginPath(); ctx.arc(cx - r * 0.35, cy - r * 0.4, r * 0.18, 0, TAU); ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.fill();
}

function coords(ctx, G, m, frame, bd, mat) {
  const { S, B, n, sq } = G;
  const fs = Math.max(7, Math.min(B * 0.3, sq * 0.36));
  const strip = B * 0.13 + B * 0.5 + B * 0.04; // inner edge of the interlace band
  const mid = (strip + B) / 2;
  ctx.save();
  ctx.font = FONT(fs); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const dark = mat === 'stone' ? shade(frame, -0.6) : mat === 'ivory' ? shade(frame, -0.6) : shade(frame, -0.6);
  const light = rgba(shade(frame, 0.55), mat === 'iron' ? 0.35 : 0.5);
  const put = (txt, x, y) => {
    ctx.fillStyle = light; ctx.fillText(txt, x + fs * 0.06, y + fs * 0.08);
    ctx.fillStyle = dark; ctx.fillText(txt, x, y);
  };
  for (let i = 0; i < n; i++) {
    const cx = m + B + (i + 0.5) * sq;
    const L = String.fromCharCode(97 + i);
    put(L, cx, m + mid); put(L, cx, m + S - mid);
    const N = String(n - i);
    const cy = m + B + (i + 0.5) * sq;
    put(N, m + mid, cy); put(N, m + S - mid, cy);
  }
  ctx.restore();
}

// ------------------------------------------------------------------ special squares

function insetTile(ctx, x, y, s, col, mat) {
  const p = s * 0.07;
  const g = ctx.createLinearGradient(x, y, x + s, y + s);
  g.addColorStop(0, shade(col, 0.25)); g.addColorStop(0.5, col); g.addColorStop(1, shade(col, -0.3));
  ctx.fillStyle = g; ctx.fillRect(x + p, y + p, s - 2 * p, s - 2 * p);
  // bevel
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(x + p, y + p, s - 2 * p, Math.max(1, s * 0.03)); ctx.fillRect(x + p, y + p, Math.max(1, s * 0.03), s - 2 * p);
  ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(x + p, y + s - p - Math.max(1, s * 0.03), s - 2 * p, Math.max(1, s * 0.03)); ctx.fillRect(x + s - p - Math.max(1, s * 0.03), y + p, Math.max(1, s * 0.03), s - 2 * p);
}

/** Carved ribbon helper: stroke the current path as a groove + ribbon + highlight. */
function carve(ctx, w, fill, groove, hi) {
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.lineWidth = w * 1.6; ctx.strokeStyle = groove; ctx.stroke();
  ctx.lineWidth = w; ctx.strokeStyle = fill; ctx.stroke();
  ctx.save(); ctx.translate(-w * 0.15, -w * 0.15); ctx.lineWidth = w * 0.3; ctx.strokeStyle = hi; ctx.stroke(); ctx.restore();
}

function throneSquare(ctx, x, y, s, bd, mat, q) {
  insetTile(ctx, x, y, s, bd.throne, mat);
  const cx = x + s / 2, cy = y + s / 2;
  const groove = shade(bd.throne, -0.6), fill = shade(bd.throne, 0.2), hi = rgba('#ffffff', 0.5);
  const w = Math.max(1, s * 0.045);
  // looped square (shield knot) behind a small crown
  const d = s * 0.25, lr = s * 0.1;
  ctx.beginPath();
  ctx.moveTo(cx - d, cy - d + lr); ctx.lineTo(cx - d, cy + d - lr);
  ctx.moveTo(cx - d + lr, cy + d); ctx.lineTo(cx + d - lr, cy + d);
  ctx.moveTo(cx + d, cy + d - lr); ctx.lineTo(cx + d, cy - d + lr);
  ctx.moveTo(cx + d - lr, cy - d); ctx.lineTo(cx - d + lr, cy - d);
  for (const [px, py, a] of [[cx - d, cy - d, 0], [cx + d, cy - d, 1], [cx + d, cy + d, 2], [cx - d, cy + d, 3]]) {
    const ox = px + (a === 1 || a === 2 ? 1 : -1) * lr * 0.7, oy = py + (a >= 2 ? 1 : -1) * lr * 0.7;
    ctx.moveTo(ox + lr, oy); ctx.arc(ox, oy, lr, 0, TAU);
  }
  carve(ctx, w, fill, groove, hi);
  // crown
  const cw = s * 0.26, ch = s * 0.17, by = cy + ch * 0.45;
  ctx.beginPath();
  ctx.moveTo(cx - cw / 2, by); ctx.lineTo(cx - cw / 2, by - ch * 0.75); ctx.lineTo(cx - cw / 4, by - ch * 0.35);
  ctx.lineTo(cx, by - ch); ctx.lineTo(cx + cw / 4, by - ch * 0.35); ctx.lineTo(cx + cw / 2, by - ch * 0.75); ctx.lineTo(cx + cw / 2, by); ctx.closePath();
  ctx.fillStyle = bd.accent; ctx.fill();
  ctx.lineWidth = Math.max(1, s * 0.02); ctx.strokeStyle = groove; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.fillRect(cx - cw / 2 + 1, by - ch * 0.3, cw * 0.4, Math.max(1, s * 0.015));
}

function refugeSquare(ctx, x, y, s, bd, mat, q, xx, yy, n) {
  insetTile(ctx, x, y, s, bd.corner, mat);
  const cx = x + s / 2, cy = y + s / 2;
  const groove = shade(bd.corner, -0.6), fill = shade(bd.corner, 0.25), hi = rgba('#ffffff', 0.5);
  const w = Math.max(1, s * 0.04);
  // a gate: stone arch with plank doors and a ring
  const aw = s * 0.42, ah = s * 0.5, bx = cx - aw / 2, by = cy + ah * 0.48;
  ctx.beginPath();
  ctx.moveTo(bx, by); ctx.lineTo(bx, by - ah + aw / 2); ctx.arc(cx, by - ah + aw / 2, aw / 2, Math.PI, 0); ctx.lineTo(bx + aw, by);
  ctx.fillStyle = shade(bd.corner, -0.55); ctx.fill();
  ctx.save(); ctx.clip();
  ctx.beginPath();
  for (let i = 1; i < 4; i++) { ctx.moveTo(bx + (aw * i) / 4, by); ctx.lineTo(bx + (aw * i) / 4, by - ah); }
  ctx.lineWidth = Math.max(0.6, s * 0.012); ctx.strokeStyle = rgba(shade(bd.corner, 0.2), 0.45); ctx.stroke();
  ctx.restore();
  ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx, by - ah + aw / 2); ctx.arc(cx, by - ah + aw / 2, aw / 2, Math.PI, 0); ctx.lineTo(bx + aw, by);
  carve(ctx, w, fill, groove, hi);
  ctx.beginPath(); ctx.arc(cx + aw * 0.18, by - ah * 0.38, Math.max(1, s * 0.035), 0, TAU);
  ctx.lineWidth = Math.max(0.8, s * 0.015); ctx.strokeStyle = bd.accent; ctx.stroke();
  // little shields flanking the gate
  for (const sx of [-1, 1]) {
    const px = cx + sx * s * 0.33, py = cy - s * 0.25;
    ctx.beginPath(); ctx.arc(px, py, s * 0.07, 0, TAU); ctx.fillStyle = bd.accent; ctx.fill();
    ctx.lineWidth = Math.max(0.6, s * 0.012); ctx.strokeStyle = groove; ctx.stroke();
    ctx.beginPath(); ctx.arc(px, py, s * 0.022, 0, TAU); ctx.fillStyle = groove; ctx.fill();
  }
}

function grid(ctx, gx, gy, sq, n, bd, mat, q) {
  const lw = Math.max(1, sq * 0.035);
  const F = sq * n;
  const line = mat === 'ivory' ? 'rgba(0,0,0,0)' : bd.line;
  ctx.beginPath();
  for (let i = 1; i < n; i++) {
    const p = Math.round(gx + i * sq) + 0.5, r = Math.round(gy + i * sq) + 0.5;
    ctx.moveTo(p, gy); ctx.lineTo(p, gy + F);
    ctx.moveTo(gx, r); ctx.lineTo(gx + F, r);
  }
  ctx.save(); ctx.translate(lw * 0.6, lw * 0.6);
  ctx.lineWidth = lw * 0.7; ctx.strokeStyle = rgba(shade(bd.light, 0.5), mat === 'ivory' ? 0 : 0.28); ctx.stroke();
  ctx.restore();
  ctx.lineWidth = lw; ctx.strokeStyle = rgba(line, mat === 'iron' ? 0.9 : 0.75); ctx.stroke();
  if (mat === 'iron' || mat === 'amber') {
    // inlaid bronze/silver wire in the grooves
    ctx.lineWidth = Math.max(0.6, lw * 0.35); ctx.strokeStyle = rgba(mat === 'iron' ? bd.carve : '#f6f2e8', 0.55); ctx.stroke();
  }
  if (mat === 'iron' && q >= 1 && n <= 13) {
    for (let i = 1; i < n; i++) for (let j = 1; j < n; j++) rivet(ctx, gx + i * sq, gy + j * sq, Math.max(1, sq * 0.05), bd.light);
  } else if ((mat === 'wood' || mat === 'stone') && q >= 1) {
    // ring-and-dot punch marks at some intersections
    const c = (n - 1) / 2;
    for (let i = 1; i < n; i++) for (let j = 1; j < n; j++) {
      if ((i + j) % 2 || Math.abs(i - c - 0.5) + Math.abs(j - c - 0.5) < 2) continue;
      ctx.beginPath(); ctx.arc(gx + i * sq, gy + j * sq, Math.max(1, sq * 0.045), 0, TAU);
      ctx.lineWidth = Math.max(0.5, sq * 0.012); ctx.strokeStyle = rgba(bd.line, 0.5); ctx.stroke();
    }
  }
}

export const _internals = { clamp };
