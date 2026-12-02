import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, writeFile, readFile, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { mirrorFile, mirrorVault, readCached, listCached, sha256Of, CACHE_MAX_FILE_BYTES } from "../dist/core/doc-cache.js";
import { startWebServer } from "../dist/web/server.js";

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

test("intégration : repli fromCache quand le montage du coffre disparaît (FUSE mort / hors ligne)", async () => {
  const home = await mkdtemp(join(tmpdir(), "doc-cache-home-"));
  const vault = await mkdtemp(join(tmpdir(), "doc-cache-coffre-"));
  await mkdir(join(vault, "sous"), { recursive: true });
  await writeFile(join(vault, "Note.md"), "# Note hors ligne\n\ncontenu éàü [[Autre]]\n");
  await writeFile(join(vault, "sous", "Profonde.md"), "# Profonde\n");
  let server;
  try {
    server = await startWebServer({ port: 0, controlHome: home, embedding: null });
    const base = `http://127.0.0.1:${server.port}`;
    const post = (p, b) => fetch(base + p, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) });
    const mounted = await (await post("/api/vaults/mount", { path: vault, name: "coffre-test" })).json();
    const vid = mounted.vault.id;
    await post(`/api/vaults/${encodeURIComponent(vid)}/scan`);

    // Lecture en ligne : pas de fromCache.
    const online = await (await fetch(`${base}/api/docs/file?vault=${vid}&path=${encodeURIComponent("Note.md")}`)).json();
    assert.equal(online.fromCache, undefined);
    assert.ok(online.sha256);

    // Le montage meurt (FUSE hors ligne).
    await rm(vault, { recursive: true, force: true });

    const offline = await (await fetch(`${base}/api/docs/file?vault=${vid}&path=${encodeURIComponent("Note.md")}`)).json();
    assert.equal(offline.fromCache, true);
    assert.equal(offline.sha256, online.sha256);
    assert.equal(offline.content, "# Note hors ligne\n\ncontenu éàü [[Autre]]\n");
    assert.deepEqual(offline.links, ["Autre"]);

    // Arborescence et statut hors ligne via le cache.
    const tree = await (await fetch(`${base}/api/docs/tree?vault=${vid}&path=`)).json();
    assert.equal(tree.fromCache, true);
    assert.deepEqual(tree.entries.map((e) => `${e.type}:${e.name}`).sort(), ["dir:sous", "file:Note.md"]);
    const sub = await (await fetch(`${base}/api/docs/tree?vault=${vid}&path=sous`)).json();
    assert.deepEqual(sub.entries.map((e) => e.name), ["Profonde.md"]);
    const st = await (await fetch(`${base}/api/docs/status?vault=${vid}`)).json();
    assert.equal(st.available, false);
    assert.equal(st.fromCache, true);
    assert.equal(st.cachedFiles, 2);

    // Document jamais mis en cache -> 503 ; traversée toujours refusée hors ligne.
    assert.equal((await fetch(`${base}/api/docs/file?vault=${vid}&path=${encodeURIComponent("Inconnue.md")}`)).status, 503);
    assert.ok((await fetch(`${base}/api/docs/file?vault=${vid}&path=${encodeURIComponent("../home/x.md")}`)).status >= 400);
    // Coffre inconnu : 404 conservé.
    assert.equal((await fetch(`${base}/api/docs/file?vault=inconnu&path=${encodeURIComponent("Note.md")}`)).status, 404);
  } finally {
    if (server) await server.close();
    await rm(home, { recursive: true, force: true });
    await rm(vault, { recursive: true, force: true });
  }
});
