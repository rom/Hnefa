// Hnefa! – audio composer and SFX catalogue tests (node --test web/test/audio.test.mjs).
// Only the pure modules are exercised here (no Web Audio in Node); the synth
// and SFX modules are imported because they only touch Web Audio when called.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  compose, levelSong, trackSpec, defaultLevelStyle, STYLES, STYLE_IDS, TRACK_IDS, HORN_CALLS, MODES,
} from '../js/audio-theory.js';
import { INSTR, DRUMS, ACCENT_NAMES } from '../js/audio-synth.js';
import { SFX_NAMES } from '../js/audio-sfx.js';

const REQUIRED_SFX = `click select move-a move-d move-k step capture capture-king shield-hit axe sword horn horn-low
  win lose draw escape king-danger hint undo boss-attack boss-hit boss-roar wolf-howl raven thunder waves wind
  fire-crackle cheer page unlock levelup coin error confetti`.split(/\s+/);
const NOTE_PARTS = new Set(['lead', 'lead2', 'comp', 'pad', 'bass', 'stabs', 'ost', 'drone', 'choir', 'horn']);
const ALL_PARTS = new Set([...NOTE_PARTS, 'drums', 'tension', 'accent']);
const BARS = 72; // intro + two full A/A/B/A loops + a bit

/** Validate every event of `bars` bars of a song; returns a signature of the note content. */
function check(song, bars = BARS) {
  const sig = [];
  for (let i = 0; i < bars; i++) {
    const evs = song.bar(i);
    assert.ok(Array.isArray(evs), 'bar returns an array');
    for (const e of evs) {
      const where = `${song.label} ${song.style}${song.boss ? ' boss' : ''} bar ${i} part ${e.p}`;
      assert.ok(ALL_PARTS.has(e.p), `unknown part ${where}`);
      assert.ok(Number.isFinite(e.t) && e.t >= 0 && e.t < song.beats + 1e-9, `time in bar: ${where} t=${e.t}`);
      assert.ok(Number.isFinite(e.d) && e.d > 0, `positive duration: ${where} d=${e.d}`);
      assert.ok(Number.isFinite(e.v) && e.v > 0 && e.v <= 1.5, `velocity: ${where} v=${e.v}`);
      if (e.p === 'drums' || e.p === 'tension') {
        assert.ok(DRUMS[e.x], `drum exists: ${where} ${e.x}`);
      } else if (e.p === 'accent') {
        assert.ok(ACCENT_NAMES.includes(e.x), `accent exists: ${where} ${e.x}`);
      } else {
        const notes = e.ns || (e.n != null ? [e.n] : []);
        assert.ok(notes.length > 0, `note event has pitches: ${where}`);
        for (const n of notes) {
          assert.ok(Number.isInteger(n) && n >= 28 && n <= 100, `MIDI range: ${where} n=${n}`);
        }
        const inst = song.parts[e.p];
        if (inst) assert.ok(INSTR[inst], `instrument exists: ${inst} (${where})`);
        sig.push(e.p[0] + notes.join('.'));
      }
    }
  }
  return sig.join(' ');
}

test('STYLE_IDS are exactly the eight Norse styles', () => {
  assert.deepEqual(STYLE_IDS, ['longship', 'village', 'raid', 'camp', 'iceland', 'fjord', 'greathall', 'valhalla']);
  for (const id of STYLE_IDS) assert.ok(STYLES[id], id);
  assert.ok(STYLES.mega, 'megaboss composition');
});

test('styles only use the Norse modes', () => {
  const allowed = new Set(['aeolian', 'dorian', 'mixolydian', 'phrygian']);
  for (const id of [...STYLE_IDS, 'mega']) for (const [m] of STYLES[id].modes) assert.ok(allowed.has(m) && MODES[m], `${id}: ${m}`);
});

test('every style composes (normal and boss) for several seeds', () => {
  for (const style of [...STYLE_IDS, 'mega']) {
    for (const seed of [1, 2, 77, 1234, 99999]) {
      for (const boss of [false, true]) {
        const song = compose(style, seed, { boss });
        assert.ok(song.tempo >= 40 && song.tempo <= 200, `${style} tempo ${song.tempo}`);
        assert.ok([2, 3, 4].includes(song.beats));
        for (const p of Object.values(song.parts)) if (p) assert.ok(INSTR[p], `${style} instrument ${p}`);
        check(song);
      }
    }
  }
});

test('boss variants are phrygian/aeolian with war horns', () => {
  for (const style of STYLE_IDS) {
    const s = compose(style, 5, { boss: true });
    assert.ok(['phrygian', 'aeolian'].includes(s.mode), `${style} boss mode ${s.mode}`);
    assert.equal(s.parts.stabs, 'warhorn');
    assert.ok(s.horn && HORN_CALLS[s.horn.call]);
  }
});

test('all 40 campaign levels have their own song', () => {
  const sigs = new Map();
  for (let lv = 1; lv <= 40; lv++) {
    const boss = lv % 10 === 0;
    const style = defaultLevelStyle(lv);
    assert.ok(STYLE_IDS.includes(style));
    const song = levelSong(lv, style, boss);
    if (lv === 40) assert.ok(song.mega, 'level 40 is the megaboss');
    else assert.equal(song.boss, boss);
    const sig = song.signature + '|' + check(song, 40);
    assert.ok(!sigs.has(sig), `level ${lv} duplicates level ${sigs.get(sig)}`);
    sigs.set(sig, lv);
    // deterministic
    assert.equal(levelSong(lv, style, boss).signature, song.signature);
  }
  // same level with every scene style also differs, and null style falls back
  const per = new Set(STYLE_IDS.map((s) => levelSong(7, s, false).signature));
  assert.equal(per.size, STYLE_IDS.length);
  assert.ok(levelSong(3, null, false).style === defaultLevelStyle(3));
});

test('levels sharing a style still differ melodically', () => {
  for (const style of STYLE_IDS) {
    const a = check(levelSong(1, style, false), 20), b = check(levelSong(2, style, false), 20);
    assert.notEqual(a, b, style);
  }
});

test('every track composes', () => {
  assert.deepEqual(TRACK_IDS, ['title', 'menu', 'victory', 'defeat', 'ending', 'film-intro', 'film-boss', 'demo']);
  for (const id of TRACK_IDS) {
    const sp = trackSpec(id);
    assert.ok(sp, id);
    const song = compose(sp.style, sp.seed, sp.opts);
    check(song);
  }
});

test('SFX catalogue contains every required effect', () => {
  for (const n of REQUIRED_SFX) assert.ok(SFX_NAMES.includes(n), `missing sfx ${n}`);
  assert.equal(new Set(SFX_NAMES).size, SFX_NAMES.length);
  for (const old of ['place-x', 'place-o', 'train-whistle', 'line', 'heart-lost']) assert.ok(!SFX_NAMES.includes(old), `left-over ${old}`);
});
