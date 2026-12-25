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
