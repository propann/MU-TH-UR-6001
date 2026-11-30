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

test('Phase 2 : SSRF — chaque redirection est re-validée, aucune cible privée contactée', async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];
  try {
    // Faux fetch : 302 vers une cible privée, puis 302 vers une cible publique, puis 200.
    globalThis.fetch = async (url, init) => {
      calls.push(String(url));
      const u = new URL(String(url));
      if (calls.length === 1) return new Response(null, { status: 302, headers: { location: 'http://127.0.0.1:8765/ia/api/memory' } });
      if (calls.length === 2) return new Response(null, { status: 302, headers: { location: 'http://192.168.1.10/admin' } });
      return new Response('ok', { status: 200, headers: { 'content-type': 'text/plain' } });
    };
    // La première redirection vers 127.0.0.1 doit être refusée avant tout appel.
    await assert.rejects(() => webFetch('http://example.com/', 1000), /privée|refusé|interne/i);
    assert.deepEqual(calls, ['http://example.com/']); // aucun appel vers la cible privée

    calls.length = 0;
    globalThis.fetch = async (url) => {
      calls.push(String(url));
      if (calls.length === 1) return new Response(null, { status: 302, headers: { location: 'https://public.example/page' } });
      return new Response('contenu public', { status: 200, headers: { 'content-type': 'text/plain' } });
    };
    // Redirection vers un hôte public : suivie (résolution DNS réelle du nom de test via assertPublicHttpUrl -> non résolu = refus propre)
    await assert.rejects(() => webFetch('http://example.com/', 1000));
    assert.equal(calls.length, 1, 'le second saut doit être re-validé avant connexion');

    // Chaîne de redirections interminable : refus « Trop de redirections ».
    calls.length = 0;
    globalThis.fetch = async (url) => {
      calls.push(String(url));
      const n = calls.length;
      return new Response(null, { status: 302, headers: { location: `http://example.com/r${n}` } });
    };
    await assert.rejects(() => webFetch('http://example.com/', 1000), /Trop de redirections|non résolu|refus/i);
  } finally {
    globalThis.fetch = originalFetch;
  }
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
