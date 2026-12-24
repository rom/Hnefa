// Hnefa!: DOM user interface. Title screen, campaign map, quick game setup,
// settings, built-in help, top 10, pause menu, results, HUD, speech bubbles
// and toasts. Everything is built with createElement (strict CSP: no inline
// styles or scripts in markup).
import { VARIANTS, VARIANT_IDS, CUSTOM_OPTIONS, ATTACKERS, DEFENDERS, DRAW, makeSpec } from './engine.js';
import * as C from './campaign.js';
import { THEMES, THEME_IDS } from './themes.js';
import { CHARACTERS, REGULAR_IDS, BOSS_IDS } from './art/characters.js';
import { SCENES, SCENE_IDS, MOODS } from './art/scenes.js';
import { t, tr, getLanguage, setLanguage, LANGS, num, dateFmt } from './i18n.js';
import { ACTIONS, DEFAULT_KEYS } from './store.js';
import { keyLabel } from './input.js';
import { audio } from './audio.js';
import { showFlags } from './langflags.js';

const $ = (s, r = document) => r.querySelector(s);
const ui = () => $('#ui');

// ------------------------------------------------------------ DOM helpers

export function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k === 'style') Object.assign(el.style, v);
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, v);
  }
  for (const c of kids.flat(3)) if (c != null && c !== false) el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return el;
}
const svgNS = 'http://www.w3.org/2000/svg';
function s(tag, attrs = {}, ...kids) {
  const el = document.createElementNS(svgNS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  for (const c of kids) el.append(c);
  return el;
}

/** Flag icons for the language picker. */
export function flag(lang) {
  if (lang === 'sv') {
    return s('svg', { viewBox: '0 0 16 10', class: 'flag', 'aria-hidden': 'true' },
      s('rect', { width: 16, height: 10, fill: '#006aa7' }), s('rect', { x: 5, width: 2, height: 10, fill: '#fecc00' }), s('rect', { y: 4, width: 16, height: 2, fill: '#fecc00' }));
  }
  return s('svg', { viewBox: '0 0 60 30', class: 'flag', 'aria-hidden': 'true' },
    s('rect', { width: 60, height: 30, fill: '#012169' }),
    s('path', { d: 'M0,0 L60,30 M60,0 L0,30', stroke: '#fff', 'stroke-width': 6 }),
    s('path', { d: 'M0,0 L60,30 M60,0 L0,30', stroke: '#c8102e', 'stroke-width': 2 }),
    s('path', { d: 'M30,0 V30 M0,15 H60', stroke: '#fff', 'stroke-width': 10 }),
    s('path', { d: 'M30,0 V30 M0,15 H60', stroke: '#c8102e', 'stroke-width': 6 }));
}

function btn(label, onclick, o = {}) {
  return h('button', { class: 'btn ' + (o.cls || ''), type: 'button', onclick: (e) => { sfxClick(); onclick(e); }, title: o.title, 'aria-label': o.aria || null, disabled: o.disabled, dataset: o.data },
    o.icon ? h('span', { class: 'ico', 'aria-hidden': 'true', text: o.icon }) : null, h('span', { class: 'lbl', text: label }), o.sub ? h('small', { text: o.sub }) : null);
}
function sfxClick() { try { audio.sfx('click'); } catch { /* not ready */ } }

export function pickLanguage(app, l) {
  sfxClick();
  app.store.settings.language = l;
  app.store.save();
  setLanguage(l);
}
function langPicker(app) {
  return h('div', { class: 'langs', role: 'group', 'aria-label': t('settings.language') },
    LANGS.map((l) => h('button', {
      type: 'button', class: 'lang' + (getLanguage() === l ? ' on' : ''), title: t('lang.' + l), 'aria-label': t('lang.' + l), 'aria-pressed': getLanguage() === l ? 'true' : 'false',
      onclick: () => pickLanguage(app, l),
    }, flag(l), h('span', { text: l.toUpperCase() }))));
}

function select(value, options, onchange, labelFor = (v) => v) {
  return h('select', { class: 'sel', onchange: (e) => onchange(e.target.value) },
    options.map((o) => h('option', { value: String(o), selected: String(o) === String(value), text: labelFor(o) })));
}
function slider(value, min, max, step, onchange) {
  return h('input', { type: 'range', min, max, step, value, class: 'slider', oninput: (e) => onchange(+e.target.value) });
}
function toggle(value, onchange) {
  return h('button', { type: 'button', class: 'tgl' + (value ? ' on' : ''), role: 'switch', 'aria-checked': value ? 'true' : 'false',
    onclick: (e) => { sfxClick(); const v = !e.currentTarget.classList.contains('on'); e.currentTarget.classList.toggle('on', v); e.currentTarget.setAttribute('aria-checked', v ? 'true' : 'false'); onchange(v); } },
  h('i'));
}
function row(label, control, hint) {
  return h('label', { class: 'row' }, h('span', { class: 'row-l' }, label, hint ? h('small', { text: hint }) : null), control);
}
function tabs(names, current, onpick) {
  return h('div', { class: 'tabs', role: 'tablist' }, names.map(([id, label]) =>
    h('button', { type: 'button', role: 'tab', class: 'tab' + (id === current ? ' on' : ''), 'aria-selected': id === current ? 'true' : 'false', onclick: () => { sfxClick(); onpick(id); } }, label)));
}

/** Rune-border panel. */
function panel(cls, ...kids) {
  return h('div', { class: 'dialog ' + cls, role: 'dialog', 'aria-modal': 'true' }, h('div', { class: 'knot tl' }), h('div', { class: 'knot tr' }), h('div', { class: 'knot bl' }), h('div', { class: 'knot br' }), ...kids);
}

/** Shows a screen. redraw builds it again (after a change of language). */
function show(app, name, el, back, redraw) {
  const root = ui();
  root.replaceChildren(el);
  root.className = 'open screen-' + name;
  app.screen = name;
  app.screenBack = back || null;
  app.screenRedraw = redraw || null;
  showFlags(true);
  app.input.lastInput = performance.now();
  requestAnimationFrame(() => {
    const f = el.querySelector('[autofocus]') || el.querySelector('.btn.primary, .btn, button, select, input');
    f?.focus({ preventScroll: true });
  });
}
export function closeAll(app) {
  ui().replaceChildren();
  ui().className = '';
  app.screen = null;
  app.screenBack = null;
  app.screenRedraw = null;
  showFlags(false);
}

/** Re-renders the current screen (language change). */
export function refresh(app) {
  const cur = app.screen;
  if (app.match) hud(app);
  if (!cur) return;
  if (app.screenRedraw) return app.screenRedraw();
  if (cur === 'title') return title(app);
  if (cur === 'pause') return pause(app);
  if (cur === 'result' && app.lastResult) return result(app, app.lastResult);
  open(app, cur, app.screenArgs);
}

export function open(app, name, args) {
  app.screenArgs = args;
  const back = app.match && !app.match.over ? () => pause(app) : () => title(app);
  switch (name) {
    case 'campaign': return campaign(app);
    case 'difficulty': return difficultyPick(app, args);
    case 'quick': return quick(app, args || {});
    case 'duel': return quick(app, { ...(args || {}), players: 2 });
    case 'settings': return settings(app, args || 'general', back);
    case 'help': return help(app, args || 'howto', back);
    case 'top10': return top10(app, args || 'all', back);
    case 'credits': return credits(app, back);
    default: return title(app);
  }
}

// ------------------------------------------------------------ title

export function title(app, o = {}) {
  app.leaveMatch && app.match && app.leaveMatch();
  if (!app.match) audio.playTrack('title');
  app.showTitleChars = true;
  const P = app.store.progress;
  const hasRun = !!P.run;
  const logo = h('div', { class: 'logo' },
    h('div', { class: 'logo-runes', 'aria-hidden': 'true', text: 'ᚺᚾᛖᚠᚨ ᛏᚨᚠᛚ' }),
    h('h1', { class: 'logo-title', text: 'Hnefa!' }),
    h('div', { class: 'logo-sub', text: t('title.tagline') }));
  if (o.pressStart) {
    const start = async () => {
      audio.unlock();
      P.introSeen = true; app.store.save();
      await app.film('intro');
      title(app);
    };
    const el = h('div', { class: 'title press' }, logo,
      h('button', { class: 'btn primary press-start', type: 'button', autofocus: true, onclick: start }, t('title.pressStart')),
      h('button', { class: 'btn ghost', type: 'button', onclick: () => { P.introSeen = true; app.store.save(); title(app); } }, t('title.skipIntro')));
    return show(app, 'title', el, null, () => title(app, o));
  }
  const items = [
    hasRun ? btn(t('menu.continue'), () => app.startLevel(P.run.level), { cls: 'primary', icon: '⚔', sub: t('menu.continueSub', { level: P.run.level, lives: P.run.lives }) }) : null,
    btn(t('menu.campaign'), () => open(app, 'campaign'), { cls: hasRun ? '' : 'primary', icon: 'ᛟ', sub: t('menu.campaignSub') }),
    btn(t('menu.quick'), () => open(app, 'quick'), { icon: '♜', sub: t('menu.quickSub') }),
    btn(t('menu.duel'), () => open(app, 'duel'), { icon: '⚔', sub: t('menu.duelSub') }),
    btn(t('menu.demo'), () => app.startDemo(), { icon: '▶', sub: t('menu.demoSub') }),
    h('div', { class: 'menu-row' },
      btn(t('menu.top10'), () => open(app, 'top10'), { icon: '🏆', cls: 'small' }),
      btn(t('menu.help'), () => open(app, 'help'), { icon: '?', cls: 'small' }),
      btn(t('menu.settings'), () => open(app, 'settings'), { icon: '⚙', cls: 'small' })),
    app.canExit ? btn(app.framed || app.arcade ? t('menu.exitArcade') : t('menu.exit'), () => app.exit(), { cls: 'ghost', icon: '⏏' }) : null,
  ];
  const st = P.stats, rk = C.rank(st.xp);
  const stats = h('div', { class: 'title-stats' },
    h('span', { class: 'rank', text: t('rank.' + rk.key) }),
    h('span', {}, h('b', { text: 'XP ' }), num(st.xp)),
    h('span', {}, h('b', { text: t('stat.stamina') + ' ' }), st.stamina),
    h('span', {}, h('b', { text: t('stat.strength') + ' ' }), st.strength));
  const el = h('div', { class: 'title' },
    h('div', { class: 'title-top' }, h('button', { class: 'icon-btn', type: 'button', title: t('hud.fullscreen'), 'aria-label': t('hud.fullscreen'), onclick: () => toggleFullscreen(app) }, '⛶')),
    logo, h('nav', { class: 'menu' }, items), stats,
    h('div', { class: 'title-foot', text: 'v' + (app.server.version || 'dev') + ' · ' + t('title.footer') }));
  show(app, 'title', el);
}

// ------------------------------------------------------------ campaign map

function campaign(app) {
  const P = app.store.progress;
  const chapters = [0, 1, 2, 3].map((c) => {
    const levels = C.LEVELS.slice(c * 10, c * 10 + 10).map((L) => {
      const locked = L.level > P.unlocked;
      const stars = P.stars[L.level] || 0;
      const ch = CHARACTERS[L.opponent];
      const node = h('button', {
        type: 'button', class: 'lvl' + (L.boss ? ' boss' : '') + (L.mega ? ' mega' : '') + (locked ? ' locked' : '') + (P.run && P.run.level === L.level ? ' current' : ''),
        disabled: locked, title: tr(ch.name) + ' · ' + tr(VARIANTS[L.variant].name),
        onclick: () => levelInfo(app, L),
      }, h('span', { class: 'lvl-no', text: L.level }), h('span', { class: 'lvl-stars', text: '★'.repeat(stars) + '☆'.repeat(3 - stars) }));
      node.style.setProperty('--c', ch.color || '#c90');
      return node;
    });
    return h('section', { class: 'chapter' },
      h('h3', {}, h('span', { class: 'ch-no', text: t('campaign.chapter', { n: c + 1 }) }), ' ', t('campaign.ch' + (c + 1))),
      h('div', { class: 'lvls' }, levels));
  });
  const st = P.stats, rk = C.rank(st.xp);
  const el = panel('campaign',
    h('h2', { text: t('campaign.title') }),
    h('div', { class: 'statbar' },
      h('span', { class: 'rank', text: t('rank.' + rk.key) }),
      h('div', { class: 'xpbar', title: rk.next ? `${num(st.xp)} / ${num(rk.next)}` : num(st.xp) }, h('i', { style: { width: Math.round(rk.progress * 100) + '%' } })),
      h('span', {}, 'XP ', h('b', { text: num(st.xp) })),
      h('span', {}, t('stat.stamina') + ' ', h('b', { text: st.stamina })),
      h('span', {}, t('stat.strength') + ' ', h('b', { text: st.strength })),
      P.run ? h('span', { class: 'run' }, t('campaign.run', { score: num(P.run.score), lives: '🛡'.repeat(Math.max(0, P.run.lives)), diff: t('diff.' + P.run.difficulty) })) : null),
    h('div', { class: 'chapters' }, chapters),
    h('div', { class: 'actions' },
      P.run ? btn(t('menu.continue'), () => app.startLevel(P.run.level), { cls: 'primary' }) : btn(t('campaign.newRun'), () => open(app, 'difficulty', { level: 1 }), { cls: 'primary' }),
      P.run ? btn(t('campaign.abandon'), () => confirmBox(app, 'campaign.abandonQ', async () => { await app.finishRun(); campaign(app); }), { cls: 'ghost' }) : null,
      btn(t('menu.back'), () => title(app), { cls: 'ghost' })));
  show(app, 'campaign', el, () => title(app));
}

function levelInfo(app, L) {
  const P = app.store.progress;
  const ch = CHARACTERS[L.opponent];
  const v = VARIANTS[L.variant];
  const start = () => {
    if (P.run && P.run.level !== L.level && L.level > P.run.level) { P.run.level = L.level; app.store.save(); }
    if (!P.run) return open(app, 'difficulty', { level: L.level });
    P.run.level = L.level; app.store.save();
    app.startLevel(L.level);
  };
  const portrait = h('canvas', { class: 'portrait', width: 220, height: 220 });
  drawPortrait(portrait, L.opponent);
  const el = panel('level-info',
    h('h2', {}, t('campaign.level', { n: L.level }), L.boss ? h('span', { class: 'badge boss', text: L.mega ? t('campaign.megaboss') : t('campaign.boss') }) : null),
    h('div', { class: 'li-body' }, portrait,
      h('div', {},
        h('h3', { text: tr(ch.name) }), h('div', { class: 'muted', text: tr(ch.title) }), h('p', { text: tr(ch.bio) }),
        h('dl', {},
          h('dt', { text: t('quick.variant') }), h('dd', { text: tr(v.name) }),
          h('dt', { text: t('quick.side') }), h('dd', { text: t(L.side === DEFENDERS ? 'side.defenders' : 'side.attackers') }),
          h('dt', { text: t('quick.scene') }), h('dd', { text: tr(SCENES[L.scene]?.name) + ' · ' + t('mood.' + L.mood) })),
        h('p', { class: 'goal', text: t(L.side === DEFENDERS ? 'goal.defenders.' + v.escape : 'goal.attackers') }))),
    h('div', { class: 'actions' },
      btn(t('campaign.fight'), start, { cls: 'primary', icon: '⚔' }),
      L.boss && P.seenFilms['boss-' + L.level] ? btn(t('campaign.watchFilm'), async () => { closeAll(app); await app.film('boss-' + L.level, { force: true }); levelInfo(app, L); }, { cls: 'ghost', icon: '▶' }) : null,
      btn(t('menu.back'), () => campaign(app), { cls: 'ghost' })));
  show(app, 'level-info', el, () => campaign(app), () => levelInfo(app, L));
}

function drawPortrait(canvas, id, size = 220) {
  import('./art/character.js').then(({ Character }) => {
    try {
      const c = new Character(id, { quality: 2 });
      const ctx = canvas.getContext('2d');
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = size * dpr; canvas.height = size * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const g = ctx.createRadialGradient(size / 2, size * 0.4, 10, size / 2, size / 2, size * 0.7);
      g.addColorStop(0, '#4a3a28'); g.addColorStop(1, '#1a120a');
      ctx.fillStyle = g; ctx.fillRect(0, 0, size, size);
      c.update(0.016);
      c.portrait(ctx, size / 2, size / 2, size * 0.48);
    } catch (e) { console.error(e); }
  });
}

function difficultyPick(app, args = {}) {
  const S = app.store.settings;
  const el = panel('difficulty',
    h('h2', { text: t('campaign.newRun') }),
    h('p', { class: 'muted', text: t('campaign.newRunText') }),
    h('div', { class: 'diffs' }, C.DIFFICULTIES.map((d) => btn(t('diff.' + d), () => {
      S.difficulty = d; app.store.save();
      const P = app.store.progress;
      P.run = C.newRun(d, args.level || 1, C.hearts(P.stats));
      app.store.save();
      app.startLevel(args.level || 1);
    }, { cls: 'diff d-' + d + (S.difficulty === d ? ' primary' : ''), sub: t('diff.' + d + '.sub') }))),
    h('div', { class: 'actions' }, btn(t('menu.back'), () => campaign(app), { cls: 'ghost' })));
  show(app, 'difficulty', el, () => campaign(app), () => difficultyPick(app, args));
}

// ------------------------------------------------------------ quick game

function quick(app, o) {
  const S = app.store.settings;
  const st = { variant: S.variant, side: S.side, difficulty: S.difficulty, opponent: 'random', scene: S.scenario, mood: S.mood || 'auto', players: o.players || 1, ...o };
  const custom = { ...makeSpec(st.variant), ...S.custom };
  const render = () => {
    const v = VARIANTS[st.variant];
    const opts = Object.entries(CUSTOM_OPTIONS).map(([k, vals]) => row(t('rule.' + k), select(String(custom[k]), vals.map(String), (val) => {
      custom[k] = val === 'true' ? true : val === 'false' ? false : /^\d+$/.test(val) ? +val : val;
      S.custom = Object.fromEntries(Object.keys(CUSTOM_OPTIONS).map((kk) => [kk, custom[kk]])); app.store.save();
    }, (x) => t('rule.' + k + '.' + x))));
    const el = panel('quick',
      h('h2', { text: st.players === 2 ? t('menu.duel') : t('menu.quick') }),
      h('div', { class: 'variants' }, VARIANT_IDS.map((id) => {
        const vv = VARIANTS[id];
        return h('button', { type: 'button', class: 'variant' + (id === st.variant ? ' on' : ''), onclick: () => { sfxClick(); st.variant = id; Object.assign(custom, makeSpec(id), S.custom && S.useCustom ? S.custom : {}); render(); } },
          miniBoard(vv), h('b', { text: tr(vv.name) }), h('small', { text: `${vv.n}×${vv.n} · ` + t('escape.' + vv.escape) }));
      })),
      h('p', { class: 'vdesc', text: tr(v.desc) }),
      h('div', { class: 'grid2' },
        st.players === 1 ? row(t('quick.side'), select(st.side, ['defenders', 'attackers'], (x) => { st.side = x; }, (x) => t('side.' + x))) : null,
        st.players === 1 ? row(t('quick.difficulty'), select(st.difficulty, C.DIFFICULTIES, (x) => { st.difficulty = x; }, (x) => t('diff.' + x))) : null,
        st.players === 1 ? row(t('quick.opponent'), select(st.opponent, ['random', ...REGULAR_IDS, ...BOSS_IDS], (x) => { st.opponent = x; }, (x) => x === 'random' ? t('quick.random') : tr(CHARACTERS[x].name))) : null,
        row(t('quick.scene'), select(st.scene, ['auto', ...SCENE_IDS], (x) => { st.scene = x; }, (x) => x === 'auto' ? t('quick.auto') : tr(SCENES[x].name))),
        row(t('quick.mood'), select(st.mood, ['auto', ...MOODS], (x) => { st.mood = x; }, (x) => x === 'auto' ? t('quick.auto') : t('mood.' + x))),
        row(t('quick.custom'), toggle(!!S.useCustom, (x) => { S.useCustom = x; app.store.save(); render(); }))),
      S.useCustom ? h('div', { class: 'custom grid2' }, opts) : null,
      h('div', { class: 'actions' },
        btn(t('quick.start'), () => {
          Object.assign(S, { variant: st.variant, side: st.side, difficulty: st.difficulty }); app.store.save();
          app.startQuick({ ...st, opponent: st.opponent === 'random' ? null : st.opponent, custom: S.useCustom ? S.custom : null });
        }, { cls: 'primary', icon: '⚔' }),
        btn(t('menu.back'), () => title(app), { cls: 'ghost' })));
    show(app, st.players === 2 ? 'duel' : 'quick', el, () => title(app), render);
  };
  render();
}

/** Tiny board diagram of a variant's starting position. */
function miniBoard(v) {
  const n = v.n, sz = 64, c = sz / n;
  const kids = [s('rect', { width: sz, height: sz, rx: 3, class: 'mb-bg' })];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const ch = v.layout[y][x];
    const center = x === (n - 1) / 2 && y === (n - 1) / 2;
    const corner = v.escape === 'corner' && (x === 0 || x === n - 1) && (y === 0 || y === n - 1);
    if (center || corner) kids.push(s('rect', { x: x * c, y: y * c, width: c, height: c, class: 'mb-sp' }));
    if (ch !== '.') kids.push(s('circle', { cx: x * c + c / 2, cy: y * c + c / 2, r: c * (ch === 'k' ? 0.48 : 0.36), class: 'mb-' + ch }));
  }
  return s('svg', { viewBox: `0 0 ${sz} ${sz}`, class: 'mini', 'aria-hidden': 'true' }, ...kids);
}

// ------------------------------------------------------------ settings

function settings(app, tab, back) {
  const S = app.store.settings;
  const save = () => app.saveSettings();
  const pages = {
    general: () => [
      row(t('settings.language'), langPicker(app)),
      row(t('settings.name'), h('input', { class: 'txt', maxlength: 16, value: S.name, placeholder: t('settings.namePh'), oninput: (e) => { S.name = e.target.value.replace(/[^\p{L}\p{N} _.-]/gu, '').slice(0, 16); app.store.save(); } })),
      row(t('settings.difficulty'), select(S.difficulty, C.DIFFICULTIES, (x) => { S.difficulty = x; save(); }, (x) => t('diff.' + x))),
      row(t('settings.avatar'), select(S.avatar || 'sigrid', REGULAR_IDS, (x) => { S.avatar = x; save(); }, (x) => tr(CHARACTERS[x].name))),
      row(t('settings.aiSpeed'), select(String(S.aiSpeed), ['0.25', '0.5', '1', '2', '4'], (x) => { S.aiSpeed = +x; save(); }, (x) => t('speed.' + x))),
      row(t('settings.animSpeed'), select(String(S.animSpeed), ['0.5', '1', '1.5', '2'], (x) => { S.animSpeed = +x; save(); }, (x) => '×' + x)),
      row(t('settings.bubbles'), toggle(S.bubbles, (x) => { S.bubbles = x; save(); })),
      row(t('settings.films'), toggle(S.films !== false, (x) => { S.films = x; save(); })),
      row(t('settings.skipIntro'), toggle(S.skipIntro, (x) => { S.skipIntro = x; save(); })),
    ],
    display: () => [
      row(t('settings.view'), select(S.view, ['2d', '3d'], (x) => { app.setView(x); }, (x) => x.toUpperCase())),
      row(t('settings.theme'), select(S.theme, THEME_IDS, (x) => { S.theme = x; save(); }, (x) => tr(THEMES[x].name))),
      row(t('settings.uiTheme'), select(S.uiTheme, ['saga', 'parchment', 'night', 'contrast'], (x) => { S.uiTheme = x; save(); }, (x) => t('uitheme.' + x))),
      row(t('settings.attColor'), colorPick(S.attColor || THEMES[S.theme].att.shield, (x) => { S.attColor = x; save(); }, () => { S.attColor = ''; save(); settings(app, 'display', back); })),
      row(t('settings.defColor'), colorPick(S.defColor || THEMES[S.theme].def.shield, (x) => { S.defColor = x; save(); }, () => { S.defColor = ''; save(); settings(app, 'display', back); })),
      row(t('settings.accent'), colorPick(S.accent || THEMES[S.theme].ui.accent, (x) => { S.accent = x; save(); }, () => { S.accent = ''; save(); settings(app, 'display', back); })),
      row(t('settings.scenario'), select(S.scenario, ['auto', ...SCENE_IDS], (x) => { S.scenario = x; save(); }, (x) => x === 'auto' ? t('quick.auto') : tr(SCENES[x].name))),
      row(t('settings.uiScale'), select(String(S.uiScale), ['auto', '0.9', '1', '1.15', '1.3', '1.6', '2'], (x) => { S.uiScale = x; save(); app.layout(); }, (x) => x === 'auto' ? t('quick.auto') : Math.round(x * 100) + ' %')),
      row(t('settings.quality'), select(S.quality, ['auto', 'low', 'medium', 'high'], (x) => { S.quality = x; save(); }, (x) => t('quality.' + x))),
      row(t('settings.coords'), toggle(S.showCoords !== false, (x) => { S.showCoords = x; save(); })),
      row(t('settings.targets'), toggle(S.showTargets !== false, (x) => { S.showTargets = x; save(); })),
      row(t('settings.reducedMotion'), toggle(S.reducedMotion, (x) => { S.reducedMotion = x; save(); })),
      row(t('settings.fps'), toggle(S.showFps, (x) => { S.showFps = x; save(); })),
    ],
    audio: () => [
      row(t('settings.master'), slider(S.masterVolume, 0, 1, 0.05, (x) => { S.masterVolume = x; save(); })),
      row(t('settings.music'), slider(S.musicVolume, 0, 1, 0.05, (x) => { S.musicVolume = x; save(); })),
      row(t('settings.sfx'), slider(S.sfxVolume, 0, 1, 0.05, (x) => { S.sfxVolume = x; save(); audio.sfx('select'); })),
      row(t('settings.mute'), toggle(S.muted, (x) => { S.muted = x; save(); })),
    ],
    controls: () => [
      h('p', { class: 'muted', text: t('settings.keysHelp') }),
      ...ACTIONS.map((a) => h('div', { class: 'row keyrow' }, h('span', { class: 'row-l', text: t('action.' + a) }),
        h('span', { class: 'keys' }, [0, 1].map((slot) => h('button', {
          type: 'button', class: 'key', onclick: (e) => {
            const b = e.currentTarget; b.classList.add('wait'); b.textContent = t('settings.pressKey');
            app.input.capture = (code) => {
              if (code !== 'Escape' || a === 'pause') {
                for (const other of ACTIONS) S.keys[other] = (S.keys[other] || []).filter((c) => c !== code);
                const list = (S.keys[a] || []).slice(); list[slot] = code; S.keys[a] = list.filter(Boolean);
                app.store.save();
              }
              settings(app, 'controls', back);
            };
          },
        }, keyLabel((S.keys[a] || [])[slot])))))),
      h('div', { class: 'actions' }, btn(t('settings.resetKeys'), () => { S.keys = structuredClone(DEFAULT_KEYS); app.store.save(); settings(app, 'controls', back); }, { cls: 'ghost' })),
      h('p', { class: 'muted', text: t('settings.gamepad') }),
    ],
    data: () => [
      h('p', { class: 'muted', text: t('settings.dataText') }),
      h('div', { class: 'actions' },
        btn(t('settings.resetProgress'), () => confirmBox(app, 'settings.resetProgressQ', () => { app.store.resetProgress(); settings(app, 'data', back); toast(app, t('toast.reset')); }), { cls: 'danger' }),
        btn(t('settings.resetSettings'), () => confirmBox(app, 'settings.resetSettingsQ', () => { app.store.resetSettings(); app.saveSettings(); settings(app, 'data', back); toast(app, t('toast.reset')); }), { cls: 'danger' })),
    ],
  };
  const el = panel('settings',
    h('h2', { text: t('menu.settings') }),
    tabs([['general', t('settings.tab.general')], ['display', t('settings.tab.display')], ['audio', t('settings.tab.audio')], ['controls', t('settings.tab.controls')], ['data', t('settings.tab.data')]], tab, (x) => settings(app, x, back)),
    h('div', { class: 'tabpage' }, pages[tab]()),
    h('div', { class: 'actions' }, btn(t('menu.back'), () => (back ? back() : title(app)), { cls: 'primary' })));
  app.screenArgs = tab;
  show(app, 'settings', el, back, () => settings(app, tab, back));
}
function colorPick(value, onchange, onreset) {
  return h('span', { class: 'color' }, h('input', { type: 'color', value: /^#[0-9a-f]{6}$/i.test(value) ? value : '#888888', oninput: (e) => onchange(e.target.value) }),
    h('button', { type: 'button', class: 'mini-btn', onclick: onreset, title: t('settings.default') }, '↺'));
}

// ------------------------------------------------------------ help

function help(app, tab, back) {
  const S = app.store.settings;
  const para = (key) => t(key).split('\n').map((p) => h('p', { text: p }));
  const pages = {
    howto: () => [h('h3', { text: t('help.howto.title') }), ...para('help.howto.text'), helpDiagram(), ...para('help.howto.text2')],
    rules: () => [h('h3', { text: t('help.rules.title') }),
      ...['move', 'restricted', 'capture', 'king', 'win', 'special'].flatMap((k) => [h('h4', { text: t('help.rules.' + k) }), ...para('help.rules.' + k + '.text')])],
    variants: () => [h('h3', { text: t('help.variants.title') }), ...para('help.variants.text'),
      h('table', { class: 'vtable' },
        h('thead', {}, h('tr', {}, ['', 'help.v.size', 'help.v.escape', 'help.v.king', 'help.v.armed', 'help.v.extras'].map((k) => h('th', { text: k ? t(k) : '' })))),
        h('tbody', {}, VARIANT_IDS.map((id) => {
          const v = VARIANTS[id];
          const extras = [v.shieldwall && t('rule.shieldwall'), v.edgeForts && t('rule.edgeForts'), v.encircle && t('rule.encircle')].filter(Boolean).join(', ') || '—';
          return h('tr', {}, h('th', { text: tr(v.name) }), h('td', { text: `${v.n}×${v.n}` }), h('td', { text: t('escape.' + v.escape) }),
            h('td', { text: t('rule.kingCapture.' + v.kingCapture) }), h('td', { text: v.kingArmed ? '✔' : '✘' }), h('td', { text: extras }));
        }))),
      ...VARIANT_IDS.flatMap((id) => [h('h4', { text: tr(VARIANTS[id].name) }), h('p', { text: tr(VARIANTS[id].desc) })])],
    campaign: () => [h('h3', { text: t('help.campaign.title') }), ...para('help.campaign.text'),
      h('h4', { text: t('help.stats.title') }), ...para('help.stats.text'),
      h('h4', { text: t('help.difficulty.title') }), h('ul', {}, C.DIFFICULTIES.map((d) => h('li', {}, h('b', { text: t('diff.' + d) + ': ' }), t('diff.' + d + '.sub')))),
      h('h4', { text: t('help.bosses.title') }), h('ul', {}, BOSS_IDS.map((id) => h('li', {}, h('b', { text: tr(CHARACTERS[id].name) + ': ' }), tr(CHARACTERS[id].bio))))],
    controls: () => [h('h3', { text: t('help.controls.title') }), ...para('help.controls.text'),
      h('table', { class: 'ktable' }, h('tbody', {}, ACTIONS.map((a) => h('tr', {}, h('th', { text: t('action.' + a) }), h('td', { text: (S.keys[a] || []).map(keyLabel).join(' / ') || '—' }))))),
      h('h4', { text: t('help.gamepad.title') }), ...para('help.gamepad.text'),
      h('h4', { text: t('help.touch.title') }), ...para('help.touch.text')],
    history: () => [h('h3', { text: t('help.history.title') }), ...para('help.history.text')],
    about: () => [h('h3', { text: 'Hnefa!' }), ...para('help.about.text'), h('p', { class: 'muted', text: 'v' + (app.server.version || 'dev') })],
  };
  const el = panel('help',
    h('h2', { text: t('menu.help') }),
    tabs(Object.keys(pages).map((k) => [k, t('help.tab.' + k)]), tab, (x) => help(app, x, back)),
    h('div', { class: 'tabpage prose' }, pages[tab] ? pages[tab]() : pages.howto()),
    h('div', { class: 'actions' }, btn(t('menu.back'), () => (back ? back() : title(app)), { cls: 'primary' })));
  app.screenArgs = tab;
  show(app, 'help', el, back, () => help(app, tab, back));
}

/** Small diagram: a custodial capture. */
function helpDiagram() {
  const c = 22, kids = [];
  for (let y = 0; y < 3; y++) for (let x = 0; x < 5; x++) kids.push(s('rect', { x: x * c, y: y * c, width: c - 1, height: c - 1, class: 'hd-sq' }));
  kids.push(s('circle', { cx: c * 0.5, cy: c * 1.5, r: 8, class: 'mb-a' }), s('circle', { cx: c * 1.5, cy: c * 1.5, r: 8, class: 'mb-d hd-taken' }),
    s('circle', { cx: c * 4.5, cy: c * 1.5, r: 8, class: 'mb-a' }), s('path', { d: `M${c * 4.2},${c * 1.5} L${c * 2.8},${c * 1.5}`, class: 'hd-arrow' }));
  return h('figure', { class: 'diagram' }, s('svg', { viewBox: `0 0 ${5 * c} ${3 * c}`, class: 'hd' }, ...kids), h('figcaption', { text: t('help.diagram') }));
}

// ------------------------------------------------------------ top 10

async function top10(app, diff, back) {
  const tabNames = [['all', t('top.all')], ...C.DIFFICULTIES.map((d) => [d, t('diff.' + d)])];
  const body = h('div', { class: 'tabpage' }, h('p', { class: 'muted', text: t('top.loading') }));
  const el = panel('top10', h('h2', { text: t('menu.top10') }), tabs(tabNames, diff, (x) => top10(app, x, back)), body,
    h('div', { class: 'actions' }, btn(t('menu.back'), () => (back ? back() : title(app)), { cls: 'primary' })));
  app.screenArgs = diff;
  show(app, 'top10', el, back, () => top10(app, diff, back));
  let entries = null, offline = false;
  try {
    const r = await fetch('api/scores?difficulty=' + encodeURIComponent(diff), { cache: 'no-store' });
    const j = await r.json();
    entries = j.entries || [];
  } catch { offline = true; }
  if (!entries) entries = app.store.data.local.filter((e) => diff === 'all' || e.difficulty === diff);
  if (app.screen !== 'top10' || app.screenArgs !== diff) return;
  body.replaceChildren(entries.length ? h('table', { class: 'scores' },
    h('thead', {}, h('tr', {}, ['#', t('top.name'), t('top.score'), t('top.level'), t('top.difficulty'), t('top.date')].map((x) => h('th', { text: x })))),
    h('tbody', {}, entries.slice(0, 10).map((e, i) => h('tr', { class: i < 3 ? 'medal m' + (i + 1) : '' },
      h('td', { text: i + 1 }), h('td', { text: e.name }), h('td', { text: num(e.score) }), h('td', { text: e.level }),
      h('td', { text: t('diff.' + e.difficulty) }), h('td', { text: e.date ? dateFmt(e.date) : '' })))))
    : h('p', { class: 'muted', text: t('top.empty') }), offline ? h('p', { class: 'muted', text: t('top.offline') }) : null);
}

function credits(app, back) {
  help(app, 'about', back);
}

// ------------------------------------------------------------ in-game

export function pause(app) {
  if (!app.match) return;
  app.paused = true;
  const m = app.match;
  const resume = () => { app.paused = false; closeAll(app); app.next(); };
  const el = panel('pause',
    h('h2', { text: t('pause.title') }),
    h('nav', { class: 'menu' },
      btn(t('pause.resume'), resume, { cls: 'primary', icon: '▶' }),
      m.kind !== 'demo' ? btn(t('pause.restart'), () => confirmBox(app, 'pause.restartQ', () => { app.paused = false; restartMatch(app); }, () => pause(app)), { icon: '↻' }) : null,
      btn(t('menu.help'), () => help(app, 'rules', () => pause(app)), { icon: '?' }),
      btn(t('menu.settings'), () => settings(app, 'general', () => pause(app)), { icon: '⚙' }),
      h('div', { class: 'menu-row' },
        btn(app.view === '2d' ? '3D' : '2D', () => { app.setView(app.view === '2d' ? '3d' : '2d'); pause(app); }, { cls: 'small' }),
        btn(app.store.settings.muted ? '🔇' : '🔊', () => { app.store.settings.muted = !app.store.settings.muted; app.saveSettings(); pause(app); }, { cls: 'small', aria: t('action.mute') })),
      m.kind === 'campaign' || m.kind === 'quick' ? btn(t('pause.resign'), () => confirmBox(app, 'pause.resignQ', () => { app.paused = false; closeAll(app); const g = m.game; g.resign(m.human[0]); app.endMatch(g.winner, 'resign'); }, () => pause(app)), { icon: '🏳' }) : null,
      btn(t('pause.quit'), () => { app.paused = false; app.leaveMatch(); title(app); }, { cls: 'ghost', icon: '⌂' }),
      app.canExit ? btn(app.framed || app.arcade ? t('menu.exitArcade') : t('menu.exit'), () => app.exit(), { cls: 'ghost', icon: '⏏' }) : null));
  show(app, 'pause', el, resume);
}
function restartMatch(app) {
  const m = app.match;
  if (m.kind === 'campaign') return app.startLevel(m.level, { skipFilm: true });
  app.begin({ ...m, seed: undefined });
}

export function result(app, info) {
  app.lastResult = info;
  const m = app.match;
  const kids = [];
  const reasonText = info.reason ? t('reason.' + info.reason) : '';
  if (info.duel) {
    kids.push(h('h2', { text: info.winner === DRAW ? t('result.draw') : t('result.sideWins', { side: t(info.winner === ATTACKERS ? 'side.attackers' : 'side.defenders') }) }), h('p', { class: 'reason', text: reasonText }));
  } else if (m && m.kind === 'quick') {
    kids.push(h('h2', { class: info.humanWon ? 'win' : 'lose', text: info.draw ? t('result.draw') : info.humanWon ? t('result.victory') : t('result.defeat') }), h('p', { class: 'reason', text: reasonText }));
  } else {
    kids.push(h('h2', { class: info.won ? 'win' : 'lose', text: info.complete ? t('result.complete') : info.draw ? t('result.draw') : info.won ? t('result.victory') : t('result.defeat') }),
      h('p', { class: 'reason', text: reasonText }));
    if (info.won) {
      kids.push(h('div', { class: 'stars big', text: '★'.repeat(info.stars) + '☆'.repeat(3 - info.stars) }),
        h('div', { class: 'gains' },
          gainRow('XP', info.before.xp, info.after.xp), gainRow(t('stat.stamina'), info.before.stamina, info.after.stamina), gainRow(t('stat.strength'), info.before.strength, info.after.strength)),
        h('p', {}, t('result.points', { pts: num(info.pts), score: num(info.score) })),
        info.rankUp ? h('p', { class: 'rankup', text: t('result.rankUp', { rank: t('rank.' + C.rank(info.after.xp).key) }) }) : null);
    } else if (!info.runOver && !info.draw) {
      kids.push(h('p', { text: t('result.livesLeft', { lives: '🛡'.repeat(Math.max(0, info.lives)) }) }));
    }
    if (info.runOver) kids.push(h('p', { class: 'lose', text: t('result.runOver') }));
  }
  const actions = [];
  const P = app.store.progress;
  if (m && m.kind === 'campaign') {
    if (info.complete || info.runOver) actions.push(btn(t('result.submit'), () => submitRun(app), { cls: 'primary', icon: '🏆' }));
    else if (info.won) actions.push(btn(t('result.next'), () => app.startLevel(Math.min(40, info.level + 1)), { cls: 'primary', icon: '⚔' }));
    else actions.push(btn(t('result.retry'), () => app.startLevel(info.level, { skipFilm: true }), { cls: 'primary', icon: '↻' }));
    if (!info.complete && !info.runOver) actions.push(btn(t('campaign.title'), () => { app.leaveMatch(); open(app, 'campaign'); }, { icon: 'ᛟ' }));
  } else {
    actions.push(btn(t('result.again'), () => restartMatch(app), { cls: 'primary', icon: '↻' }));
    actions.push(btn(t('menu.quick'), () => { app.leaveMatch(); open(app, m && m.kind === 'duel' ? 'duel' : 'quick'); }));
  }
  actions.push(btn(t('pause.quit'), () => { app.leaveMatch(); title(app); }, { cls: 'ghost' }));
  if (app.canExit) actions.push(btn(app.framed || app.arcade ? t('menu.exitArcade') : t('menu.exit'), () => app.exit(), { cls: 'ghost' }));
  const el = panel('result', ...kids, h('div', { class: 'actions' }, actions));
  show(app, 'result', el, null);
  void P;
}
function gainRow(label, a, b) {
  return h('div', { class: 'gain' }, h('span', { text: label }), h('b', { text: num(a) }), h('i', { text: '→' }), h('b', { class: 'up', text: num(b) }), h('em', { text: '+' + num(b - a) }));
}

async function submitRun(app) {
  const S = app.store.settings;
  const ask = () => new Promise((resolve) => {
    const input = h('input', { class: 'txt', maxlength: 16, value: S.name || '', autofocus: true });
    const done = () => { const v = input.value.replace(/[^\p{L}\p{N} _.-]/gu, '').trim().slice(0, 16); if (!v) { input.focus(); return; } S.name = v; app.store.save(); resolve(v); };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') done(); });
    const render = () => {
      input.placeholder = t('settings.namePh');
      show(app, 'name', panel('name', h('h2', { text: t('result.enterName') }), input, h('div', { class: 'actions' }, btn(t('result.submit'), done, { cls: 'primary' }))), null, render);
    };
    render();
  });
  if (!S.name) await ask();
  const res = await app.finishRun();
  app.leaveMatch();
  if (res && res.rank) toast(app, t('toast.topRank', { rank: res.rank }), 3000);
  top10(app, res ? res.entry.difficulty : 'all', () => title(app));
}

function confirmBox(app, key, yes, no, prev = app.screen) {
  const el = panel('confirm', h('p', { class: 'q', text: t(key) }), h('div', { class: 'actions' },
    btn(t('common.yes'), yes, { cls: 'primary danger' }), btn(t('common.no'), () => (no ? no() : title(app)), { cls: 'ghost' })));
  show(app, 'confirm', el, () => (no ? no() : prev === 'campaign' ? open(app, 'campaign') : title(app)), () => confirmBox(app, key, yes, no, prev));
}

export function matchIntro(app) {
  const m = app.match;
  if (!m) return;
  const ch = CHARACTERS[m.opponent];
  const v = m.game.spec;
  const lines = [];
  if (m.kind === 'campaign') lines.push(h('div', { class: 'mi-level', text: t('campaign.level', { n: m.level }) + (m.L.boss ? ' · ' + (m.L.mega ? t('campaign.megaboss') : t('campaign.boss')) : '') }));
  if (m.kind === 'demo') lines.push(h('div', { class: 'mi-level', text: t('demo.banner') }));
  lines.push(h('div', { class: 'mi-name', text: m.kind === 'duel' ? t('menu.duel') : tr(ch.name) }));
  lines.push(h('div', { class: 'mi-var', text: tr(v.name) || tr(VARIANTS[m.variant].name) }));
  if (m.human.length === 1) lines.push(h('div', { class: 'mi-goal', text: t(m.human[0] === DEFENDERS ? 'goal.defenders.' + v.escape : 'goal.attackers') }));
  const el = h('div', { class: 'banner' }, lines);
  const host = $('#banners');
  host.replaceChildren(el);
  setTimeout(() => el.classList.add('out'), 2600);
  setTimeout(() => el.remove(), 3300);
}

export function hud(app) {
  const host = $('#hud');
  const m = app.match;
  if (!m) { host.replaceChildren(); host.className = ''; return; }
  const g = m.game;
  const S = app.store.settings;
  const ch = CHARACTERS[m.opponent];
  const turnSide = g.turn === ATTACKERS ? 'attackers' : 'defenders';
  const you = m.human.length === 1 ? m.human[0] : 0;
  const counts = h('div', { class: 'counts' },
    h('span', { class: 'cnt att', title: t('side.attackers') }, h('i'), g.count(1)),
    h('span', { class: 'cnt def', title: t('side.defenders') }, h('i'), g.count(2) + (g.kingPos >= 0 ? 1 : 0)));
  const turn = h('div', { class: 'turn ' + turnSide + (you && g.turn === you ? ' you' : '') },
    m.over ? t('hud.over') : m.kind === 'demo' ? t('side.' + turnSide) : you ? (g.turn === you ? t('hud.yourTurn') : t('hud.thinking', { name: tr(ch.name) })) : t('turn.' + turnSide));
  const left = h('div', { class: 'hud-l' },
    m.kind === 'campaign' ? h('div', { class: 'lv' }, h('b', { text: t('campaign.level', { n: m.level }) }), h('span', { class: 'lives', text: '🛡'.repeat(Math.max(0, app.store.progress.run?.lives || 0)) })) : h('div', { class: 'lv' }, h('b', { text: m.kind === 'demo' ? t('demo.banner') : tr(g.spec.name) })),
    turn, counts);
  const bossBar = m.bossMax ? h('div', { class: 'bossbar' }, h('span', { text: tr(ch.name) }), h('div', { class: 'hp' }, h('i', { style: { width: Math.round((m.bossHP / m.bossMax) * 100) + '%' } }))) : null;
  const tools = h('div', { class: 'hud-r' },
    m.kind !== 'demo' ? iconBtn('💡', t('action.hint') + (m.kind === 'campaign' ? ` (${m.hintsLeft})` : ''), () => app.hint(), m.hintsLeft <= 0, m.kind === 'campaign' ? m.hintsLeft : null) : null,
    m.kind !== 'demo' ? iconBtn('↶', t('action.undo') + (m.kind === 'campaign' ? ` (${m.undosLeft})` : ''), () => app.undo(), m.undosLeft <= 0, m.kind === 'campaign' ? m.undosLeft : null) : null,
    iconBtn(app.view === '2d' ? '3D' : '2D', t('action.view'), () => app.setView(app.view === '2d' ? '3d' : '2d')),
    app.view === '3d' ? iconBtn('🎥', t('action.camera'), () => app.board3d?.cycleCamera?.()) : null,
    iconBtn(S.muted ? '🔇' : '🔊', t('action.mute'), () => { S.muted = !S.muted; app.saveSettings(); hud(app); }),
    iconBtn('?', t('action.help'), () => { if (app.match && !app.match.over) app.paused = true; help(app, 'rules', () => { app.paused = false; closeAll(app); app.next(); }); }),
    iconBtn('☰', t('action.pause'), () => (m.kind === 'demo' ? (app.leaveMatch(), title(app)) : pause(app))));
  host.className = 'on';
  host.replaceChildren(h('div', { class: 'hud-top' }, left, bossBar, tools));
}
function iconBtn(icon, label, onclick, disabled, badge) {
  return h('button', { type: 'button', class: 'icon-btn', title: label, 'aria-label': label, disabled: !!disabled, onclick: () => { sfxClick(); onclick(); } },
    icon, badge != null ? h('sup', { text: badge }) : null);
}

// ------------------------------------------------------------ bubbles & toasts

export function bubble(app, which, text, secs = 3) {
  const host = $('#bubbles');
  host.querySelectorAll('.bubble.' + which).forEach((b) => b.remove());
  const c = app.chars[which];
  const el = h('div', { class: 'bubble ' + which, role: 'status' }, text);
  if (c?.art.color) el.style.setProperty('--c', c.art.color);
  host.append(el);
  placeBubble(app, which, el);
  setTimeout(() => el.classList.add('out'), secs * 1000);
  setTimeout(() => el.remove(), secs * 1000 + 500);
}
function placeBubble(app, which, el) {
  const slot = app.charSlots?.[which];
  const c = app.chars[which];
  if (!slot || !c) return;
  const sc = slot.h * (c.boss ? 1.02 : 1) / c.art.height;
  const headY = slot.y + (c.art.head.y - c.art.head.r * 1.3) * sc;
  const x = slot.x;
  el.style.left = Math.round(Math.max(8, Math.min(app.w - 8, x))) + 'px';
  const hb = document.querySelector('#hud .hud-top');
  const minTop = (hb && hb.offsetHeight ? hb.getBoundingClientRect().bottom : 64) + 6 + el.offsetHeight + 12;
  el.style.top = Math.round(Math.max(minTop, headY)) + 'px';
}
export function positionBubbles(app) {
  for (const w of ['left', 'right']) $('#bubbles')?.querySelectorAll('.bubble.' + w).forEach((el) => placeBubble(app, w, el));
}

export function toast(app, text, ms = 2200) {
  const host = $('#toasts');
  const el = h('div', { class: 'toast', text });
  host.append(el);
  setTimeout(() => el.classList.add('out'), ms);
  setTimeout(() => el.remove(), ms + 500);
}

export function filmOverlay(app, on, onSkip) {
  let el = $('#film-skip');
  if (!on) { el?.remove(); return; }
  showFlags(false);
  if (!el) {
    el = h('button', { id: 'film-skip', type: 'button', class: 'btn ghost small', onclick: () => onSkip && onSkip() }, t('film.skip'));
    document.body.append(el);
  }
  const keys = (e) => { if (['Escape', 'Space', 'Enter'].includes(e.code)) { e.preventDefault(); onSkip && onSkip(); window.removeEventListener('keydown', keys, true); } };
  window.addEventListener('keydown', keys, true);
  $('#film').addEventListener('click', () => onSkip && onSkip(), { once: true });
}

export function toggleFullscreen() {
  try {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen({ navigationUI: 'hide' });
  } catch { /* not allowed (e.g. framed) */ }
}

// ------------------------------------------------------------ keyboard navigation in menus

export function handleAction(app, a) {
  const root = ui();
  if (!app.screen || !root.firstChild) return false;
  if (app.input.capture) return true;
  const focusables = [...root.querySelectorAll('button:not([disabled]), select, input')].filter((el) => el.offsetParent !== null);
  const idx = focusables.indexOf(document.activeElement);
  const move = (d) => { if (!focusables.length) return; const n = (idx + d + focusables.length) % focusables.length; focusables[idx < 0 ? 0 : n].focus(); sfxClick(); };
  const tag = document.activeElement?.tagName;
  switch (a) {
    case 'up': if (tag === 'SELECT' || (tag === 'INPUT' && document.activeElement.type === 'range')) return false; move(-1); return true;
    case 'down': if (tag === 'SELECT' || (tag === 'INPUT' && document.activeElement.type === 'range')) return false; move(1); return true;
    case 'left': if (tag === 'INPUT' || tag === 'SELECT') return false; move(-1); return true;
    case 'right': if (tag === 'INPUT' || tag === 'SELECT') return false; move(1); return true;
    case 'select': if (document.activeElement && root.contains(document.activeElement)) { document.activeElement.click(); return true; } return true;
    case 'pause': case 'cancel':
      if (app.screenBack) { app.screenBack(); return true; }
      if (app.screen === 'title') return true;
      return true;
    case 'help': case 'mute': case 'fullscreen': return false;
    default: return true;
  }
}
