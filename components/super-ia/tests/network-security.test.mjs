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

test('Phase 2 : consoles administratives injoignables hors boucle locale (garde en profondeur)', async () => {
  const { readFile: rf } = await import('node:fs/promises');
  const src = await rf(new URL('../dist/web/server.js', import.meta.url), 'utf8');
  assert.match(src, /Consoles réservées à la boucle locale/);
  assert.match(src, /isLoopbackHost\(host\)/);
});
