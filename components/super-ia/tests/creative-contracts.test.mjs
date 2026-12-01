import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { memoryHttp } from './http-memory.mjs';
import { startWebServer } from '../dist/web/server.js';
import { validateRecipe, recipeHash } from '../dist/creative/photo-recipe.js';

// V05B : contrats communs + recettes photo (validation schéma, aucune exécution JS).

test('recette photo : JSON déclaratif validé, opérations allowlist, bornes, déterminisme', async () => {
  const ok = validateRecipe({ schemaVersion: 1, name: "portrait-nb", version: "1.0.0", ops: [
    { op: "iccp", profile: "kodak-portra-400" },
    { op: "colorBalance", red: -0.1, green: 0, blue: 0.05 },
    { op: "contrast", factor: 1.2 },
    { op: "grayscale" },
    { op: "export", format: "jpeg", quality: 90 },
  ] });
  assert.equal(ok.ops.length, 5);
  const h1 = await recipeHash(ok), h2 = await recipeHash(validateRecipe(JSON.parse(JSON.stringify(ok))));
  assert.equal(h1, h2); // déterministe
  assert.match(h1, /^[a-f0-9]{64}$/);

  // Rejets : opération inconnue (ex. exécution JS), bornes, schéma.
  assert.throws(() => validateRecipe({ schemaVersion: 1, name: "test", version: "1.0.0", ops: [{ op: "eval", code: "process.exit()" }] }), /inconnue|allowlist/);
  assert.throws(() => validateRecipe({ schemaVersion: 1, name: "test", version: "1.0.0", ops: [{ op: "resize", width: 999999 }] }), /bornes/);
  assert.throws(() => validateRecipe({ schemaVersion: 2, name: "test", version: "1.0.0", ops: [{ op: "grayscale" }] }), /schemaVersion/);
  assert.throws(() => validateRecipe({ schemaVersion: 1, name: "test", version: "1.0", ops: [{ op: "grayscale" }] }), /semver/);
  assert.throws(() => validateRecipe({ schemaVersion: 1, name: "test", version: "1.0.0", ops: [] }), /1 à 64/);
  assert.throws(() => validateRecipe("not json"), /objet JSON/);
  // Aucune construction dynamique : le validateur n'utilise ni eval ni Function.
  const src = await import('node:fs/promises').then(fs => fs.readFile(new URL('../dist/creative/photo-recipe.js', import.meta.url), 'utf8'));
  assert.doesNotMatch(src, /\beval\(|new Function/);
});

test('modules planned déclarés dans /api/modules sans fonctionnalités annoncées', async () => {
  const transport = memoryHttp(), originalFetch = globalThis.fetch;
  const home = await mkdtemp(join(tmpdir(), 'planned-'));
  let server;
  try {
    globalThis.fetch = async () => Response.json({ models: [] });
    server = await startWebServer({ port: 0, controlHome: home, embedding: null });
    const res = await transport.request(`http://127.0.0.1:${server.port}/api/modules`);
    const body = await res.json();
    // V14/V15 : asset-store et photo-lab sont désormais actifs (backends réels).
    const photoLab = body.modules.find((x) => x.id === 'photo-lab');
    assert.ok(photoLab);
    assert.equal(photoLab.state, 'active');
    const assetStore = body.modules.find((x) => x.id === 'asset-store');
    assert.ok(assetStore);
    assert.equal(assetStore.state, 'active');
    assert.ok(assetStore.capabilities.length > 0);
    // V16 : darkroom est livré (active). Les ateliers non implémentés restent planned, sans fictif.
    const darkroom = body.modules.find((x) => x.id === 'darkroom');
    assert.ok(darkroom);
    assert.equal(darkroom.state, 'active');
    assert.ok(darkroom.capabilities.length > 0);
    for (const id of ['creative-lab']) {
      const m = body.modules.find((x) => x.id === id);
      assert.ok(m, id);
      assert.equal(m.state, 'planned');
      assert.deepEqual(m.capabilities, []); // rien d'annoncé de fictif
      assert.match(m.health.detail, /planned/);
    }
    // V08 : mother-memory est désormais actif (coffre documentaire local réel).
    const memory = body.modules.find((x) => x.id === 'mother-memory');
    assert.ok(memory);
    assert.equal(memory.state, 'active');
    // Les modules actifs existants restent présents.
    assert.ok(body.modules.some((x) => x.id === 'chat' && x.state === 'active'));
  } finally {
    if (server) await server.close();
    transport.restore(); globalThis.fetch = originalFetch;
    await rm(home, { recursive: true, force: true });
  }
});
