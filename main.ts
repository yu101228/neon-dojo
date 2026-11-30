// NEON DOJO — the hand-in program (Node 22, standard library only).
// The game itself is the game/ folder beside this file: plain static files
// a desktop browser loads offline. This program copies game/ and
// screenshots/ into the output directory and writes dossier.json there
// with the vendored make.fun library — the summary the judge reads.
//
// Serve the game locally with `node serve.ts` (http://localhost:8080).
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { closeSync, lstatSync, openSync, readdirSync, readSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import {
  DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError,
  GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES, type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The caps the scorer enforces: at most 4 screenshots of at most 256 KiB,
// at most 993 entries and 48 MiB under game/, no path over 1,000 bytes,
// and the dossier text itself shaped to 160 KiB.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; the report below re-checks the
  // whole entry so every problem is named in one run. The grader keeps a
  // run's output from you, so this local run is where you read it.
  console.error(refusalReport(out, caps, err));
  process.exitCode = 1;
}

/** Every cap violation in the copied entry, one line each. */
function refusalReport(dir: string, capsIn: DossierCaps, err: Error): string {
  const problems: string[] = [];
  const fmt = (v: number): string => v.toLocaleString('en-US');
  const stat = (path: string) => {
    try {
      return lstatSync(path);
    } catch {
      return null;
    }
  };
  const list = (path: string) => {
    try {
      return readdirSync(path, { withFileTypes: true });
    } catch {
      return null;
    }
  };

  // game/: plain files and directories, capped in count, bytes and path length.
  const gameDir = join(dir, 'game');
  if (!stat(gameDir)?.isDirectory()) {
    problems.push('game/ is missing or not a directory (it holds the static game, index.html at its root)');
  } else {
    let entries = 0;
    let bytes = 0;
    let indexBytes: number | null = null;
    const stack = [''];
    while (stack.length > 0) {
      const rel = stack.pop()!;
      const children = list(rel === '' ? gameDir : join(gameDir, rel));
      if (!children) {
        problems.push(`game/${rel} cannot be read`);
        continue;
      }
      for (const child of children) {
        const path = rel === '' ? child.name : `${rel}/${child.name}`;
        entries += 1;
        if (Buffer.byteLength(path) > (capsIn.game_path_max_bytes ?? GAME_PATH_MAX_BYTES)) {
          problems.push(`game/${path}: path is ${fmt(Buffer.byteLength(path))} bytes (max ${fmt(capsIn.game_path_max_bytes ?? GAME_PATH_MAX_BYTES)})`);
        }
        const childStat = stat(join(gameDir, path));
        if (!childStat) continue;
        if (childStat.isDirectory()) stack.push(path);
        else if (childStat.isFile()) {
          bytes += childStat.size;
          if (path === 'index.html') indexBytes = childStat.size;
        } else {
          problems.push(`game/${path} is a symbolic link or special file (game/ holds plain files only)`);
        }
      }
    }
    if (entries > (capsIn.game_max_files ?? 993)) {
      problems.push(`game/ has ${fmt(entries)} files and directories (max ${fmt(capsIn.game_max_files ?? 993)})`);
    }
    if (bytes > (capsIn.game_max_bytes ?? 50331648)) {
      problems.push(`game/ files come to ${fmt(bytes)} bytes (max ${fmt(capsIn.game_max_bytes ?? 50331648)})`);
    }
    if (indexBytes === null) problems.push('game/index.html is missing (the page a browser opens, at game/\'s root)');
    else if (indexBytes > INDEX_HTML_MAX_BYTES) {
      problems.push(`game/index.html is ${fmt(indexBytes)} bytes (max ${fmt(INDEX_HTML_MAX_BYTES)})`);
    }
  }

  // screenshots/: 1 to 4 PNG or JPEG images, each within the byte cap.
  const shotsDir = join(dir, 'screenshots');
  const maxShots = Math.min(capsIn.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(capsIn.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!stat(shotsDir)?.isDirectory()) {
    problems.push('screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots)');
  } else {
    const shots = (list(shotsDir) ?? [])
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) problems.push('screenshots/ holds no image (the first by name is the cover)');
    if (shots.length > maxShots) problems.push(`screenshots/ has ${shots.length} files (max ${maxShots}): ${shots.join(', ')}`);
    const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of shots) {
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        problems.push(`screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
      }
      const path = join(shotsDir, name);
      const size = stat(path)?.size ?? 0;
      if (size > maxShotBytes) problems.push(`screenshots/${name} is ${fmt(size)} bytes (max ${fmt(maxShotBytes)})`);
      const head = Buffer.alloc(8);
      const fd = openSync(path, 'r');
      try {
        readSync(fd, head, 0, 8, 0);
      } finally {
        closeSync(fd);
      }
      const isPng = head.equals(pngMagic);
      const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
      if (!isPng && !isJpeg) problems.push(`screenshots/${name} is neither a PNG nor a JPEG`);
    }
  }

  if (problems.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: the entry breaks ${problems.length === 1 ? '1 rule' : `${problems.length} rules`}:`,
    ...problems.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
