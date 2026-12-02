import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, writeFile, readFile, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { mirrorFile, mirrorVault, readCached, listCached, sha256Of, CACHE_MAX_FILE_BYTES } from "../dist/core/doc-cache.js";

// Cache documentaire local versionné — autonomie hors ligne.
// - Miroir sha256-versionné, .md uniquement, plafonds, permissions 0600.
// - Repli de lecture quand le coffre source est indisponible.
// - Jamais d'écriture dans la source.

async function makeVault() {
  const root = await mkdtemp(join(tmpdir(), "doc-cache-vault-"));
  await mkdir(join(root, "sous"), { recursive: true });
  await writeFile(join(root, "Note A.md"), "# A\n\ncontenu A\n");
  await writeFile(join(root, "sous", "Note B.md"), "# B\n\ncontenu B\n");
  await writeFile(join(root, "image.png"), Buffer.from([1, 2, 3]));
  return root;
}

test("mirrorVault ne copie que les .md et ignore les autres fichiers", async () => {
  const root = await makeVault();
  const cache = await mkdtemp(join(tmpdir(), "doc-cache-root-"));
  try {
    const res = await mirrorVault(cache, "memory", root);
    assert.equal(res.mirrored, 2);
    assert.ok(res.skipped >= 1);
    const cached = await listCached(cache, "memory");
    assert.deepEqual(cached.sort(), ["Note A.md", "sous/Note B.md"]);
    // Source intacte.
    assert.equal(await readFile(join(root, "image.png"), null).then(b => b.length), 3);
  } finally {
    await rm(root, { recursive: true, force: true });
    await rm(cache, { recursive: true, force: true });
  }
});

test("readCached relit le contenu avec son empreinte sha256", async () => {
  const cache = await mkdtemp(join(tmpdir(), "doc-cache-root-"));
  try {
    const content = "# Titre\n\ntexte accentué éàü\n";
    const sha = await mirrorFile(cache, "memory", "Note.md", content);
    assert.equal(sha, sha256Of(content));
    const hit = await readCached(cache, "memory", "Note.md");
    assert.ok(hit);
    assert.equal(hit.content.toString("utf8"), content);
    assert.equal(hit.sha256, sha);
    // Variante avec empreinte attendue : hit si identique, null sinon.
    assert.ok(await readCached(cache, "memory", "Note.md", sha));
    assert.equal(await readCached(cache, "memory", "Note.md", "0".repeat(64)), null);
    // Chemin inconnu / autre coffre.
    assert.equal(await readCached(cache, "memory", "Inconnue.md"), null);
    assert.equal(await readCached(cache, "autre", "Note.md"), null);
  } finally {
    await rm(cache, { recursive: true, force: true });
  }
});

test("readCached refuse la traversée de chemin et les fichiers non .md", async () => {
  const cache = await mkdtemp(join(tmpdir(), "doc-cache-root-"));
  try {
    await mirrorFile(cache, "memory", "ok.md", "ok");
    assert.equal(await readCached(cache, "memory", "../ok.md"), null);
    assert.equal(await readCached(cache, "../memory", "ok.md"), null);
    assert.equal(await readCached(cache, "memory", "ok.md/../../ok.md"), null);
    // Écriture refusée hors .md ou avec traversée ; sha invalide rejeté.
    assert.equal(await mirrorFile(cache, "memory", "ok.png", "x"), null);
    assert.equal(await mirrorFile(cache, "memory", "../evil.md", "x"), null);
    assert.equal(await mirrorFile(cache, "../memory", "evil.md", "x"), null);
    assert.equal(await readCached(cache, "memory", "ok.png"), null);
    const sha = await mirrorFile(cache, "memory", "ok.md", "ok");
    assert.equal(await readCached(cache, "memory", "ok.md", "../../etc/passwd"), null);
    assert.equal(await readCached(cache, "memory", "ok.md", "0".repeat(64)), null);
  } finally {
    await rm(cache, { recursive: true, force: true });
  }
});

test("plafond de taille : les fichiers trop gros ne sont pas mis en cache", async () => {
  const cache = await mkdtemp(join(tmpdir(), "doc-cache-root-"));
  try {
    const big = "x".repeat(CACHE_MAX_FILE_BYTES + 1);
    await mirrorFile(cache, "memory", "gros.md", big);
    assert.equal(await readCached(cache, "memory", "gros.md"), null);
    const juste = "x".repeat(CACHE_MAX_FILE_BYTES);
    await mirrorFile(cache, "memory", "juste.md", juste);
    assert.ok(await readCached(cache, "memory", "juste.md"));
  } finally {
    await rm(cache, { recursive: true, force: true });
  }
});

test("les fichiers cachés du cache sont en 0600", async () => {
  const cache = await mkdtemp(join(tmpdir(), "doc-cache-root-"));
  try {
    const sha = await mirrorFile(cache, "memory", "prive.md", "secret local");
    assert.ok(sha);
    const s = await stat(join(cache, "memory", sha.slice(0, 2), sha, "prive.md"));
    assert.equal(s.mode & 0o777, 0o600);
    const si = await stat(join(cache, "memory", "_index", "prive.md.sha"));
    assert.equal(si.mode & 0o777, 0o600);
  } finally {
    await rm(cache, { recursive: true, force: true });
  }
});
