// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical area;
// the renderer scales it to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Rounds in one game, seconds on the clock each round, and hearts for the whole game. */
export const ROUNDS = 8;
export const ROUND_SECONDS = 40;
export const HEARTS = 3;

/** Guesses allowed per round, and hints allowed per round. */
export const MAX_GUESSES = 5;
export const MAX_HINTS = 2;

export const SCORE = {
  solve: 100,
  wrongGuess: 10,
  timeBonusPerSecond: 2,
  streakBonus: 15,
  hintCost: 15,
};

/** How long the solved / failed banner stays up before the next round. */
export const SOLVED_END_SECONDS = 1.6;
export const FAILED_END_SECONDS = 2.4;

export const PALETTE = {
  backdrop: '#10182b',
  sky: '#16213a',
  panel: '#1e2a47',
  panelEdge: '#33456e',
  text: '#eef1f5',
  muted: '#9aa5b8',
  accent: '#f2c94c',
  green: '#58c98a',
  amber: '#f0a832',
  grey: '#4a5568',
  red: '#e5534b',
  heart: '#f26d7d',
  tile: '#27324e',
  tileEdge: '#3d4c72',
  key: '#2b3a5e',
  keyEdge: '#46588a',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'blend.best';
