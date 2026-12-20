// Dev preview of the 2D board view and the piece figurines (not shipped).
// URL params:
//   mode=board|pieces|perf   variant=copenhagen  theme=oak  w=  h=  (canvas CSS size, default window)
//   q=2 quality, play=1 random moves (default on in board mode), speed=1.2 (s between moves)
//   size=  piece square size in pieces mode, t= time, pose=, anim=1
//   sel=1 show a selection, hint=1 show a hint, cursor=1, scene=<id> draw a scene behind
import { THEMES, THEME_IDS } from '../js/themes.js';
import { VARIANTS, Game } from '../js/engine.js';
import { drawPiece, paintPiece, POSES } from '../js/art/pieces.js';

const P = new URLSearchParams(location.search);
const mode = P.get('mode') || 'board';
const themeId = P.get('theme') || 'oak';
const theme = THEMES[themeId] || THEMES.oak;
const q = +(P.get('q') ?? 2);
const cv = document.getElementById('c');
const ctx = cv.getContext('2d');
const info = document.getElementById('info');
const W = +(P.get('w') || innerWidth), H = +(P.get('h') || innerHeight);
const dpr = devicePixelRatio || 1;
cv.style.width = W + 'px'; cv.style.height = H + 'px';
cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
window.__errors = [];
window.addEventListener('error', (e) => window.__errors.push(String(e.message)));

function bg() {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#3a4a5a'); g.addColorStop(1, '#141a22');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}

if (mode === 'pieces') {
  const size = +(P.get('size') || 160);
  const T = +(P.get('t') || 1.3);
  const poses = (P.get('pose') || 'idle,walk,attack,hit,fall,cheer,lifted,kneel').split(',');
  const themes = (P.get('themes') || themeId).split(',');
  const live = P.has('live');
  const anim = P.has('anim');
  const draw = (tt) => {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    bg();
    let y = size * 1.05;
    for (const th of themes) {
      for (const kind of [1, 2, 3]) {
        let x = size * 0.6;
        for (const pose of poses) {
          const pt = { attack: 0.5, hit: 0.5, fall: 0.45, kneel: 1, cheer: undefined }[pose];
          ctx.save(); ctx.translate(x, y);
          ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.strokeRect(-size / 2, -size / 2, size, size);
          drawPiece(ctx, kind, size, THEMES[th], { t: tt, pose, poseT: anim ? (tt % 1.6) / 1.6 : pt, walkPhase: tt * 8, quality: q, variant: +(P.get('v') || 0), live, facing: +(P.get('facing') || 1), lift: pose === 'lifted' ? 1 : 0 });
          ctx.restore();
          x += size * 1.05;
        }
        y += size * 1.3;
      }
    }
    info.textContent = `pieces ${themes} size ${size} q ${q}`;
  };
  if (anim) { const t0 = performance.now(); const loop = () => { draw(T + (performance.now() - t0) / 1000); requestAnimationFrame(loop); }; loop(); }
  else draw(T);
} else {
  import('./board2d-run.js').then((m) => m.run({ P, cv, ctx, info, W, H, dpr, theme, themeId, q, bg }));
}
