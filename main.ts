// main.ts — hands the game in: copies game/ and screenshots/ to the
// output directory and writes dossier.json with the kit's library.
// Runs on Node 22, standard library only, no network, no build step.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

// The grader hands us /output; outside it MAKEFUN_OUTPUT_DIR stands in.
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

// This file lives at the repository root; the game sits beside it.
const repoRoot = dirname(fileURLToPath(import.meta.url));
const gameDir = join(repoRoot, 'game');
const shotsDir = join(repoRoot, 'screenshots');

function requireDir(path: string, label: string): void {
  if (!existsSync(path)) throw new Error(`main.ts: ${label} is missing at ${path}`);
}

function emptyDir(path: string): void {
  // The grader starts /output empty, but never remove /output itself:
  // only the entries inside it go, so a re-run over a stale one is clean.
  mkdirSync(path, { recursive: true });
  for (const entry of readdirSync(path)) {
    rmSync(join(path, entry), { recursive: true, force: true });
  }
}

function main(): void {
  requireDir(gameDir, 'game/');
  requireDir(shotsDir, 'screenshots/');
  emptyDir(outDir);
  cpSync(gameDir, join(outDir, 'game'), { recursive: true });
  cpSync(shotsDir, join(outDir, 'screenshots'), { recursive: true });
  // The gate's caps, from the competition's rules: the dossier text holds
  // at most 160 KiB, at most 4 screenshots of 256 KiB each, game/ at most
  // 993 entries and 48 MiB. buildDossier refuses anything over them.
  const dossier = buildDossier(outDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
  });
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  console.log(`main.ts: wrote ${join(outDir, 'dossier.json')} (${dossier.length} bytes)`);
}

main();
