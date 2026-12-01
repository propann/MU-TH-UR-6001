import { getSharp } from "../darkroom/negative.js";

/**
 * V17 — Composition graphique : document ouvert (JSON) rendu en PNG via SVG + sharp.
 * Calques image/texte/forme, opacité, ordre (zIndex), grille et marges (guides UI).
 */

export interface CompLayer {
  id: string;
  type: "image" | "text" | "shape";
  name: string;
  visible: boolean;
  opacity: number;          // 0..1
  x: number; y: number; w: number; h: number; // relatifs 0..1
  rotation: number;         // degrés
  z: number;
  imageAssetId?: string;    // image : asset Asset Store
  imageDataUri?: string;    // image embarquée (data:...)
  text?: string;
  fontSize?: number;        // px (relatif à la largeur de page via ratio)
  color?: string;
  shape?: "rect" | "ellipse" | "line";
  fill?: string;
  stroke?: string;
}

export interface CompositionDoc {
  schemaVersion: 1;
  id: string;
  name: string;
  width: number; height: number;      // px de la page
  format?: "A4" | "A3" | "custom";
  orientation?: "portrait" | "paysage";
  background: string;
  layers: CompLayer[];
  createdAt: string;
  updatedAt: string;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Construit le SVG de la composition (sans les images, résolues par l'appelant). */
export function compositionToSvg(doc: CompositionDoc, resolveImage: (layer: CompLayer) => string | undefined): string {
  const parts: string[] = [];
  parts.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${doc.width}" height="${doc.height}" viewBox="0 0 ${doc.width} ${doc.height}">`);
  parts.push(`<rect width="${doc.width}" height="${doc.height}" fill="${esc(doc.background)}"/>`);
  const layers = [...doc.layers].filter((l) => l.visible).sort((a, b) => a.z - b.z);
  for (const l of layers) {
    const x = l.x * doc.width, y = l.y * doc.height, w = Math.max(1, l.w * doc.width), h = Math.max(1, l.h * doc.height);
    const rot = ` transform="rotate(${l.rotation} ${x + w / 2} ${y + h / 2})"`;
    const op = ` opacity="${Math.max(0, Math.min(1, l.opacity))}"`;
    if (l.type === "image") {
      const uri = l.imageDataUri ?? resolveImage(l);
      if (uri) parts.push(`<image href="${uri}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="none"${rot}${op}/>`);
    } else if (l.type === "text") {
      const fs = l.fontSize ?? Math.round(doc.width / 40);
      const anchor = "start";
      parts.push(`<text x="${x}" y="${y + h / 2}" font-size="${fs}" fill="${esc(l.color ?? "#000")}" font-family="monospace" text-anchor="${anchor}" dominant-baseline="middle"${rot}${op}>${esc(l.text ?? "")}</text>`);
    } else if (l.type === "shape") {
      const fill = l.fill ?? "none", stroke = l.stroke ?? "#000";
      if (l.shape === "rect") parts.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${esc(fill)}" stroke="${esc(stroke)}"${rot}${op}/>`);
      else if (l.shape === "ellipse") parts.push(`<ellipse cx="${x + w / 2}" cy="${y + h / 2}" rx="${w / 2}" ry="${h / 2}" fill="${esc(fill)}" stroke="${esc(stroke)}"${rot}${op}/>`);
      else parts.push(`<line x1="${x}" y1="${y}" x2="${x + w}" y2="${y + h}" stroke="${esc(stroke)}" stroke-width="2"${op}/>`);
    }
  }
  parts.push("</svg>");
  return parts.join("");
}

/** Rend la composition en PNG (images résolues via resolveImage -> data URI). */
export async function renderComposition(doc: CompositionDoc, resolveImage: (layer: CompLayer) => Promise<string | undefined>, outWidth?: number): Promise<Buffer> {
  const sharp = await getSharp();
  const resolvers = new Map<string, Promise<string | undefined>>();
  for (const l of doc.layers) if (l.type === "image" && !l.imageDataUri && l.imageAssetId) resolvers.set(l.id, resolveImage(l));
  const resolved = new Map<string, string>();
  await Promise.all([...resolvers.entries()].map(async ([id, p]) => { const v = await p; if (v) resolved.set(id, v); }));
  const svg = compositionToSvg(doc, (l) => l.imageDataUri ?? resolved.get(l.id));
  let img = sharp(Buffer.from(svg), { density: 72 }); // 1 px SVG = 1 px rendu
  if (outWidth && outWidth !== doc.width) img = img.resize({ width: outWidth });
  return img.png().toBuffer();
}

/** Photobook : document multipage (pages avec layout + assets + légende). */
export interface PhotobookPage {
  id: string;
  layout: "full" | "half-left" | "half-right" | "text";
  assetIds: string[];   // photos (Asset Store) ou dérivés
  caption: string;
}
export interface PhotobookDoc {
  schemaVersion: 1;
  id: string;
  title: string;
  coverAssetId?: string;
  coverText?: string;
  pages: PhotobookPage[];
  updatedAt: string;
}

/** HTML d'aperçu/impression du photobook (export PDF réel via impression navigateur). */
export function photobookToHtml(book: PhotobookDoc, imageUrl: (assetId: string) => string): string {
  const pages = book.pages.map((p, i) => {
    const imgs = p.assetIds.map((a) => `<img src="${imageUrl(a)}"/>`).join("");
    return `<section class="page"><div class="imgs ${p.layout}">${imgs}</div>${p.caption ? `<p class="cap">${esc(p.caption)}</p>` : ""}<span class="num">${i + 1}</span></section>`;
  }).join("");
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    @page { size: A4 landscape; margin: 0; }
    body { margin:0; font-family: Georgia, serif; }
    .cover, .page { width: 297mm; height: 210mm; page-break-after: always; position: relative; background:#fff; display:flex; flex-direction:column; align-items:center; justify-content:center; }
    .cover img, .page img { max-width: 90%; max-height: 80%; object-fit: contain; }
    .imgs.half-left img, .imgs.half-right img { max-width: 45%; }
    .cap { max-width: 80%; text-align:center; }
    .num { position:absolute; bottom: 8mm; right: 12mm; color:#999; }
  </style></head><body>
  <section class="cover">${book.coverAssetId ? `<img src="${imageUrl(book.coverAssetId)}"/>` : ""}<h1>${esc(book.title)}</h1>${book.coverText ? `<p>${esc(book.coverText)}</p>` : ""}</section>
  ${pages}</body></html>`;
}
