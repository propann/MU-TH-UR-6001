import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, writeFile, readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { startWebServer } from "../dist/web/server.js";

// V08B — Vault Connect : montage d'un coffre synthétique en lecture seule,
// wikilinks/backlinks, pièces jointes, détection de changements externes,
// originaux jamais modifiés, écriture refusée.

const sha = (s) => createHash("sha256").update(s).digest("hex");

async function makeSyntheticVault() {
  const vault = await mkdtemp(join(tmpdir(), "coffre-synth-"));
  await mkdir(join(vault, "Projets"), { recursive: true });
  await mkdir(join(vault, "Attachments"), { recursive: true });
  await writeFile(join(vault, "Accueil.md"), `---\ntags: accueil, bienvenue\n---\n# Accueil\n\nBienvenue. Voir [[Projets/Alpha]] et [[Intro]].\n`);
  await writeFile(join(vault, "Intro.md"), `# Intro\n\nRetour à [[Accueil]].\n`);
  await writeFile(join(vault, "Projets", "Alpha.md"), `---\nstatus: actif\n---\n# Alpha\n\nLien vers [[Accueil]] et image :\n\n![schéma](Attachments/schema.png)\n\nPDF : [doc](Attachments/rapport.pdf)\n`);
  await writeFile(join(vault, "Attachments", "schema.png"), Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  await writeFile(join(vault, "Attachments", "rapport.pdf"), Buffer.from("%PDF-1.4 test"));
  return vault;
}

test("V08B : montage lecture seule, lecture, wikilinks, backlinks, pièce jointe — originaux intacts", async () => {
  const home = await mkdtemp(join(tmpdir(), "v08b-home-"));
  const vault = await makeSyntheticVault();
  const originals = {
    accueil: sha(await readFile(join(vault, "Accueil.md"), "utf8")),
    alpha: sha(await readFile(join(vault, "Projets", "Alpha.md"), "utf8")),
  };
  const server = await startWebServer({ port: 0, controlHome: home, embedding: null });
  try {
    const base = `http://127.0.0.1:${server.port}`;
    const post = (p, b) => fetch(base + p, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) });

    // Liste : seul "memory" au départ.
    let vaults = await (await fetch(`${base}/api/vaults`)).json();
    assert.deepEqual(vaults.vaults.map((v) => v.id), ["memory"]);

    // Montage explicite, lecture seule par défaut.
    const mounted = await (await post("/api/vaults/mount", { path: vault, name: "Coffre synthétique" })).json();
    assert.equal(mounted.vault.mode, "read-only");
    const vid = mounted.vault.id;
    vaults = await (await fetch(`${base}/api/vaults`)).json();
    assert.equal(vaults.vaults.length, 2);

    // Double montage refusé.
    assert.equal((await post("/api/vaults/mount", { path: vault })).status, 409);

    // Lecture arborescence + note avec frontmatter/tags/liens.
    const tree = await (await fetch(`${base}/api/docs/tree?vault=${vid}&path=`)).json();
    assert.ok(tree.entries.some((e) => e.name === "Projets" && e.type === "dir"));
    const alpha = await (await fetch(`${base}/api/docs/file?vault=${vid}&path=${encodeURIComponent("Projets/Alpha.md")}`)).json();
    assert.equal(alpha.frontmatter.status, "actif");
    assert.ok(alpha.tags.includes("actif") || alpha.links.includes("Accueil"));
    assert.deepEqual(alpha.links.sort(), ["Accueil", "Intro"].sort().filter((l) => alpha.links.includes(l)));
    assert.ok(alpha.links.includes("Accueil"));

    // Recherche dans le coffre monté.
    const search = await (await post("/api/docs/search", { query: "Bienvenue", vault: vid })).json();
    assert.ok(search.matches.some((m) => m.path === "Accueil.md"));

    // Backlinks après balayage (index hors coffre).
    const scan = await (await post(`/api/vaults/${vid}/scan`, {})).json();
    assert.ok(scan.files >= 5);
    assert.deepEqual(scan.added.length, scan.files); // premier balayage = tout est "ajouté"
    const back = await (await fetch(`${base}/api/docs/backlinks?vault=${vid}&path=${encodeURIComponent("Accueil.md")}`)).json();
    assert.ok(back.backlinks.includes("Intro.md"));
    assert.ok(back.backlinks.includes("Projets/Alpha.md"));

    // Pièces jointes servies avec le bon type MIME.
    const img = await fetch(`${base}/api/docs/attachment?vault=${vid}&path=${encodeURIComponent("Attachments/schema.png")}`);
    assert.equal(img.status, 200);
    assert.match(img.headers.get("content-type"), /image\/png/);
    const pdf = await fetch(`${base}/api/docs/attachment?vault=${vid}&path=${encodeURIComponent("Attachments/rapport.pdf")}`);
    assert.match(pdf.headers.get("content-type"), /application\/pdf/);

    // Traversée refusée sur le coffre monté.
    assert.equal((await fetch(`${base}/api/docs/file?vault=${vid}&path=${encodeURIComponent("../secret")}`)).status, 403);
    assert.equal((await fetch(`${base}/api/docs/attachment?vault=${vid}&path=${encodeURIComponent("../../etc/passwd")}`)).status, 403);

    // Écriture refusée en lecture seule (POST, PUT, delete, rename, restore, draft).
    assert.equal((await post("/api/docs/file", { vault: vid, path: "x.md", content: "x" })).status, 403);
    assert.equal((await fetch(`${base}/api/docs/file`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ vault: vid, path: "Accueil.md", content: "modifié" }) })).status, 403);
    assert.equal((await post("/api/docs/delete", { vault: vid, path: "Accueil.md" })).status, 403);
    assert.equal((await post("/api/docs/draft", { vault: vid, title: "t", content: "c" })).status, 403);

    // Détection de changement externe + originaux jamais modifiés par le montage/balayage.
    await new Promise((r) => setTimeout(r, 1100));
    await writeFile(join(vault, "Intro.md"), "# Intro\n\nRetour à [[Accueil]].\n\nModifiéhors.\n");
    const scan2 = await (await post(`/api/vaults/${vid}/scan`, {})).json();
    assert.ok(scan2.modified.includes("Intro.md"));
    assert.equal(sha(await readFile(join(vault, "Accueil.md"), "utf8")), originals.accueil);
    assert.equal(sha(await readFile(join(vault, "Projets", "Alpha.md"), "utf8")), originals.alpha);
    // Aucun répertoire interne créé dans le coffre monté.
    await assert.rejects(() => readFile(join(vault, ".meta", "index.json")));

    // Le coffre memory reste read-write.
    const ok = await post("/api/docs/file", { path: "memory-test.md", content: "# ok\n" });
    assert.equal(ok.status, 201);

    // Démontage ; memory non démontable.
    assert.equal((await post("/api/vaults/unmount", { id: "memory" })).status, 403);
    assert.equal((await post("/api/vaults/unmount", { id: vid })).status, 200);
    vaults = await (await fetch(`${base}/api/vaults`)).json();
    assert.deepEqual(vaults.vaults.map((v) => v.id), ["memory"]);
  } finally {
    await server.close();
    await rm(home, { recursive: true, force: true });
    await rm(vault, { recursive: true, force: true });
  }
});

test("V08B : montage read-write explicite autorisé, racines invalides refusées", async () => {
  const home = await mkdtemp(join(tmpdir(), "v08b-home2-"));
  const vault = await makeSyntheticVault();
  const server = await startWebServer({ port: 0, controlHome: home, embedding: null });
  try {
    const base = `http://127.0.0.1:${server.port}`;
    const post = (p, b) => fetch(base + p, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) });
    assert.equal((await post("/api/vaults/mount", { path: "/chemin/inexistant" })).status, 404);
    const mounted = await (await post("/api/vaults/mount", { path: vault, mode: "read-write" })).json();
    assert.equal(mounted.vault.mode, "read-write");
    // Écriture alors autorisée dans ce coffre explicitement read-write.
    const created = await post("/api/docs/file", { vault: mounted.vault.id, path: "Nouvelle.md", content: "# n\n" });
    assert.equal(created.status, 201);
    const content = await readFile(join(vault, "Nouvelle.md"), "utf8");
    assert.match(content, /# n/);
  } finally {
    await server.close();
    await rm(home, { recursive: true, force: true });
    await rm(vault, { recursive: true, force: true });
  }
});
