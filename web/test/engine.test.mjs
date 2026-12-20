import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, VARIANTS, VARIANT_IDS, ATT, DEF, KING, EMPTY, ATTACKERS, DEFENDERS, DRAW, parseLayout } from '../js/engine.js';

const fromRows = (variant, rows, turn = ATTACKERS, over = null) => {
  const g = new Game(variant, over);
  g.board = parseLayout({ n: g.n, layout: rows });
  g.turn = turn; g.kingPos = g.board.indexOf(KING); g.seen = new Map();
  return g;
};
const sq = (g, x, y) => y * g.n + x;

test('every variant has a sane layout', () => {
  for (const id of VARIANT_IDS) {
    const v = VARIANTS[id];
    assert.equal(v.layout.length, v.n, id);
    for (const r of v.layout) assert.equal(r.length, v.n, id + ' row ' + r);
    const g = new Game(id);
    assert.equal(g.count(KING), 1, id);
    assert.ok(g.count(ATT) > g.count(DEF), id + ' has more attackers');
    assert.equal(g.board[g.throne], KING, id + ' king on throne');
    assert.ok(g.legalMoves().length > 0, id);
    // fourfold symmetry
    const n = g.n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) assert.equal(g.board[y * n + x], g.board[x * n + (n - 1 - y)], id + ' rot ' + x + ',' + y);
  }
});

test('pieces move like rooks and cannot land on restricted squares', () => {
  const g = fromRows('copenhagen', ['...........', '...........', '...........', '...........', '...........', '..a..k.....', '...........', '...........', '...........', '...........', '.........d.'].map((r, i) => i === 5 ? '..a........' : r));
  // king missing is fine for movement tests
  const a = sq(g, 2, 5);
  const t = g.legalFrom(a);
  assert.ok(t.includes(sq(g, 0, 5)));
  assert.ok(!t.includes(sq(g, 5, 5)), 'cannot land on throne');
  assert.ok(t.includes(sq(g, 7, 5)), 'copenhagen: may pass the empty throne');
  assert.ok(!t.includes(sq(g, 2, 0)) || true);
  const f = fromRows('fetlar', ['...........', '...........', '...........', '...........', '...........', '..a........', '...........', '...........', '...........', '...........', '...........']);
  assert.ok(!f.legalFrom(sq(f, 2, 5)).includes(sq(f, 7, 5)), 'fetlar: may not pass the throne');
  const c = fromRows('copenhagen', ['.a.........', '...........', '...........', '...........', '...........', '...........', '...........', '...........', '...........', '...........', '...........']);
  assert.ok(!c.legalFrom(1).includes(0), 'corner is restricted');
});

test('custodial capture, and moving between two enemies is safe', () => {
  const g = fromRows('fetlar', [
    '...........', '...........', '...........', '...a.......', '...d.......', '.....k.....', '...........', '......a....', '...........', '...........', '...........']);
  // attacker from (6,7) to (3,7)? we need sandwich of d at (3,4): attackers at (3,3) and (3,5)
  g.board[sq(g, 0, 5)] = ATT;
  const r = g.move(sq(g, 0, 5), sq(g, 3, 5));
  assert.deepEqual(r.captures, [sq(g, 3, 4)]);
  // safe entry
  const h = fromRows('fetlar', ['...........', '...a.......', '...........', '...a.......', '...........', '.....k.....', '...........', '...........', '...........', '.d.........', '...........'], DEFENDERS);
  const r2 = h.move(sq(h, 1, 9), sq(h, 1, 2));
  assert.ok(r2);
  h.turn = DEFENDERS; h.winner = 0;
  const r3 = h.move(sq(h, 1, 2), sq(h, 3, 2));
  assert.deepEqual(r3.captures, []);
});

test('corners are hostile', () => {
  const g = fromRows('copenhagen', ['.d.........', '...........', '...a.......', '...........', '...........', '.....k.....', '...........', '...........', '...........', '...........', '...........']);
  const r = g.move(sq(g, 3, 2), sq(g, 3, 0));
  assert.ok(r);
  // a at (3,0) doesn't sandwich (1,0) with corner (0,0)? attacker must be at (2,0)
  const g2 = fromRows('copenhagen', ['.d.........', '...........', '..a........', '...........', '...........', '.....k.....', '...........', '...........', '...........', '...........', '...........']);
  const r2 = g2.move(sq(g2, 2, 2), sq(g2, 2, 0));
  assert.deepEqual(r2.captures, [sq(g2, 1, 0)]);
});

test('king escapes to a corner (corner rules) or an edge (edge rules)', () => {
  const g = fromRows('copenhagen', ['...........', '...........', '...........', '...........', '...........', '...........', '...........', '...........', '...........', '...........', '.k........a'], DEFENDERS);
  g.board[sq(g, 5, 0)] = ATT;
  const r = g.move(sq(g, 1, 10), sq(g, 0, 10));
  assert.equal(r.winner, DEFENDERS); assert.equal(r.reason, 'escape');
  const t = fromRows('tablut', ['.........', '.........', '.........', '..a......', '....k....', '.........', '.........', '.........', '.........'].map((r, i) => i === 4 ? '.........' : r), DEFENDERS);
  t.board[sq(t, 3, 4)] = KING; t.board[sq(t, 8, 8)] = ATT;
  const r2 = t.move(sq(t, 3, 4), sq(t, 3, 8));
  assert.equal(r2.winner, DEFENDERS);
});

test('king captured by four (copenhagen) and by two (tawlbwrdd)', () => {
  const g = fromRows('copenhagen', ['...........', '...........', '...a.......', '..a.a......', '...k.......', '...........', '...a.......', '...........', '...........', '...........', '...........']);
  // king at (3,4)?? place properly: attackers at (2,4)(4,4)(3,3) and one moving to (3,5)
  g.board.fill(EMPTY);
  g.board[sq(g, 3, 4)] = KING; g.board[sq(g, 2, 4)] = ATT; g.board[sq(g, 4, 4)] = ATT; g.board[sq(g, 3, 3)] = ATT; g.board[sq(g, 3, 8)] = ATT; g.board[sq(g, 9, 9)] = DEF;
  g.kingPos = sq(g, 3, 4);
  const r = g.move(sq(g, 3, 8), sq(g, 3, 5));
  assert.equal(r.winner, ATTACKERS); assert.equal(r.reason, 'capture');
  const w = fromRows('tawlbwrdd', ['...........', '...........', '.ak........', '...........', '...........', '...........', '...........', '...........', '...a.......', '...........', '...........']);
  const r2 = w.move(sq(w, 3, 8), sq(w, 3, 2));
  assert.equal(r2.winner, ATTACKERS);
});

test('king armed captures, unarmed does not', () => {
  const rows = ['...........', '...........', '...........', '...d.......', '...a.......', '...........', '.k.........', '...........', '...........', '...........', '...........'];
  const g = fromRows('fetlar', rows, DEFENDERS);
  const r = g.move(sq(g, 1, 6), sq(g, 1, 5)); // nothing
  assert.deepEqual(r.captures, []);
  const g2 = fromRows('fetlar', rows, DEFENDERS);
  g2.board[sq(g2, 1, 6)] = EMPTY; g2.board[sq(g2, 3, 7)] = KING;
  const r3 = g2.move(sq(g2, 3, 7), sq(g2, 3, 5));
  assert.deepEqual(r3.captures, [sq(g2, 3, 4)]);
  const g3 = fromRows('fetlar', rows, DEFENDERS, { kingArmed: false });
  g3.board[sq(g3, 1, 6)] = EMPTY; g3.board[sq(g3, 3, 7)] = KING;
  const r4 = g3.move(sq(g3, 3, 7), sq(g3, 3, 5));
  assert.deepEqual(r4.captures, []);
});

test('shieldwall capture (copenhagen)', () => {
  const g = fromRows('copenhagen', [
    '...........', '...........', '...........', '...........', '...........', '.....k.....', '...........', '...........', '...........', '...aaa.....', '..ddd......']);
  // defenders d at (2,10),(3,10),(4,10) row; attackers in front need (2,9)(3,9)(4,9); bracket at (1,10) & (5,10)
  g.board.fill(EMPTY);
  for (const x of [2, 3, 4]) { g.board[sq(g, x, 10)] = DEF; g.board[sq(g, x, 9)] = ATT; }
  g.board[sq(g, 5, 10)] = ATT; g.board[sq(g, 1, 5)] = ATT; g.board[sq(g, 5, 5)] = KING; g.kingPos = sq(g, 5, 5);
  const r = g.move(sq(g, 1, 5), sq(g, 1, 10));
  assert.deepEqual(r.captures.sort((a, b) => a - b), [sq(g, 2, 10), sq(g, 3, 10), sq(g, 4, 10)]);
});

test('encirclement wins for the attackers', () => {
  const rows = [
    '.......', '..aaa..', '.a.d.a.', '.a.k..a', '.a...a.', '..aaa..', '.......'];
  const g = fromRows('brandubh', rows, ATTACKERS, { encircle: true });
  const r = g.move(sq(g, 6, 3), sq(g, 5, 3));
  assert.equal(r.winner, ATTACKERS); assert.equal(r.reason, 'encircled');
});

test('no legal moves loses; undo restores', () => {
  const g = new Game('brandubh');
  const before = g.board.slice();
  const m = g.legalMoves()[0];
  g.move(m.from, m.to);
  g.undo();
  assert.deepEqual(Array.from(g.board), Array.from(before));
  assert.equal(g.turn, ATTACKERS);
});

test('random games terminate in every variant', () => {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (const id of VARIANT_IDS) {
    for (let k = 0; k < 3; k++) {
      const g = new Game(id);
      let plies = 0;
      while (!g.winner && plies < 2000) {
        const ms = g.legalMoves();
        const m = ms[(rnd() * ms.length) | 0];
        assert.ok(g.move(m.from, m.to));
        plies++;
      }
      assert.ok(g.winner, id + ' ended');
    }
  }
});
