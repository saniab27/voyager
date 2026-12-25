// IDs start at 1 and include the empty center so saved letters keep their positions.
export function createGrid(width, height) {
  if (![width, height].every(n => Number.isInteger(n) && n >= 3)) {
    throw new RangeError('An open grid needs at least 3 rows and 3 columns.');
  }

  const sides = [[], [], [], []]; // Top, right, bottom, left
  const cells = [];
  for (let row = 1; row <= height; row++) {
    for (let column = 1; column <= width; column++) {
      const edges = [];
      if (row === 1) edges.push(0);
      if (column === width) edges.push(1);
      if (row === height) edges.push(2);
      if (column === 1) edges.push(3);
      if (!edges.length) continue;

      // A corner joins two words but renders as a single button.
      const id = (row - 1) * width + column;
      for (const edge of edges) sides[edge].push(id);
      cells.push({ id, row, column, edges });
    }
  }
  return { sides, cells };
}

// Rebuild from the remaining words so clearing a side never erases a crossing.
export function gridLetters(sides, fixed, words, pending = {}) {
  const letters = { ...fixed };
  words.forEach((word, side) => {
    if (!word) return;
    sides[side].forEach((cell, index) => {
      letters[cell] ??= word[index];
    });
  });
  for (const [cell, entry] of Object.entries(pending)) {
    letters[cell] ??= entry.letter;
  }
  return letters;
}

// Only seeds and confirmed neighbors constrain a replacement word.
export function sidePattern(sides, fixed, words, side) {
  const neighbors = words.map((word, index) => index === side ? null : word);
  const letters = gridLetters(sides, fixed, neighbors);
  return sides[side].map(cell => letters[cell] ?? '.').join('');
}

// Keep a matching corner typed by a neighbor if this word is later removed.
export function remainingDraft(sides, pending, side, word = null) {
  const remaining = { ...pending };
  sides[side].forEach((cell, index) => {
    const entry = pending[cell];
    if (entry && (entry.side === side || (word && entry.letter !== word[index]))) {
      delete remaining[cell];
    }
  });
  return remaining;
}
