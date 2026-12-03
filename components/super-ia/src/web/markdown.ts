/**
 * Knowledge Studio — parseur Markdown pur (sans dépendance, sans DOM).
 * Produit une liste de blocs sûrs à rendre côté client (aucun HTML brut :
 * tout le texte est rendu comme nœuds texte, jamais via innerHTML).
 * Utilisé par Mother Reader (aperçu) et testé unitairement.
 */

export type MdBlock =
  | { type: "heading"; level: number; text: string; anchor: string }
  | { type: "paragraph"; text: string }
  // V19 : items reste string[] (compat tests) ; tasks[i] non null = case à cocher (done = cochée)
  | { type: "list"; ordered: boolean; items: string[]; tasks?: ({ done: boolean } | null)[] }
  | { type: "code"; lang: string; code: string }
  | { type: "table"; head: string[]; rows: string[][] }
  | { type: "quote"; text: string }
  // V19 : callout compatible Obsidian (> [!note] …) — kind en minuscules, texte jamais en HTML brut
  | { type: "callout"; kind: string; title: string; text: string }
  // KNOWLEDGE-STUDIO-01 : bloc ```mermaid rendu tel quel (pas de rendu graphique simulé)
  | { type: "diagram"; code: string }
  | { type: "hr" };

/** Métadonnées YAML frontmatter (clé: valeur simples), sans dépendance. */
export function frontmatter(src: string): Record<string, string> {
  const m = src.replace(/\r\n/g, "\n").match(/^---\n([\s\S]*?)\n---\n?/);
  if (!m) return {};
  const out: Record<string, string> = {};
  for (const line of m[1].split("\n")) {
    const kv = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (kv) out[kv[1].toLowerCase()] = kv[2].trim().replace(/^["']|["']$/g, "");
  }
  return out;
}

export interface MdToken { kind: "text" | "bold" | "italic" | "code" | "link" | "wikilink" | "image"; text: string; target?: string; alt?: string }

/** Slug d'ancre pour les titres ( sommaire cliquable ). */
export function anchorOf(text: string, used: Set<string>): string {
  const base = text.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "section";
  let slug = base; let i = 2;
  while (used.has(slug)) { slug = `${base}-${i++}`; }
  used.add(slug);
  return slug;
}

/** Découpe le inline Markdown en tokens sûrs (texte = nœud texte React). */
export function inlineTokens(text: string): MdToken[] {
  const out: MdToken[] = [];
  const re = /(!\[\[([^\]]+)\]\])|(!\[([^\]]*)\]\(([^)]+)\))|(\[\[([^\]]+)\]\])|(\*\*([^*]+)\*\*)|(`([^`]+)`)|(\*([^*]+)\*)|(\[([^\]]+)\]\(([^)]+)\))/g;
  let last = 0; let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push({ kind: "text", text: text.slice(last, m.index) });
    if (m[2] !== undefined) out.push({ kind: "image", alt: m[2], target: m[2].split("|")[0].trim(), text: m[1] }); // embed Obsidian ![[...]]
    else if (m[4] !== undefined) out.push({ kind: "image", alt: m[4], target: m[5], text: m[3] });
    else if (m[7] !== undefined) out.push({ kind: "wikilink", target: m[7].split("|")[0].trim(), text: m[7] });
    else if (m[9] !== undefined) out.push({ kind: "bold", text: m[9] });
    else if (m[11] !== undefined) out.push({ kind: "code", text: m[11] });
    else if (m[13] !== undefined) out.push({ kind: "italic", text: m[13] }); // V19 : italique rendu <em>
    else if (m[15] !== undefined) out.push({ kind: "link", text: m[15], target: m[16] });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ kind: "text", text: text.slice(last) });
  return out;
}

/** Parse le document en blocs structurés. */
export function parseMarkdown(src: string): MdBlock[] {
  // KNOWLEDGE-STUDIO-01 : le frontmatter YAML n'est pas un paragraphe.
  const body = src.replace(/\r\n/g, "\n").replace(/^---\n[\s\S]*?\n---\n?/, "");
  const lines = body.split("\n");
  const blocks: MdBlock[] = [];
  const used = new Set<string>();
  let i = 0;
  let para: string[] = [];
  const flushPara = () => { if (para.length) { blocks.push({ type: "paragraph", text: para.join("\n") }); para = []; } };
  while (i < lines.length) {
    const line = lines[i];
    if (line.startsWith("```")) {
      flushPara();
      const lang = line.slice(3).trim();
      const code: string[] = [];
      i++;
      while (i < lines.length && !lines[i].startsWith("```")) { code.push(lines[i]); i++; }
      i++; // fence fermant
      if (lang.toLowerCase() === "mermaid") blocks.push({ type: "diagram", code: code.join("\n") });
      else blocks.push({ type: "code", lang, code: code.join("\n") });
      continue;
    }
    const h = line.match(/^(#{1,6})\s+(.*)$/);
    if (h) {
      flushPara();
      const text = h[2].trim();
      blocks.push({ type: "heading", level: h[1].length, text, anchor: anchorOf(text, used) });
      i++; continue;
    }
    if (/^\s*(\|.*\|)\s*$/.test(line) && i + 1 < lines.length && /^\s*\|[\s:|-]+\|\s*$/.test(lines[i + 1])) {
      flushPara();
      const splitRow = (r: string) => r.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
      const head = splitRow(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) { rows.push(splitRow(lines[i])); i++; }
      blocks.push({ type: "table", head, rows });
      continue;
    }
    const li = line.match(/^\s*([-*+]|\d+\.)\s+(.*)$/);
    if (li) {
      flushPara();
      const ordered = /^\d+\./.test(li[1]);
      const items: string[] = [];
      const tasks: ({ done: boolean } | null)[] = [];
      const pushItem = (raw: string) => {
        const tm = raw.match(/^\[( |x|X)\]\s+(.*)$/); // V19 : case à cocher Obsidian
        if (tm) { items.push(tm[2]); tasks.push({ done: tm[1].toLowerCase() === "x" }); }
        else { items.push(raw); tasks.push(null); }
      };
      pushItem(li[2]);
      i++;
      while (i < lines.length && /^\s*([-*+]|\d+\.)\s+/.test(lines[i])) { pushItem(lines[i].match(/^\s*(?:[-*+]|\d+\.)\s+(.*)$/)![1]); i++; }
      const block: MdBlock = { type: "list", ordered, items };
      if (tasks.some((t) => t !== null)) block.tasks = tasks; // V19
      blocks.push(block);
      continue;
    }
    if (/^\s*---+\s*$/.test(line)) { flushPara(); blocks.push({ type: "hr" }); i++; continue; }
    if (/^\s*>\s?/.test(line)) {
      flushPara();
      const q: string[] = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) { q.push(lines[i].replace(/^\s*>\s?/, "")); i++; }
      // V19 : callout Obsidian > [!kind] titre optionnel
      const cm = q[0].match(/^\[!([A-Za-z]+)\]\s*(.*)$/);
      if (cm) {
        blocks.push({ type: "callout", kind: cm[1].toLowerCase(), title: cm[2].trim(), text: q.slice(1).join("\n") });
      } else {
        blocks.push({ type: "quote", text: q.join("\n") });
      }
      continue;
    }
    if (line.trim() === "") { flushPara(); i++; continue; }
    para.push(line); i++;
  }
  flushPara();
  return blocks;
}

/** Sommaire (titres avec ancres). */
export function tableOfContents(src: string): { level: number; text: string; anchor: string }[] {
  return parseMarkdown(src).filter((b) => b.type === "heading").map((b) => ({ level: (b as { level: number }).level, text: (b as { text: string }).text, anchor: (b as { anchor: string }).anchor }));
}

/**
 * KNOWLEDGE-STUDIO-02 — parseur Mermaid SÉCURISÉ, sous-ensemble `graph TD|LR|BT|RL`.
 * Retourne des nœuds/arêtes typés (jamais de HTML) ; le rendu SVG est fait en React.
 * Toute autre syntaxe Mermaid -> null (le Reader affiche alors la source étiquetée).
 */
export interface MermaidGraph { dir: string; nodes: { id: string; label: string; x: number; y: number }[]; edges: { from: string; to: string }[] }
export function parseMermaidGraph(code: string): MermaidGraph | null {
  const lines = code.split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("%%"));
  if (!lines.length || !/^graph\s+(TD|LR|BT|RL)\b/i.test(lines[0])) return null;
  const dir = lines[0].split(/\s+/)[1].toUpperCase();
  const nodes = new Map<string, string>();
  const edges: { from: string; to: string }[] = [];
  const edgeRe = /^([A-Za-z0-9_]+)(?:\[(.+?)\])?\s*(-->|---|->)\s*([A-Za-z0-9_]+)(?:\[(.+?)\])?/;
  for (const line of lines.slice(1)) {
    const m = line.match(edgeRe);
    if (!m) return null; // syntaxe non supportée -> rendu source honnête
    if (m[2]) nodes.set(m[1], m[2]);
    if (m[5]) nodes.set(m[4], m[5]);
    nodes.set(m[1], nodes.get(m[1]) ?? m[1]);
    nodes.set(m[4], nodes.get(m[4]) ?? m[4]);
    edges.push({ from: m[1], to: m[4] });
  }
  // disposition en couches par profondeur BFS depuis les racines
  const depth = new Map<string, number>();
  const roots = [...nodes.keys()].filter((n) => !edges.some((e) => e.to === n));
  const queue = roots.length ? roots : [...nodes.keys()].slice(0, 1);
  for (const r of queue) depth.set(r, 0);
  let changed = true;
  while (changed) {
    changed = false;
    for (const e of edges) {
      const d = depth.get(e.from);
      if (d !== undefined && (depth.get(e.to) ?? -1) < d + 1) { depth.set(e.to, d + 1); changed = true; }
    }
  }
  for (const n of nodes.keys()) if (!depth.has(n)) depth.set(n, 0);
  const layers = new Map<number, string[]>();
  for (const [n, d] of depth) { const l = layers.get(d) ?? []; l.push(n); layers.set(d, l); }
  const W = 140, H = 48;
  const placed = [...layers.entries()].sort((a, b) => a[0] - b[0]).map(([d, ids]) => {
    const ordered = ids.sort();
    return ordered.map((id, i) => ({ id, label: nodes.get(id) ?? id, x: d * (W + 60) + 20, y: i * (H + 28) + 20 }));
  }).flat();
  return { dir, nodes: placed, edges };
}

/** Coloration syntaxique légère : retourne des tokens texte/code (rendu en nœuds texte). */
export function highlightCode(code: string, lang: string): { text: string; isKeyword: boolean }[] {
  const kw = /\b(const|let|var|function|return|if|else|for|while|import|export|from|new|class|extends|async|await|try|catch|throw|switch|case|break|def|print|SELECT|FROM|WHERE|INSERT|UPDATE|DELETE|CREATE|TABLE|int|string|void|public|private|static|interface|type|struct|fn|func|package|use|mod|pub|match|loop|in|not|and|or)\b/i;
  const out: { text: string; isKeyword: boolean }[] = [];
  const re = new RegExp(`("[^"\\n]*"|'[^'\\n]*'|\`[^\`]*\`|//[^\\n]*|#(?!\\[)[^\\n]*|\\b\\d+\\b|${kw.source})`, "g");
  let last = 0; let m: RegExpExecArray | null;
  while ((m = re.exec(code))) {
    if (m.index > last) out.push({ text: code.slice(last, m.index), isKeyword: false });
    out.push({ text: m[0], isKeyword: kw.test(m[0]) && !/^[\d"'`#]/.test(m[0]) });
    last = m.index + m[0].length;
  }
  if (last < code.length) out.push({ text: code.slice(last), isKeyword: false });
  return out;
}
