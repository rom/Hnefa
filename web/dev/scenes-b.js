// Dev preview of scene group B. URL: ?scene=fjord&mood=night&seed=1&t=3&live=1&board=1
const IDS = ['iceland', 'fjord', 'greathall', 'valhalla'];
const q = new URLSearchParams(location.search);
const id = IDS.includes(q.get('scene')) ? q.get('scene') : 'iceland';
const sc = (await import(`../js/art/scenes/${id}.js`)).default;
const opts = { mood: q.get('mood') || 'day', seed: +(q.get('seed') || 1), quality: 2 };
const c = document.getElementById('c');
const ctx = c.getContext('2d');
const dpr = window.devicePixelRatio || 1;
const w = innerWidth, h = innerHeight;
c.width = w * dpr; c.height = h * dpr;
const back = document.createElement('canvas');
back.width = w * dpr; back.height = h * dpr;
const bx = back.getContext('2d');
bx.setTransform(dpr, 0, 0, dpr, 0, 0);
let t0 = performance.now();
sc.drawBack(bx, w, h, opts);
const tBack = performance.now() - t0;
const timing = { back: tBack, anim: [], front: [] };
window.__timing = timing;
function frame(t) {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.drawImage(back, 0, 0, w, h);
  let a = performance.now();
  sc.drawAnim && sc.drawAnim(ctx, w, h, t, opts);
  let b = performance.now();
  if (q.get('board')) {
    const s = Math.min(w, h) * 0.86;
    ctx.fillStyle = 'rgba(60,40,20,0.85)'; ctx.fillRect((w - s) / 2, (h - s) / 2, s, s);
  }
  if (q.get('chars')) {
    ctx.fillStyle = '#222'; for (const x of [0.1, 0.9]) ctx.fillRect(w * x - 20, h * 0.88 - 150, 40, 150);
  }
  let c2 = performance.now();
  sc.drawFront && sc.drawFront(ctx, w, h, t, opts);
  let d = performance.now();
  timing.anim.push(b - a); timing.front.push(d - c2);
  document.getElementById('info').textContent = `${sc.id} ${opts.mood} back ${tBack.toFixed(0)}ms anim ${(b - a).toFixed(2)}ms front ${(d - c2).toFixed(2)}ms`;
}
const T = +(q.get('t') || 2);
if (q.get('live')) {
  const start = performance.now();
  const loop = () => { frame(T + (performance.now() - start) / 1000); requestAnimationFrame(loop); };
  loop();
} else {
  // warm-up frames for timing, then the requested time
  for (let i = 0; i < 30; i++) frame(T + i / 60);
  frame(T);
  window.__done = true;
}
