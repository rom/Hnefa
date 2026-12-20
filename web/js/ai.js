// Hnefa! computer players: iterative-deepening alpha-beta search over the
// engine's fast free functions, with a tafl-specific evaluation. Runs in a
// Web Worker (ai-worker.js) in the browser and directly in Node tests.
import {
  geometry, makeSpec, genMoves, genFrom, applyMove, undoMove, findKing, escaped,
  ATT, DEF, KING, EMPTY, ATTACKERS, DEFENDERS,
} from './engine.js';

const WIN = 100000;

/** Search settings per difficulty: depth limit, time budget (ms), noise (score units), blunder chance. */
export const SKILL = {
  'super-easy': { depth: 1, time: 200, noise: 90, blunder: 0.45 },
  easy: { depth: 1, time: 300, noise: 40, blunder: 0.18 },
  normal: { depth: 2, time: 700, noise: 14, blunder: 0.05 },
  hard: { depth: 3, time: 1300, noise: 6, blunder: 0 },
  'super-hard': { depth: 4, time: 2200, noise: 2, blunder: 0 },
  insane: { depth: 6, time: 3600, noise: 0, blunder: 0 },
};

export function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Searcher {
  constructor(spec, opts = {}) {
    this.spec = makeSpec(spec);
    this.g = geometry(this.spec);
    this.deadline = Infinity;
    this.nodes = 0;
    this.aborted = false;
    this.killers = [];
    const n = this.g.n;
    // squares next to the corners (diagonal blockers) are valuable to attackers
    this.cornerGuard = new Uint8Array(this.g.N);
    if (this.spec.escape === 'corner') {
      for (const [cx, cy] of [[0, 0], [n - 1, 0], [0, n - 1], [n - 1, n - 1]]) {
        const sx = cx ? -1 : 1, sy = cy ? -1 : 1;
        for (const [dx, dy] of [[1, 1], [2, 1], [1, 2]]) this.cornerGuard[(cy + sy * dy) * n + (cx + sx * dx)] = dx === 1 && dy === 1 ? 2 : 3;
      }
    }
    this.tmp = [];
    this.weights = { att: 10, def: 17, kingMob: 1.5, route1: 60, route2: 9, adj: 7, guard: 4, dist: 1.2, ...(opts.weights || {}) };
  }

  /** Squares the king can reach in one move. */
  kingReach(b, k) { this.tmp.length = 0; return genFrom(this.spec, this.g, b, k, this.tmp); }

  isGoal(i) { return escaped(this.spec, this.g, i); }

  /** Static evaluation from the defenders' point of view. */
  evaluate(b, turn) {
    const { g, spec, weights: W } = this;
    let att = 0, def = 0, guard = 0, k = -1;
    for (let i = 0; i < g.N; i++) {
      const p = b[i];
      if (p === ATT) { att++; if (this.cornerGuard[i]) guard += this.cornerGuard[i] === 2 ? 0.5 : 1; }
      else if (p === DEF) def++;
      else if (p === KING) k = i;
    }
    if (k < 0) return -WIN;
    let s = def * W.def - att * W.att - guard * W.guard;
    const reach = this.kingReach(b, k).slice();
    s += reach.length * W.kingMob;
    let routes = 0;
    for (const r of reach) if (this.isGoal(r)) routes++;
    if (routes) {
      if (turn === DEFENDERS) return WIN - 10;
      s += routes >= 2 ? WIN / 4 : W.route1;
    }
    // two-move escape routes
    let r2 = 0;
    if (reach.length < 40) {
      for (const r of reach) {
        const kk = b[k]; b[k] = EMPTY; b[r] = KING;
        const nxt = this.kingReach(b, r);
        for (const q of nxt) if (this.isGoal(q)) { r2++; break; }
        b[r] = EMPTY; b[k] = kk;
      }
    }
    s += r2 * W.route2;
    // attackers next to the king
    let adj = 0;
    for (let d = 0; d < 4; d++) {
      const j = g.nb[k * 4 + d];
      if (j >= 0 && (b[j] === ATT || (j === g.throne && b[j] === EMPTY))) adj++;
    }
    const twoMode = spec.kingCapture === 'two' || (spec.kingCapture === 'throne4' && !g.nearThrone[k]);
    s -= adj * adj * W.adj * (twoMode ? 2 : 1);
    // distance to the nearest goal
    const n = g.n, x = k % n, y = (k / n) | 0;
    const dist = spec.escape === 'edge'
      ? Math.min(x, y, n - 1 - x, n - 1 - y)
      : Math.min(x + y, n - 1 - x + y, x + n - 1 - y, 2 * (n - 1) - x - y) / 2;
    s -= dist * W.dist;
    return s;
  }

  orderMoves(b, side, moves, ply) {
    const k = findKing(b);
    const killer = this.killers[ply];
    const g = this.g;
    const scored = moves.map((m) => {
      const from = m >> 10, to = m & 1023;
      let sc = 0;
      if (m === killer) sc += 5000;
      if (b[from] === KING) sc += this.isGoal(to) ? 100000 : 300;
      // likely captures: lands next to an enemy
      for (let d = 0; d < 4; d++) {
        const j = g.nb[to * 4 + d];
        if (j < 0) continue;
        const q = b[j];
        if (q !== EMPTY && q !== b[from] && !(q === KING && b[from] === DEF) && !(q === DEF && b[from] === KING)) sc += q === KING ? 400 : 120;
      }
      if (side === ATTACKERS && k >= 0) {
        const n = g.n;
        sc -= (Math.abs((to % n) - (k % n)) + Math.abs(((to / n) | 0) - ((k / n) | 0))) * 4;
        if (this.cornerGuard[to]) sc += 60;
      }
      return [sc, m];
    });
    scored.sort((a, b2) => b2[0] - a[0]);
    return scored.map((x) => x[1]);
  }

  negamax(b, side, depth, alpha, beta, ply) {
    if ((++this.nodes & 1023) === 0 && performance.now() > this.deadline) { this.aborted = true; return 0; }
    const sign = side === DEFENDERS ? 1 : -1;
    if (depth <= 0) return sign * this.evaluate(b, side);
    const moves = genMoves(this.spec, this.g, b, side, []);
    if (!moves.length) return -WIN + ply;
    const ordered = this.orderMoves(b, side, moves, ply);
    let best = -Infinity;
    const enemy = side === ATTACKERS ? DEFENDERS : ATTACKERS;
    const caps = [];
    for (const m of ordered) {
      const from = m >> 10, to = m & 1023;
      const piece = b[from];
      caps.length = 0;
      applyMove(this.spec, this.g, b, from, to, caps);
      let v;
      if (piece === KING && this.isGoal(to)) v = WIN - ply;
      else if (caps.some((c) => (c & 3) === KING)) v = WIN - ply;
      else v = -this.negamax(b, enemy, depth - 1, -beta, -alpha, ply + 1);
      undoMove(b, from, to, caps);
      if (this.aborted) return 0;
      if (v > best) best = v;
      if (v > alpha) alpha = v;
      if (alpha >= beta) { this.killers[ply] = m; break; }
    }
    return best;
  }

  /** Scores every root move with iterative deepening; returns [{m, v}] best first. */
  search(b, side, maxDepth, timeMs) {
    b = Int8Array.from(b);
    const start = performance.now();
    this.deadline = start + timeMs;
    this.aborted = false; this.nodes = 0;
    let moves = genMoves(this.spec, this.g, b, side, []);
    if (!moves.length) return [];
    let results = moves.map((m) => ({ m, v: 0 }));
    const enemy = side === ATTACKERS ? DEFENDERS : ATTACKERS;
    for (let depth = 1; depth <= maxDepth; depth++) {
      const order = depth === 1 ? this.orderMoves(b, side, moves, 0) : results.map((r) => r.m);
      const cur = [];
      let alpha = -Infinity;
      for (const m of order) {
        const from = m >> 10, to = m & 1023, piece = b[from];
        const caps = applyMove(this.spec, this.g, b, from, to, []);
        let v;
        if (piece === KING && this.isGoal(to)) v = WIN;
        else if (caps.some((c) => (c & 3) === KING)) v = WIN;
        else {
          // narrow window search for later moves, full for the first few
          v = -this.negamax(b, enemy, depth - 1, -Infinity, cur.length < 3 ? Infinity : -alpha + 1, 1);
          v += caps.length * 0.01; // prefer captures on ties
        }
        undoMove(b, from, to, caps);
        if (this.aborted) break;
        cur.push({ m, v });
        if (v > alpha) alpha = v;
      }
      if (this.aborted && depth > 1) {
        // merge partial results: searched moves keep the new scores
        if (cur.length && cur[0].v >= -WIN / 2) {
          const seen = new Set(cur.map((c) => c.m));
          results = cur.concat(results.filter((r) => !seen.has(r.m)));
          results.sort((a, c) => c.v - a.v);
        }
        break;
      }
      results = cur.sort((a, c) => c.v - a.v);
      this.reached = depth;
      if (results[0] && results[0].v >= WIN - 50) break; // forced win found
      if (performance.now() - start > timeMs * 0.45) break; // next depth would not finish
    }
    return results;
  }
}

/**
 * Picks a move. `data` is Game.toData() (or a Game). opts: { difficulty,
 * skill ({depth,time,noise,blunder} overrides), seed, side }.
 * Returns { from, to, score, depth }.
 */
export function chooseMove(data, opts = {}) {
  const d = typeof data.toData === 'function' ? data.toData() : data;
  const skill = { ...(SKILL[opts.difficulty] || SKILL.normal), ...(opts.skill || {}) };
  const rnd = mulberry(opts.seed ?? (Date.now() & 0xffffff));
  const s = new Searcher(d.spec);
  const side = opts.side || d.turn;
  const board = Int8Array.from(d.board);
  // board size slows the search: shorten the depth on the big boards
  const n = s.g.n;
  let depth = skill.depth;
  if (n >= 19) depth = Math.min(depth, 3);
  else if (n >= 13) depth = Math.min(depth, 4);
  const res = s.search(board, side, depth, skill.time);
  if (!res.length) return null;
  // an immediate win is always taken, even by the weakest players
  let pick = res[0];
  if (pick.v < WIN - 50) {
    if (skill.blunder && rnd() < skill.blunder) {
      const pool = res.slice(0, Math.max(3, Math.ceil(res.length * 0.6)));
      pick = pool[(rnd() * pool.length) | 0];
    } else if (skill.noise) {
      let best = -Infinity;
      for (const r of res.slice(0, 12)) {
        const v = r.v + (rnd() - 0.5) * 2 * skill.noise;
        if (v > best) { best = v; pick = r; }
      }
    }
  }
  return { from: pick.m >> 10, to: pick.m & 1023, score: pick.v, depth: s.reached || 1, nodes: s.nodes };
}
