// Board mode of the 2D board dev page: a real game played with random moves.
import { VARIANTS, Game } from '../js/engine.js';
import { Board2D } from '../js/board2d.js';

export async function run({ P, cv, ctx, info, W, H, dpr, theme, q, bg }) {
  const variant = P.get('variant') || 'copenhagen';
  const play = P.get('play') !== '0';
  const speed = +(P.get('speed') || 1.1);
  const seed = +(P.get('seed') || 7);
  const pre = +(P.get('pre') || 0);          // random moves played before showing
  let scene = null;
  if (P.get('scene')) {
    try { scene = (await import(`../js/art/scenes/${P.get('scene')}.js`)).default; } catch (e) { console.warn('scene', e); }
  }
  let rs = seed;
  const rnd = () => { rs = (rs * 16807) % 2147483647; return rs / 2147483647; };
  const pickMove = (g) => {
    const ms = g.legalMoves();
    // prefer captures sometimes, so the strike animations show up
    for (const m of ms) { const c = g.clone(); const r = c.move(m.from, m.to); if (r && r.captures.length && rnd() < 0.8) return m; }
    return ms[Math.floor(rnd() * ms.length)];
  };
  let game = new Game(variant);
  for (let i = 0; i < pre && !game.winner; i++) { const m = pickMove(game); game.move(m.from, m.to); }
  const view = new Board2D();
  window.__view = view; window.__game = game;
  const events = [];
  view.onEvent = (name) => events.push(name);
  view.setVariant(VARIANTS[variant]);
  view.setTheme(theme);
  view.setQuality(q);
  view.resize(W, H, dpr);
  const pad = Math.min(W, H) * 0.04;
  const rect = { x: pad, y: pad, w: W - 2 * pad, h: H - 2 * pad };
  view.layout(rect, { W, H });
  view.sync(game.state());
  if (P.has('sel')) {
    const ms = game.legalMoves();
    const from = ms[Math.floor(ms.length / 2)].from;
    view.setSelection(from, game.legalFrom(from));
  }
  if (P.has('hint')) { const ms = game.legalMoves(); view.setHint(ms[3].from, ms[3].to); }
  if (P.has('cursor')) view.setCursor(+(P.get('cursor') || 30));
  if (P.has('hover')) view.setHover(+(P.get('hover') || 31));
  if (P.has('celebrate')) view.celebrate(+(P.get('celebrate')), P.get('reason') || 'escape');

  let last = performance.now(), acc = 0, frames = 0, drawMs = 0, worst = 0, t0 = last, moves = 0;
  const cv2 = cv;
  cv2.addEventListener('pointerdown', (e) => {
    const r = cv2.getBoundingClientRect();
    const i = view.pick(e.clientX - r.left, e.clientY - r.top);
    view.setCursor(i);
  });
  function nextMove() {
    if (game.winner) {
      setTimeout(() => { game = new Game(variant); view.sync(game.state()); window.__game = game; setTimeout(nextMove, 1500); }, 3000);
      return;
    }
    const m = pickMove(game);
    const r = game.move(m.from, m.to);
    moves++;
    view.animateMove(r, () => {
      view.sync(game.state());
      if (r.winner) view.celebrate(r.winner, r.reason);
      setTimeout(nextMove, speed * 1000);
    });
  }
  // manual clock for deterministic screenshots: ?manual&demo=capture|escape|kingcap
  if (P.has('manual')) {
    let T = 0;
    const render = () => { ctx.setTransform(dpr, 0, 0, dpr, 0, 0); bg(); view.draw(ctx, T); };
    window.__advance = (sec, step = 1 / 60) => { for (let s = 0; s < sec; s += step) { view.update(step); T += step; } render(); return view.busy; };
    window.__advance(3);
    const demo = P.get('demo');
    const findMove = (pred) => {
      for (let k = 0; k < 4000; k++) {
        const ms = game.legalMoves();
        for (const m of ms) { const c = game.clone(); const r = c.move(m.from, m.to); if (r && pred(r)) return m; }
        const m = pickMove(game); game.move(m.from, m.to);
        if (game.winner) { game = new Game(variant); }
      }
      return null;
    };
    if (demo) {
      const pred = demo === 'escape' ? (r) => r.reason === 'escape' : demo === 'kingcap' ? (r) => r.reason === 'capture' : (r) => r.captures.length > 0;
      const m = findMove(pred);
      view.sync(game.state()); window.__advance(3);
      window.__go = () => { const r = game.move(m.from, m.to); view.animateMove(r, () => { view.sync(game.state()); if (r.winner) view.celebrate(r.winner, r.reason); window.__done = true; }); return r; };
    }
    return;
  }
  if (play) setTimeout(nextMove, 1200);
  function frame(now) {
    const dt = (now - last) / 1000; last = now;
    view.update(dt);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (scene) {
      if (!window.__sceneCache) { const c = document.createElement('canvas'); c.width = W * dpr; c.height = H * dpr; const x = c.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); scene.drawBack(x, W, H, { mood: P.get('mood') || 'day', seed: 1, quality: q }); window.__sceneCache = c; }
      ctx.drawImage(window.__sceneCache, 0, 0, W, H);
      scene.drawAnim && scene.drawAnim(ctx, W, H, now / 1000, { mood: P.get('mood') || 'day', seed: 1, quality: q });
    } else bg();
    const a = performance.now();
    view.draw(ctx, now / 1000);
    const d = performance.now() - a;
    if (now - t0 > 1500) { drawMs += d; frames++; worst = Math.max(worst, d); }
    acc += dt;
    if (acc > 0.5) {
      acc = 0;
      info.textContent = `${variant} ${theme.id} q${q} ${W}x${H}@${dpr} draw avg ${(drawMs / Math.max(1, frames)).toFixed(2)} ms worst ${worst.toFixed(1)} ms frames ${frames} moves ${moves} busy ${view.busy} ev ${events.length}`;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
