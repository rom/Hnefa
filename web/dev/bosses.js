// Dev preview of the boss character art (not shipped).
// URL: bosses.html?id=draugr&mode=moods|actions|hp|all|anim&t=3.2&cell=300&q=2
import { contactShadow } from '../js/art/kit.js';

const ALL = {};
for (const id of ['draugr', 'troll', 'hrafn', 'fenrir']) {
  try { ALL[id] = (await import('../js/art/chars/' + id + '.js')).default; } catch (e) { console.warn('missing ' + id); }
}
const P = new URLSearchParams(location.search);
const ids = (P.get('id') ? P.get('id').split(',') : Object.keys(ALL)).filter((i) => ALL[i]);
const mode = P.get('mode') || 'all';
const T = +(P.get('t') || 2.3);
const cell = +(P.get('cell') || 260);
const q = +(P.get('q') ?? 2);
const anim = P.has('anim');
const bg = P.get('bg') || 'night';

const MOODS = ['idle', 'think', 'happy', 'sad', 'angry', 'taunt', 'surprised', 'win', 'lose'];
const ACTS = [['place', 0.5], ['hit', 0.2], ['attack', 0.3], ['attack', 0.48], ['attack', 0.62], ['cheer', 0.5], ['enter', 0.3], ['enter', 0.7], ['defeat', 0.5], ['defeat', 1]];
function states() {
  const st = [];
  const base = (o) => Object.assign({ t: T, mood: 'idle', moodT: 3, prevMood: 'idle', blink: 0, look: { x: 0.2, y: 0 }, talk: 0, breath: Math.sin(T * 1.7), action: null, actionT: 0, hp: 1, quality: q }, o);
  if (mode === 'moods' || mode === 'all') for (const m of MOODS) st.push([m, base({ mood: m, talk: m === 'taunt' ? 0.5 : 0 })]);
  if (mode === 'actions' || mode === 'all') for (const [a, t] of ACTS) st.push([a + ' ' + t, base({ action: a, actionT: t, mood: a === 'defeat' ? 'lose' : a === 'attack' ? 'angry' : a === 'cheer' ? 'win' : a === 'hit' ? 'surprised' : 'idle' })]);
  if (mode === 'hp' || mode === 'all') for (const h of [1, 0.66, 0.33, 0.05]) st.push(['hp ' + h, base({ hp: h, mood: h < 0.5 ? 'angry' : 'idle' })]);
  if (mode === 'misc') { st.push(['blink', base({ blink: 1 })]); st.push(['talk', base({ talk: 0.8 })]); st.push(['look L', base({ look: { x: -1, y: 0.3 } })]); st.push(['q0', base({ quality: 0 })]); }
  return st;
}
const cv = document.getElementById('c'), ctx = cv.getContext('2d');
const S = states();
const cols = anim ? 1 : Math.min(S.length, +(P.get('cols') || 7));
const rowsPer = anim ? 1 : Math.ceil(S.length / cols);
cv.width = cols * cell; cv.height = rowsPer * cell * ids.length;
const errs = [];
function drawBg(x, y, w, h) {
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  if (bg === 'light') { g.addColorStop(0, '#9ab'); g.addColorStop(1, '#678'); }
  else { g.addColorStop(0, '#1b2233'); g.addColorStop(1, '#0c0e14'); }
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
}
function frame(tNow) {
  const timings = {};
  ids.forEach((id, r) => {
    const art = ALL[id];
    S.forEach(([label, s], i) => {
      if (anim && i) return;
      const cx = (i % cols) * cell, cy = (r * rowsPer + Math.floor(i / cols)) * cell;
      drawBg(cx, cy, cell, cell);
      const sc = (cell * 0.86) / art.height;
      ctx.save();
      ctx.beginPath(); ctx.rect(cx, cy, cell, cell); ctx.clip();
      if (P.has('portrait')) {
        const r = cell * 0.45, hd = art.head, ps = r / (hd.r * 2.1);
        ctx.beginPath(); ctx.arc(cx + cell / 2, cy + cell / 2, r, 0, Math.PI * 2); ctx.clip();
        ctx.translate(cx + cell / 2, cy + cell / 2 + r * 0.15); ctx.scale(ps, ps); ctx.translate(-hd.x, -hd.y);
      } else {
      ctx.translate(cx + cell / 2, cy + cell * 0.94); ctx.scale(sc, sc);
      }
      if (anim) { s.t = tNow; s.breath = Math.sin(tNow * 1.7); }
      const t0 = performance.now();
      try { art.draw(ctx, s); } catch (e) { errs.push(id + ' ' + label + ': ' + e.stack); }
      timings[id] = Math.max(timings[id] || 0, performance.now() - t0); window.__cells = window.__cells || {}; window.__cells[id + ' ' + label] = Math.min(window.__cells[id + ' ' + label] || 1e9, performance.now() - t0);
      ctx.restore();
      ctx.fillStyle = '#aab'; ctx.font = '11px sans-serif'; ctx.fillText(id + ' ' + label, cx + 4, cy + 12);
    });
  });
  return timings;
}
// timing: draw 20 frames, keep the median of the max per frame
let tm = {};
const runs = [];
for (let k = 0; k < 6; k++) runs.push(frame(T + k * 0.1));
for (const id of ids) { const v = runs.map((r) => r[id]).sort((a, b) => a - b); tm[id] = v[3].toFixed(2); }
frame(T);
document.getElementById('info').textContent = JSON.stringify(tm) + '\n' + errs.join('\n');
window.__info = { tm, errs, worst: Object.entries(window.__cells).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, v]) => k + '=' + v.toFixed(1)) };
if (anim) { const t0 = performance.now(); const loop = () => { frame(T + (performance.now() - t0) / 1000); requestAnimationFrame(loop); }; loop(); }
