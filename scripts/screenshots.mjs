#!/usr/bin/env node
// Takes the README screenshots (docs/images/*.jpg) from a running server and
// doubles as an end-to-end smoke test (it exits non-zero on page errors).
//
//   ./bin/hnefa -port 8080 -sandbox=false -data-dir /tmp/hnefa &
//   node scripts/screenshots.mjs [http://localhost:8080/] [name,name,...]
//
// Needs Node 20+ and Playwright with Chromium (a local or global install).

import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch {
  const root = execFileSync('npm', ['root', '-g']).toString().trim();
  ({ chromium } = require(join(root, 'playwright')));
}

const url = process.argv[2] || 'http://localhost:8080/';
const only = process.argv[3] ? new Set(process.argv[3].split(',')) : null;
const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'images');
mkdirSync(out, { recursive: true });
const errors = [];

const launch = () => chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'],
});

const STARS = Object.fromEntries(Array.from({ length: 17 }, (_, i) => [i + 1, 1 + ((i * 7) % 3)]));

async function open(viewport, { lang = 'en', settings = {}, progress = {}, query = '', mobile = false } = {}) {
  const browser = await launch();
  const ctx = await browser.newContext({
    viewport, deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile, locale: lang === 'sv' ? 'sv-SE' : 'en-US',
  });
  await ctx.addInitScript(([s, p]) => {
    localStorage.setItem('hnefa.v1', JSON.stringify({
      settings: { language: s.lang, name: 'Astrid', bubbles: true, ...s },
      progress: { introSeen: true, unlocked: 18, stars: p.stars, stats: { xp: 5400, stamina: 46, strength: 44, level: 17 }, seenFilms: {}, ...p },
    }));
  }, [{ lang, ...settings }, { stars: STARS, ...progress }]);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => { errors.push(e.message); console.warn('page error:', e.message); });
  page.on('console', (m) => {
    if (m.type() === 'error' && !/api\/(config|scores)|favicon|Failed to load resource/.test(m.text())) { errors.push(m.text()); console.warn('console:', m.text()); }
  });
  await page.goto(url + '?skipintro=1' + query);
  await page.waitForFunction(() => window.hnefa && window.hnefa.store, null, { timeout: 60000 });
  await page.waitForTimeout(1500);
  return { browser, page };
}

const want = (name) => !only || only.has(name);
const shot = async (page, name, wait = 1200) => {
  if (!want(name)) return;
  await page.waitForTimeout(wait);
  await page.screenshot({ path: join(out, name + '.jpg'), type: 'jpeg', quality: 86 });
  console.log('wrote', name);
};

/** Starts a quick game with both seats human and plays `plies` seeded random-but-sensible moves. */
async function match(page, o, plies = 0, humanSide = 2, view = '2d') {
  await page.evaluate(async ([o, plies, humanSide, view]) => {
    const app = window.hnefa;
    if (app.view !== view) await app.setView(view, false);
    app.board3d?.setAnimSpeed?.(view === '3d' ? 8 : 1); // headless WebGL is slow
    app.startQuick({ ...o, players: 2 });
    const m = app.match;
    let seed = 12345;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    for (let k = 0; k < plies && !m.game.winner; k++) {
      const moves = m.game.legalMoves();
      // prefer captures, otherwise a random move
      let best = null;
      for (const mv of moves.slice(0, 400)) {
        const g = m.game.clone(); const r = g.move(mv.from, mv.to);
        if (r && r.captures.length && !r.winner) { best = [mv.from, mv.to]; break; }
      }
      if (!best) { const mv = moves[Math.floor(rnd() * moves.length)]; best = [mv.from, mv.to]; }
      m.game.move(best[0], best[1]);
    }
    app.eachBoard((b) => b.sync(m.game.state()));
    m.human = [humanSide];
    m.kind = 'quick';
  }, [o, plies, humanSide, view]);
  await page.waitForTimeout(2600);
}

async function select(page, piece) {
  await page.evaluate((piece) => {
    const app = window.hnefa; const g = app.match.game;
    const i = piece === 'king' ? g.kingPos : g.board.findIndex((p, k) => p === 2 && g.legalFrom(k).length > 2);
    app.tapSquare(i);
  }, piece);
}

async function main() {
  if (want('title') || want('title-sv')) {
    const { browser, page } = await open({ width: 1600, height: 900 });
    await shot(page, 'title', 3000);
    await page.evaluate(() => { const b = document.querySelector('#ui .langs .lang:nth-child(2)'); b && b.click(); });
    await shot(page, 'title-sv', 1800);
    await browser.close();
  }
  if (want('campaign') || want('level-boss')) {
    const { browser, page } = await open({ width: 1600, height: 900 });
    await page.evaluate(() => window.hnefa.store.progress.run = null);
    await page.evaluate(async () => { const UI = await import('./js/ui.js'); UI.open(window.hnefa, 'campaign'); });
    await shot(page, 'campaign', 2000);
    await browser.close();
  }
  if (want('quick-setup')) {
    const { browser, page } = await open({ width: 1600, height: 900 });
    await page.evaluate(async () => { const UI = await import('./js/ui.js'); UI.open(window.hnefa, 'quick'); });
    await shot(page, 'quick-setup', 1500);
    await browser.close();
  }
  const games = [
    ['game-2d-longship', { variant: 'copenhagen', scene: 'longship', mood: 'day', opponent: 'ulf' }, 22, 'king'],
    ['game-2d-village', { variant: 'tablut', scene: 'village', mood: 'dusk', opponent: 'thora', theme: 'runestone' }, 16, 'def'],
    ['game-2d-fjord', { variant: 'brandubh', scene: 'fjord', mood: 'day', opponent: 'eirik', theme: 'ivory' }, 8, 'king'],
    ['game-2d-iceland', { variant: 'fetlar', scene: 'iceland', mood: 'night', opponent: 'hild', theme: 'frost' }, 18, null],
    ['game-2d-raid', { variant: 'tawlbwrdd', scene: 'raid', mood: 'storm', opponent: 'gunnar', theme: 'iron' }, 14, null],
    ['game-2d-camp', { variant: 'ardri', scene: 'camp', mood: 'night', opponent: 'knut', theme: 'amber' }, 10, 'king'],
  ];
  for (const [name, o, plies, sel] of games) {
    if (!want(name)) continue;
    const { browser, page } = await open({ width: 1600, height: 900 }, { settings: { theme: o.theme || 'oak' } });
    await match(page, o, plies);
    if (sel) await select(page, sel);
    await shot(page, name, 1400);
    await browser.close();
  }
  const games3d = [
    ['game-3d', { variant: 'copenhagen', scene: 'greathall', mood: 'dusk', opponent: 'halla' }, 20],
    ['game-3d-valhalla', { variant: 'grand', scene: 'valhalla', mood: 'ragnarok', opponent: 'bersi', theme: 'amber' }, 24],
  ];
  for (const [name, o, plies] of games3d) {
    if (!want(name)) continue;
    const { browser, page } = await open({ width: 1600, height: 900 }, { settings: { theme: o.theme || 'oak' } });
    await match(page, o, plies, 2, '3d');
    await select(page, 'king');
    await shot(page, name, 9000);
    await browser.close();
  }
  if (want('boss')) {
    const { browser, page } = await open({ width: 1600, height: 900 });
    await page.evaluate(() => window.hnefa.startLevel(20, { skipFilm: true }));
    await page.waitForTimeout(2500);
    await page.evaluate(() => { const app = window.hnefa; app.damageBoss && app.damageBoss(3); });
    await shot(page, 'boss', 2500);
    await browser.close();
  }
  for (const [name, id, at] of [['film-intro', 'intro', 9], ['film-boss', 'boss-40', 17.5], ['film-ending', 'ending', 20]]) {
    if (!want(name)) continue;
    const { browser, page } = await open({ width: 1600, height: 900 });
    await page.evaluate(([id, at]) => { window.hnefa.film(id, { force: true, start: at, freeze: true }); }, [id, at]);
    await shot(page, name, 4000);
    await browser.close();
  }
  if (want('settings') || want('help')) {
    const { browser, page } = await open({ width: 1600, height: 900 });
    await page.evaluate(async () => { const UI = await import('./js/ui.js'); UI.open(window.hnefa, 'settings', 'controls'); });
    await shot(page, 'settings', 1200);
    await page.evaluate(async () => { const UI = await import('./js/ui.js'); UI.open(window.hnefa, 'help', 'variants'); });
    await shot(page, 'help', 1200);
    await browser.close();
  }
  if (want('top10')) {
    const { browser, page } = await open({ width: 1600, height: 900 });
    await page.evaluate(async () => { const UI = await import('./js/ui.js'); UI.open(window.hnefa, 'top10'); });
    await shot(page, 'top10', 1500);
    await browser.close();
  }
  if (want('phone')) {
    const { browser, page } = await open({ width: 390, height: 844 }, { mobile: true });
    await match(page, { variant: 'brandubh', scene: 'village', mood: 'day', opponent: 'sigrid' }, 6);
    await shot(page, 'phone', 1500);
    await browser.close();
  }
  if (want('tablet-sv')) {
    const { browser, page } = await open({ width: 1180, height: 820 }, { lang: 'sv', mobile: true });
    await match(page, { variant: 'tablut', scene: 'longship', mood: 'dusk', opponent: 'orm' }, 12);
    await shot(page, 'tablet-sv', 1500);
    await browser.close();
  }
  if (want('tv-4k')) {
    const { browser, page } = await open({ width: 3840, height: 2160 });
    await match(page, { variant: 'copenhagen', scene: 'fjord', mood: 'dusk', opponent: 'thora' }, 18);
    await shot(page, 'tv-4k', 2500);
    await browser.close();
  }
  if (want('demo')) {
    const { browser, page } = await open({ width: 1600, height: 900 }, { query: '&demo=1' });
    await shot(page, 'demo', 9000);
    await browser.close();
  }
  if (errors.length) { console.error(`${errors.length} page error(s)`); process.exit(1); }
}

main().catch((e) => { console.error(e); process.exit(1); });
