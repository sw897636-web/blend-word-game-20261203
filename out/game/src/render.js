// Drawing only: the world's state and the current screen in, pixels out. The 1280x720 playfield
// is scaled to fit the window and centred, the margin filled with the backdrop colour.
// Flat rectangles and canvas text for the HUD, the word tiles and the on-screen keyboard.
// Text that holds a number is rebuilt only when the number changes, so a frame allocates nothing.
import { FIELD, FONT, HEARTS, MAX_GUESSES, PALETTE, ROUND_SECONDS, ROUNDS } from './config.js';
import { MARK_ABSENT, MARK_CORRECT, MARK_PRESENT, PHASE_OVER, PHASE_PLAY, PHASE_ROUND_END } from './world.js';
import { hitKey, keyboardLayout } from './keyboard.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const SLOT = { size: 56, gap: 8 };
const MINI = { size: 36, gap: 6, row: 42 };
const HUD_Y = 20;
const TIMER_Y = 58;
const SOURCES_Y = 118;
const CLUE_Y = 152;
const SLOTS_Y = 178;
const HISTORY_Y = 258;
const HELP_Y = 692;

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('SCORE ');
  const finalLabel = cachedLabel('SCORE ');
  const bestLabel = cachedLabel('BEST ');
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function font(size, weight) {
    const key = `${weight ?? ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ?? ''}${size}px ${FONT}`);
    return fonts.get(key);
  }

  function text(value, x, y, size, color, align, weight) {
    context.font = font(size, weight);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function measure(value, size, weight) {
    context.font = font(size, weight);
    return context.measureText(value).width;
  }

  function markColor(mark) {
    if (mark === MARK_CORRECT) return PALETTE.green;
    if (mark === MARK_PRESENT) return PALETTE.amber;
    if (mark === MARK_ABSENT) return PALETTE.grey;
    return PALETTE.tile;
  }

  function drawTile(letter, mark, x, y, size, fontSize) {
    context.fillStyle = markColor(mark);
    context.fillRect(x, y, size, size);
    context.strokeStyle = PALETTE.tileEdge;
    context.lineWidth = 2;
    context.strokeRect(x + 1, y + 1, size - 2, size - 2);
    if (letter) text(letter, x + size / 2, y + size / 2 + fontSize * 0.36, fontSize, PALETTE.text, 'center', 'bold ');
  }

  /** One row of tiles, centred: letters shown, marks colouring each tile. */
  function drawTileRow(letters, marks, y, size, fontSize, gap) {
    const total = letters.length * size + (letters.length - 1) * gap;
    let x = (FIELD.width - total) / 2;
    for (let index = 0; index < letters.length; index += 1) {
      drawTile(letters[index], marks ? marks[index] : null, x, y, size, fontSize);
      x += size + gap;
    }
  }

  function drawHud(state) {
    context.textBaseline = 'top';
    text(`ROUND ${state.roundIndex + 1} / ${ROUNDS}`, 24, HUD_Y, 26, PALETTE.text, 'left', 'bold ');
    text(scoreLabel(state.score), FIELD.width / 2, HUD_Y, 26, PALETTE.text, 'center', 'bold ');
    let hearts = '';
    for (let index = 0; index < HEARTS; index += 1) hearts += index < state.hearts ? '♥' : '♡';
    text(hearts, FIELD.width - 24, HUD_Y, 26, PALETTE.heart, 'right', 'bold ');
    const barWidth = FIELD.width - 48;
    const fraction = Math.max(0, state.timeLeft / ROUND_SECONDS);
    context.fillStyle = PALETTE.tile;
    context.fillRect(24, TIMER_Y, barWidth, 10);
    context.fillStyle = fraction > 0.5 ? PALETTE.green : fraction > 0.25 ? PALETTE.amber : PALETTE.red;
    context.fillRect(24, TIMER_Y, barWidth * fraction, 10);
    text(`${Math.ceil(state.timeLeft)}s`, FIELD.width - 24, TIMER_Y - 4, 20, PALETTE.muted, 'right');
  }

  function drawKeyboard(state, ui) {
    const now = performance.now();
    for (const key of keyboardLayout()) {
      const flashing = ui.flash && ui.flash.label === key.label && now - ui.flash.at < 140;
      context.fillStyle = flashing ? PALETTE.accent : PALETTE.key;
      context.fillRect(key.x, key.y, key.width, key.height);
      context.strokeStyle = PALETTE.keyEdge;
      context.lineWidth = 2;
      context.strokeRect(key.x + 1, key.y + 1, key.width - 2, key.height - 2);
      const size = key.label.length > 1 ? 18 : 24;
      text(key.label, key.x + key.width / 2, key.y + key.height / 2 + size * 0.36, size, flashing ? PALETTE.backdrop : PALETTE.text, 'center', 'bold ');
    }
  }

  function drawPlay(state, ui) {
    const current = state.current;
    const prompt = `${current.first} + ${current.second} = ?`;
    text(prompt, FIELD.width / 2, SOURCES_Y, 40, PALETTE.text, 'center', 'bold ');
    text(`"${current.clue}"`, FIELD.width / 2, CLUE_Y, 22, PALETTE.muted, 'center');

    const answer = current.blend;
    const letters = answer.split('');
    const marks = new Array(answer.length).fill(null);
    let typedIndex = 0;
    for (let index = 0; index < answer.length; index += 1) {
      if (state.revealed[index]) {
        letters[index] = answer[index];
        marks[index] = MARK_CORRECT;
      } else {
        letters[index] = state.typed[typedIndex] ?? '';
        typedIndex += 1;
      }
    }
    drawTileRow(letters, marks, SLOTS_Y, SLOT.size, 34, SLOT.gap);

    for (let row = 0; row < MAX_GUESSES; row += 1) {
      const guess = state.guesses[row];
      const y = HISTORY_Y + row * MINI.row;
      if (guess) {
        drawTileRow(guess.letters.split(''), guess.marks, y, MINI.size, 22, MINI.gap);
      } else {
        drawTileRow(new Array(answer.length).fill(''), null, y, MINI.size, 22, MINI.gap);
      }
    }

    drawKeyboard(state, ui);
    const sound = ui.muted ? '0 sound: off' : '0 sound: on';
    text('Type or tap the keys · Enter to guess · / hint (−15)', 24, HELP_Y, 18, PALETTE.muted, 'left');
    text(sound, FIELD.width - 24, HELP_Y, 18, PALETTE.muted, 'right');
  }

  function drawPanel(title, lines, prompt) {
    const width = 760;
    const height = 150 + lines.length * 34 + 60;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x + 1, y + 1, width - 2, height - 2);
    text(title, FIELD.width / 2, y + 74, 46, PALETTE.text, 'center', 'bold ');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + 132 + index * 34, 22, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 36, 22, PALETTE.accent, 'center');
  }

  /** The title screen's worked example: SMOKE + FOG = SMOG, kept letters lit up. */
  function drawExample(y) {
    const left = 'SM';
    const leftDim = 'OKE';
    const right = 'OG';
    const rightDim = 'F';
    const size = 40;
    const parts = [
      { value: left, color: PALETTE.accent },
      { value: leftDim, color: PALETTE.muted },
      { value: ' + ', color: PALETTE.text },
      { value: rightDim, color: PALETTE.muted },
      { value: right, color: PALETTE.accent },
      { value: ' = ', color: PALETTE.text },
      { value: 'SMOG', color: PALETTE.green },
    ];
    let total = 0;
    for (const part of parts) total += measure(part.value, size, 'bold ');
    let x = (FIELD.width - total) / 2;
    for (const part of parts) {
      text(part.value, x, y, size, part.color, 'left', 'bold ');
      x += measure(part.value, size, 'bold ');
    }
  }

  const TITLE_LINES = [
    'Type the blend: the one word hiding inside two.',
    'Green = right letter, right spot · Amber = in the word · Grey = not in it',
    '8 rounds · 40 seconds each · 3 hearts · / for a hint (−15)',
    'Keyboard or tap the keys below',
  ];

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best, ui) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    context.fillStyle = PALETTE.sky;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    if (screen === SCREEN_TITLE) {
      text('BLEND', FIELD.width / 2, 128, 96, PALETTE.accent, 'center', 'bold ');
      text('Two words in. One word out.', FIELD.width / 2, 178, 30, PALETTE.text, 'center');
      drawExample(258);
      for (let index = 0; index < TITLE_LINES.length; index += 1) {
        text(TITLE_LINES[index], FIELD.width / 2, 330 + index * 36, 22, PALETTE.muted, 'center');
      }
      text(bestLabel(best), FIELD.width / 2, 330 + TITLE_LINES.length * 36 + 8, 24, PALETTE.accent, 'center');
      text('Press Space or click to start', FIELD.width / 2, 330 + TITLE_LINES.length * 36 + 52, 24, PALETTE.accent, 'center');
      return;
    }
    drawHud(state);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) {
      drawPlay(state, ui);
      if (screen === SCREEN_PAUSED) {
        drawPanel('Paused', ['The clock is waiting for you.'], 'Press Esc to carry on');
      } else if (state.phase === PHASE_ROUND_END) {
        drawPanel(
          state.bannerKind === 'solved' ? 'Blended!' : 'Round lost',
          [state.banner],
          state.hearts <= 0 || state.roundIndex >= ROUNDS - 1 ? 'See your score…' : 'Next round…',
        );
      }
    } else if (screen === SCREEN_OVER) {
      const lines = [
        finalLabel(state.score),
        `You blended ${state.solved} of ${ROUNDS} · best streak ${state.bestStreak}`,
        bestLabel(best),
      ];
      if (state.missed.length > 0) {
        lines.push(`Missed: ${state.missed.map((entry) => entry.blend).join(', ')}`);
      }
      drawPanel('Game over', lines, 'Press Space or click to play again');
    }
  }

  /** Map a point in canvas CSS pixels to the 1280x720 logical playfield. */
  function toLogical(cssX, cssY) {
    const rect = canvas.getBoundingClientRect();
    const deviceX = (cssX * canvas.width) / rect.width;
    const deviceY = (cssY * canvas.height) / rect.height;
    return { x: (deviceX - view.x) / view.scale, y: (deviceY - view.y) / view.scale };
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toLogical, hitKey };
}
