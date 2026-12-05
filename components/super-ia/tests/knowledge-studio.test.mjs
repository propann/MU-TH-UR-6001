import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, readFile, writeFile, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { startWebServer } from "../dist/web/server.js";
import { parseMarkdown, inlineTokens, tableOfContents, highlightCode } from "../dist/web/markdown.js";
import { wrapSelection, linePrefix, insertBlock, searchReplace, countOccurrences, wikilink, renderTemplate } from "../dist/web/writer-ops.js";
import { ReadingState } from "../dist/web/reading-state.js";
import { parseCanvasJson, parseExcalidrawMd, detectCanvasFormat, lzDecompressFromBase64 } from "../dist/web/canvas-formats.js";
import LZString from "../dist/vendor/lz-string.js";

// Knowledge Studio — LOT 2 Reader : parseur Markdown sûr (aucun HTML brut),
// état de lecture stocké hors coffre (favoris, historique, annotations).

const MD = `---
tags: [test]
---
# Titre principal

## Sous-titre

Paragraphe avec **gras**, \`code\`, [[Note cible]] et [lien](https://exemple.fr).

- item un
- item deux

\`\`\`js
const x = 1; // commentaire
\`\`\`

| Col A | Col B |
|-------|-------|
| 1     | 2     |

> citation

---
`;

test("parseur Markdown : titres/ancres, listes, code, tableau, citation, hr", () => {
  const blocks = parseMarkdown(MD);
  const headings = blocks.filter((b) => b.type === "heading");
  assert.equal(headings.length, 2);
  assert.equal(headings[0].anchor, "titre-principal");
  assert.equal(headings[1].anchor, "sous-titre");
  assert.ok(blocks.some((b) => b.type === "list" && b.items.length === 2 && !b.ordered));
  const code = blocks.find((b) => b.type === "code");
  assert.equal(code.lang, "js");
  assert.match(code.code, /const x = 1/);
  const table = blocks.find((b) => b.type === "table");
  assert.deepEqual(table.head, ["Col A", "Col B"]);
  assert.deepEqual(table.rows[0], ["1", "2"]);
  assert.ok(blocks.some((b) => b.type === "quote" && /citation/.test(b.text)));
  assert.ok(blocks.some((b) => b.type === "hr"));
});

test("inline : wikilinks, gras, code, liens — jamais de HTML brut", () => {
  const toks = inlineTokens("voir [[A|B]] et **gras** et \`<b>\`");
  assert.ok(toks.some((t) => t.kind === "wikilink" && t.target === "A" && t.text === "A|B"));
  assert.ok(toks.some((t) => t.kind === "bold" && t.text === "gras"));
  const code = toks.find((t) => t.kind === "code");
  assert.equal(code.text, "<b>"); // rendu comme texte, jamais interprété
  const toc = tableOfContents(MD);
  assert.deepEqual(toc.map((t) => t.text), ["Titre principal", "Sous-titre"]);
  const hl = highlightCode('const a = "x"; // c', "js");
  assert.ok(hl.some((t) => t.isKeyword && t.text === "const"));
  assert.ok(hl.some((t) => t.text === '"x"' && !t.isKeyword));
});

test("ReadingState : favoris, historique, annotations persistés hors coffre", async () => {
  const home = await mkdtemp(join(tmpdir(), "reading-"));
  try {
    const s = await ReadingState.open(home);
    assert.deepEqual(s.listFavorites("v1"), []);
    assert.equal((await s.toggleFavorite("v1", "A.md")).favorite, true);
    assert.equal((await s.toggleFavorite("v1", "A.md")).favorite, false);
    await s.toggleFavorite("v1", "A.md");
    await s.touchHistory("v1", "A.md");
    await s.touchHistory("v1", "B.md");
    await s.touchHistory("v1", "A.md"); // remonte en tête, sans doublon
    assert.deepEqual(s.listHistory("v1"), ["A.md", "B.md"]);
    const ann = await s.addAnnotation("v1", "A.md", "extrait", "ma note");
    assert.equal(s.listAnnotations("v1", "A.md").length, 1);
    assert.equal(s.listAnnotations("v1", "B.md").length, 0);
    assert.equal(await s.deleteAnnotation(ann.id), true);
    assert.equal(await s.deleteAnnotation("inconnu"), false);
    // Persistance + rechargement
    const s2 = await ReadingState.open(home);
    assert.deepEqual(s2.listFavorites("v1"), ["A.md"]);
    // Le fichier d'état vit dans le home de contrôle, jamais dans un coffre
    const raw = await readFile(join(home, "reading", "state.json"), "utf8");
    assert.match(raw, /favorites/);
    await assert.rejects(() => s.addAnnotation("v1", "A.md", "", ""), /vide/);
  } finally {
    await rm(home, { recursive: true, force: true });
  }
});

test("writer-ops : wrap, préfixe de ligne, insertion de bloc, recherche/remplacement, wikilink, modèles", () => {
  const st = { value: "bonjour le monde", selectionStart: 0, selectionEnd: 7 };
  const bold = wrapSelection(st, "**");
  assert.equal(bold.value, "**bonjour** le monde");
  assert.equal(st.value, "bonjour le monde"); // état d'origine non muté
  const h2 = linePrefix({ value: "ligne\ndeux", selectionStart: 6, selectionEnd: 6 }, "## ");
  assert.equal(h2.value, "ligne\n## deux");
  const code = insertBlock({ value: "abc", selectionStart: 3, selectionEnd: 3 }, "```\nx\n```");
  assert.equal(code.value, "abc\n\n```\nx\n```");
  const sr = searchReplace({ value: "aaa bbb aaa", selectionStart: 0, selectionEnd: 0 }, "aaa", "ccc", true);
  assert.equal(sr.count, 2);
  assert.equal(sr.result.value, "ccc bbb ccc");
  assert.equal(countOccurrences("aaa bbb aaa", "aaa"), 2);
  assert.equal(countOccurrences("abc", ""), 0);
  const wl = wikilink({ value: "voir Note ici", selectionStart: 5, selectionEnd: 9 });
  assert.equal(wl.value, "voir [[Note]] ici");
  const tpl = renderTemplate("Journal du jour");
  assert.match(tpl, /# Journal — \d{4}-\d{2}-\d{2}/);
  // Aller-retour : le texte inséré reste du Markdown valide pour le parseur
  const parsed = parseMarkdown("# T\n\n" + bold.value);
  assert.ok(parsed.some((b) => b.type === "heading" && b.text === "T"));
  assert.ok(parsed.some((b) => b.type === "paragraph" && /bonjour/.test(b.text)));
});

test("graph : nœuds, arêtes résolues, liens cassés, orphelins (depuis l'index local)", async () => {
  const home = await mkdtemp(join(tmpdir(), "ks-graph-"));
  const vault = await mkdtemp(join(tmpdir(), "ks-gvault-"));
  await writeFile(join(vault, "A.md"), "# A\n\n[[B]] et [[Casse]]\n");
  await writeFile(join(vault, "B.md"), "# B\n\n[[A]]\n");
  await writeFile(join(vault, "Orpheline.md"), "# seule\n");
  const server = await startWebServer({ port: 0, controlHome: home, embedding: null });
  try {
    const base = `http://127.0.0.1:${server.port}`;
    const post = (p, b) => fetch(base + p, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b ?? {}) });
    const vid = (await (await post("/api/vaults/mount", { path: vault })).json()).vault.id;
    await post(`/api/vaults/${vid}/scan`, {});
    const g = await (await fetch(`${base}/api/vaults/${vid}/graph`)).json();
    assert.equal(g.nodes.length, 3);
    assert.ok(g.edges.some((e) => e.from === "A.md" && e.to === "B.md"));
    assert.ok(g.edges.some((e) => e.from === "B.md" && e.to === "A.md"));
    assert.ok(g.broken.some((b) => b.from === "A.md" && b.target === "Casse"));
    assert.deepEqual(g.orphans, ["Orpheline.md"]);
    const a = g.nodes.find((n) => n.path === "A.md");
    assert.equal(a.backlinks, 1);
    assert.equal(a.links, 2);
  } finally {
    await server.close();
    await rm(home, { recursive: true, force: true });
    await rm(vault, { recursive: true, force: true });
  }
});

test("canvas : import read-only JSON Canvas et .excalidraw.md, propriétés préservées", () => {
  const canvasJson = JSON.stringify({
    nodes: [
      { id: 1, type: "text", x: 10, y: 20, text: "Schéma", couleur: "rouge" },
      { id: 2, type: "rectangle", x: 50, y: 60, width: 100, height: 40 },
      { id: 3, type: "draw", x: 0, y: 0, points: [[0, 0], [10, 10]] },
    ],
    edges: [{ id: 9, fromNode: 2, toNode: 1 }],
    appState: { viewBackgroundColor: "#ffffff" },
  });
  const doc = parseCanvasJson(canvasJson);
  assert.equal(doc.elements.length, 4); // 3 nœuds + 1 arête
  assert.equal(doc.elements[0].type, "text");
  assert.equal(doc.elements[0].raw.couleur, "rouge"); // propriété non reconnue préservée
  assert.ok(doc.elements.some((e) => e.type === "arrow"));
  assert.equal(doc.appState?.viewBackgroundColor, "#ffffff");

  const exca = "# Dessin\n\n```json\n" + JSON.stringify({
    elements: [
      { id: "a", type: "rectangle", x: 0, y: 0, width: 50, height: 50 },
      { id: "b", type: "arrow", x: 0, y: 0, points: [[0, 0], [80, 0]] },
      { id: "c", type: "text", x: 5, y: 5, text: "PC1" },
      { id: "d", type: "rectangle", isDeleted: true, x: 0, y: 0, width: 1, height: 1 },
    ],
  }) + "\n```\n";
  const edoc = parseExcalidrawMd(exca);
  assert.equal(edoc.elements.length, 3); // élément supprimé ignoré
  assert.ok(edoc.elements.some((e) => e.type === "arrow" && e.x2 === 80));
  assert.throws(() => parseExcalidrawMd("pas de bloc json"), /introuvable/);
  assert.equal(detectCanvasFormat("a.canvas"), "canvas");
  assert.equal(detectCanvasFormat("b.excalidraw.md"), "excalidraw");
  assert.equal(detectCanvasFormat("c.md"), null);
  // Round-trip LZ-string (blocs compressed-json réels d'Excalidraw)
  const scene = JSON.stringify({ type: "excalidraw", elements: [{ id: "x", type: "rectangle", x: 1, y: 2, width: 3, height: 4 }] });
  const compressed = LZString.compressToBase64(scene);
  const docLz = parseExcalidrawMd("# D\n\n```compressed-json\n" + compressed + "\n```\n");
  assert.equal(docLz.elements.length, 1);
  assert.equal(docLz.elements[0].type, "rect");
  assert.equal(lzDecompressFromBase64(compressed), scene);
});

test("library : ressources non-md depuis l'index, kinds, excalidraw.md = dessin", async () => {
  const home = await mkdtemp(join(tmpdir(), "ks-lib-"));
  const vault = await mkdtemp(join(tmpdir(), "ks-lvault-"));
  await mkdir(join(vault, "Attachments"), { recursive: true });
  await writeFile(join(vault, "Note.md"), "# N\n![i](Attachments/a.png)\n");
  await writeFile(join(vault, "Attachments", "a.png"), "x");
  await writeFile(join(vault, "doc.pdf"), "%PDF");
  await writeFile(join(vault, "Dessin.excalidraw.md"), "# d\n```json\n{\"elements\":[]}\n```\n");
  const server = await startWebServer({ port: 0, controlHome: home, embedding: null });
  try {
    const base = `http://127.0.0.1:${server.port}`;
    const post = (p, b) => fetch(base + p, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b ?? {}) });
    const vid = (await (await post("/api/vaults/mount", { path: vault })).json()).vault.id;
    await post(`/api/vaults/${vid}/scan`, {});
    const r = await (await fetch(`${base}/api/vaults/${vid}/library`)).json();
    const byPath = Object.fromEntries(r.resources.map((x) => [x.path, x]));
    assert.equal(byPath["Attachments/a.png"].kind, "image");
    assert.equal(byPath["doc.pdf"].kind, "pdf");
    assert.equal(byPath["Dessin.excalidraw.md"].kind, "dessin");
    assert.ok(!("Note.md" in byPath), "les .md purs ne sont pas des ressources Library");
  } finally {
    await server.close();
    await rm(home, { recursive: true, force: true });
    await rm(vault, { recursive: true, force: true });
  }
});

test("API reading : routes loopback, annotations jamais dans le coffre monté", async () => {
  const home = await mkdtemp(join(tmpdir(), "ks-home-"));
  const vault = await mkdtemp(join(tmpdir(), "ks-vault-"));
  await mkdir(join(vault, "Docs"), { recursive: true });
  await writeFile(join(vault, "Docs", "Note.md"), "# Note\n\nTexte avec [[Autre]].\n");
  const server = await startWebServer({ port: 0, controlHome: home, embedding: null });
  try {
    const base = `http://127.0.0.1:${server.port}`;
    const post = (p, b) => fetch(base + p, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b ?? {}) });
    const vid = (await (await post("/api/vaults/mount", { path: vault, name: "KS" })).json()).vault.id;

    // Favori + historique via API
    assert.equal((await (await post("/api/reading/favorites", { vault: vid, path: "Docs/Note.md" })).json()).favorite, true);
    const fav = await (await fetch(`${base}/api/reading/favorites?vault=${vid}`)).json();
    assert.deepEqual(fav.favorites, ["Docs/Note.md"]);
    await post("/api/reading/history", { vault: vid, path: "Docs/Note.md" });
    const hist = await (await fetch(`${base}/api/reading/history?vault=${vid}`)).json();
    assert.deepEqual(hist.history, ["Docs/Note.md"]);

    // Annotation via API
    const created = await (await post("/api/reading/annotations", { vault: vid, path: "Docs/Note.md", quote: "Texte avec", note: "à relire" })).json();
    assert.ok(created.annotation.id);
    const list = await (await fetch(`${base}/api/reading/annotations?vault=${vid}&path=${encodeURIComponent("Docs/Note.md")}`)).json();
    assert.equal(list.annotations.length, 1);
    // Le coffre monté n'a strictement rien reçu
    const entries = await (await fetch(`${base}/api/docs/tree?vault=${vid}&path=`)).json();
    assert.ok(!entries.entries.some((e) => e.name === "reading" || e.name.startsWith(".reading")));
    assert.equal((await post("/api/reading/annotations/delete", { id: created.annotation.id })).status, 200);
    // Écriture toujours refusée dans le coffre monté
    assert.equal((await post("/api/docs/file", { vault: vid, path: "x.md", content: "x" })).status, 403);
  } finally {
    await server.close();
    await rm(home, { recursive: true, force: true });
    await rm(vault, { recursive: true, force: true });
  }
});

test("V19 parseur : callouts Obsidian, cases à cocher, italique", () => {
  const blocks = parseMarkdown("> [!warning] Attention\n> détails\n\n- [ ] ouverte\n- [x] faite\n- simple\n");
  const callout = blocks.find((b) => b.type === "callout");
  assert.ok(callout, "bloc callout présent");
  assert.equal(callout.kind, "warning");
  assert.equal(callout.title, "Attention");
  assert.match(callout.text, /détails/);
  const list = blocks.find((b) => b.type === "list");
  assert.deepEqual(list.tasks, [{ done: false }, { done: true }, null]);
  assert.deepEqual(list.items, ["ouverte", "faite", "simple"]);
  const toks = inlineTokens("*it* **g**");
  assert.deepEqual(toks.map((t) => t.kind), ["italic", "text", "bold"]);
});
