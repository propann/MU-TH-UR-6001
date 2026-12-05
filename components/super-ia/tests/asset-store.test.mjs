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

test("V14 audit : imports concurrents du même contenu -> un seul original, dédup par SHA256", async () => {
  const { home, service } = await makeService();
  try {
    const bytes = new TextEncoder().encode("concurrence");
    const results = await Promise.all(Array.from({ length: 8 }, () => service.putOriginal("conc/x.txt", bytes, {})));
    const ids = new Set(results.map((r) => r.id));
    assert.equal(ids.size, 1);
    assert.equal((await service.list()).length, 1);
    assert.equal((await service.backendStats()).originals, 1);
  } finally { await rm(home, { recursive: true, force: true }); }
});

test("V14 audit : limite de taille respectée + index atomique (pas de .tmp laissé)", async () => {
  const { home, service } = await makeService();
  try {
    const big = new Uint8Array(26 * 1024 * 1024);
    await assert.rejects(() => service.putOriginal("big.bin", big, {}), /trop volumineux/);
    await service.putOriginal("ok.txt", new TextEncoder().encode("ok"), {});
    const { readdir } = await import("node:fs/promises");
    const files = await readdir(join(home, "assets"));
    assert.deepEqual(files.filter((f) => f.endsWith(".tmp")), []);
    assert.ok(files.includes("index.json"));
  } finally { await rm(home, { recursive: true, force: true }); }
});

test("V14 audit : restauration depuis le manifeste de sauvegarde (vérification d'intégrité)", async () => {
  const { home, backend, service } = await makeService();
  try {
    const b = new TextEncoder().encode("donnée sauvegardée");
    const d = await service.putOriginal("backup/restore.txt", b, {});
    const manifest = await service.backupManifest();
    // simulation restauration : relire chaque original et vérifier l'empreinte du manifeste
    for (const entry of manifest.assets) {
      const bytes = await backend.getOriginal(entry.id);
      assert.ok(bytes, "original présent");
      assert.equal(sha(bytes), entry.sha256);
      assert.equal(bytes.length, entry.size);
    }
    assert.equal(manifest.assets[0].id, d.id);
  } finally { await rm(home, { recursive: true, force: true }); }
});

test("V14 audit : compatibilité backend distant (implémentation alternative de StorageBackend)", async () => {
  const { home } = await makeService();
  try {
    // Backend "distant" simulé en mémoire : prouve que le moteur métier ne dépend pas du SSD local.
    const mem = new Map();
    const fakeBackend = {
      kind: "remote-mock",
      async putOriginal(id, bytes) { mem.set("o:" + id, Buffer.from(bytes)); },
      async getOriginal(id) { const b = mem.get("o:" + id); return b ? new Uint8Array(b) : undefined; },
      async hasOriginal(id) { return mem.has("o:" + id); },
      async listOriginals() { return [...mem.keys()].filter((k) => k.startsWith("o:")).map((k) => k.slice(2)); },
      async putDerivative(k, bytes) { mem.set("d:" + k, Buffer.from(bytes)); },
      async getDerivative(k) { const b = mem.get("d:" + k); return b ? new Uint8Array(b) : undefined; },
      async deleteDerivative(k) { mem.delete("d:" + k); },
      async listDerivatives() { return [...mem.keys()].filter((k) => k.startsWith("d:")).map((k) => k.slice(2)); },
      async stats() { return { originals: mem.size, derivatives: 0, originalBytes: 0, derivativeBytes: 0 }; },
    };
    const service = await AssetService.open(fakeBackend, home);
    const bytes = new TextEncoder().encode("via backend distant");
    const d = await service.putOriginal("remote/x.txt", bytes, { tags: ["remote"] });
    assert.equal(await service.verify(d.id, bytes), true);
    assert.equal((await service.search("remote")).length, 1);
    assert.equal((await service.backupManifest()).kind, "remote-mock");
  } finally { await rm(home, { recursive: true, force: true }); }
});

// --- ASSET-STORE-RELEASE-01 : catégories, métadonnées techniques, favoris,
// collections, corbeille/restauration, filtres, dédup par hash (LOT 2/3/6).

test("RELEASE-01 : classification des catégories de ressources (LOT 2)", async () => {
  const { categoryOf, previewKindOf } = await import("../dist/creative/asset-service.js");
  assert.equal(categoryOf("image/jpeg", "photos/chat.jpg"), "image");
  assert.equal(categoryOf("image/x-canon-cr2", "raw/IMG_0001.CR2"), "raw");
  assert.equal(categoryOf("audio/wav", "sons/kick.wav"), "audio");
  assert.equal(categoryOf("audio/midi", "midi/lead.mid"), "midi");
  assert.equal(categoryOf("text/x-strudel", "patterns/amen.strudel"), "pattern");
  assert.equal(categoryOf("video/mp4", "clips/intro.mp4"), "video");
  assert.equal(categoryOf("text/markdown", "docs/note.md"), "document");
  assert.equal(categoryOf("application/zip", "packs/bank.zip"), "archive");
  assert.equal(categoryOf("application/octet-stream", "fichiers/mystere.bin"), "other");
  // prévisualisation réelle uniquement (pas de promesse sur RAW/MIDI/archive)
  assert.equal(previewKindOf("image/png", "a.png"), "image");
  assert.equal(previewKindOf("audio/mpeg", "a.mp3"), "audio");
  assert.equal(previewKindOf("video/mp4", "a.mp4"), "video");
  assert.equal(previewKindOf("text/markdown", "a.md"), "text");
  assert.equal(previewKindOf("application/octet-stream", "a.strudel"), "text"); // pattern = texte
  assert.equal(previewKindOf("image/x-canon-cr2", "a.CR2"), null);
  assert.equal(previewKindOf("audio/midi", "a.mid"), null);
  assert.equal(previewKindOf("application/zip", "a.zip"), null);
});

test("RELEASE-01 : métadonnées techniques lues dans les en-têtes (PNG + WAV)", async () => {
  const { extractTechnical } = await import("../dist/creative/asset-service.js");
  // PNG 2x3 minimal : signature + IHDR (width=2, height=3 en big-endian à l'offset 16/20)
  const png = new Uint8Array(33);
  png.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
  const dv = new DataView(png.buffer);
  dv.setUint32(16, 2); dv.setUint32(20, 3);
  const t1 = extractTechnical("image/png", "img/test.png", png);
  assert.equal(t1.width, 2); assert.equal(t1.height, 3);
  // WAV 1 s stéréo 44100 : durée = dataSize / byteRate
  const wav = new Uint8Array(44);
  wav.set([0x52, 0x49, 0x46, 0x46], 0); wav.set([0x57, 0x41, 0x56, 0x45], 8);
  const wdv = new DataView(wav.buffer);
  wdv.setUint16(22, 2, true); wdv.setUint32(24, 44100, true); wdv.setUint32(28, 44100 * 4, true); wdv.setUint32(40, 44100 * 4, true);
  const t2 = extractTechnical("audio/wav", "sons/loop.wav", wav);
  assert.equal(t2.channels, 2); assert.equal(t2.sampleRate, 44100); assert.equal(t2.durationSec, 1);
  // contenu illisible : aucune erreur, aucun champ inventé
  assert.deepEqual(extractTechnical("image/png", "x.png", new Uint8Array([1, 2, 3])), {});
});

test("RELEASE-01 : catégorie/preview/technique renseignées à l'import et persistées", async () => {
  const { home, backend, service } = await makeService();
  try {
    const png = new Uint8Array(33);
    png.set([0x89, 0x50, 0x4e, 0x47], 0);
    new DataView(png.buffer).setUint32(16, 64);
    const d = await service.putOriginal("img/icone.png", png, { mime: "image/png" });
    assert.equal(d.category, "image");
    assert.equal(d.preview, "image");
    assert.equal(d.technical.width, 64);
    const d2 = await service.putOriginal("sons/kick.wav", new Uint8Array(44), { mime: "audio/wav" });
    assert.equal(d2.category, "audio");
    assert.equal(d2.preview, "audio");
    const d3 = await service.putOriginal("raw/IMG.CR3", new Uint8Array([9]), { mime: "application/octet-stream" });
    assert.equal(d3.category, "raw");
    assert.equal(d3.preview, null);
    // persistance après réouverture
    const service2 = await AssetService.open(backend, home);
    assert.equal((await service2.getDescriptor(d.id))?.category, "image");
    assert.equal((await service2.getDescriptor(d3.id))?.preview, null);
  } finally { await rm(home, { recursive: true, force: true }); }
});

test("RELEASE-01 : favoris, collections, filtres de liste (LOT 3)", async () => {
  const { home, service } = await makeService();
  try {
    const a = await service.putOriginal("a.jpg", new Uint8Array([1]), { mime: "image/jpeg" });
    const b = await service.putOriginal("b.wav", new Uint8Array([2]), { mime: "audio/wav" });
    await service.setFavorite(a.id, true);
    await service.setCollections(a.id, ["Pack A", "pack a", "invalide!", ...Array(20).fill("x")]);
    const fav = await service.list({ favorite: true });
    assert.deepEqual(fav.map((x) => x.id), [a.id]);
    const cols = await service.list({ collection: "pack a" });
    assert.deepEqual(cols.map((x) => x.id), [a.id]); // normalisé + dédupliqué, max 16 conservés
    assert.ok((await service.listCollections()).some((c) => c.name === "pack a"));
    const cats = await service.listCategories();
    assert.deepEqual(cats.map((c) => c.category).sort(), ["audio", "image"]);
    assert.equal((await service.list({ category: "audio" })).length, 1);
    assert.equal(b.id !== a.id, true);
  } finally { await rm(home, { recursive: true, force: true }); }
});

test("RELEASE-01 : corbeille et restauration sans perte (LOT 3)", async () => {
  const { home, backend, service } = await makeService();
  try {
    const bytes = new TextEncoder().encode("contenu corbeille");
    const d = await service.putOriginal("docs/a.txt", bytes, { tags: ["doc"] });
    // visible par défaut, masqué après trash, restaurable, original intact
    assert.equal((await service.list()).length, 1);
    const t = await service.trash(d.id);
    assert.ok(t.trashedAt);
    assert.equal((await service.list()).length, 0);
    assert.equal((await service.list({ includeTrashed: true })).length, 1);
    assert.equal((await service.search("docs", 50, true)).length, 1);
    assert.equal((await service.search("docs")).length, 0);
    const r = await service.restore(d.id);
    assert.equal(r.trashedAt, undefined);
    assert.equal((await service.list()).length, 1);
    assert.deepEqual(await backend.getOriginal(d.id), bytes);
    assert.equal(await service.verify(d.id, bytes), true);
    // trash idempotent
    await service.trash(d.id); await service.trash(d.id);
    assert.equal((await service.list({ includeTrashed: true })).length, 1);
  } finally { await rm(home, { recursive: true, force: true }); }
});

test("RELEASE-01 : dédup par hash — réimport du même contenu = même id, pas de doublon (LOT 3)", async () => {
  const { home, service } = await makeService();
  try {
    const bytes = new TextEncoder().encode("sample identique");
    const d1 = await service.putOriginal("packs/kick1.wav", bytes, { mime: "audio/wav" });
    const d2 = await service.putOriginal("packs/kick2.wav", bytes, { mime: "audio/wav" });
    assert.equal(d1.id, d2.id);
    assert.equal((await service.list()).length, 1);
    assert.equal((await service.backendStats()).originals, 1);
  } finally { await rm(home, { recursive: true, force: true }); }
});

test("RELEASE-01 : trashOnly — la vue corbeille ne montre que les assets supprimés", async () => {
  const { home, service } = await makeService();
  try {
    const a = await service.putOriginal("a.txt", new TextEncoder().encode("a"), {});
    await service.putOriginal("b.txt", new TextEncoder().encode("b"), {});
    await service.trash(a.id);
    assert.equal((await service.list({ trashOnly: true })).length, 1);
    assert.equal((await service.list({ trashOnly: true }))[0].id, a.id);
    assert.equal((await service.list({ includeTrashed: true })).length, 2);
    assert.equal((await service.list()).length, 1);
    assert.equal((await service.search("b", 50, false, true)).length, 0);
    assert.equal((await service.search("a", 50, false, true)).length, 1);
  } finally { await rm(home, { recursive: true, force: true }); }
});
