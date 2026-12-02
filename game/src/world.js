// The game's rules and state, with no drawing and no browser in it: eight rounds, each one
// two source words and a clue, and the player types the one blend word they make. Guesses
// are marked Wordle-style (green: right letter, right spot; amber: in the word, wrong spot;
// grey: not in the word), a round is won by spelling the blend, and a round is lost by
// running out of time or out of guesses. step() advances one fixed step and returns what
// happened as bit flags, so the caller can react without the world knowing about screens
// or sound. Nothing here allocates after createWorld returns, except the short guess lists.

import {
  FAILED_END_SECONDS,
  HEARTS,
  MAX_GUESSES,
  MAX_HINTS,
  ROUNDS,
  ROUND_SECONDS,
  SCORE,
  SOLVED_END_SECONDS,
} from './config.js';
import { pickGameWords } from './words.js';

export const EVENT_GUESS = 1;
export const EVENT_SOLVED = 2;
export const EVENT_FAILED = 4;
export const EVENT_OVER = 8;
export const EVENT_HINT = 16;

export const PHASE_PLAY = 'play';
export const PHASE_ROUND_END = 'roundEnd';
export const PHASE_OVER = 'over';

/** Mark one guessed letter: right spot, in the word elsewhere, or not in the word. */
export const MARK_CORRECT = 'correct';
export const MARK_PRESENT = 'present';
export const MARK_ABSENT = 'absent';

/**
 * Mark a whole guess against the answer, Wordle rules: correct spots first, then the
 * remaining letters share out the leftover copies of each letter in the answer.
 */
export function markGuess(guess, answer) {
  const marks = new Array(answer.length).fill(MARK_ABSENT);
  const left = {};
  for (let index = 0; index < answer.length; index += 1) {
    if (guess[index] === answer[index]) marks[index] = MARK_CORRECT;
    else left[answer[index]] = (left[answer[index]] ?? 0) + 1;
  }
  for (let index = 0; index < answer.length; index += 1) {
    if (marks[index] !== MARK_CORRECT && (left[guess[index]] ?? 0) > 0) {
      marks[index] = MARK_PRESENT;
      left[guess[index]] -= 1;
    }
  }
  return marks;
}

export function createWorld(random) {
  const state = {
    words: [],
    roundIndex: 0,
    current: null,
    typed: '',
    guesses: [],
    revealed: [],
    hintsUsed: 0,
    timeLeft: ROUND_SECONDS,
    hearts: HEARTS,
    score: 0,
    streak: 0,
    bestStreak: 0,
    solved: 0,
    missed: [],
    phase: PHASE_PLAY,
    phaseTimer: 0,
    banner: null,
    bannerKind: null,
  };

  /** How many answer slots are still empty: revealed letters and typed letters fill them. */
  function freeSlots() {
    let free = 0;
    for (let index = 0; index < state.current.blend.length; index += 1) {
      if (!state.revealed[index]) free += 1;
    }
    return free - state.typed.length;
  }

  /** The word the player has built so far: revealed letters fixed, typed letters in order. */
  function assembledWord() {
    const answer = state.current.blend;
    const letters = answer.split('');
    let typedIndex = 0;
    for (let index = 0; index < answer.length; index += 1) {
      if (!state.revealed[index]) {
        letters[index] = state.typed[typedIndex] ?? '';
        typedIndex += 1;
      }
    }
    return letters.join('');
  }

  function setupRound() {
    state.current = state.words[state.roundIndex];
    state.typed = '';
    state.guesses = [];
    state.revealed = new Array(state.current.blend.length).fill(false);
    state.hintsUsed = 0;
    state.timeLeft = ROUND_SECONDS;
    state.banner = null;
    state.bannerKind = null;
    state.phase = PHASE_PLAY;
    state.phaseTimer = 0;
  }

  function reset() {
    state.words = pickGameWords(random);
    state.roundIndex = 0;
    state.hearts = HEARTS;
    state.score = 0;
    state.streak = 0;
    state.bestStreak = 0;
    state.solved = 0;
    state.missed = [];
    setupRound();
  }

  function endRoundBanner(kind) {
    state.phase = PHASE_ROUND_END;
    state.phaseTimer = kind === 'solved' ? SOLVED_END_SECONDS : FAILED_END_SECONDS;
    state.bannerKind = kind;
  }

  function solveRound() {
    const points =
      SCORE.solve -
      SCORE.wrongGuess * state.guesses.length +
      SCORE.timeBonusPerSecond * Math.ceil(state.timeLeft) +
      (state.streak >= 1 ? SCORE.streakBonus : 0);
    state.score += points;
    state.streak += 1;
    if (state.streak > state.bestStreak) state.bestStreak = state.streak;
    state.solved += 1;
    state.banner = `${state.current.blend}! +${points}`;
    endRoundBanner('solved');
    return EVENT_SOLVED;
  }

  function failRound(reason) {
    state.hearts -= 1;
    state.streak = 0;
    state.missed.push(state.current);
    state.banner =
      reason === 'time'
        ? `Time! The word was ${state.current.blend}`
        : `Out of guesses! The word was ${state.current.blend}`;
    endRoundBanner('failed');
    return EVENT_FAILED;
  }

  /** Type one letter into the next empty slot. Ignored outside play or when full. */
  function typeLetter(letter) {
    if (state.phase !== PHASE_PLAY) return false;
    if (freeSlots() <= 0) return false;
    if (!/^[A-Z]$/.test(letter)) return false;
    state.typed += letter;
    return true;
  }

  function backspace() {
    if (state.phase !== PHASE_PLAY) return false;
    if (state.typed.length === 0) return false;
    state.typed = state.typed.slice(0, -1);
    return true;
  }

  /** Submit the assembled word. A short guess is ignored; a full one is marked. */
  function submitGuess() {
    if (state.phase !== PHASE_PLAY) return 0;
    const answer = state.current.blend;
    if (freeSlots() !== 0) return 0;
    const word = assembledWord();
    const marks = markGuess(word, answer);
    state.guesses.push({ letters: word, marks });
    state.typed = '';
    if (word === answer) return solveRound();
    if (state.guesses.length >= MAX_GUESSES) return failRound('guesses');
    return EVENT_GUESS;
  }

  /** Reveal the leftmost still-hidden letter, for a points cost. At most two a round. */
  function useHint() {
    if (state.phase !== PHASE_PLAY) return 0;
    if (state.hintsUsed >= MAX_HINTS) return 0;
    for (let index = 0; index < state.revealed.length; index += 1) {
      if (!state.revealed[index]) {
        state.revealed[index] = true;
        state.hintsUsed += 1;
        state.score = Math.max(0, state.score - SCORE.hintCost);
        return EVENT_HINT;
      }
    }
    return 0;
  }

  /**
   * One fixed step: the round clock runs down, and a finished round's banner counts
   * down to the next round or the end of the game.
   */
  function step(dt) {
    let events = 0;
    if (state.phase === PHASE_PLAY) {
      state.timeLeft -= dt;
      if (state.timeLeft <= 0) {
        state.timeLeft = 0;
        events |= failRound('time');
      }
    } else if (state.phase === PHASE_ROUND_END) {
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) {
        if (state.hearts <= 0 || state.roundIndex >= ROUNDS - 1) {
          state.phase = PHASE_OVER;
          events |= EVENT_OVER;
        } else {
          state.roundIndex += 1;
          setupRound();
        }
      }
    }
    return events;
  }

  reset();
  return { state, reset, step, typeLetter, backspace, submitGuess, useHint, assembledWord };
}
