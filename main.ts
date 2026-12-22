// GREEDLINE GP — hand-in program (Node 22, standard library only).
// The game is this directory's game/ folder: plain static files a desktop browser
// loads offline (game/index.html plus its ES modules, no library, no network).
// This program copies game/ and screenshots/ beside this file to /output and
// writes /output/dossier.json with the vendored make.fun library, so the judge
// reads exactly the screenshots and source outline of the game as shipped.
//
// The game: hold your item for +12% top speed, or fire it and arm the kart
// behind you with the same item at 150% power. 8 tracks, 12 karts, 9 items,
// 11 rivals, 3 laps.
//
// Serve it locally with any static server rooted at game/, e.g.
//   python3 -m http.server -d game 8080
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps: the dossier text cap shapes the bytes; the rest refuse an
// entry the scorer would refuse (more than 4 screenshots or one over 256 KiB, more
// than 993 entries in game/, 48 MiB of game files, a path over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  // Hand-in summary for the local run: the counted content the cover strip promises
  // (8 tracks, 12 karts, 9 items, 11 rivals, 3 laps) ships in game/src as data.
  console.log('GREEDLINE GP: game/ + screenshots/ copied, dossier.json written to ' + out);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}
