export function editableIndices(mask) {
  return [...mask].flatMap((letter, index) => letter === '.' ? [index] : []);
}

// Replay the native input against the side as it looked when typing started.
// Matching a locked letter consumes it without ever writing to that cell.
export function readEntry(mask, base, start, raw) {
  const editable = editableIndices(mask);
  const draft = [...base];
  let position = raw.length >= mask.length ? 0 : start;
  let lastTyped = -1;
  let overflow = false;

  for (let i = 0; i < raw.length; i++) {
    while (position < mask.length && mask[position] !== '.' && mask[position] !== raw[i]) {
      position++;
    }
    if (position >= mask.length) {
      overflow = true;
      break;
    }
    if (mask[position] === '.') {
      draft[position] = raw[i];
      lastTyped = position;
    }
    position++;
  }

  const cursor = editable.find(index => index >= position) ?? editable.at(-1);
  let guess = draft.join('');
  if (raw.length === mask.length) {
    // Validate every supplied letter, including crossings, on submission.
    guess = raw;
  } else if (start <= editable[0] && raw.length === editable.length && guess.includes('.')) {
    // A blank may need the same letter as the seed immediately before it.
    let i = 0;
    guess = mask.replace(/\./g, () => raw[i++]);
  }
  return { draft, cursor, guess, lastTyped, overflow };
}

export function backspaceEntry(mask, draft, cursor, raw, entry) {
  if (entry.overflow || raw.length > mask.length) return { raw: raw.slice(0, -1) };
  if (entry.lastTyped >= 0) return { at: entry.lastTyped };
  const at = editableIndices(mask).filter(i => i <= cursor && draft[i] !== '.').at(-1);
  return at === undefined ? { raw: '' } : { at };
}
