/**
 * Knowledge Studio — Mother Writer : opérations d'édition pures (testables),
 * utilisées par l'éditeur du cockpit. Aucun aller-retour destructeur :
 * le Markdown source reste la référence, la prévisualisation est dérivée.
 */

export interface EditorState { value: string; selectionStart: number; selectionEnd: number }

export interface EditorResult { value: string; selectionStart: number; selectionEnd: number }

function apply(state: EditorState, value: string, start: number, end: number): EditorResult {
  return { value, selectionStart: start, selectionEnd: end };
}

/** Entoure la sélection d'un marqueur (gras, italique, code…). */
export function wrapSelection(state: EditorState, marker: string): EditorResult {
  const { value, selectionStart: s, selectionEnd: e } = state;
  const sel = value.slice(s, e);
  const inner = sel || "texte";
  return apply(state, value.slice(0, s) + marker + inner + marker + value.slice(e), s + marker.length, s + marker.length + inner.length);
}

/** Insère un bloc en début de ligne courante (titre, liste, citation…). */
export function linePrefix(state: EditorState, prefix: string): EditorResult {
  const { value, selectionStart: s } = state;
  const lineStart = value.lastIndexOf("\n", s - 1) + 1;
  return apply(state, value.slice(0, lineStart) + prefix + value.slice(lineStart), s + prefix.length, s + prefix.length);
}

/** Insère un texte à la cursor (bloc code, tableau, lien…). */
export function insertBlock(state: EditorState, block: string): EditorResult {
  const { value, selectionStart: s, selectionEnd: e } = state;
  const before = value.slice(0, s);
  const after = value.slice(e);
  const sepBefore = before === "" || before.endsWith("\n\n") ? "" : before.endsWith("\n") ? "\n" : "\n\n";
  const sepAfter = after === "" || after.startsWith("\n\n") ? "" : after.startsWith("\n") ? "\n" : "\n\n";
  const inserted = sepBefore + block + sepAfter;
  return apply(state, before + inserted + after, (before + inserted).length, (before + inserted).length);
}

/** Recherche/remplacement (insensible à la casse optionnelle), retourne le nombre de remplacements. */
export function searchReplace(state: EditorState, query: string, replacement: string, all = true): { result: EditorResult; count: number } {
  if (!query) return { result: { value: state.value, selectionStart: state.selectionStart, selectionEnd: state.selectionEnd }, count: 0 };
  const re = new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), all ? "g" : "");
  let count = 0;
  const value = state.value.replace(re, () => { count++; return replacement; });
  return { result: { value, selectionStart: state.selectionStart, selectionEnd: state.selectionEnd }, count };
}

/** Compte les occurrences (pour l'aperçu de recherche). */
export function countOccurrences(value: string, query: string): number {
  if (!query) return 0;
  return (value.match(new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g")) ?? []).length;
}

/** Insère un wikilink autour de la sélection. */
export function wikilink(state: EditorState): EditorResult {
  const { value, selectionStart: s, selectionEnd: e } = state;
  const sel = (value.slice(s, e) || "Note").trim();
  return apply(state, value.slice(0, s) + `[[${sel}]]` + value.slice(e), s + 2, s + 2 + sel.length);
}

/** Modèle de document (journal, note, réunion…). */
export const TEMPLATES: Record<string, string> = {
  "Note": "# {titre}\n\n",
  "Journal du jour": "---\ncreated: {date}\ntype: journal\ntags: journal\n---\n\n# Journal — {date}\n\n",
  "Réunion": "# Réunion — {titre}\n\n- Date : {date}\n- Participants :\n\n## Ordre du jour\n\n## Décisions\n\n## Actions\n\n- [ ] \n",
  "Projet": "---\ntype: projet\nstatus: actif\ntags: projet\n---\n\n# {titre}\n\n## Objectif\n\n## Liens\n\n",
};

export function renderTemplate(name: string, titre = "Sans titre"): string {
  const tpl = TEMPLATES[name] ?? TEMPLATES["Note"];
  return tpl.replaceAll("{titre}", titre).replaceAll("{date}", new Date().toISOString().slice(0, 10));
}
