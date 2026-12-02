// The on-screen keyboard: three rows of keys in the 1280x720 logical coordinates.
// The renderer draws exactly these rectangles and the input hit-tests them, so the
// two can never disagree about where a key is.

export const KEY_ROWS = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  ['ENTER', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', 'BKSP', 'HINT'],
];

const KEY_WIDTH = 56;
const KEY_HEIGHT = 52;
const KEY_GAP = 8;
const WIDE_WIDTH = 84;
const TOP = 484;

/** Every key with its rectangle, rows centred on the playfield. */
export function keyboardLayout() {
  const keys = [];
  for (let row = 0; row < KEY_ROWS.length; row += 1) {
    const labels = KEY_ROWS[row];
    let width = 0;
    for (const label of labels) width += (label.length > 1 ? WIDE_WIDTH : KEY_WIDTH) + KEY_GAP;
    width -= KEY_GAP;
    let x = (1280 - width) / 2;
    const y = TOP + row * (KEY_HEIGHT + KEY_GAP);
    for (const label of labels) {
      const w = label.length > 1 ? WIDE_WIDTH : KEY_WIDTH;
      keys.push({ label, x, y, width: w, height: KEY_HEIGHT });
      x += w + KEY_GAP;
    }
  }
  return keys;
}

/** The label of the key at logical point (x, y), or null when it is no key. */
export function hitKey(x, y) {
  for (const key of keyboardLayout()) {
    if (x >= key.x && x < key.x + key.width && y >= key.y && y < key.y + key.height) return key.label;
  }
  return null;
}
