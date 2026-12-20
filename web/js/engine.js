// Hnefa! rules engine: every tafl variant, pure JavaScript (no DOM), shared
// by the UI, the AI worker and the Node tests. See docs/CONTRACTS.md.
//
// Square index i = y * n + x. Pieces: 0 empty, 1 attacker, 2 defender,
// 3 king. Sides: 1 attackers, 2 defenders (the king is a defender).

export const EMPTY = 0, ATT = 1, DEF = 2, KING = 3;
export const ATTACKERS = 1, DEFENDERS = 2, DRAW = 3;
export const sideOf = (p) => (p === ATT ? ATTACKERS : p === DEF || p === KING ? DEFENDERS : 0);

const COPEN_11 = [
  '...aaaaa...',
  '.....a.....',
  '...........',
  'a....d....a',
  'a...ddd...a',
  'aa.ddkdd.aa',
  'a...ddd...a',
  'a....d....a',
  '...........',
  '.....a.....',
  '...aaaaa...',
];

function aleaLayout() {
  const n = 19, c = 9, g = Array.from({ length: n }, () => Array(n).fill('.'));
  const top = [[0, 6], [0, 7], [0, 8], [0, 9], [0, 10], [0, 11], [0, 12], [1, 7], [1, 9], [1, 11], [3, 9]];
  for (const [y, x] of top) {
    g[y][x] = 'a'; g[n - 1 - y][x] = 'a'; g[x][y] = 'a'; g[x][n - 1 - y] = 'a';
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const d = Math.abs(x - c) + Math.abs(y - c);
    if (d > 0 && d <= 3) g[y][x] = 'd';
  }
  g[c][c] = 'k';
  return g.map((r) => r.join(''));
}

const BASE = {
  escape: 'corner', throne: true, corners: true, kingArmed: true, kingCapture: 'four',
  edgeKingSafe: true, throneHostile: 'always', passThrone: true, kingReenter: true,
  shieldwall: false, edgeForts: false, encircle: false, first: ATTACKERS,
  repetition: 'draw', moveLimit: 400,
};

export const VARIANTS = {
  copenhagen: {
    ...BASE, id: 'copenhagen', n: 11, layout: COPEN_11,
    shieldwall: true, edgeForts: true, encircle: true, repetition: 'defenders-lose',
    name: { en: 'Copenhagen Hnefatafl', sv: 'Köpenhamns-hnefatafl' },
    desc: {
      en: '11×11, the modern tournament rules. The king escapes to a corner and is captured by four attackers. Shieldwalls, edge forts and encirclement.',
      sv: '11×11, dagens turneringsregler. Kungen flyr till ett hörn och fångas av fyra angripare. Sköldmurar, kantfästen och inringning.',
    },
  },
  fetlar: {
    ...BASE, id: 'fetlar', n: 11, layout: COPEN_11, passThrone: false, throneHostile: 'always',
    name: { en: 'Fetlar Hnefatafl', sv: 'Fetlar-hnefatafl' },
    desc: {
      en: '11×11, the classic revival rules from Fetlar, Shetland. Corner escape, armed king captured on four sides, nobody but the king may cross the throne.',
      sv: '11×11, de klassiska reglerna från Fetlar på Shetland. Flykt till hörn, beväpnad kung som fångas från fyra sidor, ingen utom kungen får passera tronen.',
    },
  },
  tablut: {
    ...BASE, id: 'tablut', n: 9, escape: 'edge', corners: false, kingCapture: 'throne4', edgeKingSafe: false,
    passThrone: false, throneHostile: 'empty', moveLimit: 300,
    layout: ['...aaa...', '....a....', '....d....', 'a...d...a', 'aaddkddaa', 'a...d...a', '....d....', '....a....', '...aaa...'],
    name: { en: 'Tablut', sv: 'Tablut' },
    desc: {
      en: '9×9, the Sami game recorded by Linnaeus in 1732. The king escapes to any edge square; he is captured by two attackers unless he stands on or next to the throne.',
      sv: '9×9, det samiska spelet som Linné skrev ner 1732. Kungen flyr till valfri kantruta; han fångas av två angripare utom på eller intill tronen.',
    },
  },
  brandubh: {
    ...BASE, id: 'brandubh', n: 7, kingCapture: 'throne4', edgeKingSafe: false, throneHostile: 'always', moveLimit: 200,
    layout: ['...a...', '...a...', '...d...', 'aadkdaa', '...d...', '...a...', '...a...'],
    name: { en: 'Brandubh', sv: 'Brandubh' },
    desc: {
      en: '7×7, the fast Irish "black raven". Corner escape; the king is captured by two attackers, by four on or next to the throne.',
      sv: '7×7, den snabba irländska "svarta korpen". Flykt till hörn; kungen fångas av två angripare, av fyra på eller intill tronen.',
    },
  },
  ardri: {
    ...BASE, id: 'ardri', n: 7, escape: 'edge', corners: false, kingArmed: false, kingCapture: 'four', edgeKingSafe: false,
    throneHostile: 'empty', passThrone: false, moveLimit: 200,
    layout: ['..aaa..', '...a...', 'a.ddd.a', 'aadkdaa', 'a.ddd.a', '...a...', '..aaa..'],
    name: { en: 'Ard Rí', sv: 'Ard Rí' },
    desc: {
      en: '7×7, the Scottish "high king". A crowded little board: the unarmed king escapes to any edge and must be surrounded on all four sides.',
      sv: '7×7, den skotska "storkungen". Ett trångt litet bräde: den obeväpnade kungen flyr till valfri kant och måste omringas från alla fyra sidor.',
    },
  },
  tawlbwrdd: {
    ...BASE, id: 'tawlbwrdd', n: 11, escape: 'edge', corners: false, kingCapture: 'two', edgeKingSafe: false,
    throneHostile: 'empty', passThrone: false,
    layout: ['....aaa....', '....a.a....', '.....a.....', '.....d.....', 'aa..ddd..aa', 'a.addkdda.a', 'aa..ddd..aa', '.....d.....', '.....a.....', '....a.a....', '....aaa....'],
    name: { en: 'Tawlbwrdd', sv: 'Tawlbwrdd' },
    desc: {
      en: '11×11, the Welsh "throw board". The king escapes to any edge but falls to just two attackers, so the defenders must screen him.',
      sv: '11×11, det walesiska "kastbrädet". Kungen flyr till valfri kant men faller för bara två angripare, så försvararna måste skydda honom.',
    },
  },
  grand: {
    ...BASE, id: 'grand', n: 13, shieldwall: true, edgeForts: true, encircle: true, repetition: 'defenders-lose', moveLimit: 500,
    layout: [
      '....aaaaa....', '.....aaa.....', '.............', '......d......', 'a.....d.....a', 'aa...ddd...aa', 'aa.dddkddd.aa',
      'aa...ddd...aa', 'a.....d.....a', '......d......', '.............', '.....aaa.....', '....aaaaa....'],
    name: { en: 'Grand Hnefatafl 13×13', sv: 'Stort hnefatafl 13×13' },
    desc: {
      en: '13×13 with Copenhagen rules: 32 raiders against 16 housecarls and their king. Longer battles, more room to manoeuvre.',
      sv: '13×13 med Köpenhamnsregler: 32 plundrare mot 16 huskarlar och deras kung. Längre strider och mer utrymme.',
    },
  },
  alea: {
    ...BASE, id: 'alea', n: 19, layout: aleaLayout(), moveLimit: 600,
    name: { en: 'Alea Evangelii 19×19', sv: 'Alea Evangelii 19×19' },
    desc: {
      en: '19×19, the giant board from a 10th-century manuscript. A huge battle of 44 attackers against 24 defenders.',
      sv: '19×19, jättebrädet från ett manuskript från 900-talet. Ett stort slag med 44 angripare mot 24 försvarare.',
    },
  },
};
export const VARIANT_IDS = Object.keys(VARIANTS);

/** Options a player may change in "custom rules" (with their allowed values). */
export const CUSTOM_OPTIONS = {
  escape: ['corner', 'edge'],
  kingArmed: [true, false],
  kingCapture: ['four', 'throne4', 'two'],
  passThrone: [true, false],
  shieldwall: [false, true],
  edgeForts: [false, true],
  encircle: [false, true],
  first: [ATTACKERS, DEFENDERS],
};

/** Normalises a variant id or spec (with optional overrides) into a full spec. */
export function makeSpec(v, overrides = null) {
  let spec = typeof v === 'string' ? VARIANTS[v] : v;
  if (!spec) spec = VARIANTS.copenhagen;
  if (overrides) {
    spec = { ...spec, ...overrides };
    if (spec.escape === 'edge') spec.corners = false;
    else if (overrides.escape === 'corner') spec.corners = true;
  }
  return spec;
}

// ---------------------------------------------------------------------------
// Board geometry, cached per (size, rules)

const geoCache = new Map();
export function geometry(spec) {
  const key = `${spec.n}|${spec.corners}|${spec.throne}`;
  let g = geoCache.get(key);
  if (g) return g;
  const n = spec.n, N = n * n, c = (n - 1) >> 1;
  const throne = spec.throne ? c * n + c : -1;
  const corners = spec.corners ? [0, n - 1, N - n, N - 1] : [];
  const restricted = new Uint8Array(N);
  if (throne >= 0) restricted[throne] = 1;
  for (const k of corners) restricted[k] = 2;
  const edge = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    const x = i % n, y = (i / n) | 0;
    if (x === 0 || y === 0 || x === n - 1 || y === n - 1) edge[i] = 1;
  }
  // neighbours: [up, right, down, left], -1 off board
  const nb = new Int16Array(N * 4);
  for (let i = 0; i < N; i++) {
    const x = i % n, y = (i / n) | 0;
    nb[i * 4] = y > 0 ? i - n : -1;
    nb[i * 4 + 1] = x < n - 1 ? i + 1 : -1;
    nb[i * 4 + 2] = y < n - 1 ? i + n : -1;
    nb[i * 4 + 3] = x > 0 ? i - 1 : -1;
  }
  const nearThrone = new Uint8Array(N);
  if (throne >= 0) { nearThrone[throne] = 1; for (let d = 0; d < 4; d++) nearThrone[nb[throne * 4 + d]] = 1; }
  g = { n, N, c, throne, corners, restricted, edge, nb, nearThrone };
  geoCache.set(key, g);
  return g;
}

export function parseLayout(spec) {
  const n = spec.n, b = new Int8Array(n * n);
  for (let y = 0; y < n; y++) {
    const row = spec.layout[y] || '';
    for (let x = 0; x < n; x++) {
      const ch = row[x];
      b[y * n + x] = ch === 'a' ? ATT : ch === 'd' ? DEF : ch === 'k' ? KING : EMPTY;
    }
  }
  return b;
}

// ---------------------------------------------------------------------------
// Core rules as free functions on (spec, geo, board): fast enough for the AI.

/** Can piece p stand on square i? */
function canLand(spec, g, p, i) {
  const r = g.restricted[i];
  if (!r) return true;
  if (p !== KING) return false;
  if (r === 1 && !spec.kingReenter) return false;
  return true;
}
/** Can piece p pass over (empty) square i? */
function canPass(spec, g, p, i) {
  const r = g.restricted[i];
  if (!r) return true;
  if (r === 2) return false;
  return p === KING || spec.passThrone;
}

/** Destinations of the piece on `from`, appended to out. */
export function genFrom(spec, g, b, from, out) {
  const p = b[from];
  const nb = g.nb;
  for (let d = 0; d < 4; d++) {
    let i = from;
    for (;;) {
      i = nb[i * 4 + d];
      if (i < 0 || b[i] !== EMPTY) break;
      if (canLand(spec, g, p, i)) out.push(i);
      else if (!canPass(spec, g, p, i)) break;
    }
  }
  return out;
}

/** All moves of `side` as packed ints from * 1024 + to. */
export function genMoves(spec, g, b, side, out = []) {
  const N = g.N;
  const tmp = [];
  for (let i = 0; i < N; i++) {
    const p = b[i];
    if (p === EMPTY || sideOf(p) !== side) continue;
    tmp.length = 0;
    genFrom(spec, g, b, i, tmp);
    for (let k = 0; k < tmp.length; k++) out.push(i * 1024 + tmp[k]);
  }
  return out;
}

export function hasMove(spec, g, b, side) {
  const N = g.N, tmp = [];
  for (let i = 0; i < N; i++) {
    const p = b[i];
    if (p === EMPTY || sideOf(p) !== side) continue;
    tmp.length = 0;
    if (genFrom(spec, g, b, i, tmp).length) return true;
  }
  return false;
}

/** Is square i hostile to a piece of `victimSide` (as the far side of a sandwich)? */
function hostile(spec, g, b, i, victimSide) {
  const p = b[i];
  if (p !== EMPTY) {
    if (p === KING) return victimSide === ATTACKERS && spec.kingArmed;
    return sideOf(p) !== victimSide;
  }
  const r = g.restricted[i];
  if (r === 2) return true;
  if (r === 1) {
    if (spec.throneHostile === 'attackers') return victimSide === ATTACKERS;
    return true; // empty throne is hostile to both
  }
  return false;
}
/** Throne occupied by the king hostile to attackers ('always' rule). */
function hostileOccupiedThrone(spec, g, b, i, victimSide) {
  return i === g.throne && b[i] === KING && victimSide === ATTACKERS && (spec.throneHostile === 'always' || spec.throneHostile === 'attackers');
}

function kingSurrounded(spec, g, b, k) {
  // all four sides attackers or hostile squares (empty throne). Board edge never counts.
  for (let d = 0; d < 4; d++) {
    const j = g.nb[k * 4 + d];
    if (j < 0) return false;
    if (b[j] === ATT) continue;
    if (b[j] === EMPTY && j === g.throne) continue;
    return false;
  }
  return true;
}

/**
 * Applies the move (from, to) to b in place and returns the captured squares
 * (the king's capture included). The caller restores with undoMove.
 * Captured pieces are encoded as square * 4 + piece.
 */
export function applyMove(spec, g, b, from, to, caps = []) {
  const p = b[from];
  b[to] = p; b[from] = EMPTY;
  const side = sideOf(p);
  const enemy = side === ATTACKERS ? DEFENDERS : ATTACKERS;
  const nb = g.nb;
  const capturer = p !== KING || spec.kingArmed;
  for (let d = 0; d < 4; d++) {
    const v = nb[to * 4 + d];
    if (v < 0) continue;
    const q = b[v];
    if (q === EMPTY || sideOf(q) !== enemy) continue;
    if (q === KING) {
      if (side !== ATTACKERS) continue;
      if (kingCaptured(spec, g, b, v, to, d)) caps.push(v * 4 + KING);
      continue;
    }
    if (!capturer) continue;
    const far = nb[v * 4 + d];
    if (far < 0) continue;
    if (hostile(spec, g, b, far, enemy) || hostileOccupiedThrone(spec, g, b, far, enemy)) caps.push(v * 4 + q);
  }
  if (spec.shieldwall && g.edge[to]) shieldwall(spec, g, b, to, side, caps);
  for (let k = 0; k < caps.length; k++) {
    const sq = caps[k] >> 2;
    if (b[sq] !== EMPTY) b[sq] = EMPTY;
  }
  return caps;
}
export function undoMove(b, from, to, caps) {
  b[from] = b[to]; b[to] = EMPTY;
  for (let k = 0; k < caps.length; k++) b[caps[k] >> 2] = caps[k] & 3;
}

function kingCaptured(spec, g, b, k, by, d) {
  const mode = spec.kingCapture;
  const four = mode === 'four' || (mode === 'throne4' && g.nearThrone[k]);
  if (four) return kingSurrounded(spec, g, b, k);
  // custodial by two along the axis of the capturing piece
  const far = g.nb[k * 4 + d];
  if (far < 0) return false;
  if (spec.edgeKingSafe && g.edge[k]) return false;
  if (b[far] === ATT) return true;
  if (b[far] === EMPTY && g.restricted[far]) return true; // corner or empty throne
  return false;
}

function shieldwall(spec, g, b, to, side, caps) {
  const n = g.n, x0 = to % n, y0 = (to / n) | 0;
  const enemy = side === ATTACKERS ? DEFENDERS : ATTACKERS;
  // directions along the edge the piece stands on, and the inward step
  const dirs = [];
  if (y0 === 0 || y0 === n - 1) dirs.push([1, 0, 0, y0 === 0 ? 1 : -1], [-1, 0, 0, y0 === 0 ? 1 : -1]);
  if (x0 === 0 || x0 === n - 1) dirs.push([0, 1, x0 === 0 ? 1 : -1, 0], [0, -1, x0 === 0 ? 1 : -1, 0]);
  for (const [dx, dy, ix, iy] of dirs) {
    const row = [];
    let x = x0 + dx, y = y0 + dy, closed = false;
    while (x >= 0 && y >= 0 && x < n && y < n) {
      const i = y * n + x, q = b[i];
      if (q !== EMPTY && sideOf(q) === enemy) {
        const inner = (y + iy) * n + (x + ix);
        if (b[inner] === EMPTY || sideOf(b[inner]) !== side) { row.length = 0; break; }
        row.push(i);
      } else {
        closed = (q !== EMPTY && sideOf(q) === side) || (q === EMPTY && g.restricted[i] === 2);
        break;
      }
      x += dx; y += dy;
    }
    if (closed && row.length >= 2) {
      for (const i of row) if (b[i] !== KING && !caps.some((c) => c >> 2 === i)) caps.push(i * 4 + b[i]);
    }
  }
}

/** Has the king reached safety? */
export function escaped(spec, g, k) {
  if (k < 0) return false;
  if (spec.escape === 'edge') return g.edge[k] === 1;
  return g.restricted[k] === 2;
}

export function findKing(b) {
  for (let i = 0; i < b.length; i++) if (b[i] === KING) return i;
  return -1;
}

/** Attackers have shut the king and every defender off from the board edge. */
export function encircled(spec, g, b) {
  const N = g.N, seen = new Uint8Array(N), stack = [];
  for (let i = 0; i < N; i++) if (b[i] === DEF || b[i] === KING) { seen[i] = 1; stack.push(i); }
  if (!stack.length) return false;
  while (stack.length) {
    const i = stack.pop();
    if (g.edge[i]) return false;
    for (let d = 0; d < 4; d++) {
      const j = g.nb[i * 4 + d];
      if (j < 0 || seen[j] || b[j] === ATT) continue;
      seen[j] = 1; stack.push(j);
    }
  }
  return true;
}

/** Copenhagen edge fort: the king on the edge, able to move, inside an unbreakable defender wall. */
export function edgeFort(spec, g, b, k) {
  if (k < 0 || !g.edge[k]) return false;
  const tmp = [];
  if (!genFrom(spec, g, b, k, tmp).length) return false;
  const N = g.N, inside = new Uint8Array(N), stack = [k];
  inside[k] = 1;
  const wall = new Set();
  while (stack.length) {
    const i = stack.pop();
    for (let d = 0; d < 4; d++) {
      const j = g.nb[i * 4 + d];
      if (j < 0 || inside[j]) continue;
      if (b[j] === ATT) return false;
      if (b[j] === DEF) { wall.add(j); continue; }
      inside[j] = 1; stack.push(j);
      if (stack.length > N) return false;
    }
  }
  // the enclosed area must stay small and touch the edge only where the king is
  let area = 0;
  for (let i = 0; i < N; i++) if (inside[i]) area++;
  if (area > g.n * 2) return false;
  const solid = (j) => j < 0 || b[j] === DEF || b[j] === KING || inside[j];
  for (const w of wall) {
    const up = g.nb[w * 4], rt = g.nb[w * 4 + 1], dn = g.nb[w * 4 + 2], lt = g.nb[w * 4 + 3];
    if (!(solid(up) || solid(dn))) return false;
    if (!(solid(lt) || solid(rt))) return false;
  }
  return true;
}

// ---------------------------------------------------------------------------
// Game: the stateful wrapper used by the UI

function hashBoard(b, turn) {
  let h = 2166136261 ^ turn;
  for (let i = 0; i < b.length; i++) { h ^= b[i] + i * 7; h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export class Game {
  constructor(v = 'copenhagen', overrides = null) {
    this.spec = makeSpec(v, overrides);
    this.g = geometry(this.spec);
    this.n = this.spec.n;
    this.board = parseLayout(this.spec);
    this.turn = this.spec.first || ATTACKERS;
    this.winner = 0;
    this.reason = '';
    this.history = [];
    this.moveNo = 0;
    this.kingPos = findKing(this.board);
    this.seen = new Map();
    this._mark();
  }
  get id() { return this.spec.id; }
  get throne() { return this.g.throne; }
  get corners() { return this.g.corners; }
  isThrone(i) { return i === this.g.throne; }
  isCorner(i) { return this.g.restricted[i] === 2; }
  isRestricted(i) { return this.g.restricted[i] !== 0; }
  isEdge(i) { return this.g.edge[i] === 1; }
  count(p) { let c = 0; for (const q of this.board) if (q === p) c++; return c; }

  clone() {
    const c = Object.create(Game.prototype);
    Object.assign(c, this);
    c.board = this.board.slice();
    c.history = this.history.slice();
    c.seen = new Map(this.seen);
    return c;
  }
  _mark() {
    const h = hashBoard(this.board, this.turn);
    this.seen.set(h, (this.seen.get(h) || 0) + 1);
    return this.seen.get(h);
  }
  _unmark() {
    const h = hashBoard(this.board, this.turn);
    const c = (this.seen.get(h) || 1) - 1;
    if (c) this.seen.set(h, c); else this.seen.delete(h);
  }
  legalFrom(i) {
    if (this.winner || sideOf(this.board[i]) !== this.turn) return [];
    return genFrom(this.spec, this.g, this.board, i, []);
  }
  legalMoves() {
    if (this.winner) return [];
    return genMoves(this.spec, this.g, this.board, this.turn).map((m) => ({ from: m >> 10, to: m & 1023 }));
  }
  isLegal(from, to) { return this.legalFrom(from).includes(to); }

  /** Plays a move; returns the result or null when illegal. */
  move(from, to) {
    if (!this.isLegal(from, to)) return null;
    const { spec, g, board: b } = this;
    const piece = b[from];
    const caps = applyMove(spec, g, b, from, to, []);
    const side = this.turn;
    this.turn = side === ATTACKERS ? DEFENDERS : ATTACKERS;
    this.moveNo++;
    const entry = { from, to, piece, caps, winner: this.winner, reason: this.reason, side };
    this.history.push(entry);
    this.kingPos = findKing(b);
    let winner = 0, reason = '';
    if (this.kingPos < 0) { winner = ATTACKERS; reason = 'capture'; }
    else if (piece === KING && escaped(spec, g, to)) { winner = DEFENDERS; reason = 'escape'; }
    else if (side === DEFENDERS && spec.edgeForts && edgeFort(spec, g, b, this.kingPos)) { winner = DEFENDERS; reason = 'fort'; }
    else if (side === ATTACKERS && spec.encircle && encircled(spec, g, b)) { winner = ATTACKERS; reason = 'encircled'; }
    else if (!this.count(ATT)) { winner = DEFENDERS; reason = 'all-captured'; }
    else if (!hasMove(spec, g, b, this.turn)) { winner = side; reason = 'no-moves'; }
    const reps = this._mark();
    if (!winner && reps >= 3) {
      reason = 'repetition';
      winner = spec.repetition === 'defenders-lose' ? ATTACKERS : spec.repetition === 'attackers-lose' ? DEFENDERS : DRAW;
    }
    if (!winner && spec.moveLimit && this.moveNo >= spec.moveLimit) { winner = DRAW; reason = 'move-limit'; }
    this.winner = winner; this.reason = reason;
    return { from, to, piece, side, captures: caps.map((c) => c >> 2), capturedPieces: caps.map((c) => c & 3), winner, reason };
  }
  undo() {
    const e = this.history.pop();
    if (!e) return null;
    this._unmark();
    undoMove(this.board, e.from, e.to, e.caps);
    this.turn = e.side;
    this.moveNo--;
    this.winner = e.winner; this.reason = e.reason;
    this.kingPos = findKing(this.board);
    return e;
  }
  resign(side) { this.winner = side === ATTACKERS ? DEFENDERS : ATTACKERS; this.reason = 'resign'; }
  get lastMove() { const e = this.history[this.history.length - 1]; return e ? { from: e.from, to: e.to } : null; }
  state() {
    return {
      n: this.n, board: this.board, turn: this.turn, lastMove: this.lastMove, kingPos: this.kingPos,
      winner: this.winner, reason: this.reason, escape: this.spec.escape, throne: this.g.throne, corners: this.g.corners,
    };
  }
  /** Serialisable snapshot for the AI worker. */
  toData() { return { spec: this.spec, board: Array.from(this.board), turn: this.turn, moveNo: this.moveNo }; }
  static fromData(d) {
    const gm = new Game(d.spec);
    gm.board = Int8Array.from(d.board);
    gm.turn = d.turn; gm.moveNo = d.moveNo || 0;
    gm.kingPos = findKing(gm.board);
    gm.seen = new Map(); gm._mark();
    return gm;
  }
}

/** Algebraic name of a square: a1 bottom-left. */
export function squareName(n, i) {
  const x = i % n, y = (i / n) | 0;
  return String.fromCharCode(97 + x) + (n - y);
}
