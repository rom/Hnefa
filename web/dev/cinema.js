// Developer preview of the films (not shipped).
// URL: cinema.html?film=intro&t=5&freeze=1&lang=sv&name=Astrid&ui=0&rm=1
import { FILMS, playFilm, filmDuration } from '../js/cinema.js';

const P = new URLSearchParams(location.search);
const $ = (id) => document.getElementById(id);
const canvas = $('c'), ctx = canvas.getContext('2d');
let audio = null;
let lang = P.get('lang') || 'en';
let film = FILMS.includes(P.get('film')) ? P.get('film') : 'intro';
let ac = null, playing = false, curT = +(P.get('t') || 0);
window.__frames = 0; window.__errors = [];
window.addEventListener('error', (e) => window.__errors.push(String(e.message)));

function resize() {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(innerWidth * dpr); canvas.height = Math.round(innerHeight * dpr);
}
resize();
addEventListener('resize', () => { resize(); if (!playing) run(curT, true); });

const host = {
  canvas, ctx,
  size: () => ({ w: innerWidth, h: innerHeight, dpr: window.devicePixelRatio || 1 }),
  audio: null, lang: () => lang, signal: null, reducedMotion: P.get('rm') === '1', playerName: P.get('name') || '',
};

for (const f of FILMS) { const o = document.createElement('option'); o.value = o.textContent = f; $('film').appendChild(o); }
$('film').value = film;
$('lang').textContent = lang.toUpperCase();
$('name').value = host.playerName;
$('rm').checked = host.reducedMotion;
if (P.get('ui') === '0') $('ui').classList.add('hidden');

function setScrub() { $('scrub').max = filmDuration(film); }
setScrub();

function run(start, freeze) {
  if (ac) ac.abort();
  ac = new AbortController();
  host.signal = ac.signal;
  playing = !freeze;
  $('play').textContent = playing ? '❚❚' : '▶';
  const my = ac;
  playFilm(film, host, {
    start, freeze, music: !!host.audio,
    onFrame: (t) => { curT = t; window.__frames++; window.__t = t; $('scrub').value = t; $('time').textContent = t.toFixed(2) + ' / ' + filmDuration(film); },
  }).then((r) => { if (my === ac && r.completed) { playing = false; $('play').textContent = '▶'; } });
}

$('film').onchange = () => { film = $('film').value; setScrub(); curT = 0; run(0, !playing); };
$('play').onclick = () => { if (playing) run(curT, true); else run(curT >= filmDuration(film) - 0.05 ? 0 : curT, false); };
$('scrub').oninput = () => { curT = +$('scrub').value; run(curT, true); };
$('lang').onclick = () => { lang = lang === 'en' ? 'sv' : 'en'; $('lang').textContent = lang.toUpperCase(); if (!playing) run(curT, true); };
$('name').onchange = () => { host.playerName = $('name').value.trim(); if (!playing) run(curT, true); };
$('rm').onchange = () => { host.reducedMotion = $('rm').checked; if (!playing) run(curT, true); };
$('snd').onchange = async () => {
  if ($('snd').checked) {
    if (!audio) { try { audio = (await import('../js/audio.js')).audio; } catch (e) { console.warn('no audio', e); } }
    if (audio) { audio.unlock(); host.audio = audio; }
  } else { host.audio = null; if (audio) audio.stopMusic(0.3); }
};
addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' && e.target.type === 'text') return;
  if (e.key === ' ') { e.preventDefault(); $('play').click(); }
  if (e.key === 'ArrowRight') { curT = Math.min(filmDuration(film), curT + 1); run(curT, !playing); }
  if (e.key === 'ArrowLeft') { curT = Math.max(0, curT - 1); run(curT, !playing); }
});

run(curT, P.get('freeze') === '1' || P.get('play') !== '1');
