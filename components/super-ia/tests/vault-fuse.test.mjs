import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, writeFile, rename } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { startWebServer } from "../dist/web/server.js";

// MOTHER LIVE MEMORY — coffres montés sur système de fichiers externe (rclone FUSE) :
// disponibilité réelle, coffre par défaut, index local conservé en cas d'indisponibilité.

async function makeVault() {
  const vault = await mkdtemp(join(tmpdir(), "coffre-fuse-"));
  await mkdir(join(vault, "Docs"), { recursive: true });
  await writeFile(join(vault, "Accueil.md"), "# Accueil\n\nVoir [[Docs/Note]].\n");
  await writeFile(join(vault, "Docs", "Note.md"), "# Note\n\nRetour [[Accueil]].\n");
  return vault;
}

test("FUSE : disponibilité réelle, coffre par défaut, scan 503 et index conservé si le montage disparaît", async () => {
  const home = await mkdtemp(join(tmpdir(), "fuse-home-"));
  const vault = await makeVault();
  const server = await startWebServer({ port: 0, controlHome: home, embedding: null });
  try {
    const base = `http://127.0.0.1:${server.port}`;
    const post = (p, b) => fetch(base + p, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b ?? {}) });

    const mounted = await (await post("/api/vaults/mount", { path: vault, name: "Coffre FUSE" })).json();
    const vid = mounted.vault.id;

    // Coffre par défaut.
    const def = await (await post("/api/vaults/default", { id: vid })).json();
    assert.equal(def.vault.id, vid);
    let list = await (await fetch(`${base}/api/vaults`)).json();
    assert.equal(list.defaultVault, vid);
    assert.equal(list.vaults.find((v) => v.id === vid).isDefault, true);
    assert.equal(list.vaults.find((v) => v.id === vid).available, true);

    // Premier balayage : index local (hors coffre).
    const scan1 = await (await post(`/api/vaults/${vid}/scan`)).json();
    assert.equal(scan1.files, 2);
    assert.ok(scan1.scannedAt);
    list = await (await fetch(`${base}/api/vaults`)).json();
    const v1 = list.vaults.find((v) => v.id === vid);
    assert.equal(v1.files, 2);
    assert.equal(v1.scannedAt, scan1.scannedAt);

    // Le montage externe disparaît (ex. rclone FUSE non monté / panne réseau).
    const aside = vault + "-indisponible";
    await rename(vault, aside);
    list = await (await fetch(`${base}/api/vaults`)).json();
    const v2 = list.vaults.find((v) => v.id === vid);
    assert.equal(v2.available, false, "montage indisponible doit être signalé");
    assert.equal(v2.files, 2, "le cache d'index local est conservé, pas vidé");
    assert.equal(v2.scannedAt, scan1.scannedAt, "dernière indexation conservée");

    // Le balayage refuse de tourner et ne touche pas à l'index.
    const scanResp = await post(`/api/vaults/${vid}/scan`);
    assert.equal(scanResp.status, 503);
    list = await (await fetch(`${base}/api/vaults`)).json();
    const v3 = list.vaults.find((v) => v.id === vid);
    assert.equal(v3.files, 2);
    assert.equal(v3.scannedAt, scan1.scannedAt);

    // Le montage revient : balayage de nouveau possible, détection de changement externe.
    await rename(aside, vault);
    await writeFile(join(vault, "Docs", "Note.md"), "# Note\n\nRetour [[Accueil]].\n\nModifié.\n");
    await new Promise((r) => setTimeout(r, 1100));
    const scan2 = await (await post(`/api/vaults/${vid}/scan`)).json();
    assert.ok(scan2.modified.includes("Docs/Note.md"));
    list = await (await fetch(`${base}/api/vaults`)).json();
    assert.equal(list.vaults.find((v) => v.id === vid).available, true);

    // Démontage : default retombe à null si c'était le défaut.
    await post("/api/vaults/unmount", { id: vid });
    list = await (await fetch(`${base}/api/vaults`)).json();
    assert.deepEqual(list.vaults.map((v) => v.id), ["memory"]);
  } finally {
    await server.close();
    await rm(home, { recursive: true, force: true });
    await rm(vault, { recursive: true, force: true }).catch(() => {});
    await rm(vault + "-indisponible", { recursive: true, force: true }).catch(() => {});
  }
});

test("FUSE : le coffre par défaut est persisté au redémarrage", async () => {
  const home = await mkdtemp(join(tmpdir(), "fuse-home2-"));
  const vault = await makeVault();
  let server = await startWebServer({ port: 0, controlHome: home, embedding: null });
  const base = `http://127.0.0.1:${server.port}`;
  const post = (p, b) => fetch(base + p, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b ?? {}) });
  const mounted = await (await post("/api/vaults/mount", { path: vault })).json();
  await post("/api/vaults/default", { id: mounted.vault.id });
  await server.close();

  server = await startWebServer({ port: 0, controlHome: home, embedding: null });
  try {
    const list = await (await fetch(`http://127.0.0.1:${server.port}/api/vaults`)).json();
    assert.equal(list.defaultVault, mounted.vault.id);
    assert.equal(list.vaults.find((v) => v.id === mounted.vault.id).isDefault, true);
  } finally {
    await server.close();
    await rm(home, { recursive: true, force: true });
    await rm(vault, { recursive: true, force: true });
  }
});

test("FUSE mort mais répertoire présent (démonté) : scan 503 et index JAMAIS vidé", async () => {
  // Régression ThinkPad 2026-12-01 : unmount FUSE laisse un répertoire vide ;
  // l'ancien code voyait un balayage "vide" et marquait tous les fichiers removed.
  const home = await mkdtemp(join(tmpdir(), "fuse-home-"));
  const vault = await makeVault();
  const server = await startWebServer({ port: 0, controlHome: home, embedding: null });
  try {
    const base = `http://127.0.0.1:${server.port}`;
    const post = (p, b) => fetch(base + p, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b ?? {}) });
    const mounted = await (await post("/api/vaults/mount", { path: vault })).json();
    const vid = mounted.vault.id;
    const scan1 = await (await post(`/api/vaults/${vid}/scan`)).json();
    assert.equal(scan1.files, 2);
    // Le contenu disparaît mais le répertoire reste (FUSE démonté).
    await rm(join(vault, "Accueil.md"));
    await rm(join(vault, "Docs", "Note.md"));
    await rm(join(vault, "Docs"), { recursive: true });
    const scanResp = await post(`/api/vaults/${vid}/scan`);
    assert.equal(scanResp.status, 503, "balayage vide suspect doit être refusé");
    const list = await (await fetch(`${base}/api/vaults`)).json();
    const v = list.vaults.find((x) => x.id === vid);
    assert.equal(v.files, 2, "index local conservé malgré le balayage vide");
    assert.equal(v.scannedAt, scan1.scannedAt);
  } finally {
    await server.close();
    await rm(home, { recursive: true, force: true });
    await rm(vault, { recursive: true, force: true });
  }
});
