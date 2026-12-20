// Hnefa! – pure music theory + seeded generative composer.
// No Web Audio and no DOM in this file, so it can be unit tested with `node --test`.
//
// compose(style, seed, opts) returns a "song": static facts (key, mode, tempo,
// instruments, mix) plus song.bar(i) which deterministically returns the
// note/drum events for bar i (infinite, with A/A/B/A form, variations on
// every repeat and drum fills every 8 bars).
//
// Event format (times and durations in beats, relative to the bar start):
//   { p: part, t, d, v, n?: midi, ns?: midi[], x?: drumName }
// Parts: lead lead2 comp pad bass drums tension accent stabs ost drone choir horn
// (accent events carry x = ambience name: waves, wind, fire, seagull, raven, wolf ...)

/* ------------------------------------------------------------------ rng */

export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash(...parts) {
  let h = 2166136261 >>> 0;
  const s = parts.join('|');
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
  return h >>> 0;
}

export function makeRng(seed) {
  const f = mulberry32(seed >>> 0);
  const r = () => f();
  r.int = (a, b) => a + Math.floor(f() * (b - a + 1));
  r.range = (a, b) => a + f() * (b - a);
  r.chance = (p) => f() < p;
  r.pick = (arr) => arr[Math.floor(f() * arr.length)];
  r.wpick = (pairs) => { // [[value, weight], ...]
    let tot = 0; for (const p of pairs) tot += p[1];
    let x = f() * tot;
    for (const p of pairs) { x -= p[1]; if (x <= 0) return p[0]; }
    return pairs[pairs.length - 1][0];
  };
  return r;
}

/* --------------------------------------------------------------- theory */

export const MODES = {
  ionian:     [0, 2, 4, 5, 7, 9, 11],
  dorian:     [0, 2, 3, 5, 7, 9, 10],
  phrygian:   [0, 1, 3, 5, 7, 8, 10],
  lydian:     [0, 2, 4, 6, 7, 9, 11],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
  aeolian:    [0, 2, 3, 5, 7, 8, 10],
  harmonic:   [0, 2, 3, 5, 7, 8, 11],
};
const MINORISH = new Set(['aeolian', 'dorian', 'phrygian', 'harmonic']);
export const isMinor = (mode) => MINORISH.has(mode);
const mod = (a, n) => ((a % n) + n) % n;
export const mod7 = (d) => mod(d, 7);
export const midiToFreq = (m) => 440 * Math.pow(2, (m - 69) / 12);
export const NOTE_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];

/** Scale degree (0 = tonic, may be negative or > 6) -> midi note. */
export function degToMidi(tonic, mode, deg) {
  const sc = MODES[mode];
  const o = Math.floor(deg / 7);
  return tonic + o * 12 + sc[deg - o * 7];
}

/** Diatonic chord on a degree, built by stacking thirds. size 3 = triad, 4 = seventh, 5 = ninth. */
export function buildChord(tonic, mode, deg, size = 3, harmonicV = false) {
  const m = harmonicV && mod7(deg) === 4 && MINORISH.has(mode) ? 'harmonic' : mode;
  const tones = [];
  for (let i = 0; i < size; i++) tones.push(degToMidi(tonic, m, deg + 2 * i));
  return tones;
}

/** 'maj' | 'min' | 'dim' | 'aug' (+ 'M7' | '7' | 'o7' if 4 notes) – used by tests and debug display. */
export function chordQuality(tones) {
  const a = tones[1] - tones[0], b = tones[2] - tones[0];
  let q = a === 4 && b === 7 ? 'maj' : a === 3 && b === 7 ? 'min' : a === 3 && b === 6 ? 'dim' : a === 4 && b === 8 ? 'aug' : '?';
  if (tones.length > 3) {
    const s = tones[3] - tones[0];
    q += s === 11 ? 'M7' : s === 10 ? '7' : s === 9 ? 'o7' : '';
  }
  return q;
}

/**
 * Choose an inversion/octave of the pitch classes inside [lo, hi] that moves
 * as little as possible from the previous voicing (smooth voice leading).
 */
export function voiceChord(pcs, prev, lo, hi) {
  const n = pcs.length;
  let best = null, bestCost = Infinity;
  for (let rot = 0; rot < n; rot++) {
    const order = pcs.slice(rot).concat(pcs.slice(0, rot));
    let start = lo + mod(order[0] - lo, 12);
    for (let oct = 0; oct < 2; oct++, start += 12) {
      const v = [start];
      for (let i = 1; i < n; i++) {
        let x = v[i - 1] + mod(order[i] - v[i - 1], 12);
        if (x === v[i - 1]) x += 12;
        v.push(x);
      }
      if (v[n - 1] > hi) continue;
      let cost;
      if (prev && prev.length === n) {
        cost = 0; for (let i = 0; i < n; i++) cost += Math.abs(v[i] - prev[i]);
      } else if (prev && prev.length) {
        const pm = prev.reduce((s, x) => s + x, 0) / prev.length;
        cost = Math.abs(v.reduce((s, x) => s + x, 0) / n - pm) * n;
      } else {
        cost = Math.abs(v.reduce((s, x) => s + x, 0) / n - (lo + hi) / 2);
      }
      cost += (v[n - 1] - v[0]) * 0.05; // prefer close voicings slightly
      if (cost < bestCost) { bestCost = cost; best = v; }
    }
  }
  if (!best) { // range too small: stack from lo
    best = [lo + mod(pcs[0] - lo, 12)];
    for (let i = 1; i < n; i++) best.push(best[i - 1] + mod(pcs[i] - best[i - 1], 12) || 12);
  }
  return best;
}

export function swingTime(t, swing) {
  if (!swing) return t;
  const b = Math.floor(t), f = t - b, s = 0.5 + swing;
  return b + (f < 0.5 ? (f * s) / 0.5 : s + ((f - 0.5) * (1 - s)) / 0.5);
}

/* --------------------------------------------------------------- styles */

// Drum strings: one char per step, step = beats / length. '.' rest, 1-9 velocity, x = 9, o = 5.
//
// Norse instrumentation (see audio-synth.js): lyre, tagelharpa (bowed lyre),
// hardanger (fiddle with sympathetic strings), boneflute, lur / warhorn,
// male choir pads (choirooh / choiraah), chant ('heave'/'hu'/'hey' shouts),
// bowed and throat drones, frame drum, hand drum, war drum, stomp, clap,
// anvil, shield bangs; ambience accents: waves, wind, fire, seagull, raven, wolf.
//
// Style fields beyond the melodic ones:
//   drone:  instrument for the tonic+fifth drone part (null = none)
//   chant:  CHANT pattern name for the choir part ('heave' 'hu' 'hey' 'singalong')
//   horn:   { inst, every (bars), call (HORN_CALLS id), first (also on bar 0) }
//   amb:    ambience beds/accents [{ x, every (bars), p, d (bars), v }]
const GENERIC_TENSION = { rattle: '4343434343434343', framedrumhi: '..........5..5.6', framedrum: '..........6.....' };
const STEP_CONTOUR = [[0, 1.2], [1, 3], [-1, 3], [2, 2], [-2, 2], [3, 0.8], [-3, 0.8], [4, 0.35], [-4, 0.3]];

export const STYLES = {
  // aboard a longship: steady rowing stroke, deep frame drum, 'heave' chant, horn calls, waves
  longship: {
    modes: [['aeolian', 3], ['dorian', 2]], tempo: [74, 86], beats: 4, grid: 2, swing: [0, 0],
    chord: 3, harmRate: 1,
    progA: [[0, 6, 0, 6], [0, 0, 6, 4], [0, 5, 6, 0], [0, 6, 5, 6]],
    progB: [[5, 6, 0, 0], [3, 3, 6, 6], [5, 3, 6, 4]],
    lead: ['tagelharpa', 'boneflute'], lead2: ['boneflute', 'lyrelead', 'tagelharpa'], comp: ['lyre'], pad: ['choirooh'],
    compPat: ['rowpluck'], bass: ['bowbass'], bassPat: 'row', leadDeg: [2, 12],
    rhythm: [[1, 2], [2, 4], [3, 2], [4, 2.5], [6, 0.8], [8, 0.5]], rest: 0.12,
    drums: [{ framedrum: 'x.......x.......', framedrumhi: '......3.......3.', oar: '..5.......5.....' },
            { framedrum: 'x.......x.......', framedrumhi: '....3.......3..4', oar: '..5.......5.....', rattle: '.....3.......3..' }],
    fill: { framedrum: 'x.......x...x.x.', framedrumhi: '........5.5.5.66' }, crash: null,
    tension: { framedrumhi: '4343434343434343', framedrum: '..........7.....', wardrumlo: '............x...' },
    drone: 'throat', chant: 'heave', horn: { inst: 'lur', every: 16, call: 'long', first: true },
    amb: [{ x: 'waves', every: 2, p: 1, d: 2.6, v: 0.55 }, { x: 'seagull', every: 1, p: 0.1, d: 1, v: 0.45 }, { x: 'creak', every: 2, p: 0.35, d: 0.5, v: 0.5 }],
    mix: { lead: 0.44, lead2: 0.36, comp: 0.32, pad: 0.34, bass: 0.4, drums: 0.5, drone: 0.12, choir: 0.45, horn: 0.5, accent: 0.4 }, rev: 0.36,
  },
  // a lively village: folk dance in 6/8, lyre strums, bone flute, hand drum and claps
  village: {
    modes: [['dorian', 3], ['mixolydian', 3], ['aeolian', 1]], tempo: [104, 120], beats: 2, grid: 3, swing: [0, 0],
    chord: 3, harmRate: 1,
    progA: [[0, 6, 0, 4], [0, 3, 0, 6], [0, 6, 3, 0], [0, 0, 6, 6], [0, 3, 6, 0]],
    progB: [[3, 0, 3, 6], [6, 3, 0, 4], [3, 6, 0, 0], [5, 3, 6, 4]],
    lead: ['boneflute', 'lyrelead'], lead2: ['tagelharpa', 'boneflute', 'lyrelead'], comp: ['lyre'], pad: [null],
    compPat: ['jigstrum'], bass: ['lowlyre'], bassPat: 'jig', leadDeg: [5, 15],
    rhythm: [[1, 5], [2, 2.5], [3, 1.2], [6, 0.3]], rest: 0.05,
    drums: [{ handdrum: '7.4.5.7.4.5.', handdrumlo: '7.....7.....', clap: '......6.....' },
            { handdrum: '7.3.4.6.3.4.', clap: '...5.....5..', rattle: '..3...' + '..3...' }],
    fill: { handdrum: '......556677', clap: '.........6.6' }, crash: null,
    tension: { handdrum: '434434434434', clap: '..5..5..5..5', handdrumlo: '......6.....' },
    drone: null, chant: null, horn: null,
    amb: [{ x: 'bird', every: 1, p: 0.25, d: 0.6, v: 0.5 }, { x: 'anvil', every: 4, p: 0.5, d: 0.5, v: 0.35 }],
    mix: { lead: 0.48, lead2: 0.4, comp: 0.3, bass: 0.26, drums: 0.48, accent: 0.4 }, rev: 0.26,
  },
  // a raid party lands: war drums, stamping, horns, driving tempo, 'hu!' shouts
  raid: {
    modes: [['aeolian', 3], ['dorian', 2], ['phrygian', 1]], tempo: [128, 144], beats: 4, grid: 2, swing: [0, 0],
    chord: 3, harmRate: 1,
    progA: [[0, 6, 5, 6], [0, 0, 5, 6], [0, 6, 0, 4], [0, 5, 3, 4]],
    progB: [[5, 6, 0, 0], [3, 3, 5, 6], [5, 5, 6, 6]],
    lead: ['tagelharpa', 'hardanger'], lead2: ['warhorn', 'boneflute'], comp: ['bowstacc'], pad: ['choiraah'],
    compPat: ['drive'], bass: ['bowbass'], bassPat: 'gallop', leadDeg: [2, 12],
    rhythm: [[1, 4], [2, 3], [3, 1.5], [4, 1.2], [6, 0.4]], rest: 0.08,
    drums: [{ wardrum: 'x.....x.x...x...', stomp: '....x.......x...', framedrumhi: '..4...4...4..44.', clap: '....6.......6...' },
            { wardrum: 'x..x..x.x..x..x.', stomp: '....x.......x...', framedrumhi: '4.4.4.4.4.4.4.4.' }],
    fill: { wardrum: '........x.x.xxxx', framedrumhi: '........5.6.7.8.', stomp: '............x...' }, crash: 'shieldbang',
    tension: { framedrumhi: '5454545454545454', wardrumlo: 'x.......x.......', stomp: '..........x.....' },
    drone: 'bowdrone', chant: 'hu', horn: { inst: 'warhorn', every: 8, call: 'double', first: true },
    amb: [{ x: 'waves', every: 4, p: 0.6, d: 3, v: 0.35 }, { x: 'raven', every: 4, p: 0.25, d: 1, v: 0.35 }],
    mix: { lead: 0.5, lead2: 0.4, comp: 0.45, pad: 0.3, bass: 0.38, drums: 0.24, drone: 0.12, choir: 0.7, horn: 0.7, accent: 0.4 }, level: 0.92, rev: 0.28,
  },
  // the tent camp at night: slow campfire lyre, bowed tagelharpa, crackling fire
  camp: {
    modes: [['dorian', 3], ['aeolian', 2], ['mixolydian', 1]], tempo: [62, 74], beats: 4, grid: 2, swing: [0.04, 0.08],
    chord: 3, harmRate: 1,
    progA: [[0, 6, 3, 0], [0, 3, 0, 6], [0, 5, 6, 0], [0, 2, 3, 0]],
    progB: [[3, 3, 0, 0], [5, 6, 0, 4], [3, 6, 2, 4]],
    lead: ['tagelharpa'], lead2: ['boneflute', 'lyrelead'], comp: ['lyre'], pad: ['bowdrone', null],
    compPat: ['lyrepick'], bass: ['lowlyre'], bassPat: 'long', leadDeg: [3, 12],
    rhythm: [[1, 2], [2, 4], [3, 2], [4, 2], [6, 1], [8, 0.6]], rest: 0.16,
    drums: [{ handdrumlo: '6.......3.......', handdrum: '..........3.....' },
            { handdrumlo: '6.......4.......', rattle: '....2.......2...' }],
    fill: { handdrum: '........3.4.4.5.' }, crash: null,
    tension: { handdrum: '3333333333333333', handdrumlo: '..........5.....', framedrum: '............5...' },
    drone: 'bowdrone', chant: null, horn: null,
    amb: [{ x: 'fire', every: 1, p: 1, d: 1.1, v: 0.6 }, { x: 'wolf', every: 8, p: 0.35, d: 3, v: 0.3 }],
    mix: { lead: 0.5, lead2: 0.4, comp: 0.36, pad: 0.16, bass: 0.4, drums: 0.7, drone: 0.18, accent: 0.36 }, level: 1.2, rev: 0.34,
  },
  // Icelandic wilderness: sparse and airy, drones, bowed harmonics, wind, bone flute
  iceland: {
    modes: [['aeolian', 3], ['dorian', 2]], tempo: [54, 64], beats: 4, grid: 2, swing: [0, 0],
    chord: 3, harmRate: 2,
    progA: [[0, 6, 0, 5], [0, 5, 6, 0], [0, 3, 0, 6], [0, 6, 5, 6]],
    progB: [[5, 6, 0, 0], [3, 6, 5, 6], [3, 3, 6, 6]],
    lead: ['boneflute'], lead2: ['glass', 'tagelharpa'], comp: ['lyre'], pad: ['airpad'],
    compPat: ['sparse'], bass: ['throat'], bassPat: 'long', leadDeg: [5, 14],
    rhythm: [[2, 3], [3, 2], [4, 3], [6, 1.5], [8, 1.2]], rest: 0.22,
    drums: [{ framedrum: '6...............' }, { framedrum: '6.......' + '....3...' }],
    fill: { framedrum: '........4...5...' }, crash: null,
    tension: { framedrumhi: '..3...3...3...3.', framedrum: '7.......5.......', rattle: '3232323232323232' },
    drone: 'bowdrone', chant: null, horn: { inst: 'lur', every: 32, call: 'low', first: false },
    amb: [{ x: 'wind', every: 2, p: 1, d: 2.6, v: 0.6 }, { x: 'raven', every: 4, p: 0.3, d: 1, v: 0.3 }],
    mix: { lead: 0.62, lead2: 0.45, comp: 0.6, pad: 0.3, bass: 0.5, drums: 0.6, drone: 0.2, horn: 0.45, accent: 0.6 }, level: 1.3, rev: 0.55,
  },
  // by the fjord: melancholic Hardanger-fiddle melody in 3/4, harp, gentle lapping water
  fjord: {
    modes: [['aeolian', 3], ['dorian', 2]], tempo: [74, 88], beats: 3, grid: 2, swing: [0, 0.03],
    chord: 3, harmRate: 1,
    progA: [[0, 5, 6, 0], [0, 3, 6, 0], [0, 6, 5, 4], [0, 2, 3, 4], [0, 5, 3, 4]],
    progB: [[5, 6, 0, 0], [3, 6, 2, 5], [5, 3, 6, 4]],
    lead: ['hardanger'], lead2: ['boneflute', 'harp'], comp: ['harp'], pad: ['bowpad'],
    compPat: ['harp', 'waltzpluck'], bass: ['bowbass'], bassPat: 'long', leadDeg: [3, 13],
    rhythm: [[1, 3], [2, 4], [3, 2], [4, 1.5], [6, 0.6]], rest: 0.1,
    drums: [{ handdrumlo: '5...........', rattle: '....2...2...' }, { handdrumlo: '5.......3...' }],
    fill: { handdrum: '......3.4.5.' }, crash: null,
    tension: { handdrum: '434343434343', framedrum: '........6...', handdrumlo: '6...........' },
    drone: null, chant: null, horn: null,
    amb: [{ x: 'lap', every: 2, p: 1, d: 2.5, v: 0.5 }, { x: 'seagull', every: 2, p: 0.15, d: 1, v: 0.3 }],
    mix: { lead: 0.55, lead2: 0.4, comp: 0.36, pad: 0.3, bass: 0.32, drums: 0.6, accent: 0.6 }, level: 1.25, rev: 0.42, delay: 0.12,
  },
  // the great hall feast: mead-hall singalong, stomp-stomp-clap, lyre strums, choir 'hey!'
  greathall: {
    modes: [['mixolydian', 3], ['dorian', 3], ['aeolian', 1]], tempo: [108, 122], beats: 4, grid: 2, swing: [0.06, 0.1],
    chord: 3, harmRate: 1,
    progA: [[0, 6, 0, 4], [0, 3, 6, 0], [0, 6, 3, 4], [0, 0, 6, 6]],
    progB: [[3, 6, 0, 0], [3, 3, 6, 4], [6, 3, 0, 4]],
    lead: ['tagelharpa', 'boneflute'], lead2: ['choirlead'], comp: ['lyre'], pad: [null],
    compPat: ['hallstrum'], bass: ['bowbass'], bassPat: 'rootfifth', leadDeg: [3, 12],
    rhythm: [[1, 4], [2, 3], [3, 1.5], [4, 1], [6, 0.4]], rest: 0.08,
    drums: [{ stomp: 'x.x.....x.x.....', clap: '....x.......x...', framedrum: 'x.......x.......' },
            { stomp: 'x.x.....x.x.....', clap: '....x.......x.x.', handdrum: '..3...3...3...3.' }],
    fill: { stomp: 'x.x.x.x.x.x.....', clap: '............x.x.' }, crash: 'shieldbang',
    tension: { clap: '..4...4...4...4.', stomp: '........x.......', handdrum: '3434343434343434' },
    drone: null, chant: 'singalong', horn: null,
    amb: [{ x: 'fire', every: 1, p: 1, d: 1.05, v: 0.35 }, { x: 'mugs', every: 4, p: 0.5, d: 0.5, v: 0.4 }],
    mix: { lead: 0.52, lead2: 0.42, comp: 0.36, bass: 0.36, drums: 0.46, choir: 0.45, accent: 0.5 }, rev: 0.32,
  },
  // Valhalla: majestic choir pads, horn melody, big slow drums
  valhalla: {
    modes: [['dorian', 3], ['mixolydian', 2], ['aeolian', 2]], tempo: [70, 82], beats: 4, grid: 2, swing: [0, 0],
    chord: 3, harmRate: 2,
    progA: [[0, 6, 3, 0], [0, 5, 6, 0], [0, 3, 6, 4], [0, 6, 5, 6]],
    progB: [[5, 6, 0, 0], [3, 6, 5, 6], [3, 4, 6, 6]],
    lead: ['horn'], lead2: ['choirlead', 'tagelharpa'], comp: ['choiraah'], pad: ['airpad'],
    compPat: ['sustain'], bass: ['lurbass'], bassPat: 'rootfifth', leadDeg: [0, 10],
    rhythm: [[2, 3], [3, 2], [4, 3], [6, 1], [8, 1]], rest: 0.06,
    drums: [{ wardrum: 'x.......x.......', framedrum: '....5.......5...', wardrumlo: 'x...............' },
            { wardrum: 'x.......x...x...', framedrum: '....5.......5..5' }],
    fill: { wardrum: '........x...x.x.', framedrumhi: '........5566778.' }, crash: 'shieldbang',
    tension: { framedrumhi: '3333333333333333', wardrum: '..x.......x.....', wardrumlo: '............x.x.' },
    drone: null, chant: null, horn: { inst: 'lur', every: 16, call: 'long', first: true },
    amb: [{ x: 'wind', every: 4, p: 0.6, d: 3, v: 0.3 }],
    mix: { lead: 0.55, lead2: 0.4, comp: 0.45, pad: 0.3, bass: 0.34, drums: 0.38, horn: 0.45, accent: 0.5 }, rev: 0.5,
  },
  // megaboss (level 40, Fenrir) and epic film music: phrygian, choir, horns, war drums
  mega: {
    modes: [['phrygian', 3], ['aeolian', 2]], tempo: [84, 96], beats: 4, grid: 2, swing: [0, 0],
    chord: 3, harmRate: 1,
    progA: [[0, 1, 0, 6], [0, 5, 1, 0], [0, 6, 5, 1], [0, 3, 1, 0]],
    progB: [[5, 6, 0, 0], [3, 1, 0, 6], [5, 3, 1, 1], [3, 5, 6, 1]],
    lead: ['horn'], lead2: ['choirlead', 'hardanger'], comp: ['choiraah'], pad: ['darkpad'],
    compPat: ['sustain'], bass: ['lurbass'], bassPat: 'boss', leadDeg: [2, 12],
    rhythm: [[2, 3], [3, 2], [4, 3], [6, 1], [8, 1]], rest: 0.06,
    drums: [{ wardrum: 'x.....x.x...x...', wardrumlo: 'x.......x.......', stomp: '....x.......x...', framedrum: '.............6.6' }],
    fill: { framedrumhi: '........45566778', wardrum: '........x...x.x.' }, crash: 'shieldbang',
    tension: { framedrumhi: '3333333333333333', wardrum: '..x.......x.....', wardrumlo: '............xxxx' },
    drone: 'throat', chant: 'hu', horn: { inst: 'warhorn', every: 8, call: 'double', first: true },
    amb: [{ x: 'rumble', every: 8, p: 0.6, d: 3, v: 0.5 }, { x: 'wolf', every: 16, p: 0.6, d: 3, v: 0.35 }],
    mix: { lead: 0.48, lead2: 0.38, comp: 0.4, pad: 0.3, bass: 0.34, drums: 0.3, stabs: 0.4, ost: 0.2, drone: 0.12, choir: 0.6, horn: 0.5, accent: 0.4 }, rev: 0.45, epic: true,
  },
};
export const STYLE_IDS = ['longship', 'village', 'raid', 'camp', 'iceland', 'fjord', 'greathall', 'valhalla'];

// Boss variant of any style: phrygian/aeolian, bII colour, heavier drums and war horns.
const BOSS = {
  modes: [['phrygian', 3], ['aeolian', 2]],
  progA: [[0, 1, 0, 6], [0, 0, 1, 0], [0, 5, 1, 0], [0, 6, 1, 4], [0, 3, 1, 0]],
  progB: [[5, 5, 1, 1], [3, 3, 1, 4], [5, 6, 1, 0], [3, 1, 6, 1]],
  drumsAdd: {
    4: { wardrum: 'x.....x.x...x...', wardrumlo: 'x.......x.......' },
    3: { wardrum: 'x.....x.....', wardrumlo: 'x...........' },
    2: { wardrum: 'x.....x.....', wardrumlo: 'x...........' },
  },
  horn: { inst: 'warhorn', every: 8, call: 'double', first: true },
  amb: [{ x: 'rumble', every: 8, p: 0.5, d: 3, v: 0.45 }, { x: 'raven', every: 4, p: 0.3, d: 1, v: 0.35 }],
};

const DEFAULT_MIX = { lead: 0.4, lead2: 0.32, comp: 0.3, pad: 0.16, bass: 0.48, drums: 0.48, tension: 0.42, accent: 0.32, stabs: 0.26, ost: 0.18, drone: 0.12, choir: 0.34, horn: 0.3 };

// Horn calls in [t (beats of a 4/4 bar), degree, duration]; scaled to the bar length.
export const HORN_CALLS = {
  long: [[0, 0, 1.4], [1.5, 4, 0.45], [2, 7, 1.9]],
  double: [[0, 0, 0.7], [0.75, 0, 0.7], [1.5, 4, 2.3]],
  low: [[0, 0, 3.8]],
  rise: [[0, -3, 0.9], [1, 0, 0.9], [2, 4, 1.9]],
};

/* ----------------------------------------------------------- helpers */

function patternEvents(map, beats, part, velScale = 1, keep) {
  const out = [];
  if (!map) return out;
  for (const name in map) {
    if (keep && !keep(name)) continue;
    const str = map[name], L = str.length, step = beats / L;
    for (let i = 0; i < L; i++) {
      const c = str[i];
      if (c === '.' || c === ' ') continue;
      const v = c === 'x' ? 1 : c === 'o' ? 0.55 : (+c) / 9;
      out.push({ p: part, x: name, t: i * step, d: step, v: v * velScale });
    }
  }
  return out;
}

function nearestChordDeg(pos, cdeg, sev = false) {
  let best = pos, bd = 99;
  for (let d = pos - 4; d <= pos + 4; d++) {
    const k = mod7(d - cdeg);
    if (k === 0 || k === 2 || k === 4 || (sev && k === 6)) {
      const dist = Math.abs(d - pos) + (d < pos ? 0.01 : 0);
      if (dist < bd) { bd = dist; best = d; }
    }
  }
  return best;
}

function makeRhythm(r, units, palette, restP, grid) {
  const notes = [];
  let s = 0;
  while (s < units) {
    const rem = units - s;
    const opts = palette.filter((p) => p[0] <= rem);
    let d = opts.length ? r.wpick(opts) : rem;
    // keep notes from crossing beats awkwardly when long: snap long notes to the grid
    if (d >= grid && s % grid !== 0 && rem > grid) d = grid - (s % grid);
    notes.push({ s, d, rest: false });
    s += d;
  }
  if (notes.length > 1 && r.chance(0.3)) notes[0].rest = true; // pickup feel
  for (let i = 1; i < notes.length; i++) if (r.chance(restP)) notes[i].rest = true;
  if (notes.filter((n) => !n.rest).length < 2) for (const n of notes) n.rest = false;
  return notes;
}

function makeMotif(r, S, units) {
  const rhythm = makeRhythm(r, units, S.rhythm, S.rest, S.grid);
  const contour = rhythm.map(() => r.wpick(STEP_CONTOUR));
  // give the motif a clear direction most of the time
  if (r.chance(0.6)) { const dir = r.chance(0.5) ? 1 : -1; for (let i = 1; i < contour.length; i += 2) contour[i] = Math.abs(contour[i]) * dir || dir; }
  return { rhythm, contour };
}

function variantOf(r, m) {
  return { rhythm: m.rhythm, contour: m.contour.map((c, i) => (i > 0 && r.chance(0.3) ? c + (r.chance(0.5) ? 1 : -1) : c)) };
}

function cadenceRhythm(m, units, grid, beats) {
  const half = (beats % 2 === 0 ? beats / 2 : 1) * grid;
  const out = m.rhythm.filter((n) => n.s < half).map((n) => ({ ...n, d: Math.min(n.d, half - n.s) }));
  out.push({ s: half, d: units - half, rest: false, final: true });
  return out;
}

function chordAt(barChords, t) {
  let c = barChords[0];
  for (const ch of barChords) if (ch.start <= t + 1e-6) c = ch;
  return c;
}

/* ----------------------------------------------------------- composer */

function buildHarmony(prog, S, r) {
  const B = S.beats;
  const toBar = (e) => {
    const list = Array.isArray(e) ? e : [e];
    const len = B / list.length;
    return list.map((deg, i) => ({ deg, start: i * len, len }));
  };
  const bars = [];
  if (S.harmRate === 2) {
    for (let i = 0; i < 8; i++) bars.push(toBar(prog[i >> 1]));
  } else {
    for (let i = 0; i < 8; i++) bars.push(toBar(prog[i % 4]));
    const last = prog[3];
    if (!Array.isArray(last)) {
      const h = B % 2 === 0 ? B / 2 : 2;
      if (last === 4) bars[7] = [{ deg: 4, start: 0, len: h }, { deg: 0, start: h, len: B - h }];
      else if (last !== 0 && r.chance(0.7)) bars[7] = [{ deg: last, start: 0, len: h }, { deg: 4, start: h, len: B - h }];
    }
  }
  return bars;
}

function voiceSection(bars, song, S) {
  let prev = null;
  const { tonic, mode } = song;
  for (const bar of bars) {
    for (const ch of bar) {
      const tones = buildChord(tonic, mode, ch.deg, S.chord, S.harmonicV);
      ch.pcs = tones.map((n) => mod(n, 12));
      ch.voicing = voiceChord(ch.pcs, prev, 53, 74);
      prev = ch.voicing;
      ch.bass = 36 + mod(ch.pcs[0] - 36, 12); // E2..
      if (ch.bass > 45) ch.bass -= 12;
      ch.fifth = ch.bass + mod(ch.pcs[2] - ch.pcs[0], 12);
      ch.third = ch.bass + mod(ch.pcs[1] - ch.pcs[0], 12);
    }
  }
}

function genPhrase(r, S, song, bars, motifs, startPos, cadence, shift) {
  const { grid, beats } = S;
  const units = grid * beats;
  const [lo0, hi0] = S.leadDeg;
  const lo = lo0 + shift, hi = hi0 + shift;
  const avoid = S.pent ? (isMinor(song.mode) ? [1, 5] : [3, 6]) : null;
  const out = [];
  let pos = startPos;
  for (let k = 0; k < bars.length; k++) {
    const barChords = bars[k];
    let m = k === 2 ? motifs.b : k === 1 ? motifs.a2 : motifs.a;
    let rhythm = k === 3 ? cadenceRhythm(motifs.a, units, grid, beats) : m.rhythm;
    const contour = m.contour;
    const ev = [];
    pos = nearestChordDeg(pos, barChords[0].deg);
    for (let j = 0; j < rhythm.length; j++) {
      const nt = rhythm[j];
      if (j > 0) pos += contour[j % contour.length];
      const tb = nt.s / grid;
      const ch = chordAt(barChords, tb);
      const onBeat = nt.s % grid === 0;
      const strong = onBeat && (tb === 0 || (beats === 4 && tb === 2));
      if (pos > hi) pos = hi - (pos - hi) - 1;
      if (pos < lo) pos = lo + (lo - pos) + 1;
      if (nt.final) {
        const target = cadence === 'full' ? [0, 2] : [4, 1];
        let best = pos, bd = 99;
        for (let d = pos - 4; d <= pos + 4; d++) {
          const md = mod7(d);
          if (target.includes(md) && mod7(d - ch.deg) % 2 === 0) { const dist = Math.abs(d - pos); if (dist < bd) { bd = dist; best = d; } }
        }
        if (bd === 99) best = nearestChordDeg(pos, ch.deg);
        pos = best;
      } else if (strong || nt.d >= grid * 1.5) {
        pos = nearestChordDeg(pos, ch.deg, S.chord >= 4);
      } else if (avoid && avoid.includes(mod7(pos))) {
        pos += contour[j % contour.length] >= 0 ? 1 : -1;
      }
      if (pos > hi + 2) pos -= 7;
      if (pos < lo - 2) pos += 7;
      if (nt.rest) continue;
      const v = (tb === 0 ? 1 : onBeat ? 0.85 : 0.72) * (0.9 + r() * 0.1);
      ev.push({ t: tb, d: (nt.d / grid) * (nt.final ? 0.95 : 0.9), deg: pos, v });
    }
    out.push(ev);
  }
  return { bars: out, end: pos };
}

function genSection(r, S, song, prog, shift) {
  const bars = buildHarmony(prog, S, r);
  voiceSection(bars, song, S);
  const units = S.grid * S.beats;
  const a = makeMotif(r, S, units);
  const motifs = { a, a2: variantOf(r, a), b: makeMotif(r, S, units) };
  const start = S.leadDeg[0] + 4 + shift + r.int(0, 2);
  const p1 = genPhrase(r, S, song, bars.slice(0, 4), motifs, start, 'half', shift);
  // consequent phrase reuses the motif (antecedent/consequent), new third bar
  const motifs2 = { a, a2: r.chance(0.5) ? motifs.a2 : variantOf(r, a), b: r.chance(0.6) ? variantOf(r, motifs.b) : makeMotif(r, S, units) };
  const p2 = genPhrase(r, S, song, bars.slice(4, 8), motifs2, start, 'full', shift);
  return { bars, melody: p1.bars.concat(p2.bars) };
}

/* ---------------------------------------------- accompaniment generators */

const COMP = {
  // lyre arpeggio for the campfire: low root, then chord tones rising and falling
  lyrepick(c, ch, bar) {
    const ev = [];
    const steps = c.beats * 2;
    const order = [0, 1, 2, 3, 2, 1, 3, 2];
    for (let i = 0; i < steps; i++) {
      const t = i / 2, k = chordAt(ch, t);
      const tones = [k.bass + 12].concat(k.voicing, [k.voicing[0] + 12]);
      const n = tones[order[(i + (bar % 2) * 2) % order.length] % tones.length];
      ev.push({ t, d: 1.6, n, v: i % 4 === 0 ? 0.75 : 0.5 });
    }
    return ev;
  },
  // rowing: chord plucked with each oar stroke, a lone high note on the recovery
  rowpluck(c, ch, bar, r) {
    const ev = [];
    for (let t = 0; t < c.beats; t += 2) {
      const k = chordAt(ch, t);
      ev.push({ t, d: 1.9, ns: [k.bass + 12].concat(k.voicing), v: 0.75, strum: 1 });
      if (r.chance(0.7)) ev.push({ t: t + 1.5, d: 0.5, n: k.voicing[r.int(1, k.voicing.length - 1)] + 12, v: 0.45 });
    }
    return ev;
  },
  // 6/8 jig strum: DOWN d u DOWN d u
  jigstrum(c, ch) {
    const ev = [];
    const pat = [[0, 0.9], [1 / 3, 0.35], [2 / 3, 0.5], [1, 0.8], [4 / 3, 0.35], [5 / 3, 0.5]];
    for (const [t, v] of pat) { if (t >= c.beats) continue; const k = chordAt(ch, t); ev.push({ t, d: 0.5, ns: k.voicing, v, strum: v > 0.6 ? 1 : -1 }); }
    return ev;
  },
  // feast strum in 4/4: ONE . . and THREE and (four) and
  hallstrum(c, ch, bar) {
    const pat = bar % 2 === 0 ? [[0, 0.9, 1.2], [1.5, 0.5, 0.4], [2, 0.8, 1.2], [3.5, 0.5, 0.4]] : [[0, 0.9, 1.2], [1.5, 0.5, 0.4], [2, 0.8, 0.9], [3, 0.6, 0.4], [3.5, 0.5, 0.4]];
    return pat.filter(([t]) => t < c.beats).map(([t, v, d]) => ({ t, d, ns: chordAt(ch, t).voicing, v, strum: v > 0.6 ? 1 : -1 }));
  },
  // driving bowed ostinato in 3+3+2 accents
  drive(c, ch) {
    const ev = [];
    for (let i = 0; i < c.beats * 2; i++) {
      const t = i / 2, k = chordAt(ch, t);
      const acc = i % 8 === 0 || i % 8 === 3 || i % 8 === 6;
      ev.push({ t, d: 0.4, ns: [k.bass + 12, k.bass + 19], v: acc ? 0.85 : 0.45 });
    }
    return ev;
  },
  // sparse high lyre notes, like drops of meltwater
  sparse(c, ch, bar, r) {
    const ev = [];
    const k = ch[0];
    const top = k.voicing.map((n) => n + 12);
    ev.push({ t: r.int(0, c.beats - 1), d: 3, n: r.pick(top), v: 0.55 });
    if (r.chance(0.5)) ev.push({ t: c.beats - 1 + 0.5 * r.int(0, 1), d: 3, n: r.pick(top) + (r.chance(0.3) ? 12 : 0), v: 0.4 });
    return ev;
  },
  // harp arpeggio (any metre)
  harp(c, ch) {
    const ev = [];
    const n = c.beats * 2;
    for (let i = 0; i < n; i++) {
      const t = i / 2, k = chordAt(ch, t);
      const tones = k.voicing.concat(k.voicing.map((x) => x + 12));
      ev.push({ t, d: 1.5, n: tones[i % tones.length], v: 0.5 + (i === 0 ? 0.2 : 0) });
    }
    return ev;
  },
  // 3/4: bass pluck on one, chord on two and three
  waltzpluck(c, ch) {
    const k = ch[ch.length - 1];
    const ev = [{ t: 0, d: 1.5, n: ch[0].bass + 12, v: 0.7 }];
    for (let b = 1; b < c.beats; b++) ev.push({ t: b, d: 0.8, ns: k.voicing, v: 0.5, strum: 1 });
    return ev;
  },
  // held chords (choir / bowed pads)
  sustain(c, ch) {
    return ch.map((k) => ({ t: k.start, d: k.len * 0.98, ns: k.voicing, v: 0.7 }));
  },
};

const BASS = {
  // one sustained root per chord
  long(c, ch) {
    return ch.map((k) => ({ t: k.start, d: k.len * 0.97, n: k.bass, v: 0.85 }));
  },
  // oar stroke: long pull on 1 and 3
  row(c, ch) {
    const ev = [];
    for (let t = 0; t < c.beats; t += 2) { const k = chordAt(ch, t); ev.push({ t, d: 1.7, n: k.bass, v: t === 0 ? 0.95 : 0.75 }); }
    return ev;
  },
  rootfifth(c, ch) {
    const ev = [];
    for (const k of ch) {
      ev.push({ t: k.start, d: Math.min(k.len, 2) * 0.9, n: k.bass, v: 0.9 });
      if (k.len >= 4) ev.push({ t: k.start + 2, d: 1.8, n: k.fifth, v: 0.75 });
    }
    return ev;
  },
  jig(c, ch) {
    const ev = [];
    for (let b = 0; b < c.beats; b++) { const k = chordAt(ch, b); ev.push({ t: b, d: 0.6, n: b % 2 ? k.fifth : k.bass, v: 0.9 }); ev.push({ t: b + 2 / 3, d: 0.3, n: k.bass + 12, v: 0.45 }); }
    return ev;
  },
  // galloping raid bass: DA-da-da on every beat
  gallop(c, ch) {
    const ev = [];
    for (let b = 0; b < c.beats; b++) {
      const k = chordAt(ch, b);
      ev.push({ t: b, d: 0.45, n: k.bass, v: 0.95 }, { t: b + 0.5, d: 0.22, n: k.bass, v: 0.55 }, { t: b + 0.75, d: 0.22, n: k.bass, v: 0.6 });
    }
    return ev;
  },
  boss(c, ch) {
    const ev = [];
    for (let i = 0; i < c.beats * 2; i++) { const t = i / 2, k = chordAt(ch, t); ev.push({ t, d: 0.42, n: k.bass + (i % 4 === 3 ? 12 : 0), v: i % 2 ? 0.65 : 0.95 }); }
    return ev;
  },
};

// Choir chants. Low male voices: root and fifth around C3..C4.
const CHANT = {
  // 'heave' on the stroke, 'ho' on the pull
  heave(c, ch, b, secName) {
    const k = ch[0], ns = [k.bass + 12, k.bass + 19];
    const ev = [{ t: 0, d: 0.8, ns, v: 1 }];
    if (secName !== 'B' && c.beats >= 4) ev.push({ t: 2, d: 0.8, ns: [k.bass + 7, k.bass + 12], v: 0.7 });
    return ev;
  },
  // war shout 'hu!' every fourth bar
  hu(c, ch, b) {
    const k = ch[ch.length - 1], ns = [k.bass + 12, k.bass + 19, k.bass + 24];
    if (b % 4 !== 3) return [];
    const ev = [{ t: c.beats - 1, d: 0.35, ns, v: 1 }];
    if (b === 7) ev.unshift({ t: c.beats - 2, d: 0.35, ns, v: 0.85 });
    return ev;
  },
  // 'hey!' at the end of each section (the singalong itself is added in barEvents)
  singalong(c, ch, b) {
    if (b !== 7) return [];
    const k = ch[ch.length - 1];
    return [{ t: c.beats - 1, d: 0.4, ns: [k.bass + 12, k.bass + 19, k.bass + 24], v: 1 }];
  },
};

/* ----------------------------------------------------------- compose */

/**
 * @param {string} style  one of STYLE_IDS or 'mega'
 * @param {number} seed
 * @param {object} opts   { boss, mega, mode, tempo, key, lead, lead2, comp, pad, intro: 'fanfare'|'sad'|'swell',
 *                          calm, noDrums, noAmb, mixScale, label }
 */
export function compose(style, seed, opts = {}) {
  const mega = !!opts.mega || style === 'mega';
  const baseStyle = STYLES[style] ? style : 'camp';
  const base = STYLES[mega ? 'mega' : baseStyle];
  const S = { ...base };
  const boss = !!opts.boss && !mega;
  const r = makeRng(hash('song', style, seed, boss ? 'boss' : '', mega ? 'mega' : ''));
  if (boss) {
    S.modes = BOSS.modes;
    S.progA = BOSS.progA; S.progB = BOSS.progB;
    S.harmRate = 1;
    S.drums = S.drums.map((d) => ({ ...d, ...(BOSS.drumsAdd[S.beats] || BOSS.drumsAdd[4]) }));
    S.crash = 'shieldbang';
    S.horn = BOSS.horn;
    S.amb = (S.amb || []).concat(BOSS.amb);
    if (!S.chant) S.chant = 'hu';
    if (!S.drone) S.drone = 'throat';
  }
  const mode = opts.mode || r.wpick(S.modes);
  const keyPc = opts.key != null ? opts.key : r.int(0, 11);
  let tonic = 60 + keyPc; if (tonic > 66) tonic -= 12;
  let tempo = opts.tempo || Math.round(r.range(S.tempo[0], S.tempo[1]));
  if (boss) tempo = Math.round(Math.min(S.tempo[1] * 1.12, tempo * 1.08));
  if (opts.calm) tempo = Math.round(tempo * 0.88);
  const swing = S.grid === 2 ? r.range(S.swing[0], S.swing[1]) : 0;
  const song = {
    style, seed, boss, mega, mode, tonic, keyPc, tempo, swing, beats: S.beats, grid: S.grid,
    key: NOTE_NAMES[keyPc] + (isMinor(mode) ? 'm' : ''), label: opts.label || style,
  };
  song.parts = {
    lead: opts.lead || r.pick(S.lead),
    lead2: opts.lead2 || r.pick(S.lead2),
    comp: opts.comp || r.pick(S.comp),
    pad: opts.pad !== undefined ? opts.pad : r.pick(S.pad || [null]),
    bass: opts.bass || r.pick(S.bass),
    drone: S.drone || null,
    choir: S.chant ? 'chant' : null,
    horn: S.horn ? S.horn.inst : null,
  };
  if (song.parts.lead2 === song.parts.lead) song.parts.lead2 = S.lead2.find((x) => x !== song.parts.lead) || song.parts.lead2;
  if (boss || mega) { song.parts.stabs = 'warhorn'; song.parts.ost = 'bowstacc'; }
  if (boss && !song.parts.pad) song.parts.pad = 'darkpad';
  if (opts.intro === 'fanfare' && !song.parts.stabs) song.parts.stabs = 'warhorn';
  song.compPat = r.pick(S.compPat);
  song.bassPat = S.bassPat;
  song.drumSet = r.int(0, S.drums.length - 1);
  song.mix = { ...DEFAULT_MIX, ...(S.mix || {}) };
  if (boss) { song.mix.drums = 0.32; song.mix.stabs = 0.45; song.mix.ost = 0.3; song.mix.horn = 0.6; song.mix.choir = 0.6; song.mix.pad = Math.max(song.mix.pad || 0, 0.25); }
  if (opts.calm) { song.mix.drums *= 0.6; song.mix.lead *= 0.9; }
  const level = (S.level || 1) * (opts.mixScale || 1); // per-style loudness trim (calm styles are lifted a little)
  if (level !== 1) for (const k in song.mix) song.mix[k] *= level;
  song.reverb = S.rev || 0.25;
  song.delay = S.delay || 0;
  song.chant = S.chant || null;
  song.horn = S.horn || null;
  song.amb = opts.noAmb ? [] : (S.amb || []);
  song.noDrums = !!opts.noDrums;
  const progA = r.pick(S.progA);
  const progB = r.pick(S.progB);
  song.progression = { A: progA, B: progB };
  song.sections = {
    A: genSection(r, S, song, progA, 0),
    B: genSection(r, S, song, progB, 2),
  };
  song.intro = opts.intro || null;
  song.introBars = song.intro ? 2 : 0;
  song.form = ['A', 'A', 'B', 'A'];
  song.loopBars = 32;
  song.S = S;
  song.signature = [song.key, mode, tempo, progA.join(''), progB.join(''), song.parts.lead, song.parts.comp,
    song.sections.A.melody.map((b) => b.map((e) => e.deg).join('.')).join('/')].join(' ');
  song.bar = (i) => barEvents(song, i);
  song.barSeconds = (S.beats * 60) / tempo;
  return song;
}

function introEvents(song, i) {
  const { S, tonic, mode } = song;
  const ev = [];
  const B = S.beats;
  const droneRoot = tonic - 24 + (tonic < 60 ? 12 : 0);
  const I = buildChord(tonic, mode, 0, 3);
  if (song.intro === 'fanfare') { // horns and war drums
    if (i === 0) {
      const call = [I[0], I[2], I[0] + 12];
      call.forEach((n, k) => ev.push({ p: 'stabs', t: k * (B / 6), d: B / 6 * 0.9, n, v: 0.9 }));
      ev.push({ p: 'stabs', t: B / 2, d: B / 2, ns: [I[0], I[2], I[0] + 12], v: 1 });
      ev.push({ p: 'drums', x: 'wardrum', t: 0, d: 1, v: 0.9 }, { p: 'drums', x: 'shieldbang', t: B / 2, d: 1, v: 0.7 });
    } else {
      const VII = buildChord(tonic, mode, 6, 3), IV = buildChord(tonic, mode, 3, 3);
      ev.push({ p: 'stabs', t: 0, d: B / 4, ns: IV, v: 0.8 });
      ev.push({ p: 'stabs', t: B / 4, d: B / 4, ns: VII, v: 0.85 });
      ev.push({ p: 'stabs', t: B / 2, d: B / 2 * 0.95, ns: [I[0], I[1], I[2], I[0] + 12], v: 1 });
      ev.push({ p: 'drums', x: 'shieldbang', t: B / 2, d: 1, v: 0.8 }, { p: 'drums', x: 'wardrum', t: B / 2, d: 1, v: 1 });
      ev.push({ p: 'drums', x: 'wardrum', t: 0, d: 1, v: 0.7 }, { p: 'drums', x: 'wardrum', t: B / 4, d: 1, v: 0.8 });
    }
  } else if (song.intro === 'sad') {
    const line = i === 0 ? [7, 6, 4] : [3, 2, 1, 0];
    const step = B / line.length;
    line.forEach((d, k) => ev.push({ p: 'lead', t: k * step, d: step * (k === line.length - 1 ? 1.9 : 0.95), n: degToMidi(tonic, mode, d) + 12, v: 0.8 }));
    ev.push({ p: 'pad', t: 0, d: B, ns: voiceChord(buildChord(tonic, mode, i === 0 ? 5 : 0, 3).map((n) => mod(n, 12)), null, 52, 70), v: 0.7 });
    ev.push({ p: 'drone', t: 0, d: B, ns: [droneRoot, droneRoot + 7], v: 0.6 });
  } else { // swell: wind, drone and a distant horn
    const k = i === 0 ? 0 : 5;
    ev.push({ p: 'pad', t: 0, d: B, ns: voiceChord(buildChord(tonic, mode, k, 3).map((n) => mod(n, 12)), null, 52, 70), v: 0.7 });
    ev.push({ p: 'drone', t: 0, d: B, ns: [droneRoot, droneRoot + 7], v: 0.7 });
    if (i === 0) ev.push({ p: 'horn', t: 0.5, d: B * 0.6, n: tonic - 12, v: 0.7 });
    if (i === 1) ev.push({ p: 'drums', x: 'swell', t: 0, d: B, v: 0.6 });
  }
  return ev;
}

function ornament(r, mel, prob) {
  const out = [];
  for (let i = 0; i < mel.length; i++) {
    const e = mel[i];
    if (e.d >= 0.9 && r.chance(prob)) {
      const nxt = mel[i + 1];
      const dir = nxt ? Math.sign(nxt.deg - e.deg) || 1 : -1;
      const h = e.d / 2;
      out.push({ ...e, d: h * 0.9 }, { ...e, t: e.t + h, d: h * 0.9, deg: e.deg + dir, v: e.v * 0.8 });
    } else out.push(e);
  }
  return out;
}

function barEvents(song, i) {
  if (i < song.introBars) return introEvents(song, i);
  const { S, tonic, mode } = song;
  const j = i - song.introBars;
  const droneRoot = tonic - 24 + (tonic < 60 ? 12 : 0);
  const loop = Math.floor(j / song.loopBars);
  const within = j % song.loopBars;
  const secIdx = Math.floor(within / 8);
  const secName = song.form[secIdx];
  const b = within % 8;
  const sec = song.sections[secName];
  const ch = sec.bars[b];
  const r = makeRng(hash('bar', song.seed, song.style, song.boss ? 1 : 0, i));
  const ctx = { beats: S.beats, grid: S.grid };
  const ev = [];
  const push = (p, list) => { for (const e of list) { e.p = p; ev.push(e); } };
  const nextBar = sec.bars[(b + 1) % 8] || song.sections[song.form[(secIdx + 1) % 4]].bars[0];
  const nextRoot = (b === 7 ? song.sections[song.form[(secIdx + 1) % 4]].bars[0] : nextBar)[0].bass;
  const intro = j < 2 && loop === 0;

  // comp
  const compPat = secName === 'B' && S.compPat.length > 1 && loop % 2 === 1 ? S.compPat.find((x) => x !== song.compPat) : song.compPat;
  push('comp', COMP[compPat](ctx, ch, b, r));
  // pad
  if (song.parts.pad && (!intro || S.harmRate === 2)) push('pad', ch.map((k) => ({ t: k.start, d: k.len * 0.99, ns: k.voicing, v: secName === 'B' ? 0.85 : 0.65 })));
  // drone: tonic + fifth, re-bowed every two bars
  if (song.parts.drone && j % 2 === 0) ev.push({ p: 'drone', t: 0, d: S.beats * 2 * 0.99, ns: [droneRoot, droneRoot + 7], v: 0.8 });
  // bass
  if (!(intro && j === 0 && !song.mega)) push('bass', BASS[song.bassPat](ctx, ch, b, r, nextRoot));
  // drums
  if (!song.noDrums) {
    const map = S.drums[(song.drumSet + (secName === 'B' ? 1 : 0)) % S.drums.length];
    const vel = intro ? 0.55 : 1;
    const keep = intro ? (n) => !/wardrum|stomp|framedrum$|clap/.test(n) || j === 1 : null;
    if (b === 7 && !intro) {
      const half = S.beats / 2;
      for (const e of patternEvents(map, S.beats, 'drums', vel)) if (e.t < half - 1e-6) ev.push(e);
      push('drums', patternEvents(S.fill, S.beats, 'drums'));
    } else push('drums', patternEvents(map, S.beats, 'drums', vel, keep));
    if (b === 0 && j > 0 && S.crash && (secIdx === 0 || secIdx === 2)) ev.push({ p: 'drums', x: S.crash, t: 0, d: 2, v: 0.7 });
    // tension layer (gated by the scheduler with the current intensity)
    push('tension', patternEvents(S.tension || GENERIC_TENSION, S.beats, 'tension'));
  }
  // choir chants
  if (song.chant && !intro) push('choir', CHANT[song.chant](ctx, ch, b, secName));
  // horn calls
  const H = song.horn;
  if (H && within % H.every === 0 && (j > 0 || H.first)) {
    const scale = S.beats / 4;
    for (const [t, deg, d] of HORN_CALLS[H.call] || HORN_CALLS.long) ev.push({ p: 'horn', t: t * scale, d: d * scale, n: degToMidi(tonic - 12, mode, deg), v: 0.85 });
  }
  // melody
  let mel = sec.melody[b];
  const firstA = secIdx === 0;
  if (intro && !song.mega) mel = []; // let the groove breathe first
  if (loop > 0 || secIdx === 3) mel = ornament(r, mel, 0.18 + Math.min(loop, 3) * 0.08);
  let shiftOct = 0;
  if (secName === 'B' && loop % 2 === 1) {
    if (sec.maxDeg == null) { sec.maxDeg = Math.max(...sec.melody.flat().map((e) => e.deg)); sec.minDeg = Math.min(...sec.melody.flat().map((e) => e.deg)); }
    shiftOct = sec.maxDeg + 7 <= S.leadDeg[1] + 3 ? 7 : sec.minDeg - 7 >= S.leadDeg[0] - 6 ? -7 : 0;
  }
  const leadPart = secName === 'B' ? 'lead2' : 'lead';
  const top = S.leadTop || 88;
  const fold = (n) => { while (n > top) n -= 12; while (n < 50) n += 12; return n; };
  for (const e of mel) ev.push({ p: leadPart, t: e.t, d: e.d, v: e.v, n: fold(degToMidi(tonic, mode, e.deg + shiftOct)) });
  // harmony a third below on the 2nd A and the last A
  if (!firstA && secName === 'A' && (secIdx === 3 || loop > 0)) {
    for (const e of mel) if (e.d >= 0.45) ev.push({ p: 'lead2', t: e.t, d: e.d, v: e.v * 0.55, n: fold(degToMidi(tonic, mode, e.deg - 2)) });
  }
  // mead-hall singalong: the choir doubles the tune an octave down
  if (song.chant === 'singalong' && !firstA) {
    for (const e of mel) { let n = fold(degToMidi(tonic, mode, e.deg + shiftOct)) - 12; if (n < 45) n += 12; ev.push({ p: 'choir', t: e.t, d: e.d, v: e.v * 0.8, n }); }
  }
  // boss layers: horn stabs and a bowed ostinato
  if (song.boss || song.mega) {
    if (!intro) {
      const k = ch[0];
      const stabT = S.beats === 4 ? [0, 0.75, 1.5] : S.beats === 3 ? [0, 1.5] : [0, 1];
      if (b % 2 === 0) for (const t of stabT) ev.push({ p: 'stabs', t, d: 0.3, ns: k.voicing.map((n) => n - 12), v: t === 0 ? 1 : 0.75 });
      for (let s = 0; s < S.beats * 4; s++) { const t = s / 4; const kk = chordAt(ch, t); ev.push({ p: 'ost', t, d: 0.2, n: kk.bass + 24 + (s % 4 === 2 ? 7 : s % 8 === 7 ? 12 : 0), v: s % 4 === 0 ? 0.9 : 0.55 }); }
    }
  }
  // ambience: waves, wind, fire, birds, ravens ...
  for (const A of song.amb) {
    if (j % A.every !== 0 || !r.chance(A.p)) continue;
    const t = A.p >= 1 ? 0 : r.int(0, S.beats * 2 - 1) / 2;
    ev.push({ p: 'accent', x: A.x, t, d: A.d * S.beats, v: A.v * (0.85 + r() * 0.3), seed: r.int(0, 100000) });
  }
  return ev;
}

/* --------------------------------------------------- seeds and tracks */

/** Deterministic seed for a campaign level. */
export function levelSeed(level, style) { return hash('level', level, style) % 1000003 + level * 7919; }

/** Composition options for each fixed track id. */
export function trackSpec(id) {
  switch (id) {
    case 'title': return { style: 'valhalla', seed: 4242, opts: { mode: 'dorian', key: 2, tempo: 76, intro: 'swell', lead: 'horn', mixScale: 1.35, label: 'title' } };
    case 'menu': return { style: 'camp', seed: 1717, opts: { mode: 'dorian', key: 9, tempo: 70, calm: true, lead: 'tagelharpa', label: 'menu' } };
    case 'victory': return { style: 'greathall', seed: 777, opts: { mode: 'mixolydian', key: 7, tempo: 116, intro: 'fanfare', mixScale: 1.15, label: 'victory' } };
    case 'defeat': return { style: 'fjord', seed: 666, opts: { mode: 'aeolian', key: 4, tempo: 68, intro: 'sad', calm: true, lead: 'hardanger', mixScale: 1.3, label: 'defeat' } };
    case 'ending': return { style: 'mega', seed: 4040, opts: { mega: true, mode: 'mixolydian', key: 2, tempo: 84, intro: 'swell', mixScale: 1.2, label: 'ending' } };
    case 'film-intro': return { style: 'longship', seed: 1001, opts: { mode: 'dorian', key: 4, tempo: 78, intro: 'swell', mixScale: 1.35, label: 'film-intro' } };
    case 'film-boss': return { style: 'raid', seed: 1313, opts: { boss: true, mode: 'phrygian', key: 4, tempo: 132, label: 'film-boss' } };
    case 'demo': return { style: 'village', seed: 2024, opts: { mode: 'mixolydian', key: 5, tempo: 114, label: 'demo' } };
    default: return null;
  }
}
export const TRACK_IDS = ['title', 'menu', 'victory', 'defeat', 'ending', 'film-intro', 'film-boss', 'demo'];

/** Fallback scene style for a level when the caller does not pass one (5 levels per scene, bosses at home). */
const BOSS_HOME = { 10: 'iceland', 20: 'fjord', 30: 'longship', 40: 'valhalla' };
export function defaultLevelStyle(level) {
  const lv = Math.max(1, Math.min(40, level | 0));
  return BOSS_HOME[lv] || STYLE_IDS[Math.floor((lv - 1) / 5) % STYLE_IDS.length];
}

/** The song of campaign level 1..40 (each level has its own seed, key and tempo; level 40 boss = megaboss). */
export function levelSong(level, style, boss) {
  const lv = Math.max(1, Math.min(40, level | 0));
  const st = STYLES[style] && style !== 'mega' ? style : defaultLevelStyle(lv);
  if (boss && lv >= 40) return compose('mega', levelSeed(lv, 'mega'), { mega: true, key: 4, label: 'level ' + lv });
  const S = STYLES[st];
  // tempo varies per level and creeps up gently; key walks the circle of fifths
  const t0 = S.tempo[0], t1 = S.tempo[1];
  const tempo = Math.round(t0 + ((t1 - t0) * ((lv * 7) % 10)) / 10 + lv * 0.12);
  return compose(st, levelSeed(lv, st), { boss: !!boss, key: (lv * 7 + 3) % 12, tempo, label: 'level ' + lv });
}
