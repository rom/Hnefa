// Dev preview of character group B (not shipped).
const ALL = ['halla', 'orm', 'hild', 'knut', 'bersi'];
const P = new URLSearchParams(location.search);
const ids = (P.get('ids') || ALL.join(',')).split(',');
const H = +(P.get('h') || 230);
const T = +(P.get('t') || 3.3);
const DEF = 'idle,think,happy,sad,angry,taunt,surprised,win,lose,place:0.45,hit:0.3,attack:0.5,cheer:0.5,enter:0.6,defeat:1';
const cols = (P.get('cols') || DEF).split(',');
const portrait = P.get('portrait');
const mods = {};
const log = document.getElementById('log');
for (const id of ids) {
  try { mods[id] = (await import(`../js/art/chars/${id}.js`)).default; } catch (e) { console.error('load ' + id, e); }
}
const cw = H * 0.82, ch = H * 1.25;
const cv = document.getElementById('c');
cv.width = cw * cols.length; cv.height = ch * ids.length;
const ctx = cv.getContext('2d');
function state(spec, t) {
  const [k, v] = spec.split(':');
  const moods = ['idle', 'think', 'happy', 'sad', 'angry', 'taunt', 'surprised', 'win', 'lose'];
  const s = { t, mood: 'idle', moodT: 5, prevMood: 'idle', blink: 0, look: { x: 0.2, y: 0.1 }, talk: 0, breath: Math.sin(t * 1.7), action: null, actionT: 0, hp: 1, quality: +(P.get('q') ?? 2) };
  if (moods.includes(k)) s.mood = k; else { s.action = k; s.actionT = +(v || 0.5); }
  if (k === 'defeat') s.mood = 'lose';
  if (k === 'hit') s.mood = 'surprised';
  if (k === 'cheer') s.mood = 'win';
  if (k === 'attack') s.mood = 'angry';
  if (P.get('talk')) s.talk = 0.7;
  return s;
}
function render(t) {
  ctx.fillStyle = '#6d7378'; ctx.fillRect(0, 0, cv.width, cv.height);
  ids.forEach((id, r) => {
    const m = mods[id]; if (!m) return;
    cols.forEach((spec, c) => {
      const x = c * cw + cw / 2, y = r * ch + ch * 0.9;
      ctx.fillStyle = (r + c) % 2 ? '#787e84' : '#71777c';
      ctx.fillRect(c * cw, r * ch, cw, ch);
      ctx.fillStyle = '#ddd'; ctx.font = '12px sans-serif'; ctx.fillText(id + ' ' + spec, c * cw + 4, r * ch + 14);
      const s = state(spec, t + c * 0.37);
      ctx.save();
      if (portrait) {
        const hd = m.head, rr = cw * 0.4, sc = rr / (hd.r * 2.1);
        ctx.beginPath(); ctx.arc(x, r * ch + ch / 2, rr, 0, 7); ctx.clip();
        ctx.translate(x, r * ch + ch / 2 + rr * 0.15); ctx.scale(sc, sc); ctx.translate(-hd.x, -hd.y);
      } else {
        const sc = H / m.height;
        ctx.translate(x, y); ctx.scale(sc, sc);
      }
      try { m.draw(ctx, s); } catch (e) { console.error(id, spec, e); }
      ctx.restore();
    });
  });
}
render(T);
// timing
let out = '';
for (const id of ids) {
  const m = mods[id]; if (!m) continue;
  const oc = document.createElement('canvas'); oc.width = 400; oc.height = 500;
  const c2 = oc.getContext('2d');
  const N = +(P.get("n") || 60);
  const t0 = performance.now();
  for (let i = 0; i < N; i++) { c2.setTransform(1, 0, 0, 1, 200, 480); c2.clearRect(-200, -480, 400, 500); m.draw(c2, state(i % 3 ? 'idle' : 'win', i * 0.1)); }
  c2.getImageData(0, 0, 1, 1);
  out += `${id}: ${((performance.now() - t0) / N).toFixed(2)} ms\n`;
}
log.textContent = out;
window.__done = true;
if (P.get('anim')) { const t0 = performance.now(); const loop = () => { render(T + (performance.now() - t0) / 1000); requestAnimationFrame(loop); }; loop(); }
