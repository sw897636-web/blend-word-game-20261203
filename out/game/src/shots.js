// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules forward
// from a fresh world, steered by a simple autopilot that knows the answer, so the frame is
// what a short game really looks like and the same seed always gives the same frame.
import { STEP } from './config.js';
import { PHASE_OVER, PHASE_PLAY, PHASE_ROUND_END } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** Type a whole word into the world, one letter at a time. */
function typeWord(world, word) {
  for (const letter of word) world.typeLetter(letter);
}

/** A near miss of the answer: the same letters with the second and third swapped. */
function nearMiss(answer) {
  if (answer.length < 3) return answer.split('').reverse().join('');
  const letters = answer.split('');
  const held = letters[1];
  letters[1] = letters[2];
  letters[2] = held;
  return letters.join('');
}

/** Advance the world until its phase changes, or the step budget runs out. */
function stepUntilPhaseChange(world, budget) {
  for (let index = 0; index < budget; index += 1) {
    const before = world.state.phase;
    world.step(STEP);
    if (world.state.phase !== before) return true;
  }
  return false;
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and return the
 * screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    const answer = world.state.current.blend;
    typeWord(world, nearMiss(answer));
    world.submitGuess();
    typeWord(world, answer.slice(0, 3));
    for (let index = 0; index < 12 / STEP; index += 1) world.step(STEP);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  let guard = 0;
  while (world.state.phase !== PHASE_OVER && guard < 40) {
    guard += 1;
    if (world.state.phase === PHASE_PLAY) {
      typeWord(world, world.state.current.blend);
      world.submitGuess();
    } else if (world.state.phase === PHASE_ROUND_END) {
      stepUntilPhaseChange(world, 600);
    }
  }
  return { screen: SCREEN_OVER, best: world.state.score };
}
