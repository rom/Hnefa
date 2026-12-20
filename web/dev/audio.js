// Hnefa! – developer page to audition every style, level, track and sound effect.
import { audio, STYLE_IDS, TRACK_IDS, SFX_NAMES, renderOffline } from '../js/audio.js';
import { defaultLevelStyle } from '../js/audio-theory.js';

const $ = (id) => document.getElementById(id);
const nowEl = $('now');

function btn(parent, label, fn, cls) {
  const b = document.createElement('button');
  b.textContent = label;
  if (cls) b.className = cls;
  b.addEventListener('click', () => { audio.unlock(); fn(); setTimeout(show, 300); });
  parent.appendChild(b);
  return b;
}

function show() {
  const s = audio.stats();
  nowEl.textContent = s.song ? `${s.song.label}: ${s.song.style}${s.song.boss ? ' (boss)' : ''}${s.song.mega ? ' (MEGA)' : ''} – ${s.song.key} ${s.song.mode}, ${s.song.tempo} bpm\n` +
    Object.entries(s.song.parts).filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join(', ') + `\nvoices ${s.voices} (total ${s.totalVoices})` : `no music – voices ${s.voices}`;
}
setInterval(show, 1000);

for (const st of [...STYLE_IDS]) btn($('styles'), st, () => audio.playStyle(st, +$('seed').value || 0));
btn($('styles'), 'mega (level 40)', () => audio.playLevel(40, 'valhalla', true), 'boss');
for (const id of TRACK_IDS) btn($('tracks'), id, () => audio.playTrack(id));
for (let lv = 1; lv <= 40; lv++) {
  const boss = lv % 10 === 0;
  btn($('levels'), `${lv} ${defaultLevelStyle(lv)}`, () => audio.playLevel(lv, defaultLevelStyle(lv), boss || $('boss').checked), boss ? 'boss' : '');
}
for (const n of SFX_NAMES) btn($('sfxs'), n, () => audio.sfx(n));

$('stop').addEventListener('click', () => audio.stopMusic(1));
const vols = () => audio.setVolumes({ master: +$('master').value, music: +$('music').value, sfx: +$('sfx').value });
for (const id of ['master', 'music', 'sfx']) $(id).addEventListener('input', vols);
$('intensity').addEventListener('input', () => audio.setIntensity(+$('intensity').value));
$('boss').addEventListener('change', () => {
  // replay the current style as a boss variant when toggled
  const s = audio.stats().song;
  if (s && STYLE_IDS.includes(s.style)) audio.playLevel(+(s.label.match(/\d+/) || [1])[0], s.style, $('boss').checked);
});

$('render').addEventListener('click', async () => {
  const out = $('report');
  out.textContent = 'rendering…\n';
  for (const style of STYLE_IDS) {
    const r = await renderOffline({ kind: 'style', style, seed: 3, seconds: 12 });
    out.textContent += `${style.padEnd(10)} rms ${r.rms.toFixed(3)} peak ${r.peak.toFixed(3)} minWin ${r.minWindowRms.toFixed(3)} silent ${r.silentWindows} voices ${r.voicesTotal}\n`;
  }
});

window.hnefaAudio = { audio, renderOffline };
