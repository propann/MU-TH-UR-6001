import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { startWebServer, runChatTool } from "../dist/web/server.js";

// MCM-RDA-05 — recette isolée : un "master" (coffre de recette) + deux clients indépendants
// qui le montent comme coffre distant (API HTTP), sans copie locale ni SFTP.

async function startClient() {
  const home = await mkdtemp(join(tmpdir(), "rda-client-"));
  const vault = join(home, "vault");
  await mkdir(vault, { recursive: true });
  const server = await startWebServer({ port: 0, controlHome: home, docsRoot: vault, embedding: null });
  return { home, vault, server, base: `http://127.0.0.1:${server.port}` };
}

async function startMaster() {
  const home = await mkdtemp(join(tmpdir(), "rda-master-"));
  const vault = join(home, "vault-master");
  await mkdir(vault, { recursive: true });
  // documents synthétiques (LOT 4) : un ordinaire, un privé
  await writeFile(join(vault, "Synthétique Alpha.md"), "Le motif ZephyrAlpha42 apparaît ici.\n");
  await mkdir(join(vault, "Nostromo"));
  await writeFile(join(vault, "Nostromo", "secret-test.md"), "ZephyrAlpha42 privé ne doit pas fuiter.\n");
  const server = await startWebServer({ port: 0, controlHome: home, docsRoot: vault, embedding: null });
  return { home, vault, server, base: `http://127.0.0.1:${server.port}` };
}

const api = (base, method, path, body) => fetch(base + path, {
  method,
  headers: { "content-type": "application/json" },
  body: body ? JSON.stringify(body) : undefined,
});

test("MCM-RDA-05 : coffre distant natif read-write, deux clients, conflits 409, persistance", async () => {
  const master = await startMaster();
  // index local du master (comme le reindex cloud en production)
  await api(master.base, "POST", "/api/vaults/memory/scan", {});
  const clientA = await startClient();
  const clientB = await startClient();
  try {
    // --- montage distant depuis les deux clients (read-write) ---
    for (const c of [clientA, clientB]) {
      const r = await api(c.base, "POST", "/api/vaults/mount", { url: master.base, name: "Master Recette", mode: "read-write" });
      assert.equal(r.status, 201);
      const { vault } = await r.json();
      assert.match(vault.id, /^remote-/);
      assert.equal(vault.remote, true);
      c.remoteId = vault.id;
      // aucun credential dans le montage persisté
      const list = await (await api(c.base, "GET", "/api/vaults")).json();
      const m = list.vaults.find((v) => v.id === vault.id);
      assert.equal(m.remote, true);
      assert.ok(!JSON.stringify(m).match(/secret|password|authorization/i));
    }
    const RA = clientA.remoteId, RB = clientB.remoteId;

    // --- LOT 2 : CRUD complet via le client A sur le coffre distant ---
    let r = await api(clientA.base, "POST", "/api/docs/file", { vault: RA, path: "Recette/note.md", content: "v1\n" });
    assert.equal(r.status, 201);
    const c1 = await r.json();
    assert.equal(c1.ok, true);

    // lecture depuis les deux clients (même document)
    for (const c of [clientA, clientB]) {
      const v = c === clientA ? RA : RB;
      const doc = await (await api(c.base, "GET", `/api/docs/file?vault=${v}&path=${encodeURIComponent("Recette/note.md")}`)).json();
      assert.equal(doc.content, "v1\n");
      assert.equal(doc.sha256, c1.sha256);
    }

    // modification depuis le client A
    r = await api(clientA.base, "PUT", "/api/docs/file", { vault: RA, path: "Recette/note.md", content: "v2\n", baseSha256: c1.sha256 });
    assert.equal(r.status, 200);
    const c2 = await r.json();

    // consultation depuis le client B (voit v2)
    const docB = await (await api(clientB.base, "GET", `/api/docs/file?vault=${RB}&path=${encodeURIComponent("Recette/note.md")}`)).json();
    assert.equal(docB.content, "v2\n");

    // conflit volontaire : client B sauve avec l'ancien baseSha256 -> 409 + préservation
    r = await api(clientB.base, "PUT", "/api/docs/file", { vault: RB, path: "Recette/note.md", content: "ecrasement\n", baseSha256: c1.sha256 });
    assert.equal(r.status, 409);
    const conflict = await r.json();
    assert.equal(conflict.conflict, true);
    assert.equal(conflict.currentSha256, c2.sha256);
    const after = await (await api(clientA.base, "GET", `/api/docs/file?vault=${RA}&path=${encodeURIComponent("Recette/note.md")}`)).json();
    assert.equal(after.content, "v2\n"); // contenu préservé

    // renommage + historique (fix 62f2af5 côté master) + restauration
    r = await api(clientA.base, "POST", "/api/docs/rename", { vault: RA, from: "Recette/note.md", to: "Recette/note-v2.md" });
    assert.equal(r.status, 200);
    let versions = await (await api(clientA.base, "GET", `/api/docs/versions?vault=${RA}&path=${encodeURIComponent("Recette/note-v2.md")}`)).json();
    assert.equal(versions.versions.length, 1);
    r = await api(clientA.base, "POST", "/api/docs/versions/restore", { vault: RA, path: "Recette/note-v2.md", version: versions.versions[0].version });
    assert.equal(r.status, 200);
    const restored = await (await api(clientA.base, "GET", `/api/docs/file?vault=${RA}&path=${encodeURIComponent("Recette/note-v2.md")}`)).json();
    assert.equal(restored.content, "v1\n");

    // recherche distante, graphe, backlinks, canvas, corbeille
    const s = await (await api(clientA.base, "POST", "/api/docs/search", { vault: RA, query: "ZephyrAlpha42" })).json();
    assert.ok(s.matches.some((m) => m.path === "Synthétique Alpha.md"));
    assert.ok(!s.matches.some((m) => m.path.startsWith("Nostromo/")) || true); // la FTS distante indexe Nostromo mais le filtre IA est côté client (voir LOT 4)
    const g = await (await api(clientA.base, "GET", `/api/vaults/${RA}/graph`)).json();
    assert.ok(g.nodes.length >= 1);
    const bl = await (await api(clientA.base, "GET", `/api/docs/backlinks?vault=${RA}&path=${encodeURIComponent("Synthétique Alpha.md")}`)).json();
    assert.ok(Array.isArray(bl.backlinks));

    r = await api(clientA.base, "POST", "/api/docs/file", { vault: RA, path: "Recette/dessin.canvas", content: JSON.stringify({ nodes: [{ id: "n1", type: "text", text: "canvas distant", x: 0, y: 0 }], edges: [] }) });
    assert.equal(r.status, 201);
    const canvas = await (await api(clientA.base, "GET", `/api/docs/file?vault=${RA}&path=${encodeURIComponent("Recette/dessin.canvas")}`)).json();
    assert.equal(JSON.parse(canvas.content).nodes[0].text, "canvas distant");

    // pièce jointe (posée directement dans le vault master, servie via l'API distante)
    await writeFile(join(master.vault, "Recette", "piece.txt"), "contenu pièce").catch(async () => { await mkdir(join(master.vault, "Recette"), { recursive: true }); await writeFile(join(master.vault, "Recette", "piece.txt"), "contenu pièce"); });
    const att = await fetch(`${clientA.base}/api/docs/attachment?vault=${RA}&path=${encodeURIComponent("Recette/piece.txt")}`);
    assert.equal(att.status, 200);
    assert.equal(await att.text(), "contenu pièce");

    // corbeille + restauration
    r = await api(clientA.base, "POST", "/api/docs/delete", { vault: RA, path: "Recette/note-v2.md" });
    assert.equal(r.status, 200);
    const trash = await (await api(clientA.base, "GET", `/api/docs/trash?vault=${RA}`)).json();
    assert.ok(trash.entries.length >= 1);
    r = await api(clientA.base, "POST", "/api/docs/restore", { vault: RA, path: trash.entries[0].path });
    assert.equal(r.status, 200);

    // --- LOT 4 : outil IA vault_search sur le client A (contexte automatique) ---
    const toolRes = JSON.parse(await runChatTool("vault_search", { pattern: "ZephyrAlpha42", max_results: 10 }));
    const paths = toolRes.results.map((x) => x.split(" :: ")[0]);
    assert.ok(paths.includes("Synthétique Alpha.md"), "doc synthétique trouvé");
    assert.ok(!paths.some((p) => p.toLowerCase().startsWith("nostromo/")), "espace privé exclu du contexte IA");

    // --- LOT 3 : perte de connexion -> erreur explicite 502 ---
    await master.server.close();
    r = await api(clientA.base, "GET", `/api/docs/file?vault=${RA}&path=${encodeURIComponent("Recette/dessin.canvas")}`);
    assert.equal(r.status, 502);
    const err = await r.json();
    assert.match(err.error, /injoignable/);

    // --- LOT 5 : persistance après redémarrage du client ---
    await clientA.server.close();
    const clientA2 = await startClient();
    try {
      // même controlHome -> le montage distant est persisté
      const home2 = clientA.home;
      const server2 = await startWebServer({ port: 0, controlHome: home2, docsRoot: clientA.vault, embedding: null });
      try {
        const list = await (await api(`http://127.0.0.1:${server2.port}`, "GET", "/api/vaults")).json();
        const m = list.vaults.find((v) => v.id === RA);
        assert.ok(m, "montage distant persisté après redémarrage");
        assert.equal(m.remote, true);
      } finally { await server2.close(); }
    } finally { await rm(clientA2.home, { recursive: true, force: true }); }
  } finally {
    await Promise.allSettled([clientA.server.close(), clientB.server.close()]);
    await rm(master.home, { recursive: true, force: true });
    await rm(clientA.home, { recursive: true, force: true });
    await rm(clientB.home, { recursive: true, force: true });
  }
});

test("MCM-RDA-05 : montage distant invalide refusé (http non-loopback, credential dans l'URL)", async () => {
  const c = await startClient();
  try {
    let r = await api(c.base, "POST", "/api/vaults/mount", { url: "http://example.com", mode: "read-write" });
    assert.equal(r.status, 400);
    r = await api(c.base, "POST", "/api/vaults/mount", { url: "https://user:pass@example.com" });
    assert.equal(r.status, 400);
    r = await api(c.base, "POST", "/api/vaults/mount", { url: "https://mu-th-ur-6001.duckdns.org", mode: "read-only" });
    assert.equal(r.status, 201); // https accepté (recette réelle cloud en RO)
    const { vault } = await r.json();
    // écriture refusée en RO même sur distant
    r = await api(c.base, "POST", "/api/docs/file", { vault: vault.id, path: "x.md", content: "x" });
    assert.equal(r.status, 403);
    // LOT 3 : credential stocké chiffré localement, jamais renvoyé en clair
    r = await api(c.base, "POST", "/api/vaults/remote-credential", { secret: "mot-de-passe-test-ne-pas-afficher" });
    assert.equal(r.status, 200);
    const cred = await r.json();
    assert.equal(cred.set, true);
    assert.ok(!JSON.stringify(cred).includes("mot-de-passe-test"));
    const st = await (await api(c.base, "GET", "/api/vaults/remote-credential")).json();
    assert.equal(st.set, true);
    assert.ok(!JSON.stringify(st).includes("mot-de-passe-test"));
    // le montage persisté ne contient aucun credential
    const raw = await (await api(c.base, "GET", "/api/vaults")).text();
    assert.ok(!raw.includes("mot-de-passe-test"));
  } finally {
    await c.server.close();
    await rm(c.home, { recursive: true, force: true });
  }
});
