import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, rm, readFile, writeFile, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { AssetService, validateRecipe, recipeHash } from "../dist/creative/asset-service.js";
import { LocalSsdBackend } from "../dist/creative/backends/local-ssd.js";

// V14 — Asset Store : contrats V05B sur backend local SSD (racine temporaire).
// Aucun chemin réel du coffre, aucun contenu personnel.

const sha = (b) => createHash("sha256").update(b).digest("hex");

async function makeService() {
  const home = await mkdtemp(join(tmpdir(), "asset-svc-"));
  const backend = await LocalSsdBackend.open(join(home, "store"));
  const service = await AssetService.open(backend, home);
  return { home, backend, service };
}

test("V14 : putOriginal immuable adressé par SHA256 + verify", async () => {
  const { home, service } = await makeService();
  try {
    const bytes = new TextEncoder().encode("contenu test asset");
    const d = await service.putOriginal("photos/2026/test.txt", bytes, { mime: "text/plain", tags: ["Test", "test"], project: "projet-x" });
    assert.equal(d.id, sha(bytes));
    assert.equal(d.sha256, sha(bytes));
    assert.equal(d.size, bytes.length);
    assert.deepEqual(d.tags, ["test"]);
    assert.equal(d.project, "projet-x");
    assert.equal(d.provenance.tool, "mother-asset-store");
    // immuable : même contenu -> même id, descripteur conservé
    const again = await service.putOriginal("photos/2026/test.txt", bytes, {});
    assert.equal(again.id, d.id);
    assert.equal(await service.verify(d.id, bytes), true);
    assert.equal(await service.verify(d.id, new TextEncoder().encode("autre")), false);
    // original présent dans le backend
    const got = await service.getOriginal(d.id);
    assert.equal(sha(got), d.id);
  } finally { await rm(home, { recursive: true, force: true }); }
});

test("V14 : chemins logiques protégés contre les traversées", async () => {
  const { home, service } = await makeService();
  try {
    const bytes = new TextEncoder().encode("x");
    for (const p of ["../escape.txt", "/absolu.txt", "a/../../b.txt", "a\\b.txt", "dossier//x.txt", "sans-extension", "point.txt/.."]) {
      await assert.rejects(() => service.putOriginal(p, bytes, {}), /Chemin logique invalide/);
    }
  } finally { await rm(home, { recursive: true, force: true }); }
});

test("V14 : métadonnées versionnées + recherche + association projet", async () => {
  const { home, service } = await makeService();
  try {
    const a = await service.putOriginal("docs/rapport.md", new TextEncoder().encode("# rapport"), { tags: ["doc"] });
    await service.putOriginal("photos/chat.jpg", new Uint8Array([1, 2, 3]), { mime: "image/jpeg", tags: ["photo"] });
    const v2 = await service.updateMetadata(a.id, { tags: ["doc", "final"], project: "projet-x", metadata: { auteur: "test" } });
    assert.deepEqual(v2.tags, ["doc", "final"]);
    assert.equal(v2.project, "projet-x");
    const versions = await service.listVersions(a.id);
    assert.equal(versions.length, 2);
    assert.deepEqual((await service.listByProject("projet-x")).map((x) => x.id), [a.id]);
    assert.equal((await service.search("chat")).length, 1);
    assert.equal((await service.search("final")).length, 1);
    assert.equal((await service.search("")).length, 2);
  } finally { await rm(home, { recursive: true, force: true }); }
});

test("V14 : recette validée (schéma fermé) + job de dérivé non simulé", async () => {
  const { home, service } = await makeService();
  try {
    const d = await service.putOriginal("img/photo.png", new Uint8Array([9, 9]), { mime: "image/png" });
    const recipe = { schemaVersion: 1, name: "miniature", version: "1.0.0", ops: [{ op: "resize", width: 256, fit: "inside" }, { op: "export", format: "webp", quality: 80 }] };
    assert.equal(recipeHash(validateRecipe(recipe)).length, 64);
    const job = await service.queueDerivative(d.id, recipe);
    assert.equal(job.status, "queued");
    // exécution : aucun worker image local (V15) -> échec explicite, jamais simulé
    const processed = await service.processJobs();
    assert.equal(processed[0].status, "failed");
    assert.match(processed[0].error, /V15/);
    // recettes invalides refusées
    await assert.rejects(() => service.queueDerivative(d.id, { schemaVersion: 1, name: "x", version: "1.0.0", ops: [{ op: "eval", code: "1" }] }), /Op non supportée/);
    await assert.rejects(() => service.queueDerivative(d.id, { schemaVersion: 1, name: "x", version: "1.0.0", ops: [{ op: "export", format: "exe", quality: 999 }] }), /invalide/);
  } finally { await rm(home, { recursive: true, force: true }); }
});

test("V14 : manifeste de sauvegarde par empreintes + stats backend", async () => {
  const { home, service } = await makeService();
  try {
    const b1 = new TextEncoder().encode("aaa");
    const b2 = new TextEncoder().encode("bbbb");
    await service.putOriginal("a.txt", b1, {});
    await service.putOriginal("b.txt", b2, {});
    const manifest = await service.backupManifest();
    assert.equal(manifest.kind, "local-ssd");
    assert.equal(manifest.count, 2);
    assert.equal(manifest.totalBytes, 7);
    assert.equal(manifest.assets[0].sha256, manifest.assets[0].id);
    const stats = await service.backendStats();
    assert.equal(stats.originals, 2);
    assert.equal(stats.originalBytes, 7);
  } finally { await rm(home, { recursive: true, force: true }); }
});

test("V14 : persistance de l'index après réouverture", async () => {
  const { home, backend, service } = await makeService();
  try {
    const d = await service.putOriginal("persist.txt", new TextEncoder().encode("p"), { tags: ["p"] });
    const service2 = await AssetService.open(backend, home);
    assert.equal((await service2.getDescriptor(d.id))?.logicalPath, "persist.txt");
    assert.equal((await service2.list()).length, 1);
  } finally { await rm(home, { recursive: true, force: true }); }
});

test("V14 : backend local-ssd refuse un id qui ne correspond pas au contenu", async () => {
  const home = await mkdtemp(join(tmpdir(), "asset-backend-"));
  try {
    const backend = await LocalSsdBackend.open(join(home, "store"));
    await assert.rejects(() => backend.putOriginal("0".repeat(64), new TextEncoder().encode("x")), /SHA256/);
    await assert.rejects(() => backend.putOriginal("zz", new Uint8Array([1])), /SHA256|invalide/);
  } finally { await rm(home, { recursive: true, force: true }); }
});
