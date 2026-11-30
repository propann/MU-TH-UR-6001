import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { memoryHttp } from './http-memory.mjs';
import { startWebServer } from '../dist/web/server.js';
import {
  extractBearerToken, generateLanToken, loadLanToken, loadOrCreateLanToken,
  revokeLanToken, rotateLanToken, saveLanToken, tokenEquals, LAN_TOKEN_FILE,
} from '../dist/web/lan-auth.js';

test('génération, persistance 0600, rotation et révocation du jeton', async () => {
  const home = await mkdtemp(join(tmpdir(), 'lan-auth-'));
  try {
    const token = await loadOrCreateLanToken(home);
    assert.match(token, /^[a-f0-9]{64}$/);
    assert.equal(await loadLanToken(home), token); // persistant
    const info = await stat(join(home, LAN_TOKEN_FILE));
    assert.equal(info.mode & 0o777, 0o600); // jamais lisible par les autres
    assert.equal(await loadOrCreateLanToken(home), token); // pas de double création
    const rotated = await rotateLanToken(home);
    assert.notEqual(rotated, token);
    assert.equal(await loadLanToken(home), rotated);
    assert.ok(tokenEquals(rotated, rotated));
    assert.ok(!tokenEquals(token, rotated));
    assert.ok(!tokenEquals('x'.repeat(64), rotated));
    await revokeLanToken(home);
    assert.equal(await loadLanToken(home), null);
    await saveLanToken(home, generateLanToken());
    assert.match(await loadLanToken(home), /^[a-f0-9]{64}$/);
  } finally { await rm(home, { recursive: true, force: true }); }
});

test('extractBearerToken : format strict, aucun jeton dans les erreurs', () => {
  const req = (authorization) => ({ headers: { authorization } });
  const token = generateLanToken();
  assert.equal(extractBearerToken(req(`Bearer ${token}`)), token);
  assert.equal(extractBearerToken(req(`bearer ${token.toUpperCase()}`)), token);
  assert.equal(extractBearerToken(req('Basic abc')), null);
  assert.equal(extractBearerToken(req(`Bearer ${token} extra`)), null);
  assert.equal(extractBearerToken(req('')), null);
  assert.equal(extractBearerToken({ headers: {} }), null);
});

test('entrée LAN 8765 : cycle complet auth, révocation, SSE, contournements, journaux', async () => {
  const transport = memoryHttp(), originalFetch = globalThis.fetch;
  const home = await mkdtemp(join(tmpdir(), 'lan-auth-http-'));
  let server;
  try {
    await mkdir(join(home, 'vault'));
    globalThis.fetch = async (url) => {
      assert.equal(String(url), 'http://127.0.0.1:11434/api/tags');
      return Response.json({ models: [{ name: 'qwen3:8b' }] });
    };
    server = await startWebServer({ port: 0, obsidianPort: 18765, controlHome: home, embedding: null, vaultPath: join(home, 'vault') });
    const lan = 'http://127.0.0.1:18765';
    const token = (await readFile(join(home, LAN_TOKEN_FILE), 'utf8')).trim();
    const auth = { authorization: 'Bearer ' + token };

    // 1. Absence / invalidité de jeton -> 401.
    assert.equal((await transport.request(`${lan}/ia/api/chat/models`)).status, 401);
    assert.equal((await transport.request(`${lan}/ia/api/chat/models`, { headers: { authorization: 'Bearer ' + 'a'.repeat(64) } })).status, 401);
    // Racine publique de santé reste accessible sans jeton.
    assert.equal((await transport.request(`${lan}/healthz`)).status, 200);

    // 2. Jeton valide -> routes autorisées.
    const models = await transport.request(`${lan}/ia/api/chat/models`, { headers: auth });
    assert.equal(models.status, 200);
    assert.deepEqual((await models.json()).models, [{ name: 'qwen3:8b' }]);

    // 3. Route administrative hors liste blanche -> 404 même avec jeton valide.
    assert.equal((await transport.request(`${lan}/ia/api/console/pi5/input`, { method: 'POST', headers: auth, body: '{}' })).status, 404);
    assert.equal((await transport.request(`${lan}/ia/api/credentials/set`, { method: 'POST', headers: auth, body: '{}' })).status, 404);

    // 4. Compatibilité SSE : le flux chat n'est pas bloqué par l'auth (401 serait une régression).
    const sse = await transport.request(`${lan}/ia/api/chat?stream=1`, { method: 'POST', headers: { ...auth, 'content-type': 'application/json' }, body: JSON.stringify({ messages: [] }) });
    assert.notEqual(sse.status, 401);

    // 5. Chemins alternatifs : aucun contournement.
    for (const path of ['/ia//api/chat/models', '/ia/./api/chat/models', '/ia%2fapi%2fchat%2fmodels', '//ia/api/chat/models', '/ia/api/chat/models/..%2f..%2fmemory']) {
      const r = await transport.request(lan + path, { headers: {} });
      assert.ok([400, 401, 404].includes(r.status), `${path} -> ${r.status}`);
    }

    // 6. Révocation effective à la prochaine requête, puis rotation.
    await revokeLanToken(home);
    assert.equal((await transport.request(`${lan}/ia/api/chat/models`, { headers: auth })).status, 401);
    const newToken = await rotateLanToken(home);
    const newAuth = { authorization: 'Bearer ' + newToken };
    assert.equal((await transport.request(`${lan}/ia/api/chat/models`, { headers: auth })).status, 401); // ancien jeton rejeté
    assert.equal((await transport.request(`${lan}/ia/api/chat/models`, { headers: newAuth })).status, 200); // nouveau jeton accepté

    // 7. Aucun jeton dans les sources journalisées : scan statique.
    const { readFile: rf } = await import('node:fs/promises');
    for (const f of ['../dist/web/lan-auth.js', '../dist/web/obsidian-entry.js']) {
      const src = await rf(new URL(f, import.meta.url), 'utf8');
      assert.doesNotMatch(src, /console\.log\([^)]*token/i, f);
    }
  } finally {
    if (server) await server.close();
    transport.restore(); globalThis.fetch = originalFetch;
    await rm(home, { recursive: true, force: true });
  }
});

test('protections Quant et local-only intactes avec l’auth LAN', async () => {
  const { readFile: rf } = await import('node:fs/promises');
  const quantTools = await rf(new URL('../dist/web/quant-tools.js', import.meta.url), 'utf8');
  assert.match(quantTools, /MOTHER_QUANT_ENABLED/);
  assert.match(quantTools, /127\.0\.0\.1:8787/);
  const serverSrc = await rf(new URL('../dist/web/server.js', import.meta.url), 'utf8');
  assert.match(serverSrc, /refuse toute écoute hors boucle locale/);
});
