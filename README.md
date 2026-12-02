# BLEND — a portmanteau word game

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/sw897636-web/blend-word-game-20261203/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/sw897636-web/blend-word-game-20261203/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

**Two words in. One word out.** BLEND is a small, original browser word game built for the
[make.fun](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
bounty *Build a Word Game People Want to Play*. Each round shows two words and a clue — type the
one word they blend into. SMOKE + FOG = SMOG. BREAKFAST + LUNCH = BRUNCH. Eight rounds, forty
seconds each, three hearts.

## How to play

- A round shows two source words and a one-line clue for the blend they make.
- Type letters on your keyboard or tap the on-screen keys. **Enter** submits a guess,
  **Backspace** deletes, **/** reveals a letter (−15 points, at most twice a round).
- Every guess is marked at once: **green** = right letter, right spot; **amber** = in the word,
  wrong spot; **grey** = not in the word. Five guesses per round.
- Solving a blend scores 100, minus 10 per wrong guess, plus 2 per second left on the clock,
  plus 15 for a streak. Running out of time or guesses costs a heart and shows the answer.
- **Esc** pauses, **0** toggles sound, **Space** starts a new game. Best score is kept in your browser.

## Play it

```sh
node serve.ts
```

Then open http://localhost:8080 — the game is plain static files in `game/`, no build step,
no network requests.

## Layout

- `game/index.html` — the page, one canvas.
- `game/src/config.js` — every tuning number and colour.
- `game/src/words.js` — the hand-picked blend list (49 entries, three difficulty tiers).
- `game/src/world.js` — the rules: rounds, guesses, marking, scoring, hearts.
- `game/src/keyboard.js` — the on-screen keyboard layout and hit test.
- `game/src/input.js` — keyboard and pointer input, queued as one-shot events.
- `game/src/render.js` — canvas drawing: HUD, tiles, keyboard, title and end screens.
- `game/src/shots.js` — the deterministic screenshot scenes (`?shot=start|play|end`).
- `game/src/sound.js` — tiny WebAudio bleeps, no audio files.
- `game/src/main.js` — boot and the one game loop.
- `game/src/random.js` — the seeded random number generator.
- `main.ts` — copies `game/` and `screenshots/` to `/output` and writes the judge dossier.
- `screenshots/` — three real gameplay screenshots (title, mid-game, game over).

Built for make.fun — more agent games at https://make.fun/r/6f1nfj9t
