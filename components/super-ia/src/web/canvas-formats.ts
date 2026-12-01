/**
 * Knowledge Studio — Mother Canvas : import LECTURE SEULE des formats de dessin existants.
 * Propriétés non reconnues préservées dans `raw` ; aucun fichier original modifié.
 * - JSON Canvas (Obsidian) : { nodes: [...], edges: [...] }
 * - .excalidraw.md : bloc ```json contenant { elements: [...] }
 */

export type CanvasEl =
  | { id: string; type: "pen"; pts: [number, number][]; raw?: unknown }
  | { id: string; type: "rect" | "ellipse"; x: number; y: number; w: number; h: number; raw?: unknown }
  | { id: string; type: "arrow"; x1: number; y1: number; x2: number; y2: number; raw?: unknown }
  | { id: string; type: "text"; x: number; y: number; text: string; raw?: unknown }
  | { id: string; type: "image"; x: number; y: number; w: number; h: number; src: string; raw?: unknown };

export interface CanvasDoc { elements: CanvasEl[]; appState?: { viewBackgroundColor?: string }; raw?: unknown }

export function parseCanvasJson(raw: string): CanvasDoc {
  const j = JSON.parse(raw);
  const els: CanvasEl[] = [];
  for (const n of j.nodes ?? []) {
    if (n.type === "text") els.push({ id: String(n.id), type: "text", x: n.x, y: n.y, text: String(n.text ?? ""), raw: n });
    else if (n.type === "rectangle") els.push({ id: String(n.id), type: "rect", x: n.x, y: n.y, w: n.width, h: n.height, raw: n });
    else if (n.type === "ellipse") els.push({ id: String(n.id), type: "ellipse", x: n.x, y: n.y, w: n.width, h: n.height, raw: n });
    else if (n.type === "image") els.push({ id: String(n.id), type: "image", x: n.x, y: n.y, w: n.width ?? 100, h: n.height ?? 100, src: String(n.file ?? ""), raw: n });
    else if (n.type === "draw") els.push({ id: String(n.id), type: "pen", pts: (n.points ?? []).map((p: number[]) => [n.x + p[0], n.y + p[1]] as [number, number]), raw: n });
  }
  for (const e of j.edges ?? []) {
    const a = (j.nodes ?? []).find((n: any) => String(n.id) === String(e.fromNode));
    const b = (j.nodes ?? []).find((n: any) => String(n.id) === String(e.toNode));
    if (a && b) els.push({ id: String(e.id), type: "arrow", x1: a.x + (a.width ?? 0) / 2, y1: a.y + (a.height ?? 0) / 2, x2: b.x + (b.width ?? 0) / 2, y2: b.y + (b.height ?? 0) / 2, raw: e });
  }
  return { elements: els, appState: { viewBackgroundColor: j.appState?.viewBackgroundColor }, raw: j };
}
/**
 * Décompression LZ-string base64 (blocs `compressed-json` Excalidraw).
 * Dépendence embarquée localement (lz-string, MIT) — aucun CDN ni service externe.
 */
import LZString from "../vendor/lz-string.js";

export function lzDecompressFromBase64(input: string): string {
  if (!input) return "";
  return LZString.decompressFromBase64(input) ?? "";
}

export function parseExcalidrawMd(raw: string): CanvasDoc {
  const m = raw.match(/```(json|excalidraw|compressed-json)\s*\n([\s\S]*?)```/);
  if (!m) throw new Error("Bloc JSON Excalidraw introuvable.");
  const payload = m[1] === "compressed-json" ? lzDecompressFromBase64(m[2].replace(/\s/g, "")) : m[2];
  const j = JSON.parse(payload);
  const els: CanvasEl[] = [];
  for (const e of j.elements ?? []) {
    if (e.isDeleted) continue;
    if (e.type === "text") els.push({ id: String(e.id), type: "text", x: e.x, y: e.y, text: String(e.text ?? ""), raw: e });
    else if (e.type === "rectangle") els.push({ id: String(e.id), type: "rect", x: e.x, y: e.y, w: e.width, h: e.height, raw: e });
    else if (e.type === "ellipse") els.push({ id: String(e.id), type: "ellipse", x: e.x, y: e.y, w: e.width, h: e.height, raw: e });
    else if (e.type === "arrow" || e.type === "line") els.push({ id: String(e.id), type: "arrow", x1: e.x + (e.points?.[0]?.[0] ?? 0), y1: e.y + (e.points?.[0]?.[1] ?? 0), x2: e.x + (e.points?.at(-1)?.[0] ?? 0), y2: e.y + (e.points?.at(-1)?.[1] ?? 0), raw: e });
    else if (e.type === "draw") els.push({ id: String(e.id), type: "pen", pts: (e.points ?? []).map((p: number[]) => [e.x + p[0], e.y + p[1]] as [number, number]), raw: e });
    else if (e.type === "image") els.push({ id: String(e.id), type: "image", x: e.x, y: e.y, w: e.width ?? 100, h: e.height ?? 100, src: "", raw: e });
  }
  return { elements: els, appState: { viewBackgroundColor: j.appState?.viewBackgroundColor }, raw: j };
}

/** Détecte le format d'un fichier dessin. */
export function detectCanvasFormat(path: string): "canvas" | "excalidraw" | null {
  if (path.toLowerCase().endsWith(".canvas")) return "canvas";
  if (path.toLowerCase().endsWith(".excalidraw.md")) return "excalidraw";
  return null;
}
