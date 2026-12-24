// Hnefa!: application shell. Boot, render loop, layout, layers and the match
// flow (campaign levels, quick games, two players on one screen, demo mode).
import { Game, VARIANTS, ATTACKERS, DEFENDERS, DRAW, KING, sideOf } from './engine.js';
import * as C from './campaign.js';
import { Board2D } from './board2d.js';
import { resolveTheme } from './themes.js';
import { Character } from './art/character.js';
import { CHARACTERS, REGULAR_IDS } from './art/characters.js';
import { Stage, SCENES } from './art/scenes.js';
import { loadLanguages, detectLanguage, setLanguage, getLanguage, onLanguage, t, tr } from './i18n.js';
import { Store } from './store.js';
import { Input } from './input.js';
import { framed, exitToArcade } from './arcade.js';
import { audio } from './audio.js';
import * as UI from './ui.js';
import { mountFlags } from './langflags.js';
import { Fx } from './fx.js';

const $ = (s) => document.querySelector(s);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pick = (a, r = Math.random) => a[Math.floor(r() * a.length)];
const other = (side) => (side === ATTACKERS ? DEFENDERS : ATTACKERS);

class App {
  constructor() {
    this.params = new URLSearchParams(location.search);
    this.framed = framed;
    this.time = 0;
    this.stage = new Stage();
    this.board2d = new Board2D();
    this.board2d.onEvent = (name, e) => {
      const pan = e && this.w ? ((e.x / this.w) - 0.5) * 1.2 : 0;
      if (name === 'step') this.sfx('step', { pan, volume: 0.35 });
      else if (name === 'deploy') this.sfx('click', { pan, volume: 0.25 });
      else if (name === 'strike') this.sfx('axe', { pan, volume: 0.5 });
    };
    this.board3d = null;
    this.view = '2d';
    this.chars = { left: null, right: null };
    this.match = null;
    this.mode = 'menu';            // menu | play | demo | film
    this.fx = new Fx();
    this.frameTimes = [];
    this.qualityLevel = 2;
    this.bubbles = [];
    this.aiReq = 0;
    this.cursor = -1;
    this.selected = -1;
    this.paused = false;
  }

  // ------------------------------------------------------------ boot

  async boot() {
    const progress = (p, msg) => { const b = $('#boot .boot-bar i'); if (b) b.style.width = Math.round(p * 100) + '%'; if (msg) $('#boot .boot-msg').textContent = msg; };
    progress(0.1, 'Loading…');
    let server = {};
    try { server = await (await fetch('api/config', { cache: 'no-store' })).json(); } catch { server = {}; }
    this.server = server;
    this.arcade = server.arcadeMode === 'on' || (server.arcadeMode !== 'off' && this.framed) || this.params.get('arcade') === '1';
    this.canExit = this.framed || this.arcade || !!server.exitUrl;
    this.store = new Store(server);
    await loadLanguages();
    progress(0.4);
    const s = this.store.settings;
    const urlLang = this.params.get('lang');
    setLanguage(urlLang || (s.language === 'auto' ? detectLanguage(server.language) : s.language));
    onLanguage(() => { UI.refresh(this); document.title = t('app.title'); });
    document.title = t('app.title');
    mountFlags({ names: { en: 'English', sv: 'Svenska' }, draw: UI.flag, current: getLanguage, onChange: onLanguage, pick: (l) => UI.pickLanguage(this, l) });
    this.view = this.params.get('view') || s.view || '2d';

    this.bg = $('#bg'); this.bgx = this.bg.getContext('2d');
    this.gl = $('#gl');
    this.fg = $('#fg'); this.fgx = this.fg.getContext('2d');
    window.addEventListener('resize', () => this.resize());
    this.resize();

    this.input = new Input(() => this.store.settings.keys);
    this.input.on((a, e) => this.onAction(a, e));
    this._pointer();
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { audio.setMuted(true); if (this.mode === 'play' && !this.paused) UI.pause(this); }
      else audio.setMuted(!!this.store.settings.muted);
    });
    const unlock = () => { audio.unlock(); this.applyAudio(); };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock);
    this.ai = new Worker('js/ai-worker.js', { type: 'module' });
    this.ai.onmessage = (e) => this._aiReply(e.data);
    this.applyAudio();
    this.applyTheme();
    progress(0.8);

    this.stage.set('fjord', 'dusk', 3);
    this.setCharacters('sigrid', 'hild');
    requestAnimationFrame((ts) => this.loop(ts));
    if (this.view === '3d') this.setView('3d', false);
    progress(1);
    await sleep(250);
    $('#boot').classList.add('gone');
    setTimeout(() => $('#boot')?.remove(), 800);

    if (this.params.get('demo') === '1' || server.demo) return this.startDemo();
    const film = this.params.get('film');
    if (film) { await this.film(film); return UI.title(this); }
    const lvl = +this.params.get('level');
    if (lvl >= 1 && lvl <= 40) return this.startLevel(lvl, { skipFilm: this.params.get('skipfilm') === '1' });
    if (this.params.get('quick')) return this.startQuick({ variant: this.params.get('quick') });
    if (this.params.get('screen')) return UI.open(this, this.params.get('screen'));
    if (!this.store.progress.introSeen && !s.skipIntro && !server.skipIntro && this.params.get('skipintro') !== '1') {
      return UI.title(this, { pressStart: true });
    }
    UI.title(this);
  }

  // ------------------------------------------------------------ settings

  applyAudio() {
    const s = this.store.settings;
    audio.setVolumes({ master: s.masterVolume, music: s.musicVolume, sfx: s.sfxVolume });
    audio.setMuted(!!s.muted || document.hidden);
  }
  applyTheme() {
    const s = this.store.settings;
    this.theme = resolveTheme(s.theme, s);
    const root = document.documentElement;
    root.dataset.ui = s.uiTheme || 'saga';
    root.style.setProperty('--accent', this.theme.ui.accent);
    root.classList.toggle('reduced', !!s.reducedMotion);
    this.board2d.reducedMotion = !!s.reducedMotion;
    const scale = s.uiScale === 'auto' ? this.autoScale() : +s.uiScale || 1;
    root.style.setProperty('--ui-scale', String(scale));
    this.board2d.setTheme(this.theme);
    this.board2d.showCoords = s.showCoords !== false;
    if (this.board3d) this.board3d.setTheme(this.theme);
    $('#fps').hidden = !s.showFps;
  }
  /** UI scale for large screens (TVs) and small phones. */
  autoScale() {
    const m = Math.min(window.innerWidth, window.innerHeight);
    if (m >= 2000) return 2;
    if (m >= 1400) return 1.5;
    if (m >= 1000) return 1.15;
    return 1;
  }
  saveSettings() { this.store.save(); this.applyTheme(); this.applyAudio(); }
  sfx(n, o) { try { audio.sfx(n, o); } catch { /* audio not ready */ } }
  get quality() {
    const q = this.store.settings.quality;
    return q === 'low' ? 0 : q === 'medium' ? 1 : q === 'high' ? 2 : this.qualityLevel;
  }

  // ------------------------------------------------------------ layout

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    let dpr = Math.min(2, window.devicePixelRatio || 1);
    if (w * h * dpr * dpr > 9e6) dpr = Math.max(1, Math.sqrt(9e6 / (w * h)));
    this.w = w; this.h = h; this.dpr = dpr;
    for (const c of [this.bg, this.fg]) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); c.style.width = w + 'px'; c.style.height = h + 'px'; }
    this.portrait = w / h < 0.9;
    if (this.board3d) this.board3d.resize(w, h, dpr);
    this.board2d.resize?.(w, h, dpr);
    if (this.store) this.applyTheme();
    this.layout();
  }

  layout() {
    const { w, h } = this;
    const sc = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ui-scale')) || 1;
    const hudEl = document.querySelector('#hud .hud-top');
    const hudTop = Math.max((this.portrait ? 64 : 62) * sc, hudEl && hudEl.offsetHeight ? hudEl.getBoundingClientRect().bottom - 8 : 0);
    const hudBottom = (this.portrait ? 54 : 46) * sc;
    let size, x, y;
    if (this.portrait) {
      size = Math.min(w * 0.97, (h - hudTop - hudBottom) * 0.7);
      x = (w - size) / 2; y = h - hudBottom - size - 6;
      const room = y + size * 0.06 - hudTop - 6;
      this.charSlots = {
        left: { x: w * 0.25, y: y + size * 0.06, h: Math.max(80, room) },
        right: { x: w * 0.75, y: y + size * 0.06, h: Math.max(80, room) },
      };
    } else {
      size = Math.min(h - hudTop - hudBottom - 12, w * 0.58);
      x = (w - size) / 2; y = hudTop + (h - hudTop - hudBottom - size) / 2;
      const side = (w - size) / 2;
      const ch = Math.min(h * 0.72, side * 1.9);
      this.charSlots = {
        left: { x: side * 0.5, y: h * 0.9, h: ch },
        right: { x: w - side * 0.5, y: h * 0.9, h: ch },
      };
      if (side < 150) { this.charSlots.left.h *= 0.7; this.charSlots.right.h *= 0.7; }
    }
    this.boardRect = { x, y, w: size, h: size };
    this.board2d.layout(this.boardRect, { W: w, H: h });
    if (this.board3d) this.board3d.layout(this.boardRect, { W: w, H: h });
    UI.positionBubbles?.(this);
  }

  // ------------------------------------------------------------ characters & scene

  setCharacters(left, right) {
    const q = this.quality;
    this.chars.left = left && CHARACTERS[left] ? new Character(left, { quality: q }) : null;
    this.chars.right = right && CHARACTERS[right] ? new Character(right, { quality: q }) : null;
    for (const c of [this.chars.left, this.chars.right]) if (c) c.act('enter');
  }
  setScene(scene, mood = 'day', seed = 1) {
    if (!SCENES[scene]) scene = 'village';
    this.stage.set(scene, mood, seed);
    const pal = SCENES[scene].palette || {};
    document.documentElement.style.setProperty('--scene', pal.accent || '#e8b04a');
  }
  /** Shows a speech bubble from a character: kind is a lines key (greet, taunt…). */
  say(which, kind, extra) {
    const c = this.chars[which];
    if (!c || !this.store.settings.bubbles) return;
    const lines = c.art.lines && c.art.lines[kind];
    if (!lines) return;
    const arr = tr(lines);
    const text = Array.isArray(arr) ? pick(arr) : arr;
    if (!text) return;
    const secs = Math.min(5, 1.6 + text.length * 0.045);
    c.say(secs * 0.8);
    UI.bubble(this, which, text, secs, extra);
  }

  // ------------------------------------------------------------ view

  async setView(v, save = true) {
    if (v === '3d') {
      try {
        if (!this.board3d) {
          const mod = await import('./board3d.js');
          this.board3d = new mod.Board3D(this.gl);
          this.board3d.onEvent = (name) => {
            if (name === 'step') this.sfx('step', { volume: 0.35 });
            else if (name === 'swing') this.sfx('axe', { volume: 0.5 });
            else if (name === 'spawn') this.sfx('click', { volume: 0.2 });
          };
          if (this.store.settings.reducedMotion) this.board3d.setAnimSpeed?.(2);
          this.board3d.resize(this.w, this.h, this.dpr);
          this.board3d.setTheme(this.theme);
          this.board3d.setQuality?.(this.quality);
        }
        if (this.match) { this.board3d.setVariant(this.match.game.spec); this.board3d.sync(this.match.game.state()); }
        this.board3d.layout(this.boardRect, { W: this.w, H: this.h });
        this.gl.hidden = !this.match;
        this.view = '3d';
      } catch (e) {
        console.error('3D view unavailable', e);
        UI.toast(this, t('toast.no3d'));
        this.view = '2d'; this.gl.hidden = true;
      }
    } else {
      this.view = '2d';
      this.gl.hidden = true;
    }
    if (save) { this.store.settings.view = this.view; this.store.save(); }
    $('#app').style.touchAction = this.view === '3d' ? 'none' : '';
    this.refreshMarks();
    UI.hud(this);
  }
  get board() { return this.view === '3d' && this.board3d ? this.board3d : this.board2d; }
  eachBoard(f) { f(this.board2d); if (this.board3d) f(this.board3d); }

  // ------------------------------------------------------------ loop

  loop(ts) {
    requestAnimationFrame((t2) => this.loop(t2));
    const now = ts / 1000;
    let dt = this.last ? now - this.last : 0.016;
    this.last = now;
    if (dt > 0.1) dt = 0.1;
    if (this.mode === 'film') return;
    this.time += dt;
    this.input.poll(ts);
    this._quality(dt);
    const animDt = dt * (this.store.settings.animSpeed || 1);
    for (const c of [this.chars.left, this.chars.right]) if (c) c.update(dt);
    this.board2d.update(animDt);
    if (this.board3d && this.view === '3d') this.board3d.update(animDt);
    this.fx.update(dt);
    this.draw();
    if (this.mode === 'menu') this._idle(now);
  }

  draw() {
    const { w, h, dpr, bgx, fgx } = this;
    bgx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.stage.setQuality(this.quality);
    this.stage.drawBack(bgx, w, h, this.time, dpr);
    const slots = this.charSlots;
    const showChars = this.mode !== 'menu' || this.showTitleChars;
    if (showChars) {
      if (this.chars.left) this.chars.left.draw(bgx, slots.left.x, slots.left.y, slots.left.h * (this.chars.left.boss ? 1.02 : 1), false);
      if (this.chars.right) this.chars.right.draw(bgx, slots.right.x, slots.right.y, slots.right.h * (this.chars.right.boss ? 1.02 : 1), true);
    }
    fgx.setTransform(dpr, 0, 0, dpr, 0, 0);
    fgx.clearRect(0, 0, w, h);
    if (this.match && this.view === '2d') this.board2d.draw(fgx, this.time);
    if (this.match && this.view === '3d' && this.board3d) this.board3d.render(this.time);
    this.stage.drawFront(fgx, w, h, this.time);
    this.fx.draw(fgx);
  }

  _quality(dt) {
    this.frameTimes.push(dt);
    if (this.frameTimes.length >= 90) {
      const avg = this.frameTimes.reduce((a, b) => a + b, 0) / this.frameTimes.length;
      this.frameTimes.length = 0;
      if (this.store.settings.quality === 'auto') {
        if (avg > 1 / 40 && this.qualityLevel > 0) this.qualityLevel--;
        else if (avg < 1 / 57 && this.qualityLevel < 2) this.qualityLevel++;
        this.board2d.setQuality?.(this.qualityLevel);
        this.board3d?.setQuality?.(this.qualityLevel);
        for (const c of [this.chars.left, this.chars.right]) c?.setQuality(this.qualityLevel);
      }
      if (this.store.settings.showFps) $('#fps').textContent = Math.round(1 / avg) + ' fps · q' + this.quality;
    }
  }

  _idle(now) {
    const idle = this.server.demoIdle || 0;
    if (!idle || this.screen !== 'title') return;
    if (performance.now() - this.input.lastInput > idle * 1000) { this.input.lastInput = performance.now(); this.startDemo(); }
  }

  // ------------------------------------------------------------ films

  async film(id, opts = {}) {
    if (this.store.settings.films === false && !opts.force) return;
    let mod;
    try { mod = await import('./cinema.js'); } catch (e) { console.error(e); return; }
    const canvas = $('#film');
    canvas.hidden = false;
    const prevMode = this.mode;
    this.mode = 'film';
    const ac = new AbortController();
    this.filmAbort = ac;
    UI.filmOverlay(this, true, () => ac.abort());
    const size = () => {
      const w = window.innerWidth, h = window.innerHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
      return { w, h, dpr };
    };
    size();
    const host = {
      canvas, ctx: canvas.getContext('2d'), size, audio, lang: () => document.documentElement.lang || 'en',
      signal: ac.signal, reducedMotion: !!this.store.settings.reducedMotion, playerName: this.store.settings.name || '',
    };
    try { await mod.playFilm(id, host, opts); } catch (e) { console.error('film', id, e); }
    UI.filmOverlay(this, false);
    canvas.hidden = true;
    this.filmAbort = null;
    this.mode = prevMode === 'film' ? 'menu' : prevMode;
    this.last = 0;
    this.store.progress.seenFilms[id] = true;
    this.store.save();
  }

  // ------------------------------------------------------------ matches

  /** Starts a campaign level (the run must exist or is created). */
  async startLevel(level, opts = {}) {
    const P = this.store.progress;
    if (!P.run || P.run.level !== level) {
      if (!P.run) P.run = C.newRun(this.store.settings.difficulty, level, C.hearts(P.stats));
      P.run.level = level;
    }
    this.store.save();
    const L = C.LEVELS[level - 1];
    if (L.boss && !opts.skipFilm && (!P.seenFilms['boss-' + level] || opts.forceFilm)) await this.film('boss-' + level);
    const avatar = this.avatarFor(L.opponent);
    this.begin({
      kind: 'campaign', level, L, variant: L.variant, overrides: null,
      human: [L.side], opponent: L.opponent, avatar, scene: L.scene, mood: L.mood,
      skill: C.levelSkill(level, P.run.difficulty), difficulty: P.run.difficulty,
    });
  }
  avatarFor(opponent) {
    const pref = this.store.settings.avatar;
    if (pref && CHARACTERS[pref] && pref !== opponent && !CHARACTERS[pref].boss) return pref;
    return opponent === 'sigrid' ? 'orm' : 'sigrid';
  }

  /** Quick game: opts { variant, side ('defenders'|'attackers'), difficulty, players (1|2), opponent, scene, custom } */
  startQuick(opts = {}) {
    const s = this.store.settings;
    const variant = VARIANTS[opts.variant] ? opts.variant : s.variant;
    const side = (opts.side || s.side) === 'attackers' ? ATTACKERS : DEFENDERS;
    const players = opts.players || 1;
    const opponent = opts.opponent && CHARACTERS[opts.opponent] ? opts.opponent : pick(REGULAR_IDS);
    let scene = opts.scene || s.scenario;
    if (!scene || scene === 'auto') scene = CHARACTERS[opponent].boss ? pick(Object.keys(SCENES)) : (C.HOME[opponent] || 'village');
    const mood = opts.mood && opts.mood !== 'auto' ? opts.mood : (s.mood && s.mood !== 'auto' ? s.mood : pick(['day', 'day', 'dusk', 'night', 'storm']));
    const difficulty = opts.difficulty || s.difficulty;
    this.begin({
      kind: players === 2 ? 'duel' : 'quick', variant, overrides: opts.custom || (s.useCustom ? s.custom : null),
      human: players === 2 ? [ATTACKERS, DEFENDERS] : [side], opponent, avatar: this.avatarFor(opponent),
      scene, mood, skill: C.quickSkill(difficulty), difficulty,
    });
  }

  startDemo() {
    UI.closeAll(this);
    const variants = ['brandubh', 'tablut', 'copenhagen', 'fetlar', 'ardri', 'tawlbwrdd', 'grand'];
    const opp = pick(REGULAR_IDS);
    let av = pick(REGULAR_IDS); if (av === opp) av = REGULAR_IDS[(REGULAR_IDS.indexOf(opp) + 3) % REGULAR_IDS.length];
    const scenes = Object.keys(SCENES);
    this.begin({
      kind: 'demo', variant: pick(variants), human: [], opponent: opp, avatar: av,
      scene: pick(scenes), mood: pick(['day', 'dusk', 'night', 'storm', 'day']),
      skill: { depth: 2, time: 450, noise: 10, blunder: 0.04 }, difficulty: 'normal',
    });
  }

  begin(m) {
    UI.closeAll(this);
    this.cancelAI();
    const game = new Game(m.variant, m.overrides);
    const P = this.store.progress;
    const st = P.stats;
    this.match = {
      ...m, game, over: false, started: performance.now(), playerMoves: 0, captures: { [ATTACKERS]: 0, [DEFENDERS]: 0 },
      hintsLeft: m.kind === 'campaign' ? C.hints(st) : m.kind === 'demo' ? 0 : 99,
      undosLeft: m.kind === 'campaign' ? C.undos(st) : m.kind === 'demo' ? 0 : 99,
      bossHP: m.L && m.L.boss ? m.L.hp : 0, bossMax: m.L && m.L.boss ? m.L.hp : 0,
      startCount: { [ATTACKERS]: game.count(1), [DEFENDERS]: game.count(2) + 1 },
      seed: (Math.random() * 1e9) | 0,
    };
    this.mode = m.kind === 'demo' ? 'demo' : 'play';
    this.paused = false;
    this.selected = -1;
    this.cursor = m.human.length ? game.kingPos : -1;
    this.setScene(m.scene, m.mood, (m.level || 0) * 7 + 3);
    this.setCharacters(m.avatar, m.opponent);
    if (m.L && m.L.boss) this.chars.right?.setHP(1);
    this.eachBoard((b) => { b.setVariant(game.spec); b.setTheme(this.theme); b.sync(game.state()); b.setSelection(-1, []); b.setHint(-1, -1); b.setCursor(-1); });
    if (this.view === '3d' && this.board3d) this.gl.hidden = false;
    if (m.kind === 'campaign') audio.playLevel(m.level, SCENES[m.scene]?.musicStyle || m.scene, m.L.boss);
    else if (m.kind === 'demo') audio.playTrack('demo');
    else audio.playStyle(SCENES[m.scene]?.musicStyle || m.scene, m.variant.length * 31 + (m.seed & 255));
    UI.hud(this);
    this.layout();
    UI.matchIntro(this);
    setTimeout(() => { this.say('right', 'greet'); }, 900);
    this.sfx('horn');
    this.refreshMarks();
    setTimeout(() => this.next(), m.kind === 'demo' ? 1200 : 1800);
  }

  isHumanTurn() { const m = this.match; return !!m && !m.over && m.human.includes(m.game.turn); }

  /** Decides who moves next. */
  next() {
    const m = this.match;
    if (!m || m.over || this.paused) return;
    UI.hud(this);
    const busy = this.board.busy;
    if (busy) { setTimeout(() => this.next(), 120); return; }
    if (this.isHumanTurn()) {
      if (m.kind === 'duel') UI.toast(this, t(m.game.turn === ATTACKERS ? 'turn.attackers' : 'turn.defenders'), 1200);
      if (this.cursor < 0) this.cursor = this.defaultCursor();
      this.refreshMarks();
      return;
    }
    this.requestAI();
  }

  defaultCursor() {
    const g = this.match.game;
    if (g.turn === DEFENDERS) return g.kingPos;
    for (let i = 0; i < g.board.length; i++) if (sideOf(g.board[i]) === g.turn && g.legalFrom(i).length) return i;
    return 0;
  }

  requestAI() {
    const m = this.match;
    const id = ++this.aiReq;
    this.aiStarted = performance.now();
    const thinkingChar = m.kind === 'demo' ? (m.game.turn === ATTACKERS ? 'right' : 'left') : 'right';
    this.chars[thinkingChar]?.setMood('think', 1.2);
    this.ai.postMessage({ id, data: m.game.toData(), opts: { skill: m.skill, seed: m.seed + m.game.moveNo * 7919 } });
  }
  cancelAI() { this.aiReq++; }
  async _aiReply({ id, move, error }) {
    if (id !== this.aiReq || !this.match || this.match.over) return;
    if (error || !move) { console.error('AI', error); return; }
    // keep a natural rhythm: never answer instantly
    const s = this.store.settings;
    const minDelay = (this.match.kind === 'demo' ? 700 : 450) * (s.aiSpeed || 1);
    const wait = minDelay - (performance.now() - this.aiStarted);
    if (wait > 0) await sleep(wait);
    if (id !== this.aiReq || !this.match || this.match.over) return;
    while (this.paused) { await sleep(150); if (id !== this.aiReq) return; }
    this.play(move.from, move.to);
  }

  /** Plays a move (human or AI) with animations and the reactions. */
  play(from, to) {
    const m = this.match;
    if (!m || m.over) return false;
    const g = m.game;
    const mover = g.turn;
    const res = g.move(from, to);
    if (!res) { this.sfx('error'); return false; }
    const human = m.human.includes(mover);
    if (human) m.playerMoves++;
    this.selected = -1;
    this.eachBoard((b) => { b.setSelection(-1, []); b.setHint(-1, -1); });
    m.captures[mover] += res.captures.filter((_, k) => res.capturedPieces[k] !== KING).length;
    this.sfx(res.piece === KING ? 'move-k' : res.piece === 1 ? 'move-a' : 'move-d', { pan: this.panOf(to) });
    const finish = () => {
      this.eachBoard((v) => v.sync(g.state()));
      this.afterMove(res, human);
    };
    const b = this.board;
    if (b.animateMove) b.animateMove(res, finish); else { b.sync(g.state()); finish(); }
    if (res.captures.length) setTimeout(() => this.sfx(res.capturedPieces.includes(KING) ? 'capture-king' : 'capture', { pan: this.panOf(res.captures[0]) }), 420);
    UI.hud(this);
    return true;
  }
  panOf(i) { const n = this.match.game.n; return ((i % n) / (n - 1) - 0.5) * 1.2; }

  afterMove(res, human) {
    const m = this.match;
    if (!m) return;
    const g = m.game;
    this.board.sync(g.state());
    const playerChar = 'left', oppChar = 'right';
    const nCap = res.captures.length;
    if (nCap && m.kind !== 'demo') {
      if (human && m.kind !== 'duel') {
        this.chars[oppChar]?.act('hit'); this.chars[oppChar]?.setMood(Math.random() < 0.5 ? 'surprised' : 'angry', 1.5);
        this.chars[playerChar]?.setMood('happy', 1.5);
        if (Math.random() < 0.6) this.say(oppChar, 'worried');
        if (m.bossMax) this.damageBoss(nCap * C.damage(this.store.progress.stats));
      } else if (!human) {
        this.chars[oppChar]?.act('place'); this.chars[oppChar]?.setMood('taunt', 1.6);
        this.chars[playerChar]?.act('hit');
        if (Math.random() < 0.6) this.say(oppChar, 'taunt');
        if (m.bossMax && Math.random() < 0.6) { this.chars[oppChar]?.act('attack'); this.sfx('boss-attack'); }
      }
    } else if (!human && m.kind !== 'demo') {
      this.chars[oppChar]?.act('place');
    }
    if (m.kind === 'demo' && nCap) {
      const capturer = res.side === ATTACKERS ? 'right' : 'left';
      this.chars[capturer]?.act('cheer'); this.chars[capturer === 'left' ? 'right' : 'left']?.act('hit');
    }
    // danger cue: the king one move from freedom
    if (!g.winner) {
      const threat = this.kingThreat();
      audio.setIntensity(threat ? 0.9 : Math.min(0.7, g.moveNo / 160));
      if (threat && m.kind !== 'demo' && !this._warned) { this._warned = true; this.sfx('king-danger'); UI.toast(this, t(m.human.includes(DEFENDERS) && m.kind !== 'duel' ? 'toast.kingFree' : 'toast.kingThreat'), 1600); }
      if (!threat) this._warned = false;
    }
    if (g.winner) return this.endMatch(g.winner, g.reason);
    UI.hud(this);
    this.next();
  }

  /** The king could escape on his next move. */
  kingThreat() {
    const g = this.match.game;
    if (g.kingPos < 0) return false;
    const c = g.clone(); c.turn = DEFENDERS; c.winner = 0;
    return c.legalFrom(c.kingPos).some((i) => c.spec.escape === 'edge' ? c.isEdge(i) : c.isCorner(i));
  }

  damageBoss(n) {
    const m = this.match;
    m.bossHP = Math.max(1, m.bossHP - n);
    this.chars.right?.setHP(m.bossHP / m.bossMax);
    this.chars.right?.act('hit');
    this.sfx('boss-hit');
    const s = this.charSlots.right;
    this.fx.hit(s.x, s.y - s.h * 0.7, '-' + n, '#ffcf5a');
  }

  async endMatch(winner, reason) {
    const m = this.match;
    m.over = true;
    this.cancelAI();
    const g = m.game;
    const humanWon = m.human.length === 1 && winner === m.human[0];
    const draw = winner === DRAW;
    await sleep(250);
    this.board.celebrate?.(winner, reason);
    audio.setIntensity(0);
    if (m.kind === 'demo') {
      this.chars[winner === ATTACKERS ? 'right' : 'left']?.act('cheer');
      await sleep(3500);
      if (this.match === m && this.mode === 'demo') this.startDemo();
      return;
    }
    if (m.kind === 'duel') {
      this.sfx(draw ? 'draw' : 'win');
      if (!draw) this.fx.confetti(this.w, this.h, [this.theme.ui.accent, '#fff', '#c0392b']);
      await sleep(900);
      return UI.result(this, { winner, reason, duel: true });
    }
    if (draw) {
      this.sfx('draw');
      this.chars.right?.setMood('surprised', 3);
    } else if (humanWon) {
      this.sfx(reason === 'escape' ? 'escape' : 'win');
      this.chars.right?.setRestMood('sad'); this.chars.right?.act(m.bossMax ? 'defeat' : 'hit');
      this.chars.left?.act('cheer'); this.chars.left?.setMood('win', 4);
      if (m.bossMax) { this.chars.right?.setHP(0); this.sfx('boss-roar'); }
      this.say('right', 'lose');
      this.fx.confetti(this.w, this.h, [this.theme.ui.accent, '#fff6d8', this.theme.def.shield, this.theme.att.shield]);
    } else {
      this.sfx('lose');
      this.chars.right?.act('cheer'); this.chars.right?.setMood('win', 4);
      this.chars.left?.act('defeat');
      this.say('right', 'win');
    }
    await sleep(1600);
    if (m.kind === 'quick') {
      const q = this.store.progress.quick;
      q.played++; if (humanWon) q.won++;
      this.store.save();
      audio.playTrack(humanWon ? 'victory' : draw ? 'menu' : 'defeat');
      return UI.result(this, { winner, reason, humanWon, draw });
    }
    return this.campaignResult(humanWon, draw, reason);
  }

  async campaignResult(won, draw, reason) {
    const m = this.match, P = this.store.progress, run = P.run;
    const g = m.game, side = m.human[0];
    const ownLeft = side === ATTACKERS ? g.count(1) : g.count(2) + (g.kingPos >= 0 ? 1 : 0);
    const left = ownLeft / m.startCount[side];
    run.seconds = (run.seconds || 0) + Math.round((performance.now() - m.started) / 1000);
    const info = { won, draw, reason, level: m.level, boss: m.L.boss };
    if (won) {
      const gain = C.gains(m.level, run.difficulty);
      const before = { ...P.stats };
      P.stats.xp += gain.xp; P.stats.stamina += gain.stamina; P.stats.strength += gain.strength;
      const pts = C.levelScore(m.level, run.difficulty, { left, moves: m.playerMoves, heartsLeft: run.lives, captures: m.captures[side] });
      run.score += pts; run.wins++; run.best = Math.max(run.best, m.level);
      const st = C.stars(left, run.lives, run.maxLives);
      P.stars[m.level] = Math.max(P.stars[m.level] || 0, st);
      P.unlocked = Math.max(P.unlocked, Math.min(40, m.level + 1));
      Object.assign(info, { gain, before, after: { ...P.stats }, pts, stars: st, score: run.score, rankUp: C.rank(before.xp).key !== C.rank(P.stats.xp).key });
      this.store.save();
      this.sfx('levelup');
      if (m.L.boss) {
        audio.stopMusic(1);
        await sleep(600);
        await this.film(m.level === 40 ? 'ending' : 'victory-' + m.level, { force: false });
      }
      audio.playTrack('victory');
      if (m.level === 40) { info.complete = true; run.completed = true; }
    } else {
      if (!draw) run.lives--;
      run.losses += draw ? 0 : 1;
      info.lives = run.lives;
      this.store.save();
      if (run.lives <= 0) {
        info.runOver = true;
        audio.stopMusic(1);
        await this.film('defeat');
      }
      audio.playTrack(draw ? 'menu' : 'defeat');
    }
    UI.result(this, info);
  }

  /** Ends the current run: submits the score to the top 10. */
  async finishRun() {
    const P = this.store.progress, run = P.run;
    P.run = null;
    this.store.save();
    if (!run || run.score <= 0) return null;
    const entry = {
      name: this.store.settings.name || 'Viking', score: run.score, difficulty: run.difficulty,
      startLevel: run.startLevel || 1, level: run.best, wins: run.wins, losses: run.losses, seconds: Math.max(run.seconds || 0, 10 * Math.max(0, run.best - (run.startLevel || 1) + 1)),
    };
    let rankNo = 0;
    try {
      const r = await fetch('api/scores', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(entry) });
      const j = await r.json();
      if (r.ok) rankNo = j.rank || 0;
    } catch { /* offline: local list */ }
    const local = this.store.data.local;
    local.push({ ...entry, date: new Date().toISOString() });
    local.sort((a, b) => b.score - a.score);
    local.length = Math.min(local.length, 10);
    this.store.save();
    return { entry, rank: rankNo };
  }

  leaveMatch() {
    this.cancelAI();
    this.match = null;
    this.mode = 'menu';
    this.paused = false;
    this.eachBoard((b) => b.setSelection(-1, []));
    this.gl.hidden = true;
    UI.hud(this);
    document.querySelector('#bubbles').replaceChildren();
    document.querySelector('#banners').replaceChildren();
    audio.playTrack('menu');
    this.setScene('fjord', 'dusk', 3);
    this.setCharacters('sigrid', 'hild');
  }

  exit() {
    audio.stopMusic(0.3);
    if (this.framed) { setTimeout(() => exitToArcade('menu'), 350); return; }
    if (this.server.exitUrl) { setTimeout(() => { location.href = this.server.exitUrl; }, 350); }
  }

  // ------------------------------------------------------------ player input on the board

  refreshMarks() {
    const m = this.match;
    if (!m) return;
    const show = this.store.settings.showTargets !== false;
    const targets = this.selected >= 0 && show ? m.game.legalFrom(this.selected) : [];
    this.eachBoard((b) => {
      b.setSelection(this.selected, targets);
      b.setCursor(this.isHumanTurn() && this.keyboardActive ? this.cursor : -1);
    });
  }

  tapSquare(i) {
    const m = this.match;
    if (!m || m.over || this.paused) return;
    if (m.kind === 'demo') return;
    if (!this.isHumanTurn() || this.board.busy) { if (i >= 0) this.sfx('error', { volume: 0.4 }); return; }
    if (i < 0) { this.selected = -1; this.refreshMarks(); return; }
    const g = m.game;
    if (this.selected >= 0 && g.legalFrom(this.selected).includes(i)) {
      this.play(this.selected, i);
      return;
    }
    if (sideOf(g.board[i]) === g.turn) {
      if (this.selected === i) { this.selected = -1; this.sfx('click'); }
      else if (g.legalFrom(i).length) { this.selected = i; this.sfx('select'); }
      else { this.selected = -1; this.sfx('error', { volume: 0.5 }); }
    } else {
      this.selected = -1;
    }
    this.refreshMarks();
  }

  hint() {
    const m = this.match;
    if (!m || !this.isHumanTurn() || this.board.busy) return;
    if (m.hintsLeft <= 0) { UI.toast(this, t('toast.noHints')); this.sfx('error'); return; }
    m.hintsLeft--;
    this.sfx('hint');
    UI.hud(this);
    const id = ++this.aiReq;
    const w = new Worker('js/ai-worker.js', { type: 'module' });
    w.onmessage = (e) => {
      w.terminate();
      if (id !== this.aiReq || !e.data.move) return;
      const mv = e.data.move;
      this.eachBoard((b) => b.setHint(mv.from, mv.to));
      this.selected = mv.from; this.cursor = mv.from;
      this.refreshMarks();
    };
    w.postMessage({ id, data: m.game.toData(), opts: { difficulty: 'hard', skill: { time: 900 }, seed: 5 } });
  }

  undo() {
    const m = this.match;
    if (!m || m.over || m.kind === 'demo' || this.board.busy) return;
    if (m.undosLeft <= 0) { UI.toast(this, t('toast.noUndos')); this.sfx('error'); return; }
    const g = m.game;
    if (!g.history.length) return;
    this.cancelAI();
    // undo back to the human's turn
    g.undo();
    while (g.history.length && !m.human.includes(g.turn)) g.undo();
    m.undosLeft--;
    this.selected = -1;
    this.eachBoard((b) => { b.sync(g.state()); b.setHint(-1, -1); });
    this.sfx('undo');
    this.refreshMarks();
    UI.hud(this);
    if (!this.isHumanTurn()) this.next();
  }

  moveCursor(dx, dy) {
    const m = this.match;
    if (!m) return;
    const n = m.game.n;
    if (this.cursor < 0) this.cursor = this.defaultCursor();
    let x = this.cursor % n, y = (this.cursor / n) | 0;
    // 3D camera may be rotated: let the board map the keys
    if (this.view === '3d' && this.board3d?.mapDirection) [dx, dy] = this.board3d.mapDirection(dx, dy);
    x = Math.max(0, Math.min(n - 1, x + dx)); y = Math.max(0, Math.min(n - 1, y + dy));
    this.cursor = y * n + x;
    this.keyboardActive = true;
    this.sfx('click', { volume: 0.25 });
    this.refreshMarks();
  }

  onAction(a, e) {
    if (UI.handleAction(this, a, e)) return true;
    if (a === 'mute') { this.store.settings.muted = !this.store.settings.muted; this.saveSettings(); UI.hud(this); UI.toast(this, t(this.store.settings.muted ? 'toast.muted' : 'toast.unmuted')); return true; }
    if (a === 'fullscreen') { UI.toggleFullscreen(this); return true; }
    if (a === 'help') { UI.open(this, 'help'); return true; }
    if (this.mode === 'demo') { if (a !== 'any') { this.leaveMatch(); UI.title(this); } return true; }
    if (this.mode !== 'play' || !this.match) return false;
    switch (a) {
      case 'up': this.moveCursor(0, -1); return true;
      case 'down': this.moveCursor(0, 1); return true;
      case 'left': this.moveCursor(-1, 0); return true;
      case 'right': this.moveCursor(1, 0); return true;
      case 'select': this.keyboardActive = true; this.tapSquare(this.cursor); return true;
      case 'cancel': this.selected = -1; this.eachBoard((b) => b.setHint(-1, -1)); this.refreshMarks(); return true;
      case 'hint': this.hint(); return true;
      case 'undo': this.undo(); return true;
      case 'view': this.setView(this.view === '2d' ? '3d' : '2d'); return true;
      case 'camera': if (this.view === '3d') this.board3d?.cycleCamera?.(); return true;
      case 'pause': UI.pause(this); return true;
      default: return false;
    }
  }

  _pointer() {
    const target = $('#app');
    let down = null;
    const touches = new Map();
    let pinchD = 0;
    const span = () => { const [a, b] = [...touches.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
    const lift = (e) => { touches.delete(e.pointerId); if (touches.size < 2) pinchD = 0; };
    target.addEventListener('pointercancel', lift);
    target.addEventListener('pointerup', lift);
    target.addEventListener('pointermove', (e) => {
      if (!touches.has(e.pointerId)) return;
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touches.size === 2 && this.view === '3d' && this.board3d?.pinch) {
        const d = span();
        if (pinchD > 0 && d > 0) this.board3d.pinch(d / pinchD);
        pinchD = d;
        if (down) down.moved = true;
      }
    });
    target.addEventListener('pointerdown', (e) => {
      if (e.target.closest('#ui, #hud, .bubble, button')) return;
      if (e.pointerType === 'touch') { touches.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (touches.size === 2) pinchD = span(); }
      down = { x: e.clientX, y: e.clientY, t: performance.now(), moved: false };
      if (this.view === '3d' && this.board3d?.pointerDown) this.board3d.pointerDown(e.clientX, e.clientY);
    });
    target.addEventListener('pointermove', (e) => {
      if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) down.moved = true;
      if (this.view === '3d' && this.board3d?.pointerMove && down) this.board3d.pointerMove(e.clientX, e.clientY);
      if (!this.match || e.pointerType === 'touch') return;
      const i = this.board.pick(e.clientX, e.clientY);
      this.board.setHover(i);
      this.keyboardActive = false;
    });
    target.addEventListener('pointerup', (e) => {
      if (!down) return;
      const d = down; down = null;
      if (this.view === '3d') this.board3d?.pointerUp?.();
      if (d.moved && this.view === '3d') return;
      if (e.target.closest('#ui, #hud, .bubble, button')) return;
      if (this.mode === 'demo') { this.leaveMatch(); UI.title(this); return; }
      if (!this.match) return;
      this.keyboardActive = false;
      const i = this.board.pick(e.clientX, e.clientY);
      this.tapSquare(i);
    });
    target.addEventListener('wheel', (e) => { if (this.view === '3d' && this.match) this.board3d?.wheel?.(e.deltaY); }, { passive: true });
  }
}

const app = new App();
window.hnefa = app; // for debugging and the screenshot script
app.boot().catch((e) => {
  console.error(e);
  const m = document.querySelector('#boot .boot-msg');
  if (m) m.textContent = 'Error · Fel: ' + e.message;
});
