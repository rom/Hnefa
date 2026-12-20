// Hnefa! – procedural sound effects (Viking board game: wooden pieces, shields,
// axes, horns, ravens, wolves and the sea). Each effect is a function (k, t)
// where k is a small kit bound to the context, output, pitch and track.

import { playTone, playDrum, playAccent, Voice, INSTR } from './audio-synth.js';
import { makeRng } from './audio-theory.js';

// Silver chime (runes, coins, unlocks)
const CHIME = { osc: [['sine', 1, 0, 1], ['sine', 2.01, 0, 0.3], ['sine', 4.2, 0, 0.08]], amp: { a: 0.002, d: 0.9, s: 0, r: 0.3 }, ring: true, gain: 0.3 };
// Soft lyre pluck for UI
const PLUCK = { ...INSTR.lyre, amp: { a: 0.002, d: 0.6, s: 0, r: 0.2 }, gain: 0.42 };
// Silver coin: bright inharmonic ring
const SILVER = { osc: [['sine', 1, 0, 1], ['sine', 2.41, 0, 0.5], ['sine', 3.9, 0, 0.3], ['sine', 6.1, 0, 0.12]], amp: { a: 0.001, d: 0.5, s: 0, r: 0.2 }, ring: true, gain: 0.22 };

function kit(ctx, out, track, pitch) {
  const ps = 12 * Math.log2(pitch || 1);
  const P = pitch || 1;
  const k = {
    ctx, out, track,
    note(m, t, d, v, spec, opts) { playTone(ctx, out, t, m + ps, d, v, spec, track, opts); },
    drum(name, t, v, d) { playDrum(ctx, out, t, name, v, track, d); },
    accent(name, t, v, d, seed) { playAccent(ctx, out, t, name, v, d, track, seed); },
    voice() { return new Voice(ctx, track); },
    // noise stroke through a moving filter (slides, swishes, sweeps)
    sweep(t, { f0, f1, f2, dur, peak, q = 1.5, a = 0.01, type = 'bandpass', rate = 1 }) {
      const v = new Voice(ctx, track);
      const n = v.noise(t, rate * P);
      const fl = v.filt(type, f0 * P, q);
      if (f2) { fl.frequency.exponentialRampToValueAtTime(f1 * P, t + dur * 0.5); fl.frequency.exponentialRampToValueAtTime(f2 * P, t + dur); }
      else fl.frequency.exponentialRampToValueAtTime(f1 * P, t + dur);
      const g = v.gain(0);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a);
      g.gain.setValueAtTime(peak, t + Math.max(a, dur * 0.6)); g.gain.linearRampToValueAtTime(0, t + dur);
      n.connect(fl); fl.connect(g); g.connect(out);
      v.end(t + dur + 0.02);
    },
    // pitched blip with glide
    blip(t, { f0, f1, dur, peak, type = 'sine', a = 0.002 }) {
      const v = new Voice(ctx, track);
      const o = v.osc(type, f0 * P, t);
      if (f1) o.frequency.exponentialRampToValueAtTime(f1 * P, t + dur);
      const g = v.gain(0);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.setTargetAtTime(0, t + a, dur / 4);
      o.connect(g); g.connect(out);
      v.end(t + a + dur * 1.3);
    },
    // wooden knock: resonant band of noise plus a short body tone
    wood(t, { f = 900, body = 420, peak = 0.5, d = 0.06 }) {
      const v = new Voice(ctx, track);
      const n = v.noise(t, P), bp = v.filt('bandpass', f * P, 2.2), g = v.gain(0);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + 0.001); g.gain.setTargetAtTime(0, t + 0.001, d / 4);
      n.connect(bp); bp.connect(g); g.connect(out);
      const o = v.osc('sine', body * P, t), og = v.gain(0);
      o.frequency.exponentialRampToValueAtTime(body * 0.85 * P, t + d);
      og.gain.setValueAtTime(0, t); og.gain.linearRampToValueAtTime(peak * 0.7, t + 0.001); og.gain.setTargetAtTime(0, t + 0.001, d / 3);
      o.connect(og); og.connect(out);
      v.end(t + d * 1.8 + 0.02);
    },
    // inharmonic metal ring (iron boss, blade, silver)
    metal(t, { f = 800, peak = 0.2, d = 0.8, ratios = [1, 2.76, 5.4, 8.93] }) {
      const v = new Voice(ctx, track);
      ratios.forEach((r, i) => {
        const o = v.osc('sine', f * r * P, t), g = v.gain(0);
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak / (1 + i * 1.3), t + 0.001); g.gain.setTargetAtTime(0, t + 0.001, d / (4 + i * 2));
        o.connect(g); g.connect(out);
      });
      v.end(t + d * 1.3 + 0.02);
    },
  };
  return k;
}

// a playing piece sliding over the board and set down
function pieceMove(k, t, { slide = 0.12, f = 900, body = 380, peak = 0.5 }) {
  k.sweep(t, { f0: 500, f1: 1400, dur: slide, peak: 0.07, q: 0.8, a: 0.03, rate: 0.6 });
  k.wood(t + slide, { f, body, peak, d: 0.07 });
  k.wood(t + slide + 0.035, { f: f * 1.4, body: body * 1.3, peak: peak * 0.18, d: 0.03 }); // small bounce
}

export const SFX = {
  // UI: wooden tick
  click(k, t) { k.wood(t, { f: 2200, body: 1100, peak: 0.35, d: 0.03 }); },
  // pick up a piece: two soft lyre notes and a tap
  select(k, t) { k.wood(t, { f: 1600, body: 700, peak: 0.25, d: 0.04 }); k.note(74, t, 0.2, 0.7, PLUCK); k.note(81, t + 0.06, 0.3, 0.6, PLUCK); },
  // attacker piece (dark wood, lower)
  'move-a'(k, t) { pieceMove(k, t, { f: 750, body: 300, peak: 0.55 }); },
  // defender piece (birch, brighter)
  'move-d'(k, t) { pieceMove(k, t, { f: 1100, body: 450, peak: 0.5 }); },
  // the king: heavier, with an amber/bronze shimmer
  'move-k'(k, t) {
    pieceMove(k, t, { slide: 0.16, f: 650, body: 260, peak: 0.6 });
    k.note(86, t + 0.17, 0.6, 0.3, CHIME); k.note(93, t + 0.2, 0.6, 0.2, CHIME);
  },
  // a footstep on wooden planks / earth
  step(k, t) {
    k.drum('stomp', t, 0.45);
    k.sweep(t, { f0: 1200, f1: 600, dur: 0.06, peak: 0.08, q: 0.8, a: 0.004, rate: 0.7 });
  },
  // a piece is captured: knocked off the board and clatters away
  capture(k, t) {
    k.wood(t, { f: 900, body: 340, peak: 0.6, d: 0.08 });
    k.drum('handdrumlo', t, 0.5);
    const r = makeRng(Math.floor(t * 997) + 3);
    let tt = t + 0.12;
    for (let i = 0; i < 4; i++) { k.wood(tt, { f: r.range(1100, 1800), body: r.range(420, 640), peak: 0.32 / (1 + i * 0.6), d: 0.03 }); tt += 0.09 / (1 + i * 0.4); }
  },
  // the king is captured: war drum, falling low horn, mournful choir
  'capture-king'(k, t) {
    k.drum('wardrum', t, 1); k.drum('shieldbang', t, 0.7);
    k.note(50, t + 0.05, 1.3, 0.9, INSTR.lur, { bend: -2 });
    for (const m of [50, 53, 57]) k.note(m, t + 0.2, 1.4, 0.5, INSTR.choirooh);
    k.drum('wardrumlo', t + 0.9, 0.8);
  },
  // blow on a round shield: wood thump + iron boss ring
  'shield-hit'(k, t) {
    k.drum('shieldbang', t, 1);
    k.wood(t, { f: 600, body: 140, peak: 0.5, d: 0.12 });
  },
  // axe: swing whoosh and a heavy chop
  axe(k, t) {
    k.sweep(t, { f0: 300, f1: 1800, f2: 500, dur: 0.26, peak: 0.25, q: 1.2, a: 0.12 });
    k.wood(t + 0.24, { f: 500, body: 120, peak: 0.7, d: 0.1 });
    k.drum('stomp', t + 0.24, 0.6);
    k.metal(t + 0.24, { f: 1400, peak: 0.06, d: 0.25 });
  },
  // sword: swish and a ringing blade
  sword(k, t) {
    k.sweep(t, { f0: 1200, f1: 6000, f2: 2500, dur: 0.22, peak: 0.2, q: 2, a: 0.08 });
    k.metal(t + 0.16, { f: 1850, peak: 0.16, d: 1.1, ratios: [1, 1.51, 2.63, 4.12, 5.9] });
    k.sweep(t + 0.16, { f0: 7000, f1: 4000, dur: 0.3, peak: 0.06, type: 'highpass', q: 0.7 });
  },
  // war horn call
  horn(k, t) {
    k.note(57, t, 0.55, 0.9, INSTR.warhorn);
    k.note(64, t + 0.6, 1.1, 1, INSTR.warhorn, { bend: -0.3 });
  },
  // the deep lur
  'horn-low'(k, t) { k.note(45, t, 1.8, 1, INSTR.lur, { bend: -0.4 }); k.note(33, t, 1.8, 0.5, INSTR.lurbass); },
  // victory: horn fanfare, war drums, choir chord and a lyre flourish
  win(k, t) {
    for (const [m, dt, d] of [[55, 0, 0.18], [62, 0.2, 0.18], [67, 0.4, 1.3]]) k.note(m, t + dt, d, 0.95, INSTR.warhorn);
    k.note(43, t + 0.4, 1.3, 0.8, INSTR.lur);
    k.drum('wardrum', t, 0.8); k.drum('wardrum', t + 0.2, 0.8); k.drum('wardrum', t + 0.4, 1); k.drum('shieldbang', t + 0.4, 0.8);
    for (const m of [55, 59, 62, 67]) k.note(m, t + 0.45, 1.4, 0.5, INSTR.choiraah);
    [67, 71, 74, 79, 83, 86].forEach((m, i) => k.note(m, t + 0.5 + i * 0.07, 0.6, 0.55, PLUCK));
  },
  // defeat: low falling horn, heavy drum, sombre choir
  lose(k, t) {
    k.drum('wardrumlo', t, 0.9);
    k.note(52, t, 0.8, 0.85, INSTR.lur);
    k.note(48, t + 0.8, 1.6, 0.85, INSTR.lur, { bend: -1 });
    for (const m of [45, 52, 57, 60]) k.note(m, t + 0.8, 1.8, 0.4, INSTR.choirooh);
    k.drum('framedrum', t + 0.8, 0.7);
  },
  // draw: open fifths on the lyre, unresolved
  draw(k, t) {
    for (const m of [57, 64, 69]) k.note(m, t, 1, 0.6, INSTR.lyre);
    for (const m of [55, 62, 67]) k.note(m, t + 0.35, 1.2, 0.55, INSTR.lyre);
    k.drum('framedrum', t, 0.5);
  },
  // the king escapes to a corner: rising lyre run, horn and shimmer
  escape(k, t) {
    [62, 64, 67, 69, 72, 74, 76, 79].forEach((m, i) => k.note(m, t + i * 0.045, 0.5, 0.45 + i * 0.04, PLUCK));
    k.note(62, t + 0.36, 1.2, 0.9, INSTR.warhorn);
    k.note(69, t + 0.36, 1.2, 0.6, INSTR.warhorn);
    k.sweep(t + 0.3, { f0: 2500, f1: 9000, dur: 0.8, peak: 0.06, q: 2 });
    for (const m of [86, 91, 98]) k.note(m, t + 0.4, 0.8, 0.35, CHIME);
  },
  // the king is in danger: heartbeat drum and a tense bowed minor second
  'king-danger'(k, t) {
    k.drum('handdrumlo', t, 0.9); k.drum('handdrumlo', t + 0.22, 0.6);
    k.note(52, t, 1, 0.55, INSTR.tagelharpa); k.note(53, t + 0.05, 0.95, 0.45, INSTR.tagelharpa);
  },
  // a hint: bone flute and a rune shimmer
  hint(k, t) {
    k.note(76, t, 0.25, 0.7, INSTR.boneflute); k.note(83, t + 0.2, 0.4, 0.7, INSTR.boneflute);
    for (const m of [88, 95]) k.note(m, t + 0.25, 0.6, 0.25, CHIME);
  },
  // undo: reverse whoosh and a descending pluck
  undo(k, t) {
    k.sweep(t, { f0: 2500, f1: 500, dur: 0.18, peak: 0.12, q: 1.2, a: 0.14 });
    k.note(76, t + 0.1, 0.2, 0.6, PLUCK); k.note(69, t + 0.18, 0.3, 0.55, PLUCK);
  },
  // boss power move: swelling wind, war drum, shield crash, horn blast
  'boss-attack'(k, t) {
    k.sweep(t, { f0: 250, f1: 3000, dur: 0.35, peak: 0.28, q: 1, a: 0.3 });
    k.drum('wardrum', t + 0.35, 1.1); k.drum('wardrumlo', t + 0.35, 1); k.drum('shieldbang', t + 0.35, 0.9);
    k.note(45, t + 0.35, 0.7, 0.9, INSTR.warhorn, { bend: -1 });
  },
  // the boss is hit: heavy impact and an iron clang
  'boss-hit'(k, t) {
    k.drum('stomp', t, 1.1); k.drum('shieldbang', t, 0.9);
    k.wood(t, { f: 400, body: 110, peak: 0.6, d: 0.14 });
    k.metal(t, { f: 640, peak: 0.12, d: 0.7, ratios: [1, 2.41, 4.1] });
    k.blip(t + 0.02, { f0: 180, f1: 70, dur: 0.25, peak: 0.2, type: 'triangle' });
  },
  // a monstrous roar (troll, draugr, Fenrir)
  'boss-roar'(k, t) {
    const v = k.voice();
    const dur = 1.6;
    const lp = v.filt('lowpass', 200, 4);
    lp.frequency.setValueAtTime(200, t); lp.frequency.exponentialRampToValueAtTime(1100, t + 0.45); lp.frequency.exponentialRampToValueAtTime(260, t + dur);
    const g = v.gain(0); lp.connect(g); g.connect(k.out);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.42, t + 0.15); g.gain.setValueAtTime(0.42, t + dur * 0.55); g.gain.linearRampToValueAtTime(0, t + dur);
    const growl = v.gain(0.5); growl.connect(lp);
    const am = v.osc('sine', 28, t); const amg = v.gain(0.5); am.connect(amg); amg.connect(growl.gain);
    for (const [f, d] of [[55, 0], [56.5, 12], [82, -8]]) {
      const o = v.osc('sawtooth', f, t); o.detune.value = d;
      o.frequency.setValueAtTime(f * 0.8, t); o.frequency.exponentialRampToValueAtTime(f * 1.15, t + 0.5); o.frequency.exponentialRampToValueAtTime(f * 0.7, t + dur);
      o.connect(growl);
    }
    const n = v.noise(t, 0.5); const nl = v.filt('lowpass', 500, 1); const ng = v.gain(0.4); n.connect(nl); nl.connect(ng); ng.connect(growl);
    v.end(t + dur + 0.05);
  },
  'wolf-howl'(k, t) { k.accent('wolf', t, 1.2, 3, 5); },
  raven(k, t) { k.accent('raven', t, 1.1, 1, 11); },
  thunder(k, t) {
    k.sweep(t, { f0: 3000, f1: 800, dur: 0.25, peak: 0.45, type: 'lowpass', q: 0.8, a: 0.003 });
    const v = k.voice();
    const n = v.noise(t + 0.05, 0.35); const lp = v.filt('lowpass', 260, 0.9);
    lp.frequency.setValueAtTime(400, t + 0.05); lp.frequency.exponentialRampToValueAtTime(90, t + 3);
    const g = v.gain(0); g.gain.setValueAtTime(0, t + 0.05); g.gain.linearRampToValueAtTime(0.9, t + 0.25); g.gain.setTargetAtTime(0, t + 0.6, 0.6);
    const rum = v.osc('sine', 3.3, t); const rg = v.gain(0.35); rum.connect(rg);
    const mg = v.gain(0.65); rg.connect(mg.gain);
    n.connect(lp); lp.connect(mg); mg.connect(g); g.connect(k.out);
    v.end(t + 3.4);
  },
  waves(k, t) { k.accent('waves', t, 1.1, 2.6, 21); },
  wind(k, t) { k.accent('wind', t, 1, 2.8, 31); },
  'fire-crackle'(k, t) { k.accent('fire', t, 1.3, 1.6, 41); },
  // the crowd cheers: many voices shouting 'hey!', claps and stamping
  cheer(k, t) {
    const r = makeRng(Math.floor(t * 1009) + 5);
    for (let i = 0; i < 7; i++) {
      const dt = r.range(0, 0.12);
      k.note(r.int(48, 60), t + dt, r.range(0.35, 0.6), r.range(0.4, 0.7), INSTR.chant, { bend: r.range(-3, -1) });
    }
    for (let i = 0; i < 10; i++) k.drum('clap', t + 0.15 + r.range(0, 0.7), r.range(0.4, 0.8));
    k.drum('stomp', t + 0.1, 0.7); k.drum('stomp', t + 0.4, 0.6);
    k.accent('mugs', t + 0.3, 0.8, 0.5, 3);
  },
  // turning a page of parchment
  page(k, t) {
    k.sweep(t, { f0: 1800, f1: 5200, dur: 0.18, peak: 0.22, q: 0.8, a: 0.03 });
    k.sweep(t + 0.12, { f0: 4500, f1: 2500, dur: 0.12, peak: 0.12, q: 0.8 });
  },
  // something unlocked: rune chimes over a soft choir
  unlock(k, t) {
    [62, 66, 69, 74, 78, 81].forEach((m, i) => k.note(m + 12, t + i * 0.06, 0.6, 0.6, CHIME));
    for (const m of [50, 57, 62]) k.note(m, t + 0.05, 1, 0.35, INSTR.choiraah);
    k.sweep(t + 0.1, { f0: 4000, f1: 10000, dur: 0.6, peak: 0.06, q: 3 });
  },
  // level up: rising horn arpeggio, war drum, lyre glissando
  levelup(k, t) {
    [50, 57, 62, 66].forEach((m, i) => k.note(m + 12, t + i * 0.1, i === 3 ? 0.9 : 0.12, 0.85, INSTR.warhorn));
    k.drum('wardrum', t, 0.7); k.drum('wardrum', t + 0.3, 0.9); k.drum('shieldbang', t + 0.3, 0.6);
    [74, 78, 81, 86, 90, 93].forEach((m, i) => k.note(m, t + 0.32 + i * 0.05, 0.6, 0.5, PLUCK));
    for (const m of [86, 90, 93]) k.note(m, t + 0.6, 1.2, 0.4, CHIME);
  },
  // a silver coin / hacksilver
  coin(k, t) { k.note(88, t, 0.3, 0.9, SILVER); k.note(95, t + 0.07, 0.5, 0.8, SILVER); k.wood(t, { f: 3000, body: 1800, peak: 0.08, d: 0.02 }); },
  // not allowed: dull double knock on wood (no harsh buzzer)
  error(k, t) {
    k.wood(t, { f: 380, body: 150, peak: 0.6, d: 0.09 });
    k.wood(t + 0.13, { f: 340, body: 130, peak: 0.55, d: 0.11 });
    k.note(40, t, 0.28, 0.5, INSTR.bowbass); k.note(41, t + 0.02, 0.26, 0.35, INSTR.bowbass);
  },
  // celebration sparkle: twinkling silver and a rattle
  confetti(k, t) {
    const r = makeRng(Math.floor(t * 1000) + 7);
    for (let i = 0; i < 12; i++) k.note(r.pick([86, 88, 91, 93, 95, 98, 100]), t + r.range(0, 0.7), 0.3, r.range(0.25, 0.5), CHIME);
    k.sweep(t, { f0: 4000, f1: 7000, dur: 0.8, peak: 0.04, type: 'highpass', a: 0.05 });
    k.drum('rattle', t, 0.8); k.drum('rattle', t + 0.15, 0.6);
  },
};
export const SFX_NAMES = Object.keys(SFX);

export function playSfx(ctx, out, t, name, pitch, track) {
  const fn = SFX[name];
  if (!fn) return false;
  fn(kit(ctx, out, track, pitch), t);
  return true;
}
