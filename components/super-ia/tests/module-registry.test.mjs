import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { memoryHttp } from './http-memory.mjs';
import { startWebServer } from '../dist/web/server.js';
import { createModuleRegistry } from '../dist/core/modules/registry.js';
import { registerCoreModules } from '../dist/core/modules/core-modules.js';

// V05 : registre de modules/capacités + endpoint /api/modules (futur cockpit V07).

test('registre : enregistrement, unicité, validation, inventaire sans secrets', async () => {
  const registry = createModuleRegistry();
  registerCoreModules(registry);
  const list = registry.list();
  assert.ok(list.length >= 10);
  assert.ok(list.some((m) => m.id === 'chat'));
  assert.ok(list.some((m) => m.id === 'quant-core'));
  assert.throws(() => registry.register({ id: 'chat', version: '0.20.0', state: 'active', capabilities: [], dependencies: [], permissions: [] }), /déjà enregistré/);
  assert.throws(() => registry.register({ id: 'BAD ID', version: '0.20.0', state: 'active', capabilities: [], dependencies: [], permissions: [] }), /invalide/);
  assert.throws(() => registry.register({ id: 'xy', version: 'abc', state: 'active', capabilities: [], dependencies: [], permissions: [] }), /Version/);
  const inventory = await registry.inventory();
  assert.equal(inventory.length, list.length);
  for (const entry of inventory) {
    assert.ok(entry.id && entry.version && entry.state && Array.isArray(entry.capabilities) && Array.isArray(entry.dependencies) && Array.isArray(entry.permissions) && entry.health);
    // Aucun secret ni chemin absolu dans l'inventaire public.
    assert.doesNotMatch(JSON.stringify(entry), /\/home\/|token|secret|password|BEGIN [A-Z ]*PRIVATE/i);
  }
  // Sonde de santé défaillante -> état dégradé, pas d'exception.
  registry.register({ id: 'fragile', version: '1.0.0', state: 'active', capabilities: [], dependencies: [], permissions: [], health: () => { throw new Error('panne simulée'); } });
  const inv2 = await registry.inventory();
  assert.equal(inv2.find((m) => m.id === 'fragile').health.ok, false);
  assert.match(inv2.find((m) => m.id === 'fragile').health.detail, /panne simulée/);
});

test('endpoint GET /api/modules : loopback OK, LAN exige le Bearer, contrat stable', async () => {
  const transport = memoryHttp(), originalFetch = globalThis.fetch;
  const home = await mkdtemp(join(tmpdir(), 'modules-'));
  let server;
  try {
    globalThis.fetch = async () => Response.json({ models: [{ name: 'qwen3:8b' }] });
    server = await startWebServer({ port: 0, obsidianPort: 18767, controlHome: home, embedding: null });
    // Loopback : inventaire servi.
    const local = await transport.request(`http://127.0.0.1:${server.port}/api/modules`);
    assert.equal(local.status, 200);
    const body = await local.json();
    assert.equal(body.schemaVersion, 1);
    assert.ok(Array.isArray(body.modules) && body.modules.length >= 10);
    assert.ok(body.modules.some((m) => m.id === 'chat' && m.capabilities.some((c) => c.id === 'chat-complete')));
    assert.ok(body.modules.some((m) => m.id === 'quant-core' && m.permissions.includes('quant-read')));
    assert.doesNotMatch(JSON.stringify(body), /\/home\/|token|secret|password/i);
    // LAN sans Bearer -> 401 ; avec Bearer -> 200 et même contrat.
    const lan = 'http://pop-os.local:18767';
    assert.equal((await transport.request(`${lan}/ia/api/modules`)).status, 401);
    const token = (await readFile(join(home, 'lan-token'), 'utf8')).trim();
    const withAuth = await transport.request(`${lan}/ia/api/modules`, { headers: { authorization: 'Bearer ' + token } });
    assert.equal(withAuth.status, 200);
    assert.deepEqual((await withAuth.json()).modules.map((m) => m.id), body.modules.map((m) => m.id));
    // Méthode non autorisée.
    assert.equal((await transport.request(`${lan}/ia/api/modules`, { method: 'POST', headers: { authorization: 'Bearer ' + token }, body: '{}' })).status, 404);
  } finally {
    if (server) await server.close();
    transport.restore(); globalThis.fetch = originalFetch;
    await rm(home, { recursive: true, force: true });
  }
});
