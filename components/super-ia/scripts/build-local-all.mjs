#!/usr/bin/env node
// RELEASE-ENGINEERING-01 — build local complet et vérifié des 4 modules servis par Mother Core :
//   1. Mother Core      -> dist/index.js
//   2. Mother Desktop   -> apps/mother-desktop/dist/index.html
//   3. Sonic Studio     -> integrations/sonic-repl/dist/sonic-engine.html (repli index.html)
//   4. Command Arcade   -> ../command-arcade/dist/index.html
// Échoue (exit != 0) si un seul point d'entrée manque : plus de restauration manuelle.
// Produit aussi dist/build-local-manifest.json (sha256 par entrée + SHA Git).
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const superia = join(here, '..');
const repo = join(superia, '..', '..');

const run = (cmd, args, cwd) => execFileSync(cmd, args, { stdio: 'inherit', cwd });

const MODULES = [
  { id: 'core', name: 'Mother Core', dir: superia, build: ['npm', ['run', 'build']], entry: join(superia, 'dist', 'index.js') },
  { id: 'desktop', name: 'Mother Desktop', dir: join(superia, 'apps', 'mother-desktop'), build: ['npm', ['run', 'build']], entry: join(superia, 'apps', 'mother-desktop', 'dist', 'index.html') },
  { id: 'sonic', name: 'Sonic Studio', dir: join(superia, 'integrations', 'sonic-repl'), build: ['npm', ['run', 'build']], entry: join(superia, 'integrations', 'sonic-repl', 'dist', 'sonic-engine.html'), fallbackEntry: join(superia, 'integrations', 'sonic-repl', 'dist', 'index.html') },
  { id: 'arcade', name: 'Command Arcade', dir: join(repo, 'components', 'command-arcade'), build: ['npm', ['run', 'build']], entry: join(repo, 'components', 'command-arcade', 'dist', 'index.html') },
];

let gitSha = 'unknown';
try { gitSha = execFileSync('git', ['-C', repo, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(); } catch {}

const manifest = { schemaVersion: 1, builtAt: new Date().toISOString(), gitSha, modules: [] };
let failed = 0;

for (const m of MODULES) {
  console.log(`\n== build ${m.name} (${m.dir})`);
  run(m.build[0], m.build[1], m.dir);
  const entry = existsSync(m.entry) ? m.entry : (m.fallbackEntry && existsSync(m.fallbackEntry) ? m.fallbackEntry : null);
  if (!entry) {
    console.error(`ERREUR: point d'entrée introuvable pour ${m.name} (attendu: ${m.entry})`);
    failed++;
    continue;
  }
  const sha256 = createHash('sha256').update(readFileSync(entry)).digest('hex');
  manifest.modules.push({ id: m.id, name: m.name, entry: entry.slice(repo.length + 1), sha256 });
  console.log(`OK ${m.name}: ${entry.slice(repo.length + 1)} sha256=${sha256.slice(0, 16)}…`);
}

mkdirSync(join(superia, 'dist'), { recursive: true });
writeFileSync(join(superia, 'dist', 'build-local-manifest.json'), JSON.stringify(manifest, null, 2));

if (failed) {
  console.error(`\nÉCHEC: ${failed} module(s) sans point d'entrée. Aucun paquet ne doit être produit.`);
  process.exit(1);
}
console.log(`\nTous les modules sont buildés et vérifiés. Manifeste: dist/build-local-manifest.json (git ${gitSha.slice(0, 8)})`);
