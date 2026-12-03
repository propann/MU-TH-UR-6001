import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, symlink, writeFile, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { startWebServer } from "../dist/web/server.js";
import { memoryHttp } from "./http-memory.mjs";

// V08 — Mother Memory : API documentaire sur coffre temporaire isolé.
// P1 — l'entrée LAN Obsidian est désactivée par défaut (activation explicite conservée).

async function withServer(fn, options = {}) {
  const home = await mkdtemp(join(tmpdir(), "mother-memory-"));
  try {
    const server = await startWebServer({ port: 0, controlHome: home, embedding: null, ...options });
    try { return await fn(`http://127.0.0.1:${server.port}`, home, server); } finally { await server.close(); }
  } finally {
    await rm(home, { recursive: true, force: true });
  }
}

test("P1 : par défaut aucune entrée LAN Obsidian n'est ouverte", async () => {
  await withServer(async (base, home, server) => {
    assert.equal(server.obsidianPort, undefined);
    // Le port privé répond toujours en loopback.
    const health = await (await fetch(`${base}/healthz`)).json();
    assert.equal(health.ok, true);
    assert.equal(health.localOnly, true);
    // MES-02 LOT 5 : clé build présente si dist/build-info.json existe.
    if (health.build) assert.match(health.build.sha, /^[0-9a-f]{40}$/);
  });
});

test("P1 : l'activation explicite de compatibilité (obsidianPort) reste possible", async () => {
  const transport = memoryHttp();
  const home = await mkdtemp(join(tmpdir(), "mother-memory-lan-"));
  let server;
  try {
    server = await startWebServer({ port: 0, controlHome: home, obsidianPort: 18765, embedding: null });
    assert.equal(server.obsidianPort, 18765);
    // Sans Bearer, l'entrée LAN refuse (401), y compris en SSE.
    const res = await transport.request("http://127.0.0.1:18765/ia/api/chat", { method: "POST", headers: { accept: "text/event-stream" } });
    assert.equal(res.status, 401);
  } finally {
    if (server) await server.close();
    transport.restore();
    await rm(home, { recursive: true, force: true });
  }
});

test("V08 : cycle complet note — création, lecture, sauvegarde versionnée, conflit, corbeille, restauration", async () => {
  await withServer(async (base) => {
    // Création
    let res = await fetch(`${base}/api/docs/file`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ path: "Projets/test.md", content: "# Test\n\nBonjour [[Monde]] #projet\n" }) });
    assert.equal(res.status, 201);
    const created = await res.json();
    assert.equal(created.ok, true);
    assert.match(created.sha256, /^[0-9a-f]{64}$/);

    // Lecture + métadonnées (frontmatter, tags, liens)
    const doc = await (await fetch(`${base}/api/docs/file?path=${encodeURIComponent("Projets/test.md")}`)).json();
    assert.equal(doc.path, "Projets/test.md");
    assert.deepEqual(doc.links, ["Monde"]);
    assert.ok(doc.tags.includes("projet"));

    // Sauvegarde avec bon hash de base → OK
    res = await fetch(`${base}/api/docs/file`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ path: "Projets/test.md", content: "# Test v2\n", baseSha256: created.sha256 }) });
    assert.equal(res.status, 200);
    const saved = await res.json();
    assert.equal(saved.conflict, false);

    // Sauvegarde avec mauvais hash de base → conflit 409, aucun écrasement
    res = await fetch(`${base}/api/docs/file`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ path: "Projets/test.md", content: "# Ecrasement\n", baseSha256: "0".repeat(64) }) });
    assert.equal(res.status, 409);
    const conflict = await res.json();
    assert.equal(conflict.conflict, true);
    const after = await (await fetch(`${base}/api/docs/file?path=${encodeURIComponent("Projets/test.md")}`)).json();
    assert.match(after.content, /Test v2/);

    // Renommage + dossier
    res = await fetch(`${base}/api/docs/rename`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ from: "Projets/test.md", to: "Projets/renomme.md" }) });
    assert.equal(res.status, 200);
    res = await fetch(`${base}/api/docs/mkdir`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ path: "Archives/2026" }) });
    assert.equal(res.status, 201);
    const tree = await (await fetch(`${base}/api/docs/tree?path=Projets`)).json();
    assert.deepEqual(tree.entries.map((e) => e.name), ["renomme.md"]);

    // Corbeille puis restauration
    res = await fetch(`${base}/api/docs/delete`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ path: "Projets/renomme.md" }) });
    assert.equal(res.status, 200);
    const trash = await (await fetch(`${base}/api/docs/trash`)).json();
    assert.equal(trash.entries.length, 1);
    res = await fetch(`${base}/api/docs/restore`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ path: trash.entries[0].path }) });
    assert.equal(res.status, 200);
    assert.equal((await res.json()).path, "renomme.md");
  });
});

test("V08 : journal quotidien, récents et recherche textuelle locale", async () => {
  await withServer(async (base) => {
    const journal = await (await fetch(`${base}/api/docs/journal?date=2026-11-30`)).json();
    assert.equal(journal.path, "Journal/2026-11-30.md");
    assert.match(journal.content, /Journal — 2026-11-30/);

    await fetch(`${base}/api/docs/file`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ path: "Notes/zephyr.md", content: "Le zephyr souffle sur la lande.\n" }) });
    const results = await (await fetch(`${base}/api/docs/search`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ query: "zephyr lande" }) })).json();
    assert.ok(results.matches.some((m) => m.path === "Notes/zephyr.md"));

    const recent = await (await fetch(`${base}/api/docs/recent`)).json();
    assert.ok(recent.recent.includes("Notes/zephyr.md"));
  });
});

test("V08 : sécurité documentaire — traversées, répertoires réservés et liens symboliques refusés", async () => {
  await withServer(async (base, home) => {
    const docsRoot = join(home, "docs");
    await mkdir(docsRoot, { recursive: true });
    // Lien symbolique vers l'extérieur du coffre.
    await writeFile(join(home, "secret.txt"), "secret");
    await symlink(join(home, "secret.txt"), join(docsRoot, "secret-link.md"));

    let res = await fetch(`${base}/api/docs/file?path=${encodeURIComponent("../control.sqlite")}`);
    assert.equal(res.status, 403);
    res = await fetch(`${base}/api/docs/file?path=${encodeURIComponent(".trash/x.md")}`);
    assert.equal(res.status, 403);
    res = await fetch(`${base}/api/docs/file?path=${encodeURIComponent(".meta/recent.json")}`);
    assert.equal(res.status, 403);
    res = await fetch(`${base}/api/docs/file?path=${encodeURIComponent("secret-link.md")}`);
    assert.equal(res.status, 403);
    res = await fetch(`${base}/api/docs/file`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ path: "../echappe.md", content: "x" }) });
    assert.equal(res.status, 403);
    res = await fetch(`${base}/api/docs/file`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ path: "note.txt", content: "x" }) });
    assert.equal(res.status, 400); // seuls les .md sont acceptés
    // Le fichier hors coffre n'a pas été créé.
    await assert.rejects(() => readFile(join(home, "echappe.md")));
  });
});

test("V08 : brouillon IA dans Inbox/ du coffre documentaire (confirmation humaine requise ensuite)", async () => {
  await withServer(async (base) => {
    const res = await fetch(`${base}/api/docs/draft`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ title: "Idée", content: "contenu proposé", sources: ["Notes/zephyr.md", "../evil.md"] }) });
    assert.equal(res.status, 201);
    const doc = await (await fetch(`${base}/api/docs/file?path=${encodeURIComponent((await res.json()).path)}`)).json();
    assert.match(doc.path, /^Inbox\//);
    assert.equal(doc.frontmatter.status, "brouillon");
    assert.match(doc.content, /\[\[Notes\/zephyr\]\]/);
    assert.doesNotMatch(doc.content, /evil/);
  });
});
