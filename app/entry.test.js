import test from 'node:test';
import assert from 'node:assert/strict';
import { readEntry, backspaceEntry } from './entry.js';

const read = (mask, raw) => readEntry(mask, [...mask], 0, raw);

test('accept full names or just the missing letters throughout a trip', () => {
  for (const [mask, name, blanks] of [
    ['..a..', 'spain', 'spin'], ['n.s.', 'nysa', 'ya'],
    ['....a', 'aruba', 'arub'], ['s..a', 'soka', 'ok']
  ]) {
    for (const raw of [name, blanks]) {
      const entry = read(mask, raw);
      assert.equal(entry.guess, name);
      assert.equal(entry.draft.join(''), name);
      assert.equal(mask[entry.cursor], '.');
    }
  }
});

test('allow a missing letter identical to the preceding lock', () => {
  assert.equal(read('a...', 'abc').guess, 'aabc');
});

test('a conflicting full name is checked as entered and cannot overwrite locks', () => {
  const entry = read('n.s.', 'rome');
  assert.equal(entry.guess, 'rome');
  assert.equal(entry.draft[0], 'n');
  assert.equal(entry.draft[2], 's');
});

test('Backspace skips fixed letters and works on restored drafts', () => {
  for (const [mask, raw, at] of [['..a..', 'spa', 1], ['s..a', 'soka', 2]]) {
    const entry = read(mask, raw);
    assert.equal(backspaceEntry(mask, entry.draft, entry.cursor, raw, entry).at, at);
    const restored = readEntry(mask, entry.draft, entry.cursor, '');
    assert.equal(backspaceEntry(mask, restored.draft, restored.cursor, '', restored).at, at);
  }
});

test('resume after a seed or replace a partial draft with a full paste', () => {
  const base = [...'spa..'];
  assert.equal(readEntry('..a..', base, 3, 'in').guess, 'spain');
  assert.equal(readEntry('..a..', base, 3, 'ghana').guess, 'ghana');
  assert.equal(base.join(''), 'spa..');
});

test('Backspace removes overflow before erasing visible letters', () => {
  const entry = read('..a..', 'spainx');
  assert.deepEqual(backspaceEntry('..a..', entry.draft, entry.cursor, 'spainx', entry), {raw:'spain'});
});
