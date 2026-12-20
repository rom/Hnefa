// Developer preview of the group A scenes (not shipped).
// URL params: scene=longship|village|raid|camp, mood=day|dusk|night|storm|boss|ragnarok, t=seconds, seed, live=1, board=1
const q = new URLSearchParams(location.search);
const id = q.get('scene') || 'longship';
const mood = q.get('mood') || 'day';
const seed = +(q.get('seed') || 1);
const T = +(q.get('t') || 3);
const live = q.get('live') === '1';
const mod = (await import(`../js/art/scenes/${id}.js`)).default;
const cv = document.getElementById('c');
const ctx = cv.getContext('2d');
const dpr = window.devicePixelRatio || 1;
const w = innerWidth, h = innerHeight;
cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
const o = { mood, seed, quality: +(q.get('quality') || 2) };
const cache = document.createElement('canvas');
cache.width = cv.width; cache.height = cv.height;
const cx = cache.getContext('2d'); cx.setTransform(dpr, 0, 0, dpr, 0, 0);
let t0 = performance.now();
mod.drawBack(cx, w, h, o);
const tBack = performance.now() - t0;
ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
function frame(t) {
  ctx.drawImage(cache, 0, 0, w, h);
  if (q.get('noanim') !== '1') mod.drawAnim && mod.drawAnim(ctx, w, h, t, o);
  if (q.get('board') === '1') { const s = Math.min(w, h) * 0.8; ctx.fillStyle = 'rgba(80,50,30,0.85)'; ctx.fillRect(w / 2 - s / 2, h / 2 - s / 2, s, s); }
  mod.drawFront && mod.drawFront(ctx, w, h, t, o);
}
// timing
let n = 40; t0 = performance.now();
for (let i = 0; i < n; i++) { ctx.drawImage(cache, 0, 0, w, h); mod.drawAnim(ctx, w, h, T + i * 0.016, o); }
const tAnim = (performance.now() - t0) / n;
t0 = performance.now();
for (let i = 0; i < n; i++) mod.drawFront && mod.drawFront(ctx, w, h, T + i * 0.016, o);
const tFront = (performance.now() - t0) / n;
frame(T);
window.__perf = { tBack, tAnim, tFront };
document.getElementById('info').textContent = `${id} ${mood} back ${tBack.toFixed(0)}ms anim ${tAnim.toFixed(2)}ms front ${tFront.toFixed(2)}ms`;
if (q.get('noinfo') === '1') document.getElementById('info').remove();
if (live) { const s = performance.now(); const loop = () => { frame(T + (performance.now() - s) / 1000); requestAnimationFrame(loop); }; loop(); }
window.__done = true;
