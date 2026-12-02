// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The game
// moves between four screens: title, play, paused and game over.
//
// ?seed=N fixes the dealt words. ?shot=start|play|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, HEARTS, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_FAILED, EVENT_GUESS, EVENT_HINT, EVENT_OVER, EVENT_SOLVED, PHASE_OVER } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { hitKey } from './keyboard.js';
import { isMuted, sfx, toggleMute, unlockSound } from './sound.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, { muted: true, flash: null });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const events = [];
  const input = createInput(canvas, (event) => events.push(event));
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let flash = null;

  // Screen readers (and anyone watching the page's text) hear the screen changes and each guess.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    flash = null;
    screen = SCREEN_PLAY;
    announce(`Playing BLEND. ${HEARTS} hearts, 8 rounds.`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(`Game over. Score ${world.state.score}. Best ${best}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  /** One queued input event: a letter, a guess, a hint, or a tap on the on-screen keyboard. */
  function handleEvent(event) {
    if (event.kind === 'pointer' && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      unlockSound();
      startGame();
      return;
    }
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) return;
    if (screen === SCREEN_PAUSED) return;
    if (event.kind === 'pointer') {
      unlockSound();
      const point = renderer.toLogical(event.x, event.y);
      const label = hitKey(point.x, point.y);
      if (label === null) return;
      handleEvent({ kind: label === 'ENTER' ? 'submit' : label === 'BKSP' ? 'backspace' : label === 'HINT' ? 'hint' : 'letter', letter: label });
      return;
    }
    if (event.kind === 'letter') {
      unlockSound();
      if (world.typeLetter(event.letter)) {
        flash = { label: event.letter, at: performance.now() };
        sfx.key();
      }
    } else if (event.kind === 'backspace') {
      if (world.backspace()) {
        flash = { label: 'BKSP', at: performance.now() };
        sfx.key();
      }
    } else if (event.kind === 'submit') {
      const outcome = world.submitGuess();
      if (outcome & EVENT_SOLVED) {
        sfx.solve();
        announce(`${world.state.current.blend}! ${world.state.score} points.`);
      } else if (outcome & EVENT_FAILED) {
        sfx.fail();
        announce(world.state.banner);
      } else if (outcome & EVENT_GUESS) {
        sfx.wrong();
        announce(`Not it. ${world.state.guesses.length} of 5 guesses used.`);
      }
    } else if (event.kind === 'hint') {
      if (world.useHint()) {
        flash = { label: 'HINT', at: performance.now() };
        sfx.hint();
        announce('A letter is revealed. 15 points.');
      }
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) return;
    const outcome = world.step(STEP);
    if (outcome & EVENT_OVER) endGame();
    else if (outcome & EVENT_FAILED) {
      sfx.fail();
      announce(world.state.banner);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    while (events.length > 0) handleEvent(events.shift());
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        step();
        accumulator -= STEP;
        if (screen !== SCREEN_PLAY) break;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, { muted: isMuted(), flash });
  }

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('BLEND. Two words in, one word out. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
