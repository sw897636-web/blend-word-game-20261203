// Keyboard and pointer input. Letters, Backspace, Enter and H are queued as one-shot
// events and taken once by the loop, so a press between two frames is never lost and
// never counted twice; start / pause / mute are queued as bit flags the same way.
// Pointer taps on the canvas are queued with their position and the loop maps them
// onto the on-screen keyboard.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

const CONFIRM = new Set(['Space', 'Enter']);
/** Escape pauses. H, M and P stay letters: they have to be typable (CHILLAX, SMOG, PODCAST). */
const PAUSE = new Set(['Escape']);

export function createInput(target, onEvent) {
  let actions = 0;

  window.addEventListener('keydown', (event) => {
    if (/^Key[A-Z]$/.test(event.code)) {
      onEvent({ kind: 'letter', letter: event.code.slice(3) });
    } else if (event.code === 'Backspace') {
      onEvent({ kind: 'backspace' });
    } else if (event.code === 'Slash') {
      onEvent({ kind: 'hint' });
    } else if (event.code === 'Digit0') {
      actions |= ACTION_MUTE;
    } else if (event.code === 'Enter') {
      onEvent({ kind: 'submit' });
      actions |= ACTION_CONFIRM;
    } else if (CONFIRM.has(event.code)) {
      actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else {
      return;
    }
    event.preventDefault();
  });
  target.addEventListener('pointerdown', (event) => {
    const rect = target.getBoundingClientRect();
    onEvent({ kind: 'pointer', x: event.clientX - rect.left, y: event.clientY - rect.top });
  });

  return {
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
