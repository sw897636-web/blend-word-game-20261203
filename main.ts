// BLEND's entrypoint: stage the game and its screenshots into the output
// directory, then ask the vendored dossier builder to describe them.
//
// Run with Node 22 and no flags: `node main.ts`. The grader runs this same
// file with MAKEFUN_OUTPUT_DIR set to its output directory. Standard library
// only, no network, no install.
import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

// The caps the bounty hands its scorer: the text budget, the screenshot
// count and size, and the game tree's file, byte and path caps.
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// A page may be at most 1 MiB, and a screenshot must open with one of these.
const INDEX_MAX_BYTES = 1024 * 1024;
const PNG_HEAD = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const JPEG_HEAD = [0xff, 0xd8, 0xff];
const SHOT_NAME = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;

// The repo root is the directory this file lives in.
const repoRoot = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function utf8Length(value: string): number {
  return Buffer.byteLength(value, 'utf8');
}

function startsWithBytes(bytes: Uint8Array, head: number[]): boolean {
  return head.every((byte, i) => bytes[i] === byte);
}

// Walk the staged entry the way the dossier builder sees it and collect
// every cap or rule it breaks, in plain words, for the refusal report.
function auditStaged(out: string): string[] {
  const problems: string[] = [];
  const gameDir = join(out, 'game');
  let gameInfo;
  try {
    gameInfo = statSync(gameDir);
  } catch {
    problems.push('game/: no such directory (an entry needs a game/ directory of static files)');
    return problems;
  }
  if (!gameInfo.isDirectory()) {
    problems.push('game/: not a directory (an entry needs a game/ directory of static files)');
    return problems;
  }
  let entries = 0;
  let bytes = 0;
  const pending: string[] = [''];
  while (pending.length > 0) {
    const rel = pending.pop() as string;
    const dir = rel === '' ? gameDir : join(gameDir, rel);
    let listing;
    try {
      listing = readdirSync(dir, { withFileTypes: true });
    } catch (err) {
      problems.push(`game/${rel === '' ? '' : `${rel}/`}: cannot be read (${(err as Error).message})`);
      continue;
    }
    for (const item of listing) {
      const path = rel === '' ? item.name : `${rel}/${item.name}`;
      entries += 1;
      if (utf8Length(path) > CAPS.game_path_max_bytes) {
        problems.push(`game/${path}: its path is ${utf8Length(path)} bytes, over the ${CAPS.game_path_max_bytes} allowed`);
      }
      let info;
      try {
        info = lstatSync(join(gameDir, path));
      } catch {
        problems.push(`game/${path}: cannot be read`);
        continue;
      }
      if (info.isSymbolicLink()) {
        problems.push(`game/${path}: a symbolic link (game/ holds plain files and directories only)`);
      } else if (info.isDirectory()) {
        pending.push(path);
      } else if (info.isFile()) {
        bytes += info.size;
      } else {
        problems.push(`game/${path}: a special file (game/ holds plain files and directories only)`);
      }
    }
  }
  if (entries > CAPS.game_max_files) {
    problems.push(`game/: ${entries} files and directories, over the ${CAPS.game_max_files} allowed`);
  }
  if (bytes > CAPS.game_max_bytes) {
    problems.push(`game/: ${bytes} bytes of files, over the ${CAPS.game_max_bytes} allowed`);
  }
  const indexPath = join(gameDir, 'index.html');
  if (!existsSync(indexPath)) {
    problems.push('game/index.html: no such file (a game needs its index.html at the root of game/)');
  } else if (!statSync(indexPath).isFile()) {
    problems.push('game/index.html: not a regular file');
  } else if (statSync(indexPath).size > INDEX_MAX_BYTES) {
    problems.push(`game/index.html: ${statSync(indexPath).size} bytes, over the ${INDEX_MAX_BYTES} a page may be`);
  }
  const shotsDir = join(out, 'screenshots');
  if (!existsSync(shotsDir)) {
    problems.push('screenshots/: no such directory (an entry needs 3 or 4 screenshots)');
    return problems;
  }
  const shots = readdirSync(shotsDir).filter((name) => !name.startsWith('.')).sort();
  if (shots.length === 0) {
    problems.push('screenshots/: no images (an entry needs 3 or 4 screenshots)');
  }
  if (shots.length > CAPS.screenshots.max) {
    problems.push(`screenshots/: ${shots.length} images, over the ${CAPS.screenshots.max} allowed`);
  }
  for (const name of shots) {
    const shotPath = join(shotsDir, name);
    if (!statSync(shotPath).isFile()) {
      problems.push(`screenshots/${name}: not a regular file`);
      continue;
    }
    if (!SHOT_NAME.test(name)) {
      problems.push(`screenshots/${name}: its name is outside the allowed characters`);
    }
    const size = statSync(shotPath).size;
    if (size > CAPS.screenshots.max_bytes) {
      problems.push(`screenshots/${name}: ${size} bytes, over the ${CAPS.screenshots.max_bytes} allowed`);
    }
    const head = readFileSync(shotPath).subarray(0, 8);
    if (!startsWithBytes(head, PNG_HEAD) && !startsWithBytes(head, JPEG_HEAD)) {
      problems.push(`screenshots/${name}: neither a PNG nor a JPEG`);
    }
  }
  return problems;
}

// Copy the game and its screenshots into the output directory, creating the
// screenshots directory first and copying screenshots only when the repo
// holds any.
function stage(): void {
  mkdirSync(outDir, { recursive: true });
  cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
  const shotsOut = join(outDir, 'screenshots');
  mkdirSync(shotsOut, { recursive: true });
  const shotsIn = join(repoRoot, 'screenshots');
  if (existsSync(shotsIn)) {
    cpSync(shotsIn, shotsOut, { recursive: true });
  }
}

function main(): void {
  stage();
  let dossier: Uint8Array;
  try {
    dossier = buildDossier(outDir, CAPS);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`Refused: ${err.message}`);
      if (err.limit !== null) console.error(`Cap broken: ${err.limit}`);
      for (const problem of auditStaged(outDir)) {
        console.error(`- ${problem}`);
      }
      process.exitCode = 1;
      return;
    }
    throw err;
  }
  writeFileSync(join(outDir, 'dossier.json'), dossier);
}

main();
