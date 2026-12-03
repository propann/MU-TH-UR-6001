/** KNOWLEDGE-STUDIO-01 — régression du moteur Markdown (frontmatter, mermaid, GFM existant). */
import test from "node:test";
import assert from "node:assert/strict";
import { parseMarkdown, frontmatter, tableOfContents, inlineTokens } from "../dist/web/markdown.js";

test("frontmatter YAML extrait et retiré du corps", () => {
  const src = "---\ntitle: Étude\nauthor: Azoth\ntags: quant, recherche\n---\n# Titre\nTexte\n";
  const meta = frontmatter(src);
  assert.equal(meta.title, "Étude");
  assert.equal(meta.author, "Azoth");
  assert.equal(meta.tags, "quant, recherche");
  const blocks = parseMarkdown(src);
  assert.equal(blocks[0].type, "heading");
  assert.ok(!blocks.some((b) => b.type === "paragraph" && b.text.includes("title:")));
});

test("bloc mermaid -> diagram (pas un bloc code générique)", () => {
  const blocks = parseMarkdown("```mermaid\ngraph TD; A-->B;\n```\n");
  assert.equal(blocks[0].type, "diagram");
  assert.match(blocks[0].code, /graph TD/);
});

test("GFM : tableaux, cases à cocher, callouts, wikilinks, TOC", () => {
  const src = "# A\n## B\n\n| x | y |\n|---|---|\n| 1 | 2 |\n\n- [x] fait\n- [ ] à faire\n\n> [!warning] Attention\n> détails\n\nVoir [[Note liée]] et ![img](img.png)\n";
  const blocks = parseMarkdown(src);
  assert.ok(blocks.some((b) => b.type === "table"));
  const list = blocks.find((b) => b.type === "list");
  assert.deepEqual(list.tasks, [{ done: true }, { done: false }]);
  const co = blocks.find((b) => b.type === "callout");
  assert.equal(co.kind, "warning");
  const toks = inlineTokens("Voir [[Note liée]] et ![img](img.png)");
  assert.ok(toks.some((t) => t.kind === "wikilink" && t.target === "Note liée"));
  assert.ok(toks.some((t) => t.kind === "image" && t.target === "img.png"));
  const toc = tableOfContents(src);
  assert.deepEqual(toc.map((t) => t.text), ["A", "B"]);
});
