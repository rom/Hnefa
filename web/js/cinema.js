// Hnefa! – film sequences (intro, boss intros, victories, ending, defeat).
//
//   import { FILMS, playFilm, filmDuration } from './cinema.js';
//   await playFilm('intro', host, { start: 0 });
//
// host: { canvas, ctx, size: () => ({ w, h, dpr }), audio, lang: () => 'en'|'sv',
//         signal (AbortSignal: skip), reducedMotion, playerName, quality? }
// opts: { start (seek seconds), freeze (hold that frame until aborted),
//         onFrame(t), music: false (do not start the film's music track) }
//
// Films are rendered in real time into host.ctx (Canvas 2D). Every frame is a
// pure function of the film time, so films can be seeked and frozen. The
// scene and character art modules are loaded one by one with dynamic import;
// a missing or broken module falls back to a procedural stand-in, so a film
// never fails because of an art module.
import { clamp, lerp, smooth, noise1, rgba } from './art/kit.js';
import { DEFS } from './cinema-films.js';
import { fallbackCharacter, fallbackScene, drawHero, HERO } from './cinema-props.js';
import { grain, softText, FONT_BODY, FONT_DECO, wrap } from './cinema-fx.js';

export const FILMS = ['intro', 'boss-10', 'boss-20', 'boss-30', 'boss-40', 'victory-10',
  'victory-20', 'victory-30', 'ending', 'defeat'];

/** Length of a film in seconds (0 for an unknown id). */
export function filmDuration(id) { return DEFS[id] ? DEFS[id].dur : 0; }

// ---------------------------------------------------------------- art loading

const ART = { chars: {}, scenes: {} };
const BASE = new URL('./', import.meta.url);
async function loadOne(kind, id) {
  const store = ART[kind];
  if (store[id] && !store[id].fallback) return store[id];
  try {
    const m = await import(new URL(`art/${kind === 'chars' ? 'chars' : 'scenes'}/${id}.js`, BASE).href);
    const mod = m.default;
    if (!mod || typeof (kind === 'chars' ? mod.draw : mod.drawBack) !== 'function') throw new Error('bad module');
    store[id] = mod;
  } catch (e) {
    store[id] = kind === 'chars' ? fallbackCharacter(id) : fallbackScene(id);
    store[id].fallback = true;
  }
  return store[id];
}
async function loadArt(def) {
  await Promise.all([
    ...(def.chars || []).map((id) => loadOne('chars', id)),
    ...(def.scenes || []).map((id) => loadOne('scenes', id)),
  ]);
}

let fontsPromise = null;
/** Make sure the film fonts are available (adds FontFaces if style.css has not declared them). */
function ensureFonts() {
  if (fontsPromise) return fontsPromise;
  const faces = [
    ['Cinzel', 'cinzel-latin-700-normal.woff2', '700'], ['Cinzel', 'cinzel-latin-900-normal.woff2', '900'],
    ['Metamorphous', 'metamorphous-latin-400-normal.woff2', '400'],
    ['Alegreya Sans', 'alegreya-sans-latin-400-normal.woff2', '400'], ['Alegreya Sans', 'alegreya-sans-latin-500-normal.woff2', '500'],
    ['Alegreya Sans', 'alegreya-sans-latin-700-normal.woff2', '700'],
  ];
  const have = new Set();
  try { document.fonts.forEach((f) => have.add(f.family.replace(/["']/g, '') + '|' + f.weight)); } catch (e) { /* ignore */ }
  const jobs = [];
  for (const [fam, file, wt] of faces) {
    if (have.has(fam + '|' + wt)) { jobs.push(document.fonts.load(`${wt} 20px '${fam}'`).catch(() => null)); continue; }
    try {
      const ff = new FontFace(fam, `url(${new URL(`../fonts/${file}`, BASE).href})`, { weight: wt, style: 'normal' });
      document.fonts.add(ff);
      jobs.push(ff.load().catch(() => null));
    } catch (e) { /* no FontFace support */ }
  }
  fontsPromise = Promise.race([Promise.all(jobs), new Promise((r) => setTimeout(r, 2500))]);
  return fontsPromise;
}

// ---------------------------------------------------------------- scene cache

const MAX_PIXELS = 4.2e6; // cap for one cached scene layer (4K is drawn at ~70 % and upscaled)
const sceneCache = new Map(); // key -> canvas (LRU)
function sceneKey(id, mood, seed, w, h, q) { return `${id}|${mood}|${seed}|${w}x${h}|${q}`; }
function sceneCanvas(id, mood, seed, w, h, dpr, q) {
  const key = sceneKey(id, mood, seed, w, h, q);
  let c = sceneCache.get(key);
  if (c) { sceneCache.delete(key); sceneCache.set(key, c); return c; }
  const sc = ART.scenes[id] || fallbackScene(id);
  const k = Math.min(dpr, Math.sqrt(MAX_PIXELS / (w * h)));
  c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
  const x = c.getContext('2d');
  x.setTransform(k, 0, 0, k, 0, 0);
  try { sc.drawBack(x, w, h, { mood, seed, quality: q }); } catch (e) {
    console.error('cinema: scene', id, e);
    try { fallbackScene(id).drawBack(x, w, h, { mood, seed, quality: q }); } catch (e2) { /* ignore */ }
  }
  sceneCache.set(key, c);
  while (sceneCache.size > 5) sceneCache.delete(sceneCache.keys().next().value);
  return c;
}

/** Cached static painting (film-specific backdrops). */
const paintCache = new Map();
function painted(key, w, h, dpr, fn) {
  const k2 = `${key}|${w}x${h}`;
  let c = paintCache.get(k2);
  if (c) return c;
  const k = Math.min(dpr, Math.sqrt(MAX_PIXELS / (w * h)));
  c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
  const x = c.getContext('2d'); x.setTransform(k, 0, 0, k, 0, 0);
  try { fn(x, w, h); } catch (e) { console.error('cinema: paint', key, e); }
  paintCache.set(k2, c);
  while (paintCache.size > 6) paintCache.delete(paintCache.keys().next().value);
  return c;
}

// ---------------------------------------------------------------- character state

/** Blink envelope: a blink every ~3-4 s (deterministic). */
function blinkAt(t) {
  const p = 3.4 + 0.6 * Math.sin(Math.floor(t / 3.7) * 12.9898);
  const ph = ((t % p) + p) % p;
  return ph < 0.16 ? (ph < 0.08 ? ph / 0.08 : 2 - ph / 0.08) : 0;
}
/** Build a character state (CONTRACTS.md "Characters") for film time t. */
export function charState(t, o = {}, q = 2) {
  const tt = t + (o.seed ?? 0);
  return {
    t: tt, mood: o.mood || 'idle', moodT: o.moodT ?? 4, prevMood: o.prevMood || 'idle',
    blink: o.blink ?? blinkAt(tt), look: o.look || { x: Math.sin(tt * 0.4) * 0.15, y: 0 },
    talk: o.talk ? Math.abs(Math.sin(tt * 13)) * (0.6 + 0.4 * Math.sin(tt * 3.1)) * (typeof o.talk === 'number' ? o.talk : 1) : 0,
    breath: Math.sin(tt * (o.mood === 'angry' ? 3.2 : 1.7)), action: o.action || null, actionT: clamp(o.actionT ?? 0),
    hp: o.hp ?? 1, quality: q,
  };
}

// ---------------------------------------------------------------- the frame context

// offscreen pool: 0 = cross-fade buffer, 1 = silhouette / tint, 2 = faded layers
const OFF = [];
function offscreen(which, pw, ph) {
  let c = OFF[which];
  if (!c) c = OFF[which] = document.createElement('canvas');
  if (c.width !== pw || c.height !== ph) { c.width = pw; c.height = ph; }
  return c;
}

class Frame {
  constructor(R) { this.R = R; }
  begin(ctx, t, shot) {
    const R = this.R;
    this.ctx = ctx; this.w = R.w; this.h = R.h; this.u = Math.min(R.w, R.h); this.dpr = R.dpr;
    this.t = t; this.lt = t - shot.t0; this.d = shot.d; this.p = this.lt / shot.d;
    this.rm = R.rm; this.q = R.q; this.lang = R.lang; this.name = R.name;
    this.portrait = R.h > R.w * 1.1;
    this.gy = R.h * 0.88; // ground line
    this.ch = Math.min(R.h * 0.44, R.w * 0.62); // base character height (regular, 400 units)
    const bar = R.bar;
    this.safe = { x: R.w * 0.05, y: bar + R.h * 0.03, w: R.w * 0.9, h: R.h - 2 * bar - R.h * 0.06 };
    this._cam = { z: 1, x: 0.5, y: 0.5, rot: 0, shake: 0 };
  }
  tr(o) { return o == null ? '' : typeof o === 'string' ? o : (o[this.lang] ?? o.en ?? ''); }
  /** Camera: zoom z, focus (fx, fy) as fractions of the frame, optional rotation, shake (px at par 1). */
  cam(z = 1, fx = 0.5, fy = 0.5, o = {}) {
    this._cam = { z: Math.max(1, z), x: fx, y: fy, rot: o.rot || 0, shake: this.rm ? 0 : (o.shake || 0) };
  }
  _apply(ctx, par, cover = true) {
    const c = this._cam, w = this.w, h = this.h;
    let sh = c.shake * par;
    const sx = sh ? noise1(this.t * 23, 1) * sh : 0, sy = sh ? noise1(this.t * 21, 2) * sh : 0;
    let z = 1 + (c.z - 1) * par + (sh ? (2.2 * sh) / Math.min(w, h) : 0);
    let ox = (c.x - 0.5) * w * par, oy = (c.y - 0.5) * h * par;
    if (cover) {
      const mx = (w / 2) * (1 - 1 / z), my = (h / 2) * (1 - 1 / z);
      ox = clamp(ox, -mx + Math.abs(sx) / z, mx - Math.abs(sx) / z); oy = clamp(oy, -my + Math.abs(sy) / z, my - Math.abs(sy) / z);
    }
    ctx.translate(w / 2 + sx, h / 2 + sy);
    ctx.scale(z, z);
    if (c.rot) ctx.rotate(c.rot * par);
    ctx.translate(-w / 2 - ox, -h / 2 - oy);
  }
  /** Draw fn in a layer with parallax factor par (0 = fixed to the screen, 1 = the main plane, > 1 = foreground). */
  layer(par, fn, cover = false) {
    const ctx = this.ctx;
    ctx.save();
    this._apply(ctx, par, cover);
    try { fn(ctx); } catch (e) { console.error('cinema layer', e); }
    ctx.restore();
  }
  /** Map a point of the main plane (par 1) to the screen. */
  toScreen(x, y, par = 1) {
    const c = this._cam, w = this.w, h = this.h;
    const z = 1 + (c.z - 1) * par;
    const ox = (c.x - 0.5) * w * par, oy = (c.y - 0.5) * h * par;
    return [(x - w / 2 - ox) * z + w / 2, (y - h / 2 - oy) * z + h / 2];
  }
  /** Scene background (cached static layer + animated layer). o: { par, seed, anim (default true), t } */
  scene(id, mood = 'day', o = {}) {
    const R = this.R, seed = o.seed ?? 1;
    const c = sceneCanvas(id, mood, seed, this.w, this.h, this.dpr, this.q);
    const sc = ART.scenes[id];
    this.layer(o.par ?? 1, (ctx) => {
      ctx.drawImage(c, 0, 0, this.w, this.h);
      if (o.anim !== false && sc && sc.drawAnim) {
        try { sc.drawAnim(ctx, this.w, this.h, o.t ?? this.t, { mood, seed, quality: this.q }); } catch (e) { R.warn('anim ' + id, e); }
      }
    }, true);
  }
  sceneFront(id, mood = 'day', o = {}) {
    const sc = ART.scenes[id];
    if (!sc || !sc.drawFront) return;
    this.layer(o.par ?? 1, (ctx) => {
      try { sc.drawFront(ctx, this.w, this.h, o.t ?? this.t, { mood, seed: o.seed ?? 1, quality: this.q }); } catch (e) { this.R.warn('front ' + id, e); }
    }, true);
  }
  /** A cached static painting, drawn as a background layer. */
  painted(key, fn, par = 1) {
    const c = painted(key, this.w, this.h, this.dpr, fn);
    this.layer(par, (ctx) => ctx.drawImage(c, 0, 0, this.w, this.h), true);
  }
  art(id) { return ART.chars[id] || null; }
  sceneArt(id) { return ART.scenes[id] || null; }
  /** Character art module id at (x, y) feet, scale (1 = regular height F.ch for 400 units), state options. */
  char(id, x, y, scale, so = {}, flip = false, ctx = this.ctx) {
    const a = ART.chars[id] || (ART.chars[id] = Object.assign(fallbackCharacter(id), { fallback: true }));
    const px = this.ch * scale * (a.height / 400);
    const sc = px / a.height;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(flip ? -sc : sc, sc);
    try { a.draw(ctx, charState(so.t ?? this.t, so, this.q)); } catch (e) { this.R.warn('char ' + id, e); }
    ctx.restore();
    return px;
  }
  /** The hero (film-only character). so: drawHero state options. */
  hero(x, y, scale, so = {}, flip = false, ctx = this.ctx) {
    const px = this.ch * scale;
    const sc = px / HERO.height;
    const st = charState(so.t ?? this.t, so, this.q);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(flip ? -sc : sc, sc);
    try { drawHero(ctx, { ...st, ...so, t: st.t, blink: so.blink ?? st.blink, talk: st.talk, q: this.q }); } catch (e) { this.R.warn('hero', e); }
    ctx.restore();
    return px;
  }
  /**
   * Draw something as a flat silhouette (with optional rim light): fn(ctx) draws in screen space into an
   * offscreen layer which is then tinted. o: { color, alpha, rim, rimA, rimDx, rimDy }
   */
  silhouette(fn, o = {}) {
    const R = this.R, pw = R.pw, ph = R.ph;
    const c = offscreen(1, pw, ph), x = c.getContext('2d');
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, pw, ph);
    x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
    x.setTransform(R.sx, 0, 0, R.sy, 0, 0);
    // reproduce the current transform of the main context
    const m = this.ctx.getTransform();
    x.setTransform(m);
    try { fn(x); } catch (e) { R.warn('silhouette', e); }
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.globalCompositeOperation = 'source-in';
    const ctx = this.ctx;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (o.rim) {
      x.fillStyle = o.rim; x.fillRect(0, 0, pw, ph);
      ctx.globalAlpha = o.rimA ?? 0.8;
      ctx.drawImage(c, (o.rimDx ?? -2) * R.sx, (o.rimDy ?? -2) * R.sy);
    }
    x.fillStyle = o.color || '#05040a'; x.fillRect(0, 0, pw, ph);
    ctx.globalAlpha = o.alpha ?? 1;
    ctx.drawImage(c, 0, 0);
    ctx.restore();
    x.globalCompositeOperation = 'source-over';
  }
  /** Tint what fn draws towards a colour by amount k (e.g. turning to stone), keeping shading. */
  tinted(fn, color, k, mode = 'color') {
    const R = this.R, pw = R.pw, ph = R.ph;
    const c = offscreen(1, pw, ph), x = c.getContext('2d');
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, pw, ph);
    x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
    x.setTransform(this.ctx.getTransform());
    try { fn(x); } catch (e) { R.warn('tinted', e); }
    x.setTransform(1, 0, 0, 1, 0, 0);
    if (k > 0) {
      x.globalCompositeOperation = 'source-atop';
      x.globalAlpha = clamp(k);
      x.fillStyle = color; x.fillRect(0, 0, pw, ph);
      x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
    }
    const ctx = this.ctx;
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(c, 0, 0); ctx.restore();
  }
  /** Draw fn with a global alpha via an offscreen layer (correct even if fn sets globalAlpha itself). */
  faded(fn, a) {
    if (a <= 0.001) return;
    if (a >= 0.999) { fn(this.ctx); return; }
    const R = this.R, c = offscreen(2, R.pw, R.ph), x = c.getContext('2d');
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, R.pw, R.ph);
    x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
    x.setTransform(this.ctx.getTransform());
    try { fn(x); } catch (e) { R.warn('faded', e); }
    const ctx = this.ctx;
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = a; ctx.drawImage(c, 0, 0); ctx.restore();
  }
}

// ---------------------------------------------------------------- overlay: bars + subtitles

function drawBars(ctx, w, h, bar) {
  if (bar <= 0.5) return;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, w, bar); ctx.fillRect(0, h - bar, w, bar);
  // soft inner edge
  const g1 = ctx.createLinearGradient(0, bar, 0, bar + h * 0.04);
  g1.addColorStop(0, 'rgba(0,0,0,0.5)'); g1.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g1; ctx.fillRect(0, bar, w, h * 0.04);
  const g2 = ctx.createLinearGradient(0, h - bar, 0, h - bar - h * 0.04);
  g2.addColorStop(0, 'rgba(0,0,0,0.5)'); g2.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g2; ctx.fillRect(0, h - bar - h * 0.04, w, h * 0.04);
}

function drawSub(ctx, R, sub, t) {
  const a = Math.min(smooth((t - sub.a) / 0.35), smooth((sub.b - t) / 0.35));
  if (a <= 0) return;
  const w = R.w, h = R.h, u = Math.min(w, h);
  let text = typeof sub.text === 'function' ? sub.text(R) : sub.text;
  text = text && typeof text === 'object' ? (text[R.lang] ?? text.en) : text;
  if (!text) return;
  const fs = clamp(Math.min(u * 0.044, w * 0.052), 17, 70);
  ctx.save();
  ctx.font = `500 ${fs}px ${FONT_BODY}`;
  const maxW = R.portrait ? w * 0.88 : Math.min(w * 0.72, fs * 34);
  const lines = wrap(ctx, text, maxW);
  const lh = fs * 1.28;
  const who = sub.who ? (typeof sub.who === 'function' ? sub.who(R) : sub.who) : null;
  const whoText = who ? (typeof who === 'object' ? (who[R.lang] ?? who.en) : who) : '';
  const blockH = lines.length * lh + (whoText ? fs * 1.05 : 0);
  // place inside the lower bar if it is tall enough, else just above it
  const bottom = R.bar > blockH + fs * 0.6 ? h - (R.bar - blockH) / 2 : h - R.bar - fs * 0.9;
  let y = bottom - blockH + lh / 2;
  const top = sub.top ? R.bar + fs * 1.6 : null;
  if (top) y = top;
  // backdrop scrim when over the picture
  if (!(R.bar > blockH + fs * 0.6) || top) {
    const sw = Math.min(w, Math.max(...lines.map((l) => ctx.measureText(l).width)) + fs * 3);
    const g = ctx.createRadialGradient(w / 2, y - lh / 2 + blockH / 2, 0, w / 2, y - lh / 2 + blockH / 2, sw * 0.6);
    g.addColorStop(0, `rgba(5,4,8,${0.5 * a})`); g.addColorStop(1, 'rgba(5,4,8,0)');
    ctx.save(); ctx.translate(w / 2, y - lh / 2 + blockH / 2); ctx.scale(1, (blockH + fs) / sw * 1.2); ctx.translate(-w / 2, -(y - lh / 2 + blockH / 2));
    ctx.fillStyle = g; ctx.fillRect(w / 2 - sw, y - lh / 2 + blockH / 2 - sw, sw * 2, sw * 2);
    ctx.restore();
  }
  if (whoText) {
    softText(ctx, whoText.toUpperCase(), w / 2, y - lh * 0.1, fs * 0.62, { font: FONT_DECO, weight: 400, color: sub.whoColor || '#e8c070', alpha: a, letter: fs * 0.12 });
    y += fs * 1.05;
  }
  for (const l of lines) {
    softText(ctx, l, w / 2, y, fs, { alpha: a, italic: !!sub.italic, color: sub.color || '#f6efe0' });
    y += lh;
  }
  ctx.restore();
}

// ---------------------------------------------------------------- player

let current = null; // the film currently playing (a new playFilm stops it)

/**
 * Play a film. Resolves (never rejects) when it ends, or immediately when host.signal aborts.
 * Returns { id, completed: bool, t }.
 */
export async function playFilm(id, host, opts = {}) {
  const def = DEFS[id];
  if (!def || !host || !host.ctx) return { id, completed: false, t: 0 };
  if (current) current.stop();
  const signal = host.signal;
  if (signal && signal.aborted) return { id, completed: false, t: 0 };
  const me = { stop: () => {} };
  current = me;
  const R = {
    def, host, rm: !!host.reducedMotion, q: host.quality ?? 2, lang: 'en', name: host.playerName || '',
    w: 1, h: 1, dpr: 1, pw: 1, ph: 1, sx: 1, sy: 1, bar: 0, portrait: false, warned: new Set(),
    art: (cid) => ART.chars[cid] || null,
    warn(k, e) { if (!this.warned.has(k)) { this.warned.add(k); console.error('cinema:', k, e); } },
  };
  // load the art and fonts (bounded: a film never waits forever)
  await Promise.race([Promise.all([loadArt(def), ensureFonts()]), new Promise((r) => setTimeout(r, 4000))]);
  if (signal && signal.aborted) { if (current === me) current = null; return { id, completed: false, t: 0 }; }
  if (current !== me) return { id, completed: false, t: 0 };

  const audio = host.audio || null;
  const freeze = !!opts.freeze;
  if (audio && opts.music !== false && !freeze && def.music) { try { audio.playTrack(def.music); } catch (e) { /* ignore */ } }
  const F = new Frame(R);
  const shots = def.shots;
  const dur = def.dur;
  let t = clamp(opts.start || 0, 0, dur);
  let prevT = t;

  const render = (tt) => {
    const sz = host.size ? host.size() : { w: host.canvas.clientWidth, h: host.canvas.clientHeight, dpr: window.devicePixelRatio || 1 };
    R.w = Math.max(1, sz.w); R.h = Math.max(1, sz.h); R.dpr = sz.dpr || 1;
    const cv = host.canvas || host.ctx.canvas;
    R.pw = cv.width; R.ph = cv.height; R.sx = R.pw / R.w; R.sy = R.ph / R.h;
    R.lang = (host.lang && host.lang()) || 'en';
    R.portrait = R.h > R.w * 1.1;
    const barMax = R.portrait ? R.h * 0.075 : R.h * 0.1;
    const barK = def.bars === false ? 0 : Math.min(smooth(tt / 1.2), smooth((dur - tt) / 0.8));
    R.bar = barMax * (def.barsFull ? 1 : barK);
    const ctx = host.ctx;
    ctx.save();
    ctx.setTransform(R.sx, 0, 0, R.sy, 0, 0);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, R.w, R.h);
    // active shot
    let i = 0;
    while (i < shots.length - 1 && tt >= shots[i + 1].t0) i++;
    const s = shots[i];
    const xf = s.xf || 0;
    const drawShot = (shot, c) => {
      c.save();
      F.begin(c, tt, shot);
      try { shot.draw(F); } catch (e) { R.warn('shot ' + id + '@' + shot.t0, e); }
      c.restore();
      // per-shot fades to / from black
      const lt = tt - shot.t0;
      let fade = 0;
      if (shot.fadeIn) fade = Math.max(fade, 1 - smooth(lt / shot.fadeIn));
      if (shot.fadeOut) fade = Math.max(fade, 1 - smooth((shot.d - lt) / shot.fadeOut));
      if (fade > 0.001) { c.save(); c.globalAlpha = fade; c.fillStyle = '#000'; c.fillRect(0, 0, R.w, R.h); c.restore(); }
    };
    if (i > 0 && xf > 0 && tt < s.t0 + xf) {
      drawShot(shots[i - 1], ctx);
      const buf = offscreen(0, R.pw, R.ph), bx = buf.getContext('2d');
      bx.setTransform(1, 0, 0, 1, 0, 0); bx.clearRect(0, 0, R.pw, R.ph);
      bx.setTransform(R.sx, 0, 0, R.sy, 0, 0);
      bx.fillStyle = '#000'; bx.fillRect(0, 0, R.w, R.h);
      drawShot(s, bx);
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = smooth((tt - s.t0) / xf);
      ctx.drawImage(buf, 0, 0);
      ctx.restore();
    } else drawShot(s, ctx);
    // film grain + bars + subtitles
    if (R.q > 0) grain(ctx, R.w, R.h, tt, def.grain ?? 0.045);
    drawBars(ctx, R.w, R.h, R.bar);
    for (const sub of def.subs || []) if (tt >= sub.a && tt <= sub.b) drawSub(ctx, R, sub, tt);
    // global fade in / out
    const g = Math.max(1 - smooth(tt / (def.fadeIn ?? 0.8)), 1 - smooth((dur - tt) / (def.fadeOut ?? 0.8)));
    if (g > 0.001) { ctx.globalAlpha = g; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, R.w, R.h); ctx.globalAlpha = 1; }
    ctx.restore();
  };

  const fireCues = (a, b) => {
    if (!audio || freeze || b <= a) return;
    for (const c of def.cues || []) {
      if (c.t > a && c.t <= b) {
        try { audio.sfx(c.sfx, c.o || {}); } catch (e) { /* ignore */ }
      }
    }
  };

  return new Promise((resolve) => {
    let raf = 0, done = false, last = performance.now();
    const finish = (aborted) => {
      if (done) return;
      done = true;
      cancelAnimationFrame(raf);
      if (signal) signal.removeEventListener('abort', onAbort);
      if (current === me) current = null;
      if (aborted && audio && !freeze && opts.music !== false) { try { audio.stopMusic(0.4); } catch (e) { /* ignore */ } }
      resolve({ id, completed: !aborted, t });
    };
    const onAbort = () => finish(true);
    me.stop = () => finish(true);
    if (signal) signal.addEventListener('abort', onAbort);
    const frame = (now) => {
      if (done) return;
      const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
      last = now;
      if (!freeze) t += dt;
      if (!freeze && t >= dur) {
        t = dur;
        render(dur - 0.001);
        try { opts.onFrame && opts.onFrame(t); } catch (e) { /* ignore */ }
        finish(false);
        return;
      }
      try { render(t); } catch (e) { R.warn('render', e); }
      fireCues(prevT, t);
      prevT = t;
      try { opts.onFrame && opts.onFrame(t); } catch (e) { /* ignore */ }
      raf = requestAnimationFrame(frame);
    };
    // first frame synchronously (no black flash when seeking / freezing)
    try { render(t); } catch (e) { R.warn('render', e); }
    try { opts.onFrame && opts.onFrame(t); } catch (e) { /* ignore */ }
    raf = requestAnimationFrame(frame);
  });
}

/** Pre-load the art modules and fonts of films (optional, e.g. while the menu shows). */
export async function preloadFilms(ids = FILMS) {
  await Promise.all([ensureFonts(), ...ids.filter((i) => DEFS[i]).map((i) => loadArt(DEFS[i]))]);
}

export { rgba, lerp };
