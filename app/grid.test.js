import test from 'node:test';
import assert from 'node:assert/strict';
import { createGrid, gridLetters, sidePattern, remainingDraft } from './grid.js';

const { sides } = createGrid(5, 4);
const fixed = { 3: 'a', 15: 's' };

test('each side reads across or down and shares its endpoints', () => {
  assert.deepEqual(sides, [
    [1, 2, 3, 4, 5], [5, 10, 15, 20], [16, 17, 18, 19, 20], [1, 6, 11, 16]
  ]);
  for (const [w, h] of [[5,4], [6,6], [7,6], [7,7], [8,7]]) {
    const grid = createGrid(w, h);
    assert.equal(new Set(grid.sides.flat()).size, 2*w + 2*h - 4);
    assert.equal(grid.cells.filter(cell => cell.edges.length === 2).length, 4);
    assert.deepEqual(grid.sides.map(side => side.length), [w, h, w, h]);
  }
});

test('changing the top updates both down words without changing seeds', () => {
  const words = ['spain', null, null, null];
  assert.equal(sidePattern(sides, fixed, words, 1), 'n.s.');
  assert.equal(sidePattern(sides, fixed, words, 3), 's...');
  words[0] = 'ghana';
  assert.equal(sidePattern(sides, fixed, words, 1), 'a.s.');
  assert.equal(sidePattern(sides, fixed, words, 3), 'g...');
  assert.deepEqual(fixed, { 3: 'a', 15: 's' });
});

test('clearing the top keeps confirmed crossings and fixed letters', () => {
  const words = ['spain', 'nysa', 'aruba', 'soka'];
  assert.equal(sidePattern(sides, fixed, words, 0), 's.a.n');
  words[0] = null;
  const letters = gridLetters(sides, fixed, words);
  assert.deepEqual(sides[0].map(cell => letters[cell]), ['s', undefined, 'a', undefined, 'n']);
  assert.equal(letters[15], 's');
});

test('a neighboring draft survives confirming and clearing a matching corner', () => {
  const draft = { 2: { side: 0, letter: 'p' }, 5: { side: 1, letter: 'n' } };
  const saved = remainingDraft(sides, draft, 0, 'spain');
  const cleared = remainingDraft(sides, saved, 0);
  assert.deepEqual(cleared, { 5: draft[5] });
  assert.equal(gridLetters(sides, fixed, [null,null,null,null], cleared)[5], 'n');
  assert.deepEqual(remainingDraft(sides, draft, 0, 'ghana'), {});
});
