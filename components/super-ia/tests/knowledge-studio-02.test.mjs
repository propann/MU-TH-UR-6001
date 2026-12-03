/** KNOWLEDGE-STUDIO-02 — rendu Mermaid sécurisé + préservation des liens au renommage. */
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseMermaidGraph } from "../dist/web/markdown.js";
import { DocumentStore } from "../dist/web/document-store.js";

test("mermaid graph TD -> nœuds/arêtes structurés (pas de HTML)", () => {
  const g = parseMermaidGraph("graph TD\nA[Alpha]-->B[Bêta]\nB-->C\n");
  assert.ok(g);
  assert.equal(g.dir, "TD");
  assert.deepEqual(g.nodes.map((n) => n.id).sort(), ["A", "B", "C"]);
  assert.deepEqual(g.edges, [{ from: "A", to: "B" }, { from: "B", to: "C" }]);
  assert.equal(g.nodes.find((n) => n.id === "A").label, "Alpha");
  // syntaxe non supportée -> null (le Reader affichera la source, honnêtement)
  assert.equal(parseMermaidGraph("sequenceDiagram\nA->>B: salut\n"), null);
  assert.ok(parseMermaidGraph("graph TD\nA-->B\n%% commentaire\n"));
});

test("renommage : liens wikilinks et relatifs préservés dans le coffre", async () => {
  const root = await mkdtemp(join(tmpdir(), "ks02-"));
  const store = await DocumentStore.open(root);
  try {
    await store.create("Dossier/cible.md", "# cible\n");
    await store.create("note-a.md", "Voir [[cible]] et [lien](Dossier/cible.md)\n");
    await store.create("note-b.md", "Aucun lien ici.\n");
    const r = await store.rename("Dossier/cible.md", "Archive/cible-renamed.md");
    assert.equal(r.ok, true);
    assert.ok(r.linksRewritten >= 1, `linksRewritten=${r.linksRewritten}`);
    const a = await store.read("note-a.md");
    assert.match(a.content, /\[\[cible-renamed\]\]/);
    assert.match(a.content, /\]\(Archive\/cible-renamed\.md\)/);
    const b = await store.read("note-b.md");
    assert.doesNotMatch(b.content, /renamed/);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
