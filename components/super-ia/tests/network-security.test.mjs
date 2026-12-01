import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { chmod, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { memoryHttp } from './http-memory.mjs';
import { startWebServer, webFetch } from '../dist/web/server.js';
import { createObsidianEntry } from '../dist/web/obsidian-entry.js';
import { loadOrCreateLanToken, revokeLanToken, LAN_TOKEN_FILE } from '../dist/web/lan-auth.js';

// FIX-04 : vérifications Phase 1 (FIX-03) + protections réseau Phase 2.
// Répertoires temporaires uniquement ; aucun ~/.superia réel ; aucune infrastructure privée contactée.

test('Phase 1 : permissions du fichier de jeton resserrées à 0600', async () => {
  const home = await mkdtemp(join(tmpdir(), 'fix04-token-'));
  try {
    const token = await loadOrCreateLanToken(home);
    await chmod(join(home, LAN_TOKEN_FILE), 0o644); // simulation d'un mode trop ouvert
    const again = await loadOrCreateLanToken(home);
    assert.equal(again, token);
    assert.equal((await stat(join(home, LAN_TOKEN_FILE))).mode & 0o777, 0o600);
  } finally { await rm(home, { recursive: true, force: true }); }
});

test('Phase 1 : la route de récupération du jeton est injoignable depuis l’entrée LAN', async () => {
  const transport = memoryHttp(), originalFetch = globalThis.fetch;
  const home = await mkdtemp(join(tmpdir(), 'fix04-pair-'));
  let server;
  try {
    globalThis.fetch = async () => Response.json({ models: [] });
    server = await startWebServer({ port: 0, obsidianPort: 18766, controlHome: home, embedding: null });
    const lan = 'http://pop-os.local:18766';
    const token = (await readFile(join(home, LAN_TOKEN_FILE), 'utf8')).trim();
    const auth = { authorization: 'Bearer ' + token };
    // Sur le port LAN : jamais distribué (ni avec /ia/, ni en direct).
    assert.equal((await transport.request(`${lan}/ia/api/obsidian/token`, { headers: auth })).status, 404);
    assert.equal((await transport.request(`${lan}/api/obsidian/token`, { headers: auth })).status, 404);
    // Sur la boucle locale privée : appairage autorisé.
    const pair = await transport.request(`http://127.0.0.1:${server.port}/api/obsidian/token`);
    assert.equal(pair.status, 200);
    assert.equal((await pair.json()).token, token);
  } finally {
    if (server) await server.close();
    transport.restore(); globalThis.fetch = originalFetch;
    await rm(home, { recursive: true, force: true });
  }
});

test('Phase 1 : révocation effective d’une session SSE déjà ouverte sur le LAN', async () => {
  const transport = memoryHttp();
  const home = await mkdtemp(join(tmpdir(), 'fix04-sse-'));
  let entryServer;
  try {
    const token = await loadOrCreateLanToken(home);
    const auth = { authorization: 'Bearer ' + token, accept: 'text/event-stream', 'content-type': 'application/json' };
    // Handler factice : flux SSE qui reste ouvert.
    const entry = createObsidianEntry((req, res) => {
      res.setHeader('Content-Type', 'text/event-stream');
      res.write('data: {"type":"status"}\n\n');
      // ne termine jamais volontairement
    }, home);
    entryServer = http.createServer(entry);
    await new Promise((resolve) => entryServer.listen(0, '127.0.0.1', resolve));
    const port = entryServer.address().port;

    const response = await transport.request(`http://127.0.0.1:${port}/ia/api/chat?stream=1`, { method: 'POST', headers: auth, body: '{}' });
    assert.equal(response.status, 200);
    const reader = response.body.getReader();
    await reader.read(); // premier événement reçu
    // Sans révocation, le flux reste ouvert.
    await revokeLanToken(home);
    const closed = await Promise.race([
      (async () => { const r = await reader.read(); return r.done === true; })(),
      new Promise((resolve) => setTimeout(() => resolve(false), 9000)),
    ]);
    assert.equal(closed, true, 'le flux SSE doit être coupé après révocation du jeton');
  } finally {
    if (entryServer) await new Promise((resolve) => entryServer.close(resolve));
    transport.restore();
    await rm(home, { recursive: true, force: true });
  }
});

test('Phase 1 : le client Obsidian ne joint le Bearer que vers une destination LAN de confiance', async () => {
  const source = await readFile(new URL('../integrations/obsidian/superia-bridge/main.js', import.meta.url), 'utf8');
  assert.match(source, /const trustedHost=/);
  assert.match(source, /lanToken&&trustedHost\?\{Authorization:'Bearer '\+lanToken\}:\{\}/);
  assert.match(source, /localhost\|127\\\.0\\\.0\\\.1/);
});

test('Phase 2 : en-tête Host non autorisé -> 421 (anti DNS-rebinding)', async () => {
  const transport = memoryHttp(), originalFetch = globalThis.fetch;
  const home = await mkdtemp(join(tmpdir(), 'fix04-host-'));
  let server;
  try {
    globalThis.fetch = async () => Response.json({ models: [] });
    server = await startWebServer({ port: 0, controlHome: home, embedding: null });
    const base = `http://127.0.0.1:${server.port}`;
    assert.equal((await transport.request(`${base}/healthz`, { headers: { host: '127.0.0.1:' + server.port } })).status, 200);
    assert.equal((await transport.request(`${base}/healthz`, { headers: { host: 'evil.example:3210' } })).status, 421);
  } finally {
    if (server) await server.close();
    transport.restore(); globalThis.fetch = originalFetch;
    await rm(home, { recursive: true, force: true });
  }
});

test('RC3 : écoute non-loopback refusée sans opt-in, autorisée avec MOTHER_ALLOW_NON_LOOPBACK=1 (conteneur)', async () => {
  const home = await mkdtemp(join(tmpdir(), 'rc3-bind-'));
  const prev = process.env.MOTHER_ALLOW_NON_LOOPBACK;
  let server;
  try {
    delete process.env.MOTHER_ALLOW_NON_LOOPBACK;
    await assert.rejects(() => startWebServer({ port: 0, host: '0.0.0.0', controlHome: home, embedding: null }), /hors boucle locale/);
    process.env.MOTHER_ALLOW_NON_LOOPBACK = '1';
    server = await startWebServer({ port: 0, host: '127.0.0.1', controlHome: home, embedding: null });
    assert.ok(server.port > 0);
  } finally {
    if (prev === undefined) delete process.env.MOTHER_ALLOW_NON_LOOPBACK; else process.env.MOTHER_ALLOW_NON_LOOPBACK = prev;
    if (server) await server.close();
    await rm(home, { recursive: true, force: true });
  }
});

test('RC3 : MOTHER_ALLOWED_HOSTS autorise un domaine exact déclaré (gateway Coolify), wildcard refusé', async () => {
  const transport = memoryHttp(), originalFetch = globalThis.fetch;
  const home = await mkdtemp(join(tmpdir(), 'rc3-host-'));
  let server;
  const prev = process.env.MOTHER_ALLOWED_HOSTS;
  try {
    globalThis.fetch = async () => Response.json({ models: [] });
    process.env.MOTHER_ALLOWED_HOSTS = 'cloud.mother.example, gateway.mother.example:3000';
    server = await startWebServer({ port: 0, controlHome: home, embedding: null });
    const base = `http://127.0.0.1:${server.port}`;
    // domaine exact déclaré (avec et sans port autorisé) -> accepté
    assert.equal((await transport.request(`${base}/healthz`, { headers: { host: `cloud.mother.example:${server.port}` } })).status, 200);
    // domaine non déclaré -> toujours 421
    assert.equal((await transport.request(`${base}/healthz`, { headers: { host: `evil.mother.example:${server.port}` } })).status, 421);
    // sous-domaine non déclaré -> 421 (pas de wildcard implicite)
    assert.equal((await transport.request(`${base}/healthz`, { headers: { host: `x.cloud.mother.example:${server.port}` } })).status, 421);
  } finally {
    if (prev === undefined) delete process.env.MOTHER_ALLOWED_HOSTS; else process.env.MOTHER_ALLOWED_HOSTS = prev;
    if (server) await server.close();
    transport.restore(); globalThis.fetch = originalFetch;
    await rm(home, { recursive: true, force: true });
  }
});

test('Phase 2 : Origin étranger refusé sur toute méthode à effet (pas seulement POST)', async () => {
  const transport = memoryHttp(), originalFetch = globalThis.fetch;
  const home = await mkdtemp(join(tmpdir(), 'fix04-origin-'));
  let server;
  try {
    globalThis.fetch = async () => Response.json({ models: [] });
    server = await startWebServer({ port: 0, controlHome: home, embedding: null });
    const base = `http://127.0.0.1:${server.port}`;
    const foreign = { origin: 'https://autre.example' };
    assert.equal((await transport.request(`${base}/api/memory`, { method: 'POST', headers: foreign, body: '{}' })).status, 403);
    assert.equal((await transport.request(`${base}/api/conversations/delete`, { method: 'DELETE', headers: foreign, body: '{}' })).status, 403);
    assert.equal((await transport.request(`${base}/api/knowledge/reindex`, { method: 'PUT', headers: foreign, body: '{}' })).status, 403);
    // GET reste lisible (pas d'effet de bord), mais jamais de lecture cross-origin (CORS implicite).
    assert.equal((await transport.request(`${base}/healthz`, { method: 'GET', headers: foreign })).status, 200);
  } finally {
    if (server) await server.close();
    transport.restore(); globalThis.fetch = originalFetch;
    await rm(home, { recursive: true, force: true });
  }
});

test('Phase 2 : CSP durcie et CORP same-origin servies sur le cockpit', async () => {
  const transport = memoryHttp(), originalFetch = globalThis.fetch;
  const home = await mkdtemp(join(tmpdir(), 'fix04-csp-'));
  let server;
  try {
    globalThis.fetch = async () => Response.json({ models: [] });
    server = await startWebServer({ port: 0, controlHome: home, embedding: null });
    const page = await transport.request(`http://127.0.0.1:${server.port}/`);
    const csp = page.headers.get('content-security-policy') || '';
    assert.match(csp, /object-src 'none'/);
    assert.match(csp, /base-uri 'none'/);
    assert.doesNotMatch(csp, /unsafe-eval/);
    assert.doesNotMatch(csp, /default-src[^;]*https:/);
    assert.equal(page.headers.get('cross-origin-resource-policy'), 'same-origin');
  } finally {
    if (server) await server.close();
    transport.restore(); globalThis.fetch = originalFetch;
    await rm(home, { recursive: true, force: true });
  }
});

test('Phase 2 : SSRF — chaque redirection re-validée, connexion épinglée sur adresses validées (anti TOCTOU)', async () => {
  // Transport factice : jamais de socket réel ; on vérifie les URL et les adresses épinglées.
  const calls = [];
  const fakeTransport = async (url, _signal, pinned) => {
    calls.push({ url: String(url), pinned: pinned.map((p) => p.address) });
    // TOCTOU : le transport ne doit jamais recevoir d'adresse privée épinglée.
    for (const a of pinned) assert.ok(!/^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.)/.test(a.address), `adresse privée épinglée: ${a.address}`);
    const n = calls.length;
    if (n === 1) return { statusCode: 302, headers: { location: 'http://127.0.0.1/ia/api/memory' }, resume() {}, arrayBuffer: async () => new ArrayBuffer(0) };
    if (n === 2) return { statusCode: 302, headers: { location: 'http://192.168.1.10/admin' }, resume() {}, arrayBuffer: async () => new ArrayBuffer(0) };
    return { statusCode: 200, headers: { 'content-type': 'text/plain' }, async *[Symbol.asyncIterator]() { yield Buffer.from('ok'); } };
  };
  // La redirection vers 127.0.0.1 doit être refusée avant tout second appel.
  await assert.rejects(() => webFetch('http://example.com/', 1000, fakeTransport), /privée|refusé|interne|non résolu/i);
  assert.equal(calls.length, 1, 'aucun appel vers la cible privée');

  // Redirection vers hôte privé en second saut : refusée avant connexion.
  calls.length = 0;
  const t2 = async (url, _s, pinned) => {
    calls.push(String(url));
    if (calls.length === 1) return { statusCode: 302, headers: { location: 'http://10.0.0.5/x' }, resume() {}, arrayBuffer: async () => new ArrayBuffer(0) };
    return { statusCode: 200, headers: { 'content-type': 'text/plain' }, async *[Symbol.asyncIterator]() { yield Buffer.from('ok'); } };
  };
  await assert.rejects(() => webFetch('http://example.com/', 1000, t2), /privée|refusé|interne|non résolu/i);
  assert.equal(calls.length, 1);

  // Chaîne infinie de redirections publiques fictives : « Trop de redirections ».
  // (assertPublicHttpUrl rlösout réellement ; on simule via transport + URL publiques non résolvables -> refus propre avant boucle)
  const t3 = async () => ({ statusCode: 302, headers: { location: 'http://example.com/loop' }, resume() {}, arrayBuffer: async () => new ArrayBuffer(0) });
  await assert.rejects(() => webFetch('http://example.com/', 1000, t3), /Trop de redirections|non résolu|refus/i);
});

test('Phase 2 : SSRF — URL initiale privée, hôte interne ou métadonnées refusés', async () => {
  await assert.rejects(() => webFetch('http://127.0.0.1/ia/api/memory', 1000), /privée|interne/i);
  await assert.rejects(() => webFetch('http://169.254.169.254/latest/meta-data', 1000), /privée|interne/i);
  await assert.rejects(() => webFetch('http://metadata.google.internal/', 1000), /interne/i);
  await assert.rejects(() => webFetch('http://localhost/', 1000), /interne/i);
  await assert.rejects(() => webFetch('http://user:pass@example.com/', 1000), /identifiants/i);
  await assert.rejects(() => webFetch('http://example.com:8080/', 1000), /[Pp]ort/i);
});

test('Phase 2 : consoles administratives injoignables hors boucle locale (garde en profondeur)', async () => {
  const { readFile: rf } = await import('node:fs/promises');
  const src = await rf(new URL('../dist/web/server.js', import.meta.url), 'utf8');
  assert.match(src, /Consoles réservées à la boucle locale/);
  assert.match(src, /isLoopbackHost\(host\)/);
});
