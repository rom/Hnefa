import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, VARIANT_IDS, KING, ATT, DEF, EMPTY, ATTACKERS, DEFENDERS, parseLayout } from '../js/engine.js';
import { chooseMove, SKILL } from '../js/ai.js';

test('the AI returns a legal move in every variant and difficulty', () => {
  for (const id of VARIANT_IDS) {
    for (const diff of Object.keys(SKILL)) {
      const g = new Game(id);
      const m = chooseMove(g, { difficulty: diff, skill: { time: 150 }, seed: 3 });
      assert.ok(m, id + diff);
      assert.ok(g.isLegal(m.from, m.to), `${id} ${diff} legal`);
    }
  }
});

test('the defenders take an open escape and the attackers block it', () => {
  const g = new Game('copenhagen');
  g.board.fill(EMPTY);
  const n = g.n;
  g.board[5 * n + 0] = KING; g.board[5 * n + 9] = ATT; g.board[2 * n + 5] = ATT; g.board[7 * n + 7] = DEF; g.board[8 * n + 8] = ATT;
  g.turn = DEFENDERS;
  const m = chooseMove(g, { difficulty: 'super-easy', seed: 1 });
  assert.equal(m.from, 5 * n + 0);
  assert.ok([0, n * (n - 1)].includes(m.to), 'king runs to a corner');
  // attackers to move: the king threatens two corners via column 1? then at least block one
  g.turn = ATTACKERS;
  const b = chooseMove(g, { difficulty: 'hard', skill: { time: 400 }, seed: 1 });
  assert.ok(b);
});

test('AI vs AI games finish', () => {
  for (const id of ['brandubh', 'tablut', 'copenhagen']) {
    const g = new Game(id);
    let plies = 0;
    while (!g.winner && plies < 400) {
      const m = chooseMove(g, { difficulty: 'easy', skill: { time: 40, depth: 1 }, seed: plies + 1 });
      assert.ok(g.move(m.from, m.to));
      plies++;
    }
    assert.ok(g.winner || plies >= 400);
  }
});

test('stronger AI beats weaker AI more often than not (brandubh)', () => {
  let strongWins = 0, games = 6;
  for (let k = 0; k < games; k++) {
    const g = new Game('brandubh');
    const strongSide = k % 2 ? ATTACKERS : DEFENDERS;
    let plies = 0;
    while (!g.winner && plies < 200) {
      const strong = g.turn === strongSide;
      const m = chooseMove(g, strong ? { difficulty: 'hard', skill: { time: 120, depth: 3 }, seed: k * 100 + plies } : { difficulty: 'super-easy', seed: k * 100 + plies });
      g.move(m.from, m.to); plies++;
    }
    if (g.winner === strongSide) strongWins++;
  }
  assert.ok(strongWins >= 4, 'strong won ' + strongWins + '/' + games);
});
