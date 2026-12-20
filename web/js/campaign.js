// The 40-level campaign: opponents, scenes, variants, which side the player
// commands, bosses, the player's stats (XP, stamina, strength) and scoring.
// Pure module (no DOM).
import { SKILL } from './ai.js';
import { ATTACKERS, DEFENDERS } from './engine.js';

export const DIFFICULTIES = ['super-easy', 'easy', 'normal', 'hard', 'super-hard', 'insane'];
export const MULT = { 'super-easy': 0.5, easy: 0.75, normal: 1, hard: 1.5, 'super-hard': 2, insane: 3 };

/** Home scene of each regular character. */
export const HOME = {
  sigrid: 'village', ulf: 'longship', thora: 'camp', eirik: 'greathall', gunnar: 'village',
  halla: 'iceland', orm: 'raid', hild: 'fjord', knut: 'fjord', bersi: 'raid',
};

const D = DEFENDERS, A = ATTACKERS;
// [opponent, variant, side the player commands, mood?, scene?]
const TABLE = [
  // Chapter 1: the village and the sea (boss: the draugr)
  ['gunnar', 'brandubh', D], ['sigrid', 'brandubh', A], ['gunnar', 'ardri', D],
  ['sigrid', 'tablut', D, 'dusk'], ['ulf', 'brandubh', A], ['ulf', 'tablut', D, 'day'],
  ['thora', 'ardri', A, 'night'], ['thora', 'tablut', D, 'dusk'], ['ulf', 'tawlbwrdd', D, 'storm'],
  ['draugr', 'tablut', D],
  // Chapter 2: raids and Iceland (boss: the troll)
  ['orm', 'tawlbwrdd', A], ['orm', 'fetlar', D], ['bersi', 'brandubh', D, 'dusk'],
  ['halla', 'fetlar', A], ['halla', 'tablut', D, 'dusk'], ['bersi', 'tawlbwrdd', D, 'storm'],
  ['knut', 'fetlar', D], ['hild', 'copenhagen', A, 'dusk'], ['knut', 'ardri', D, 'night'],
  ['troll', 'fetlar', D],
  // Chapter 3: the mead hall and the sea-king (boss: Jarl Hrafn)
  ['eirik', 'copenhagen', D], ['eirik', 'fetlar', A, 'night'], ['hild', 'copenhagen', D],
  ['thora', 'copenhagen', A, 'night', 'camp'], ['gunnar', 'tawlbwrdd', D, 'dusk', 'greathall'], ['sigrid', 'copenhagen', D, 'storm'],
  ['bersi', 'grand', D], ['halla', 'copenhagen', A, 'night'], ['ulf', 'copenhagen', D, 'dusk'],
  ['hrafn', 'copenhagen', D],
  // Chapter 4: the road to Valhalla (megaboss: Fenrir)
  ['orm', 'grand', A, 'night'], ['knut', 'copenhagen', D, 'storm'], ['eirik', 'grand', D, 'dusk', 'valhalla'],
  ['hild', 'grand', A, 'night'], ['thora', 'brandubh', D, 'boss', 'iceland'], ['bersi', 'copenhagen', A, 'boss', 'raid'],
  ['halla', 'grand', D, 'storm'], ['sigrid', 'alea', D, 'dusk', 'valhalla'], ['gunnar', 'copenhagen', D, 'night', 'greathall'],
  ['fenrir', 'copenhagen', D],
];

const BOSS_STAGE = {
  draugr: ['iceland', 'night'], troll: ['fjord', 'storm'], hrafn: ['longship', 'storm'], fenrir: ['valhalla', 'ragnarok'],
};

export const LEVELS = TABLE.map(([opp, variant, side, mood, scene], i) => {
  const level = i + 1;
  const boss = level % 10 === 0;
  const [bScene, bMood] = boss ? BOSS_STAGE[opp] : [null, null];
  return {
    level, boss, mega: level === 40, opponent: opp, variant, side,
    scene: bScene || scene || HOME[opp], mood: bMood || mood || 'day',
    chapter: Math.floor(i / 10) + 1,
    hp: boss ? [6, 8, 10, 14][level / 10 - 1] : 0,
  };
});
export const LEVEL_COUNT = LEVELS.length;
export const CHAPTER_SCENES = ['village', 'iceland', 'greathall', 'valhalla'];

// Skill ladder from the weakest to the strongest computer player.
const LADDER = [
  { depth: 1, time: 150, noise: 120, blunder: 0.55 },
  { depth: 1, time: 200, noise: 80, blunder: 0.4 },
  { depth: 1, time: 300, noise: 40, blunder: 0.2 },
  { depth: 2, time: 500, noise: 22, blunder: 0.1 },
  { depth: 2, time: 700, noise: 12, blunder: 0.04 },
  { depth: 3, time: 1000, noise: 7, blunder: 0 },
  { depth: 3, time: 1400, noise: 4, blunder: 0 },
  { depth: 4, time: 2000, noise: 2, blunder: 0 },
  { depth: 5, time: 2800, noise: 1, blunder: 0 },
  { depth: 6, time: 3600, noise: 0, blunder: 0 },
];
const DIFF_BASE = { 'super-easy': 0, easy: 1.2, normal: 2.6, hard: 4.2, 'super-hard': 5.6, insane: 7 };

/** AI search settings for a campaign level at a chosen difficulty. */
export function levelSkill(level, difficulty) {
  const L = LEVELS[level - 1];
  let x = (DIFF_BASE[difficulty] ?? 2.6) + 2 * ((level - 1) / 39) + (L && L.boss ? 0.6 : 0) + (L && L.mega ? 0.4 : 0);
  x = Math.max(0, Math.min(LADDER.length - 1, x));
  const i = Math.floor(x), f = x - i;
  const a = LADDER[i], b = LADDER[Math.min(LADDER.length - 1, i + 1)];
  return {
    depth: f > 0.5 ? b.depth : a.depth,
    time: Math.round(a.time + (b.time - a.time) * f),
    noise: a.noise + (b.noise - a.noise) * f,
    blunder: a.blunder + (b.blunder - a.blunder) * f,
  };
}
/** AI settings for quick games. */
export const quickSkill = (difficulty) => SKILL[difficulty] || SKILL.normal;

// ------------------------------------------------------------ stats

export const START_STATS = { xp: 0, stamina: 10, strength: 10 };

/** Lives (shields) in a run: losing a level costs one. */
export const hearts = (st) => Math.min(6, 3 + Math.floor(Math.max(0, st.stamina - 10) / 20));
/** Undos per level. */
export const undos = (st) => 1 + Math.floor(st.stamina / 25);
/** Hints per level. */
export const hints = (st) => 1 + Math.floor(st.strength / 25);
/** Damage a capture deals to a boss. */
export const damage = (st) => 1 + Math.floor(Math.max(0, st.strength - 10) / 30);

/** Stat gains for winning a level. */
export function gains(level, difficulty = 'normal') {
  const boss = level % 10 === 0;
  const m = MULT[difficulty] ?? 1;
  return {
    xp: Math.round((50 + 10 * level) * (boss ? 2 : 1) * m),
    stamina: boss ? 5 : 2,
    strength: boss ? 5 : 2,
  };
}

const RANKS = [
  [0, 'thrall'], [300, 'karl'], [1000, 'drengr'], [2500, 'huscarl'],
  [5000, 'hersir'], [9000, 'jarl'], [14000, 'konung'], [20000, 'einherji'], [30000, 'legend'],
];
/** Rank key (i18n "rank.<key>") and progress to the next rank. */
export function rank(xp) {
  let i = 0;
  while (i + 1 < RANKS.length && xp >= RANKS[i + 1][0]) i++;
  const next = RANKS[i + 1];
  return { key: RANKS[i][1], index: i, next: next ? next[0] : null, progress: next ? (xp - RANKS[i][0]) / (next[0] - RANKS[i][0]) : 1 };
}
export const RANK_KEYS = RANKS.map((r) => r[1]);

/**
 * Points for a won level. `left` is the share (0..1) of the player's own
 * pieces still on the board, `moves` the player's moves. Bounded by the
 * server (internal/scores: 40 levels at insane stay below MaxScore).
 */
export function levelScore(level, difficulty, { left = 0.5, moves = 40, heartsLeft = 3, captures = 0 } = {}) {
  const boss = level % 10 === 0;
  const base = (200 + 40 * level) * (boss ? 2 : 1);
  const quick = Math.max(0, 60 - moves) * 4;
  return Math.round((MULT[difficulty] ?? 1) * (base + Math.round(left * 150) + quick + 15 * Math.min(20, captures) + 25 * Math.min(6, heartsLeft)));
}

/** Stars (1-3) for a won level. */
export function stars(left, heartsLeft, maxHearts) {
  if (left >= 0.75 && heartsLeft >= maxHearts) return 3;
  return left >= 0.4 ? 2 : 1;
}

/** A fresh run (score chase) at a difficulty, starting at `level`. */
export function newRun(difficulty, level = 1, maxHearts = 3) {
  return { difficulty, level, startLevel: level, score: 0, lives: maxHearts, maxLives: maxHearts, wins: 0, losses: 0, best: level - 1, started: Date.now() };
}
