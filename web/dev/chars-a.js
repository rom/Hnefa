// Dev preview of the group A characters (not shipped).
// URL params: ids=sigrid,ulf  h=200 (figure height px)  cols=all|moods|actions  t=seconds  anim=1  big=1
const ALL = ['sigrid', 'ulf', 'thora', 'eirik', 'gunnar'];
const P = new URLSearchParams(location.search);
const ids = (P.get('ids') || ALL.join(',')).split(',');
const H = +(P.get('h') || 200);
const T0 = +(P.get('t') || 1.3);
const MOODS = ['idle', 'think', 'happy', 'sad', 'angry', 'taunt', 'surprised', 'win', 'lose'];
const ACTS = [['place', 0.5], ['hit', 0.15], ['attack', 0.3], ['attack', 0.55], ['cheer', 0.3], ['enter', 0.45], ['enter', 0.8], ['defeat', 1]];
let cells = [];
const which = P.get('cols') || 'all';
if (which !== 'actions') for (const m of MOODS) cells.push({ mood: m, label: m });
if (which !== 'moods') for (const [a, e] of ACTS) cells.push({ mood: a === 'defeat' ? 'lose' : 'idle', action: a, actionT: e, label: a + '@' + e });
if (P.get('only')) { const o = P.get('only').split(','); cells = cells.filter((c) => o.includes(c.label)); }
if (P.get('talk')) cells = cells.map((c) => Object.assign(c, { talk: 0.8 }));

const mods = {};
for (const id of ids) {
  try { mods[id] = (await import(`../js/art/chars/${id}.js`)).default; } catch (e) { console.error('load ' + id, e); }
}
const cw = Math.round(H * 0.95), ch = Math.round(H * 1.25);
const cv = document.getElementById('c');
const W = cw * cells.length + 20, HH = ch * ids.length + 20;
cv.width = W; cv.height = HH;
const ctx = cv.getContext('2d');
function state(c, t) {
  return { t, mood: c.mood, moodT: 2, prevMood: 'idle', blink: 0, look: { x: 0.25, y: 0.1 }, talk: c.talk || 0,
    breath: Math.sin(t * 1.7), action: c.action || null, actionT: c.actionT || 0, hp: 1, quality: +(P.get('q') ?? 2) };
}
function frame(t) {
  ctx.fillStyle = '#4a4f57'; ctx.fillRect(0, 0, W, HH);
  ids.forEach((id, r) => {
    const m = mods[id]; if (!m) return;
    cells.forEach((c, i) => {
      const x = 10 + i * cw + cw / 2, y = 10 + r * ch + ch - 22;
      ctx.fillStyle = (i + r) % 2 ? '#525861' : '#575d66'; ctx.fillRect(10 + i * cw, 10 + r * ch, cw, ch);
      ctx.save(); ctx.beginPath(); ctx.rect(10 + i * cw, 10 + r * ch, cw, ch); ctx.clip();
      if (P.get('portrait')) { const rr = Math.min(cw, ch) * 0.4, cx = x, cy = 10 + r * ch + ch / 2; ctx.beginPath(); ctx.arc(cx, cy, rr, 0, 7); ctx.clip(); ctx.fillStyle = '#2a2e36'; ctx.fill(); const hd = m.head, sc = rr / (hd.r * 2.1); ctx.translate(cx, cy + rr * 0.15); ctx.scale(sc, sc); ctx.translate(-hd.x, -hd.y); }
      else if (P.get('face')) { const sc = (cw * 0.42) / m.head.r; ctx.translate(x, 10 + r * ch + ch * 0.45); ctx.scale(sc, sc); ctx.translate(-m.head.x, -m.head.y); }
      else { ctx.translate(x, y); const sc = H / m.height; ctx.scale(sc, sc); }
      try { m.draw(ctx, state(c, t)); } catch (e) { console.error(id, c.label, e); }
      ctx.restore();
      ctx.fillStyle = '#ccc'; ctx.fillText(c.label, 14 + i * cw, 10 + r * ch + ch - 6);
    });
  });
}
frame(T0);
// timing
const log = [];
for (const id of ids) {
  const m = mods[id]; if (!m) continue;
  const off = document.createElement('canvas'); off.width = 400; off.height = 500; const g = off.getContext('2d');
  for (let i = 0; i < 20; i++) { g.save(); g.translate(200, 480); m.draw(g, state(cells[i % cells.length], i * 0.1)); g.restore(); }
  const N = 100, a = performance.now();
  for (let i = 0; i < N; i++) { g.save(); g.translate(200, 480); m.draw(g, state(cells[i % cells.length], i * 0.1)); g.restore(); }
  log.push(`${id}: ${((performance.now() - a) / N).toFixed(2)} ms/draw`);
}
document.getElementById('log').textContent = log.join('\n');
window.__ready = true;
if (P.get('anim')) { const st = performance.now(); const loop = () => { frame(T0 + (performance.now() - st) / 1000); requestAnimationFrame(loop); }; loop(); }
