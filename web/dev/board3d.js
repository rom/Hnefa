// Dev preview of the 3D board (not shipped).
// URL: board3d.html?variant=copenhagen&theme=oak&cam=player&q=2&moves=12&auto=1&sel=1&hint=1&cursor=60
//      &celebrate=def|att|draw&rect=1&rw=0.7&rh=0.8&seed=3&speed=1&shot=1
import { VARIANTS, VARIANT_IDS, Game, ATTACKERS, DEFENDERS } from '../js/engine.js';
import { THEMES, THEME_IDS } from '../js/themes.js';
import { Board3D } from '../js/board3d.js';

const P = new URLSearchParams(location.search);
let variant = P.get('variant') || 'copenhagen';
let themeId = P.get('theme') || 'oak';
const auto = P.get('auto') !== '0';
const speed = +(P.get('speed') || 1);
let seed = +(P.get('seed') || 7);
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

const canvas = document.getElementById('gl');
const info = document.getElementById('info');
const rectEl = document.getElementById('rect');
const view = new Board3D(canvas);
window.view = view;
view.setQuality(+(P.get('q') ?? 2));
let game;
const events = [];
view.onEvent = (n) => { events.push(n); if (events.length > 6) events.shift(); };

function layout() {
  const W = innerWidth, H = innerHeight;
  view.resize(W, H, devicePixelRatio || 1);
  const rw = +(P.get('rw') || (W < H ? 0.96 : 0.62)), rh = +(P.get('rh') || (W < H ? 0.6 : 0.86));
  const r = { x: (W - W * rw) / 2, y: (H - H * rh) / 2 + (W < H ? H * 0.04 : 0), w: W * rw, h: H * rh };
  view.layout(r, { W, H });
  Object.assign(rectEl.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' });
}
rectEl.classList.toggle('on', P.has('rect'));

function newGame() {
  game = new Game(variant);
  view.setVariant(VARIANTS[variant]);
  view.setTheme(THEMES[themeId]);
  const pre = +(P.get('moves') || 0);
  for (let i = 0; i < pre && !game.winner; i++) {
    const ms = game.legalMoves();
    const m = pickMove(ms);
    game.move(m.from, m.to);
  }
  view.sync(game.state());
  if (P.has('sel')) selectSome();
  if (P.has('hint')) { const ms = game.legalMoves(); const m = ms[Math.floor(ms.length / 2)]; view.setHint(m.from, m.to); }
  if (P.has('cursor')) view.setCursor(+P.get('cursor'));
  if (P.has('celebrate')) {
    const c = P.get('celebrate');
    setTimeout(() => view.celebrate(c === 'def' ? DEFENDERS : c === 'att' ? ATTACKERS : 3, c === 'def' ? 'escape' : c === 'att' ? 'capture' : 'repetition'), 1500);
  }
}

function pickMove(ms) {
  // prefer captures, then king moves, then random
  let best = null, bs = -1;
  for (const m of ms) {
    const g = game.clone(); const r = g.move(m.from, m.to);
    const s = (r.captures.length * 10) + (r.winner ? 5 : 0) + rnd() * 3;
    if (s > bs) { bs = s; best = m; }
  }
  return best;
}

function selectSome() {
  const ms = game.legalMoves();
  if (!ms.length) return;
  const counts = new Map();
  for (const m of ms) counts.set(m.from, (counts.get(m.from) || 0) + 1);
  let from = ms[0].from, c = 0;
  for (const [f, k] of counts) if (k > c) { c = k; from = f; }
  view.setSelection(from, game.legalFrom(from));
}

let sel = -1;
function playOne() {
  if (game.winner) { setTimeout(newGame, 2500 / speed); return; }
  const m = pickMove(game.legalMoves());
  view.setSelection(m.from, game.legalFrom(m.from));
  setTimeout(() => {
    view.setSelection(-1, []);
    const r = game.move(m.from, m.to);
    view.animateMove(r, () => {
      view.sync(game.state());
      if (r.winner) view.celebrate(r.winner, r.reason);
      timer = setTimeout(playOne, (r.winner ? 4000 : 700) / speed);
    });
  }, 500 / speed);
}
let timer = null;
// for scripted screenshots: plays the best move found (captures first)
window.doMove = () => {
  const m = pickMove(game.legalMoves());
  const r = game.move(m.from, m.to);
  view.animateMove(r, () => { view.sync(game.state()); if (r.winner) view.celebrate(r.winner, r.reason); });
  return r;
};
window.playUntilCapture = (max = 200) => {
  // fast-forwards (no animation) until the next move would capture, then plays it animated
  for (let i = 0; i < max && !game.winner; i++) {
    const ms = game.legalMoves();
    const cap = ms.find((m) => { const g = game.clone(); return g.move(m.from, m.to).captures.length; });
    if (cap) { const r = game.move(cap.from, cap.to); view.sync(Object.assign({}, game.state(), { board: (() => { const g = game.clone(); g.undo(); return g.board; })() })); return animateR(r); }
    const m = ms[Math.floor(rnd() * ms.length)];
    game.move(m.from, m.to);
  }
  return null;
};
function animateR(r) { view.animateMove(r, () => { view.sync(game.state()); if (r.winner) view.celebrate(r.winner, r.reason); }); return r; }
window.game = () => game;

canvas.addEventListener('pointerdown', (e) => { view.pointerDown(e.clientX, e.clientY); });
canvas.addEventListener('pointermove', (e) => { if (!view.pointerMove(e.clientX, e.clientY)) view.setHover(view.pick(e.clientX, e.clientY)); });
canvas.addEventListener('pointerup', (e) => {
  if (view.pointerUp()) return;
  const i = view.pick(e.clientX, e.clientY);
  if (view.busy) return;
  if (sel >= 0 && game.legalFrom(sel).includes(i)) {
    const r = game.move(sel, i); sel = -1; view.setSelection(-1, []);
    view.animateMove(r, () => { view.sync(game.state()); if (r.winner) view.celebrate(r.winner, r.reason); });
  } else { sel = i; view.setSelection(i, game.legalFrom(i)); }
});
canvas.addEventListener('wheel', (e) => { e.preventDefault(); view.wheel(e.deltaY); }, { passive: false });
addEventListener('keydown', (e) => {
  if (e.key === 'c') info.dataset.cam = view.cycleCamera();
  if (e.key === 't') { themeId = THEME_IDS[(THEME_IDS.indexOf(themeId) + 1) % THEME_IDS.length]; view.setTheme(THEMES[themeId]); }
  if (e.key === 'v') { variant = VARIANT_IDS[(VARIANT_IDS.indexOf(variant) + 1) % VARIANT_IDS.length]; newGame(); }
  if (e.key === 'q') view.setQuality((view.quality + 2) % 3);
});
addEventListener('resize', layout);

layout();
newGame();
if (P.get('cam')) view.setCamera(P.get('cam'));
if (auto) timer = setTimeout(playOne, 1200 / speed);

// deterministic stepping for screenshots: window.step(seconds) advances in 1/30 s steps
window.step = (sec) => { for (let t = 0; t < sec; t += 1 / 30) view.update(1 / 30); view.render(); return view.stats(); };
window.paused = P.has('paused');
if (P.get('zoom')) { view.user.zoom = +P.get('zoom'); view.cam.zoom = view.user.zoom; }
if (P.get('focus')) { const [x, y, z] = P.get('focus').split(',').map(Number); view.devTarget = new view.camera.position.constructor(x, y, z); }
if (P.get('yaw')) view.user.yaw = +P.get('yaw');
if (P.get('pitch')) view.user.pitch = +P.get('pitch');
let last = performance.now(), fps = 60, frames = 0, acc = 0;
window.__frames = 0;
function frame(now) {
  const dt = (now - last) / 1000; last = now;
  if (!window.paused) { view.update(dt * speed); view.render(now / 1000); }
  window.__frames++;
  frames++; acc += dt;
  if (acc > 0.5) { fps = frames / acc; frames = 0; acc = 0; }
  const s = view.stats();
  info.textContent = `${variant} ${themeId} cam=${view.cameraName} q=${view.quality} fps=${fps.toFixed(0)} calls=${s.calls} tris=${(s.triangles / 1000).toFixed(0)}k pieces=${s.pieces} ${events.join(' ')}`;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
