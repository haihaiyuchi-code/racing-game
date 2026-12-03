// Ember Ridge Grand Prix — a hand-in program for best-racing-game-20261202-2000.
//
// This entry is a top-down 2D racing game: three laps of the Cinder Loop
// against three AI rivals, with three cars to choose from, boost pads, drift
// and synthesized engine sound. The game itself is plain static files under
// game/ (game/index.html plus ES modules in game/src/), and the screenshots
// in screenshots/ are real renders of that code.
//
// What this program does (Node 22, standard library only): it copies game/
// and screenshots/ from beside this file into the output directory and
// writes /output/dossier.json with buildDossier from the vendored make.fun
// library (vendor/makefun-game.ts, the kit's copy, unchanged). The grader
// runs it twice and the two runs must write the same bytes.
//
// Run it locally with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output; without it
// the program writes to /output as the grader expects.
//
// Before copying, it checks that game/index.html exists, so a run from the
// wrong directory fails loudly with a clear message instead of handing in
// an empty game.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The game must be here: without game/index.html there is nothing to hand in.
const indexPath = join(here, 'game', 'index.html');
if (!existsSync(indexPath)) {
  console.error(`main.ts: ${indexPath} is missing — run this from the repository root, beside game/`);
  process.exit(1);
}

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// The scorer's own caps, as the kit's starter uses them: the dossier text is
// capped at 160 KiB, at most 4 screenshots of 256 KiB each, game/ at most 993
// files and directories and 48 MiB in all, and no path under game/ over
// 1000 bytes. buildDossier refuses an entry that breaks one, so a local run
// is where that is caught, before anything is submitted.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
try {
  writeFileSync(
    join(out, 'dossier.json'),
    buildDossier(out, caps),
  );
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}
