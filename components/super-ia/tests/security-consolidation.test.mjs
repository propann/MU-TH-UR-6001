import test from 'node:test';
import assert from 'node:assert/strict';
import { chmod, lstat, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { memoryHttp } from './http-memory.mjs';
import { startWebServer } from '../dist/web/server.js';
import { createObsidianEntry } from '../dist/web/obsidian-entry.js';
import { loadLanToken, loadOrCreateLanToken, saveLanToken, LAN_TOKEN_FILE } from '../dist/web/lan-auth.js';

// FIX-05 : consolidation. Répertoires temporaires uniquement.

test('Phase A : le jeton refuse tout lien symbolique et le répertoire est resserré', async () => {
  const home = await mkdtemp(join(tmpdir(), 'fix05-sym-'));
  try {
    const token = await loadOrCreateLanToken(home);
    // Remplace le fichier de jeton par un lien symbolique : la lecture doit échouer (null), jamais suivre le lien.
    await rm(join(home, LAN_TOKEN_FILE));
    await symlink('/etc/hostname', join(home, LAN_TOKEN_FILE));
    assert.equal(await loadLanToken(home), null);
    // L'écriture ne traverse pas le lien : elle le supprime puis recrée un vrai fichier 0600.
    await saveLanToken(home, token);
    const info = await lstat(join(home, LAN_TOKEN_FILE));
    assert.ok(info.isFile() && !info.isSymbolicLink());
    assert.equal(info.mode & 0o777, 0o600);
    // Répertoire trop ouvert -> resserré à 0700.
    await chmod(home, 0o777);
    await saveLanToken(home, token);
    assert.equal((await lstat(home)).mode & 0o777, 0o700);
  } finally { await rm(home, { recursive: true, force: true }); }
});

test('Phase A : origine LAN approuvée (SUPERIA_LAN_ORIGIN) — Bearer borné à cette origine', async () => {
  const transport = memoryHttp();
  const home = await mkdtemp(join(tmpdir(), 'fix05-origin-'));
  const saved = process.env.SUPERIA_LAN_ORIGIN;
  process.env.SUPERIA_LAN_ORIGIN = 'app://obsidian.md';
  try {
    const token = await loadOrCreateLanToken(home);
    const auth = { authorization: 'Bearer ' + token };
    const entry = createObsidianEntry((req, res) => { res.statusCode = 200; res.end('{}'); }, home);
    const ok = { statusCode: 200, setHeader() {}, end() {}, once() {} };
    await entry({ url: '/ia/api/memory', method: 'GET', headers: { ...auth, origin: 'app://obsidian.md' } }, ok);
    assert.equal(ok.statusCode, 200);
    const ko = { statusCode: 200, setHeader() {}, end() {}, once() {} };
    await entry({ url: '/ia/api/memory', method: 'GET', headers: { ...auth, origin: 'https://evil.example' } }, ko);
    assert.equal(ko.statusCode, 403);
  } finally {
    if (saved === undefined) delete process.env.SUPERIA_LAN_ORIGIN; else process.env.SUPERIA_LAN_ORIGIN = saved;
    transport.restore();
    await rm(home, { recursive: true, force: true });
  }
});

test('Phase A : le client Obsidian refuse les redirections (Bearer jamais retransmis)', async () => {
  const source = await readFile(new URL('../integrations/obsidian/superia-bridge/main.js', import.meta.url), 'utf8');
  assert.match(source, /Redirection refusée par le client/);
  assert.match(source, /\[301,302,303,307,308\]\.includes\(response\.statusCode\)/);
});

test('Phase B : CODEX_HOME retiré de l’environnement des processus gérés', async () => {
  const source = await readFile(new URL('../dist/runtime/process-runner.js', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /CODEX_HOME/);
});

test('Phase B : config corrompue -> erreur explicite (pas de défauts silencieux)', async () => {
  const { loadProjectConfig } = await import('../dist/core/config.js');
  const home = await mkdtemp(join(tmpdir(), 'fix05-config-'));
  try {
    const { mkdir } = await import('node:fs/promises');
    await mkdir(join(home, '.superia'), { recursive: true });
    await writeFile(join(home, '.superia', 'config.json'), '{ json invalide');
    await assert.rejects(() => loadProjectConfig(home), /Configuration illisible/);
    // Absent -> défauts (comportement normal).
    const empty = await mkdtemp(join(tmpdir(), 'fix05-config-empty-'));
    try { const cfg = await loadProjectConfig(empty); assert.ok(cfg && typeof cfg === 'object'); }
    finally { await rm(empty, { recursive: true, force: true }); }
  } finally { await rm(home, { recursive: true, force: true }); }
});

test('Phase B : nom d’exécutable de validation sans séparateur de chemin', async () => {
  const source = await readFile(new URL('../dist/runtime/validation.js', import.meta.url), 'utf8');
  assert.match(source, /Exécutable de validation refusé/);
});

test('Phase B : sandbox agent sans réseau (network isolated)', async () => {
  const source = await readFile(new URL('../dist/agents/sandbox-preflight.js', import.meta.url), 'utf8');
  assert.match(source, /"isolated"/);
  assert.doesNotMatch(source, /"host"/);
});

test('Phase B : web_search/web_fetch conservés (politique actuelle : lecture web légitime, inférence 100% locale)', async () => {
  const source = await readFile(new URL('../dist/web/server.js', import.meta.url), 'utf8');
  assert.match(source, /web_search/);
  assert.match(source, /web_fetch/);
  assert.match(source, /refuse toute écoute hors boucle locale/);
});
