// Node tests of the DOM-free parts of the 2D board view: geometry, pick(),
// sync() and the move-animation state machine (no drawing).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board2D } from '../js/board2d.js';
import { boardGeom } from '../js/board2d-art.js';
import { VARIANTS, Game } from '../js/engine.js';

function view(variant = 'copenhagen', rect = { x: 10, y: 20, w: 600, h: 500 }) {
  const v = new Board2D();
  v.setVariant(VARIANTS[variant]);
  v.layout(rect);
  return v;
}

test('geometry fits the rect and is square', () => {
  for (const n of [7, 9, 11, 13, 19]) {
    for (const r of [{ x: 0, y: 0, w: 360, h: 700 }, { x: 5, y: 5, w: 3800, h: 2100 }]) {
      const G = boardGeom(r, n);
      assert.ok(G.S <= Math.min(r.w, r.h));
      assert.ok(G.x >= r.x && G.y >= r.y && G.x + G.S <= r.x + r.w + 1 && G.y + G.S <= r.y + r.h + 1);
      assert.ok(Math.abs(G.sq * n + 2 * G.B - G.S) < 1e-6);
    }
  }
});

test('pick maps square centres and rejects the border', () => {
  const v = view();
  const n = 11;
  for (let i = 0; i < n * n; i++) {
    const c = v.squareCenter(i);
    assert.equal(v.pick(c.x, c.y), i);
  }
  const G = v.G;
  assert.equal(v.pick(G.x + 2, G.y + 2), -1);
  assert.equal(v.pick(G.gx - 1, G.gy + 10), -1);
  assert.equal(v.pick(G.gx + G.sq * n + 1, G.gy + 10), -1);
});

test('tapping the head of a piece standing in the square below picks that piece', () => {
  const v = view();
  const g = new Game('copenhagen');
  v.sync(g.state());
  const n = 11, piece = 3 * n + 5;          // f8 defender; square above (2*n+5) is empty
  assert.equal(g.board[2 * n + 5], 0);
  const c = v.squareCenter(2 * n + 5);
  assert.equal(v.pick(c.x, c.y + v.G.sq * 0.3), piece);
  assert.equal(v.pick(c.x, c.y - v.G.sq * 0.3), 2 * n + 5);
  // unless that empty square is a legal target
  v.setSelection(piece - 1, [2 * n + 5]);
  assert.equal(v.pick(c.x, c.y + v.G.sq * 0.3), 2 * n + 5);
});

function runMove(v, g, sync) {
  const ms = g.legalMoves();
  let m = ms[0];
  for (const mm of ms) { const c = g.clone(); const r = c.move(mm.from, mm.to); if (r.captures.length) { m = mm; break; } }
  const r = g.move(m.from, m.to);
  let done = false;
  if (sync === 'before') v.sync(g.state());
  v.animateMove(r, () => { done = true; });
  if (sync === 'during') v.sync(g.state());
  assert.equal(v.busy, true);
  for (let i = 0; i < 600 && !done; i++) v.update(1 / 60);
  assert.equal(done, true);
  assert.equal(v.busy, false);
  if (sync === 'after') v.sync(g.state());
  return r;
}

for (const sync of ['before', 'during', 'after']) {
  test(`random game stays consistent with the engine (sync ${sync} the animation)`, () => {
    for (const id of ['brandubh', 'tablut', 'copenhagen']) {
      const v = view(id);
      const g = new Game(id);
      v.sync(g.state());
      for (let k = 0; k < 40 && !g.winner; k++) {
        runMove(v, g, sync);
        for (let i = 0; i < g.board.length; i++) {
          const p = v.at[i];
          assert.equal(p ? p.kind : 0, g.board[i], `${id} square ${i} after move ${k}`);
        }
        assert.equal(v.pieces.length, g.board.filter((x) => x).length);
      }
    }
  });
}

test('undo re-syncs without a full redeploy and new game redeploys', () => {
  const v = view('brandubh');
  const g = new Game('brandubh');
  v.sync(g.state());
  for (let i = 0; i < 100; i++) v.update(1 / 30);
  const ids = new Set(v.pieces.map((p) => p.id));
  runMove(v, g, 'after');
  g.undo();
  v.sync(g.state());
  const kept = v.pieces.filter((p) => ids.has(p.id)).length;
  assert.ok(kept >= v.pieces.length - 3);
  v.sync(new Game('copenhagen').state());
  assert.equal(v.n, 11);
  assert.equal(v.pieces.length, 37);
});
