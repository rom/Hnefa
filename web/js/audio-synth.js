// Hnefa! – procedural instruments, drums and scene accents (Web Audio).
// Every voice is a short-lived node graph that disconnects itself when its
// sources end, so the node count never grows over time. `track` counts voices.

import { midiToFreq, makeRng } from './audio-theory.js';

/* ----------------------------------------------------------- caches */

const noiseCache = new WeakMap();
export function noiseBuffer(ctx) {
  let b = noiseCache.get(ctx);
  if (!b) {
    const len = Math.floor(ctx.sampleRate * 2);
    b = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = b.getChannelData(0);
    let s = 12345;
    for (let i = 0; i < len; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; d[i] = (s / 0x3fffffff) - 1; }
    noiseCache.set(ctx, b);
  }
  return b;
}

const waveCache = new WeakMap();
function periodic(ctx, kind) {
  let m = waveCache.get(ctx);
  if (!m) { m = {}; waveCache.set(ctx, m); }
  if (m[kind]) return m[kind];
  const N = 40;
  const re = new Float32Array(N), im = new Float32Array(N);
  if (kind === 'reedy') { // odd-heavy, softened: nasal horn / chanter colour without square-wave harshness
    for (let n = 1; n < N; n++) im[n] = (n % 2 ? 1 : 0.35) / Math.pow(n, 1.25);
  } else if (kind === 'organ') {
    im[1] = 1; im[2] = 0.5; im[3] = 0.35; im[4] = 0.12; im[6] = 0.08; im[8] = 0.05;
  }
  m[kind] = ctx.createPeriodicWave(re, im);
  return m[kind];
}

/* ----------------------------------------------------------- voice */

export class Tracker {
  constructor() { this.active = 0; this.total = 0; }
}

export class Voice {
  constructor(ctx, track) {
    this.ctx = ctx; this.track = track; this.nodes = []; this.srcs = [];
  }
  osc(type, f, t) {
    const o = this.ctx.createOscillator();
    if (type === 'reedy' || type === 'organ') o.setPeriodicWave(periodic(this.ctx, type));
    else o.type = type;
    o.frequency.setValueAtTime(Math.max(1, Math.min(f, 20000, this.ctx.sampleRate * 0.49)), t);
    o.start(t);
    this.nodes.push(o); this.srcs.push(o);
    return o;
  }
  noise(t, rate = 1) {
    const s = this.ctx.createBufferSource();
    s.buffer = noiseBuffer(this.ctx);
    s.loop = true;
    s.playbackRate.value = rate;
    s.start(t, Math.random() * 1.5);
    this.nodes.push(s); this.srcs.push(s);
    return s;
  }
  gain(v = 1) { const g = this.ctx.createGain(); g.gain.value = v; this.nodes.push(g); return g; }
  filt(type, f, q = 0.7) {
    const b = this.ctx.createBiquadFilter();
    b.type = type;
    b.frequency.value = Math.max(20, Math.min(f, this.ctx.sampleRate * 0.45));
    b.Q.value = q;
    this.nodes.push(b);
    return b;
  }
  pan(p) { const n = this.ctx.createStereoPanner(); n.pan.value = p; this.nodes.push(n); return n; }
  end(stopAt) {
    if (!this.srcs.length) return;
    const tr = this.track;
    if (tr) { tr.active++; tr.total++; }
    for (const s of this.srcs) { try { s.stop(stopAt); } catch (e) { /* ignore */ } }
    const nodes = this.nodes;
    this.srcs[0].onended = () => {
      for (const n of nodes) { try { n.disconnect(); } catch (e) { /* ignore */ } }
      if (tr) tr.active--;
    };
  }
}

/** Attack / decay-to-sustain / release on an AudioParam. Returns the time the voice may stop. */
export function adsr(p, t, a, peak, d, s, tEnd, r) {
  p.setValueAtTime(0, t);
  p.linearRampToValueAtTime(peak, t + a);
  if (d > 0) p.setTargetAtTime(peak * s, t + a, d / 5);
  const rel = Math.max(tEnd, t + a + 0.005);
  p.setTargetAtTime(0, rel, Math.max(0.005, r / 5));
  return rel + r * 1.2 + 0.02;
}

/* ----------------------------------------------------------- instruments */

// Spec fields: osc [[type, ratio, detune cents, gain]], filter { f | kf, q, type, env, ed, rise },
// formants [[freq, q, gain]], amp { a, d, s, r }, vib { rate, depth cents, delay }, noise { gain, kf | f, q, d, sus },
// fm, trem, ring (decay without waiting for note end), scoop (semitones bent up into the note), gain.
export const INSTR = {
  // plucked lyre: warm string with a bright attack that mellows quickly, a little finger noise
  lyre: { osc: [['triangle', 1, 0, 1], ['sawtooth', 1, 5, 0.42], ['sine', 2, -3, 0.22], ['sine', 3, 2, 0.07]], filter: { kf: 2.2, q: 0.9, env: 5, ed: 0.35 }, amp: { a: 0.002, d: 1.8, s: 0, r: 0.4 }, ring: true, noise: { gain: 0.16, kf: 5, q: 1.2, d: 0.012 }, gain: 0.36 },
  lyrelead: { osc: [['triangle', 1, 0, 1], ['sawtooth', 1, 4, 0.5], ['sine', 2, 0, 0.25]], filter: { kf: 3, q: 1, env: 4, ed: 0.25 }, amp: { a: 0.002, d: 1.3, s: 0.05, r: 0.3 }, noise: { gain: 0.18, kf: 5, q: 1.2, d: 0.012 }, gain: 0.42 },
  lowlyre: { osc: [['triangle', 1, 0, 1], ['sine', 1, 0, 0.8], ['sawtooth', 1, 0, 0.22]], filter: { kf: 3, q: 0.7, env: 3, ed: 0.2 }, amp: { a: 0.003, d: 1.4, s: 0.12, r: 0.18 }, noise: { gain: 0.06, kf: 4, q: 1, d: 0.015 }, gain: 0.38 },
  harp: { osc: [['triangle', 1, 0, 1], ['sine', 2, 0, 0.3], ['sine', 3, 0, 0.06]], filter: { kf: 5, q: 0.6, env: 2, ed: 0.3 }, amp: { a: 0.002, d: 2.4, s: 0, r: 0.6 }, ring: true, gain: 0.34 },
  // tagelharpa (bowed lyre): reedy bowed tone with body formants, vibrato and rosin noise
  tagelharpa: { osc: [['sawtooth', 1, 0, 1], ['sawtooth', 1, 7, 0.35]], filter: { kf: 4.5, q: 0.6 }, formants: [[480, 2.5, 1], [1150, 3, 0.6], [2700, 3, 0.35]], amp: { a: 0.09, d: 0.25, s: 0.85, r: 0.16 }, vib: { rate: 5.4, depth: 16, delay: 0.22 }, noise: { gain: 0.08, kf: 3, q: 0.8, d: 0.08, sus: 0.35 }, gain: 0.62 },
  // Hardanger fiddle: brighter bowed melody with sympathetic resonance (octave + fifth)
  hardanger: { osc: [['sawtooth', 1, 0, 1], ['sawtooth', 2, 4, 0.12], ['sine', 1.5, 0, 0.07], ['sine', 3, 0, 0.05]], filter: { kf: 6, q: 0.6 }, formants: [[620, 2, 1], [1350, 2, 0.55], [2600, 3, 0.7]], amp: { a: 0.07, d: 0.25, s: 0.85, r: 0.25 }, vib: { rate: 5.8, depth: 20, delay: 0.18 }, noise: { gain: 0.06, kf: 4, q: 0.8, d: 0.06, sus: 0.3 }, scoop: 0.3, scoopTime: 0.05, gain: 0.5 },
  bowbass: { osc: [['sawtooth', 1, 0, 1], ['sine', 1, 0, 0.9]], filter: { kf: 3, q: 0.7 }, amp: { a: 0.05, d: 0.3, s: 0.8, r: 0.2 }, noise: { gain: 0.03, kf: 6, q: 1, d: 0.05, sus: 0.3 }, gain: 0.21 },
  bowstacc: { osc: [['sawtooth', 1, 0, 1], ['sawtooth', 1, 6, 0.5]], filter: { kf: 3.5, q: 1, env: 1.2, ed: 0.08 }, amp: { a: 0.012, d: 0.15, s: 0.4, r: 0.06 }, noise: { gain: 0.08, kf: 4, q: 1, d: 0.03 }, gain: 0.35 },
  bowpad: { osc: [['sawtooth', 1, -7, 1], ['sawtooth', 1, 7, 1]], filter: { f: 1500, q: 0.5 }, amp: { a: 0.5, d: 0.6, s: 0.9, r: 0.8 }, vib: { rate: 4.8, depth: 6, delay: 0.5 }, gain: 0.1 },
  bowdrone: { osc: [['sawtooth', 1, -5, 1], ['sawtooth', 1, 5, 1]], filter: { f: 850, q: 0.8 }, amp: { a: 1.2, d: 1, s: 0.9, r: 1.5 }, noise: { gain: 0.03, kf: 5, q: 1, d: 0.6, sus: 0.6 }, trem: 0.6, gain: 0.18 },
  // throat drone: low voice with emphasised upper partials (overtone-singing flavour)
  throat: { osc: [['sawtooth', 1, 0, 1], ['sawtooth', 1, 6, 0.7]], formants: [[380, 7, 1], [760, 9, 0.5], [1520, 12, 0.6]], amp: { a: 0.9, d: 0.8, s: 0.9, r: 1.2 }, vib: { rate: 3.5, depth: 4, delay: 0.8 }, gain: 1.1 },
  // bone flute: breathy, slightly unstable, scooped attack
  boneflute: { osc: [['sine', 1, 0, 1], ['triangle', 1, 0, 0.25], ['sine', 2, 0, 0.06]], amp: { a: 0.05, d: 0.2, s: 0.8, r: 0.15 }, vib: { rate: 4.8, depth: 14, delay: 0.3 }, noise: { gain: 0.2, kf: 1.8, q: 2.5, d: 0.1, sus: 0.35 }, scoop: 0.5, scoopTime: 0.06, gain: 0.22 },
  // bowed harmonics / glassy overtone (icy, airy)
  glass: { osc: [['sine', 1, 0, 1], ['sine', 2, 0, 0.15], ['sine', 3, 0, 0.04]], amp: { a: 0.35, d: 0.5, s: 0.8, r: 0.8 }, vib: { rate: 4, depth: 6, delay: 0.4 }, noise: { gain: 0.04, kf: 1, q: 8, d: 0.4, sus: 0.6 }, gain: 0.19 },
  // lur: long bronze horn, slow attack, opening filter, upward scoop
  lur: { osc: [['sawtooth', 1, -4, 1], ['sawtooth', 1, 4, 0.8], ['sine', 0.5, 0, 0.25]], filter: { kf: 2.2, q: 1.3, rise: 0.25 }, amp: { a: 0.16, d: 0.4, s: 0.85, r: 0.35 }, vib: { rate: 4.5, depth: 7, delay: 0.5 }, scoop: 1, scoopTime: 0.12, gain: 0.26 },
  lurbass: { osc: [['sawtooth', 1, 0, 1], ['sine', 1, 0, 1]], filter: { kf: 2, q: 0.9, rise: 0.12 }, amp: { a: 0.06, d: 0.3, s: 0.8, r: 0.2 }, gain: 0.19 },
  // cow horn / war horn: nasal, raw, strong scoop
  warhorn: { osc: [['reedy', 1, 0, 1], ['sawtooth', 1, 9, 0.5]], filter: { kf: 3, q: 1.6, rise: 0.1 }, formants: [[640, 3, 1], [1500, 4, 0.5]], amp: { a: 0.07, d: 0.3, s: 0.85, r: 0.22 }, vib: { rate: 5, depth: 9, delay: 0.4 }, scoop: 2, scoopTime: 0.1, gain: 0.58 },
  // melodic horn (warm, for Valhalla and the megaboss)
  horn: { osc: [['sawtooth', 1, -4, 1], ['sawtooth', 1, 4, 1]], filter: { kf: 2.2, q: 0.8, rise: 0.12 }, amp: { a: 0.07, d: 0.3, s: 0.85, r: 0.25 }, vib: { rate: 5, depth: 8, delay: 0.4 }, scoop: 0.4, gain: 0.22 },
  // male choir pads and voices
  choiraah: { osc: [['sawtooth', 1, -11, 1], ['sawtooth', 1, 11, 1], ['sawtooth', 1, 0, 0.6]], formants: [[700, 6, 1], [1100, 7, 0.5], [2450, 8, 0.2]], amp: { a: 0.6, d: 0.5, s: 0.9, r: 0.9 }, vib: { rate: 4.8, depth: 8, delay: 0.3 }, gain: 0.5 },
  choirooh: { osc: [['sawtooth', 1, -10, 1], ['sawtooth', 1, 10, 1], ['triangle', 1, 0, 0.8]], formants: [[320, 5, 1], [800, 7, 0.35], [2300, 8, 0.1]], amp: { a: 0.7, d: 0.5, s: 0.9, r: 1.0 }, vib: { rate: 4.6, depth: 7, delay: 0.3 }, gain: 0.22 },
  choirlead: { osc: [['sawtooth', 1, -9, 1], ['sawtooth', 1, 9, 1]], formants: [[600, 6, 1], [1000, 7, 0.55], [2450, 8, 0.22]], amp: { a: 0.1, d: 0.4, s: 0.9, r: 0.35 }, vib: { rate: 5, depth: 14, delay: 0.25 }, gain: 0.62 },
  airpad: { osc: [['sawtooth', 1, -12, 0.6], ['triangle', 1, 8, 1], ['sine', 2, 0, 0.2]], formants: [[330, 4, 1], [900, 5, 0.4]], filter: { f: 2200, q: 0.4 }, amp: { a: 1.2, d: 0.8, s: 0.9, r: 1.4 }, vib: { rate: 4.2, depth: 6, delay: 0.6 }, gain: 0.28 },
  // shouted chant ('heave', 'hu', 'hey'): fast attack, open vowel, breath
  chant: { osc: [['sawtooth', 1, -14, 1], ['sawtooth', 1, 14, 1], ['sawtooth', 1, 0, 0.7]], formants: [[680, 5, 1], [1150, 6, 0.6], [2600, 8, 0.25]], amp: { a: 0.025, d: 0.25, s: 0.6, r: 0.16 }, noise: { gain: 0.25, f: 1400, q: 0.8, d: 0.06, sus: 0.2 }, scoop: 0.7, scoopTime: 0.05, gain: 1.05 },
  darkpad: { osc: [['sawtooth', 1, -9, 1], ['sawtooth', 0.5, 9, 0.6]], filter: { f: 700, q: 1.2 }, amp: { a: 0.5, d: 0.6, s: 0.9, r: 0.8 }, gain: 0.14 },
  // metal: bell-like iron/silver (used by SFX)
  bell: { osc: [['sine', 1, 0, 1], ['sine', 2.0, 0, 0.5], ['sine', 2.76, 0, 0.35], ['sine', 5.4, 0, 0.15], ['sine', 8.9, 0, 0.06]], amp: { a: 0.002, d: 2.5, s: 0, r: 1 }, ring: true, gain: 0.25 },
};

/**
 * Play one note. `spec` is an INSTR entry (or name). Returns nothing; the voice cleans itself up.
 * opts: { glide: ratio, glideTime, bend: semitones over note }
 */
export function playTone(ctx, out, t, midi, dur, vel, spec, track, opts) {
  if (typeof spec === 'string') spec = INSTR[spec] || INSTR.lyre;
  const f = midiToFreq(midi + (spec.oct || 0));
  const nyq = ctx.sampleRate * 0.45;
  const v = new Voice(ctx, track);
  const amp = v.gain(0);
  amp.connect(out);
  let head = amp;
  if (spec.trem) { // gentle amplitude tremolo (rhodes / vibes)
    const tg = v.gain(1); tg.connect(amp); head = tg;
    const lfo = v.osc('sine', spec.trem, t); const lg = v.gain(0.18); lfo.connect(lg); lg.connect(tg.gain);
  }
  if (spec.formants) {
    const sum = v.gain(1); sum.connect(head);
    const fin = v.gain(1);
    for (const [ff, q, g] of spec.formants) { const b = v.filt('bandpass', ff, q); const bg = v.gain(g); fin.connect(b); b.connect(bg); bg.connect(sum); }
    head = fin;
  }
  if (spec.filter) {
    const F = spec.filter;
    const base = Math.min(nyq, F.f || f * F.kf);
    const fl = v.filt(F.type || 'lowpass', base, F.q || 0.7);
    if (F.rise) { // brass-like opening of the filter with the breath
      fl.frequency.setValueAtTime(Math.max(40, base * 0.3), t);
      fl.frequency.linearRampToValueAtTime(base, t + F.rise);
    } else if (F.env) {
      fl.frequency.setValueAtTime(Math.min(nyq, base * (1 + F.env)), t);
      fl.frequency.setTargetAtTime(base, t, (F.ed || 0.1) / 3);
    }
    fl.connect(head); head = fl;
  }
  const A = spec.amp;
  const peak = vel * (spec.gain || 0.4);
  const tEnd = spec.ring ? t + A.a + A.d : t + dur;
  const stop = adsr(amp.gain, t, A.a, peak, A.d, A.s, tEnd, A.r);
  let vg = null;
  if (spec.vib && dur > spec.vib.delay) {
    const lfo = v.osc('sine', spec.vib.rate, t);
    vg = v.gain(0);
    lfo.connect(vg);
    vg.gain.setValueAtTime(0, t + spec.vib.delay * 0.5);
    vg.gain.linearRampToValueAtTime(spec.vib.depth, t + spec.vib.delay + 0.15);
  }
  let fmg = null;
  if (spec.fm) {
    const m = v.osc('sine', f * spec.fm.ratio, t);
    fmg = v.gain(0); m.connect(fmg);
    fmg.gain.setValueAtTime(f * spec.fm.index * Math.min(1.2, 0.5 + vel), t);
    fmg.gain.setTargetAtTime(f * (spec.fm.sus || 0), t, spec.fm.decay / 3);
  }
  for (const [type, ratio = 1, det = 0, g = 1] of spec.osc) {
    const fr = f * ratio;
    if (fr > nyq) continue;
    const o = v.osc(type, fr, t);
    if (det) o.detune.value = det;
    if (spec.scoop) { o.detune.setValueAtTime(det - spec.scoop * 100, t); o.detune.linearRampToValueAtTime(det, t + (spec.scoopTime || 0.07)); }
    if (opts && opts.glide) { o.frequency.setValueAtTime(fr * opts.glide, t); o.frequency.exponentialRampToValueAtTime(fr, t + (opts.glideTime || 0.06)); }
    if (opts && opts.bend) { o.detune.setValueAtTime(det, t + dur * 0.3); o.detune.linearRampToValueAtTime(det + opts.bend * 100, t + dur); }
    if (vg) vg.connect(o.detune);
    if (fmg) fmg.connect(o.frequency);
    if (g !== 1) { const og = v.gain(g); o.connect(og); og.connect(head); } else o.connect(head);
  }
  if (spec.noise) {
    const N = spec.noise;
    const n = v.noise(t);
    const bp = v.filt('bandpass', Math.min(nyq, N.f || f * N.kf), N.q || 1);
    const ng = v.gain(0);
    ng.gain.setValueAtTime(0, t);
    ng.gain.linearRampToValueAtTime(N.gain * 2, t + 0.008);
    ng.gain.setTargetAtTime(N.gain * 2 * (N.sus || 0), t + 0.008, N.d / 3);
    n.connect(bp); bp.connect(ng); ng.connect(head);
  }
  v.end(stop);
}

/* ----------------------------------------------------------- drums */

function noiseHit(v, out, t, { type = 'highpass', f = 5000, q = 0.7, peak = 0.5, a = 0.001, d = 0.1, f2, sweep, rate = 1 }) {
  const n = v.noise(t, rate);
  const fl = v.filt(type, f, q);
  if (sweep) fl.frequency.exponentialRampToValueAtTime(Math.max(30, sweep), t + a + d);
  const g = v.gain(0);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + a);
  g.gain.setTargetAtTime(0, t + a, d / 4);
  n.connect(fl);
  if (f2) { const f2n = v.filt(f2.type, f2.f, f2.q || 0.7); fl.connect(f2n); f2n.connect(g); } else fl.connect(g);
  g.connect(out);
  return t + a + d * 1.3;
}

function toneHit(v, out, t, { type = 'sine', f0, f1, pt = 0.1, peak = 0.8, a = 0.001, d = 0.3 }) {
  const o = v.osc(type, f0, t);
  if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + pt);
  const g = v.gain(0);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + a);
  g.gain.setTargetAtTime(0, t + a, d / 4);
  o.connect(g); g.connect(out);
  return t + a + d * 1.3;
}

/** Inharmonic metal partials (iron shield boss, anvil, silver). */
function metal(v, out, t, f, peak, d, ratios = [1, 2.76, 5.4, 8.93]) {
  let end = t;
  ratios.forEach((r, i) => { end = Math.max(end, toneHit(v, out, t, { f0: f * r, peak: peak / (1 + i * 1.4), d: d / (1 + i * 0.5) })); });
  return end;
}

const D = {
  // deep frame drum (the rowing stroke): low skin boom + soft slap
  framedrum: (v, o, t, x) => Math.max(toneHit(v, o, t, { f0: 95, f1: 52, pt: 0.12, peak: x * 0.8, d: 0.6 }), toneHit(v, o, t, { f0: 150, f1: 120, pt: 0.05, peak: x * 0.12, d: 0.2 }),
    noiseHit(v, o, t, { type: 'lowpass', f: 700, peak: x * 0.22, d: 0.06 })),
  framedrumhi: (v, o, t, x) => Math.max(toneHit(v, o, t, { f0: 220, f1: 175, pt: 0.04, peak: x * 0.32, d: 0.14 }), noiseHit(v, o, t, { type: 'bandpass', f: 1800, q: 1, peak: x * 0.22, d: 0.04 })),
  handdrum: (v, o, t, x) => Math.max(toneHit(v, o, t, { f0: 170, f1: 105, pt: 0.05, peak: x * 0.5, d: 0.2 }), noiseHit(v, o, t, { type: 'bandpass', f: 1100, q: 1.2, peak: x * 0.24, d: 0.03 })),
  handdrumlo: (v, o, t, x) => Math.max(toneHit(v, o, t, { f0: 105, f1: 62, pt: 0.09, peak: x * 0.7, d: 0.35 }), noiseHit(v, o, t, { type: 'lowpass', f: 600, peak: x * 0.18, d: 0.04 })),
  handdrumhi: (v, o, t, x) => Math.max(toneHit(v, o, t, { f0: 330, f1: 290, pt: 0.03, peak: x * 0.32, d: 0.1 }), noiseHit(v, o, t, { type: 'bandpass', f: 2500, q: 1.5, peak: x * 0.18, d: 0.025 })),
  // big war drums
  wardrum: (v, o, t, x) => Math.max(toneHit(v, o, t, { f0: 92, f1: 50, pt: 0.12, peak: x * 0.85, d: 0.75 }), noiseHit(v, o, t, { type: 'lowpass', f: 480, peak: x * 0.35, d: 0.15 }),
    toneHit(v, o, t, { f0: 180, f1: 140, pt: 0.06, peak: x * 0.1, d: 0.2 })),
  wardrumlo: (v, o, t, x) => Math.max(toneHit(v, o, t, { f0: 62, f1: 36, pt: 0.18, peak: x * 0.85, d: 1.1 }), noiseHit(v, o, t, { type: 'lowpass', f: 260, peak: x * 0.25, d: 0.2 })),
  // stamping on wooden floor boards
  stomp: (v, o, t, x) => Math.max(toneHit(v, o, t, { f0: 75, f1: 42, pt: 0.08, peak: x * 0.85, d: 0.25 }), noiseHit(v, o, t, { type: 'lowpass', f: 420, peak: x * 0.5, d: 0.08 }),
    noiseHit(v, o, t, { type: 'bandpass', f: 900, q: 0.9, peak: x * 0.16, d: 0.05 })),
  // hand clap: a few quick bursts and a short tail
  clap: (v, o, t, x) => {
    let end = t;
    for (let i = 0; i < 3; i++) end = Math.max(end, noiseHit(v, o, t + i * 0.011, { type: 'bandpass', f: 1250, q: 1.3, peak: x * 0.6, d: 0.012 }));
    return Math.max(end, noiseHit(v, o, t + 0.033, { type: 'bandpass', f: 1150, q: 1, peak: x * 0.7, d: 0.11 }));
  },
  // bone / shell rattle
  rattle: (v, o, t, x) => noiseHit(v, o, t, { type: 'bandpass', f: 4300, q: 1, peak: x * 0.32, a: 0.008, d: 0.06 }),
  // smithy anvil
  anvil: (v, o, t, x) => Math.max(metal(v, o, t, 1320, x * 0.16, 0.9), noiseHit(v, o, t, { type: 'highpass', f: 3000, peak: x * 0.18, d: 0.015 })),
  // sword or axe on a shield: wooden thump plus the ring of the iron boss (our 'crash')
  shieldbang: (v, o, t, x) => Math.max(toneHit(v, o, t, { f0: 120, f1: 80, pt: 0.05, peak: x * 0.5, d: 0.22 }), noiseHit(v, o, t, { type: 'bandpass', f: 900, q: 0.8, peak: x * 0.32, d: 0.07 }),
    metal(v, o, t, 520, x * 0.12, 1.1, [1, 2.41, 4.1, 6.3])),
  // an oar entering the water
  oar: (v, o, t, x) => noiseHit(v, o, t, { type: 'bandpass', f: 600, q: 0.9, peak: x * 0.2, a: 0.03, d: 0.3, sweep: 1700, rate: 0.6 }),
  swell: (v, o, t, x, dur = 2) => {
    const n = v.noise(t, 0.6); const fl = v.filt('bandpass', 700, 0.7); const g = v.gain(0);
    fl.frequency.setValueAtTime(400, t); fl.frequency.exponentialRampToValueAtTime(2400, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(x * 0.3, t + dur); g.gain.linearRampToValueAtTime(0, t + dur + 0.03);
    n.connect(fl); fl.connect(g); g.connect(o); return t + dur + 0.05;
  },
};
export const DRUMS = D;

export function playDrum(ctx, out, t, name, vel, track, dur) {
  const fn = D[name];
  if (!fn) return;
  const v = new Voice(ctx, track);
  const stop = fn(v, out, t, Math.min(1.2, vel), dur);
  v.end(stop);
}

/* ----------------------------------------------------------- ambience accents */

/** Schedule a gain envelope through points [[time, value], ...] (linear). */
function env(p, pts) { p.setValueAtTime(pts[0][1], pts[0][0]); for (let i = 1; i < pts.length; i++) p.linearRampToValueAtTime(pts[i][1], pts[i][0]); }

/** Short spikes on a gain param at sorted times (crackles, clicks). */
function spikes(p, times, peakFn, lenFn) {
  p.setValueAtTime(0, times[0] || 0);
  let last = -1;
  for (let i = 0; i < times.length; i++) {
    const tc = Math.max(times[i], last + 0.0005), len = lenFn(i);
    p.setValueAtTime(0, tc); p.linearRampToValueAtTime(peakFn(i), tc + 0.0007); p.linearRampToValueAtTime(0, tc + len);
    last = tc + len;
  }
}

const ACC = {
  // a sea wave: dark swell rising and falling, foam hiss at the crest
  waves(v, out, t, vel, dur, r) {
    const n = v.noise(t, 0.5), lp = v.filt('lowpass', 260, 0.5), g = v.gain(0);
    const crest = t + dur * r.range(0.35, 0.5);
    lp.frequency.setValueAtTime(240, t); lp.frequency.linearRampToValueAtTime(r.range(900, 1400), crest); lp.frequency.linearRampToValueAtTime(280, t + dur);
    env(g.gain, [[t, 0], [crest, vel * 0.55], [t + dur, 0]]);
    n.connect(lp); lp.connect(g); g.connect(out);
    const n2 = v.noise(t, 1), hp = v.filt('highpass', 2600, 0.6), g2 = v.gain(0);
    env(g2.gain, [[t, 0], [crest, 0], [crest + dur * 0.12, vel * 0.05], [t + dur * 0.85, 0]]);
    n2.connect(hp); hp.connect(g2); g2.connect(out);
    return t + dur + 0.05;
  },
  // gentle lapping water against a jetty: small quick swells
  lap(v, out, t, vel, dur, r) {
    const n = v.noise(t, 0.7), bp = v.filt('bandpass', 500, 1.2), g = v.gain(0);
    const k = r.int(3, 5), pts = [[t, 0]];
    for (let i = 0; i < k; i++) {
      const s = t + (dur * i) / k, pk = s + r.range(0.15, 0.35);
      pts.push([s, 0], [pk, vel * r.range(0.25, 0.45)], [Math.min(t + dur, pk + r.range(0.3, 0.6)), 0]);
      bp.frequency.setValueAtTime(r.range(400, 700), s); bp.frequency.linearRampToValueAtTime(r.range(800, 1300), pk);
    }
    env(g.gain, pts);
    n.connect(bp); bp.connect(g); g.connect(out);
    return t + dur + 0.05;
  },
  // wind: resonant noise whose centre wanders, with a faint whistle above
  wind(v, out, t, vel, dur, r) {
    const n = v.noise(t, 0.8), bp = v.filt('bandpass', 500, 2.5), g = v.gain(0);
    const steps = 6;
    bp.frequency.setValueAtTime(r.range(300, 600), t);
    for (let i = 1; i <= steps; i++) bp.frequency.linearRampToValueAtTime(r.range(280, 950), t + (dur * i) / steps);
    env(g.gain, [[t, 0], [t + dur * 0.35, vel * 0.7], [t + dur * 0.7, vel * 0.55], [t + dur, 0]]);
    n.connect(bp); bp.connect(g); g.connect(out);
    const n2 = v.noise(t, 1), wh = v.filt('bandpass', 1400, 14), g2 = v.gain(0);
    wh.frequency.setValueAtTime(r.range(1100, 1600), t); wh.frequency.linearRampToValueAtTime(r.range(1300, 2100), t + dur * 0.6); wh.frequency.linearRampToValueAtTime(r.range(1000, 1500), t + dur);
    env(g2.gain, [[t, 0], [t + dur * 0.5, vel * 0.9], [t + dur, 0]]);
    n2.connect(wh); wh.connect(g2); g2.connect(out);
    return t + dur + 0.05;
  },
  // camp fire / hearth: low roar plus random crackles and pops
  fire(v, out, t, vel, dur, r) {
    const n = v.noise(t, 0.4), lp = v.filt('lowpass', 380, 0.6), g = v.gain(0);
    env(g.gain, [[t, 0], [t + 0.15, vel * 0.22], [t + dur - 0.15, vel * 0.22], [t + dur, 0]]);
    n.connect(lp); lp.connect(g); g.connect(out);
    const count = Math.min(40, Math.round(dur * r.range(7, 12)));
    const times = []; for (let i = 0; i < count; i++) times.push(t + r() * dur * 0.97);
    times.sort((a, b) => a - b);
    const n2 = v.noise(t, 1), hp = v.filt('highpass', 2200, 0.7), g2 = v.gain(0);
    spikes(g2.gain, times, () => vel * r.range(0.25, 0.9), () => r.range(0.003, 0.012));
    n2.connect(hp); hp.connect(g2); g2.connect(out);
    const pops = []; for (let i = 0; i < Math.ceil(count / 5); i++) pops.push(t + r() * dur * 0.95);
    pops.sort((a, b) => a - b);
    const n3 = v.noise(t, 1), bp = v.filt('bandpass', 1300, 1.5), g3 = v.gain(0);
    spikes(g3.gain, pops, () => vel * r.range(0.5, 1), () => r.range(0.012, 0.03));
    n3.connect(bp); bp.connect(g3); g3.connect(out);
    return t + dur + 0.05;
  },
  // herring gull: 'kee-ow' calls
  seagull(v, out, t, vel, dur, r) {
    const o = v.osc('sawtooth', 1300, t), s = v.osc('sine', 1300, t);
    const bp = v.filt('bandpass', 1900, 2.2), hp = v.filt('highpass', 700, 0.7), g = v.gain(0), sg = v.gain(0.5);
    o.connect(bp); s.connect(sg); sg.connect(bp); bp.connect(hp); hp.connect(g); g.connect(out);
    let tt = t;
    const calls = r.int(2, 4);
    g.gain.setValueAtTime(0, t);
    for (let i = 0; i < calls; i++) {
      const len = r.range(0.28, 0.42), f0 = r.range(1100, 1400), f1 = f0 * r.range(1.45, 1.7), f2 = f0 * r.range(0.8, 0.95);
      for (const os of [o, s]) { os.frequency.setValueAtTime(f0, tt); os.frequency.exponentialRampToValueAtTime(f1, tt + 0.07); os.frequency.exponentialRampToValueAtTime(f2, tt + len); }
      g.gain.setValueAtTime(0, tt); g.gain.linearRampToValueAtTime(vel * 0.13, tt + 0.03); g.gain.setValueAtTime(vel * 0.13, tt + len * 0.6); g.gain.linearRampToValueAtTime(0, tt + len);
      tt += len + r.range(0.08, 0.2);
    }
    return tt + 0.05;
  },
  // raven: hoarse 'kraa' calls
  raven(v, out, t, vel, dur, r) {
    const o = v.osc('sawtooth', 520, t), o2 = v.osc('sawtooth', 523, t);
    const rough = v.osc('sine', 72, t), rg = v.gain(0.55); rough.connect(rg);
    const am = v.gain(0.6); rg.connect(am.gain);
    const b1 = v.filt('bandpass', 1050, 2.5), b2 = v.filt('bandpass', 2200, 3), g1 = v.gain(1), g2 = v.gain(0.6), g = v.gain(0);
    o.connect(am); o2.connect(am); am.connect(b1); am.connect(b2); b1.connect(g1); b2.connect(g2); g1.connect(g); g2.connect(g); g.connect(out);
    const nz = v.noise(t, 1), nb = v.filt('bandpass', 1600, 1.2), ng = v.gain(0.25); nz.connect(nb); nb.connect(ng); ng.connect(am);
    let tt = t;
    const calls = r.int(2, 3);
    g.gain.setValueAtTime(0, t);
    for (let i = 0; i < calls; i++) {
      const len = r.range(0.22, 0.32), f0 = r.range(480, 600);
      for (const os of [o, o2]) { os.frequency.setValueAtTime(f0, tt); os.frequency.exponentialRampToValueAtTime(f0 * 0.78, tt + len); }
      g.gain.setValueAtTime(0, tt); g.gain.linearRampToValueAtTime(vel * 0.4, tt + 0.02); g.gain.setTargetAtTime(0, tt + len * 0.5, len / 5);
      tt += len + r.range(0.15, 0.3);
    }
    return tt + 0.1;
  },
  // a lone wolf howl: rising, held with vibrato, falling away
  wolf(v, out, t, vel, dur, r) {
    const d = Math.max(1.8, Math.min(4, dur));
    const base = r.range(280, 340), top = base * r.range(1.5, 1.7);
    const o = v.osc('triangle', base, t), o2 = v.osc('sine', base * 2, t), lp = v.filt('lowpass', 1600, 0.8), g = v.gain(0), g2 = v.gain(0.2);
    const lfo = v.osc('sine', 5.2, t), lg = v.gain(0); lfo.connect(lg); lg.connect(o.detune); lg.connect(o2.detune);
    lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(18, t + d * 0.6);
    for (const [os, m] of [[o, 1], [o2, 2]]) {
      os.frequency.setValueAtTime(base * m, t); os.frequency.exponentialRampToValueAtTime(top * m, t + d * 0.25);
      os.frequency.linearRampToValueAtTime(top * 1.04 * m, t + d * 0.7); os.frequency.exponentialRampToValueAtTime(base * 1.05 * m, t + d);
    }
    o.connect(lp); o2.connect(g2); g2.connect(lp); lp.connect(g); g.connect(out);
    env(g.gain, [[t, 0], [t + d * 0.2, vel * 0.32], [t + d * 0.75, vel * 0.28], [t + d, 0]]);
    const n = v.noise(t, 1), nb = v.filt('bandpass', 1200, 2), ng = v.gain(0);
    env(ng.gain, [[t, 0], [t + d * 0.2, vel * 0.04], [t + d, 0]]);
    n.connect(nb); nb.connect(ng); ng.connect(out);
    return t + d + 0.05;
  },
  // ship timbers creaking under the strain of the oars
  creak(v, out, t, vel, dur, r) {
    const d = Math.max(0.3, Math.min(1.2, dur));
    const o = v.osc('sawtooth', r.range(55, 75), t), bp = v.filt('bandpass', r.range(500, 800), 5), g = v.gain(0);
    o.frequency.linearRampToValueAtTime(r.range(80, 110), t + d);
    const lfo = v.osc('sine', r.range(18, 30), t), lg = v.gain(0.5), am = v.gain(0.5); lfo.connect(lg); lg.connect(am.gain);
    o.connect(am); am.connect(bp); bp.connect(g); g.connect(out);
    env(g.gain, [[t, 0], [t + d * 0.4, vel * 0.3], [t + d, 0]]);
    return t + d + 0.05;
  },
  // distant thunder rumble
  rumble(v, out, t, vel, dur, r) {
    const n = v.noise(t, 0.3), lp = v.filt('lowpass', 180, 0.8), g = v.gain(0);
    const am = v.osc('sine', r.range(2, 4), t), ag = v.gain(0.3), mg = v.gain(0.7); am.connect(ag); ag.connect(mg.gain);
    env(g.gain, [[t, 0], [t + dur * 0.2, vel * 0.9], [t + dur, 0]]);
    n.connect(lp); lp.connect(mg); mg.connect(g); g.connect(out);
    return t + dur + 0.05;
  },
  // clay mugs knocked together at the feast
  mugs(v, out, t, vel, dur, r) {
    let end = t;
    for (let i = 0; i < r.int(2, 3); i++) {
      const tt = t + i * r.range(0.07, 0.14);
      end = Math.max(end, noiseHit(v, out, tt, { type: 'bandpass', f: r.range(800, 1100), q: 3, peak: vel * 0.5, d: 0.05 }), toneHit(v, out, tt, { f0: r.range(1300, 1700), peak: vel * 0.12, d: 0.08 }));
    }
    return end;
  },
  anvil(v, out, t, vel) { return D.anvil(v, out, t, vel); },
  // small birds in the village
  bird(v, out, t, vel, dur, r) {
    const g = v.gain(vel * 0.08); g.connect(out);
    const o = v.osc('sine', 3000, t);
    const e = v.gain(0); o.connect(e); e.connect(g);
    let tt = t;
    for (let i = 0, k = r.int(2, 5); i < k; i++) {
      const len = r.range(0.04, 0.09), f0 = r.range(2600, 5200), f1 = r.range(2600, 5200);
      o.frequency.setValueAtTime(f0, tt); o.frequency.exponentialRampToValueAtTime(f1, tt + len);
      e.gain.setValueAtTime(0, tt); e.gain.linearRampToValueAtTime(1, tt + 0.01); e.gain.linearRampToValueAtTime(0, tt + len);
      tt += len + r.range(0.02, 0.08);
    }
    return tt + 0.05;
  },
};
export const ACCENT_NAMES = Object.keys(ACC);

/** Play an ambience accent (waves, wind, fire, seagull, raven, wolf, creak, rumble, mugs, anvil, bird, lap). */
export function playAccent(ctx, out, t, name, vel, dur, track, seed = 1) {
  const fn = ACC[name];
  if (!fn) return;
  const r = makeRng((seed | 0) + 17);
  const v = new Voice(ctx, track);
  const p = v.pan(name === 'fire' || name === 'rumble' ? 0 : r.range(-0.6, 0.6));
  p.connect(out);
  const stop = fn(v, p, t, vel, Math.max(0.1, dur || 1), r);
  v.end(stop);
}
