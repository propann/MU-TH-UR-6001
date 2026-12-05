/**
 * Extraction EXIF pure TypeScript (V15) — structures TIFF/IFD communes à
 * JPEG (APP1), TIFF, DNG, CR2 et ORF. Aucun binaire externe requis.
 * Les tags sont lus en lecture seule ; l'original n'est jamais modifié.
 */
import { u16, u32, ascii } from "./formats.js";

export interface PhotoMetadata {
  make?: string;
  model?: string;
  lensModel?: string;
  software?: string;
  iso?: number;
  fNumber?: number;
  exposureTime?: string; // ex. "1/125"
  focalLength?: number; // mm
  orientation?: number;
  dateTimeOriginal?: string;
  copyright?: string;
  hasIccProfile: boolean;
  dngVersion?: string;
  rawFormat?: string;
  [k: string]: unknown;
}

const TAGS: Record<number, string> = {
  0x010f: "make", 0x0110: "model", 0x0131: "software", 0x8298: "copyright", 0x8827: "iso",
  0x829a: "exposureTime", 0x829d: "fNumber", 0x920a: "focalLength", 0x0112: "orientation",
  0x9003: "dateTimeOriginal", 0xa420: "lensModel",
};
const EXIF_IFD = 0x8769;
const TAG_TYPES: Record<number, number> = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8, 11: 4, 12: 8 };

function readString(view: Uint8Array, off: number, count: number): string {
  return ascii(view, off, count).replace(/\0+$/, "").trim();
}

function readRational(view: Uint8Array, off: number, le: boolean): number {
  return u32(view, off, le) / Math.max(1, u32(view, off + 4, le));
}

function parseIfd(view: Uint8Array, base: number, ifdOff: number, le: boolean, out: Record<string, unknown>, depth: number): void {
  if (depth > 3 || ifdOff + 2 > view.length) return;
  const count = u16(view, base + ifdOff, le);
  for (let i = 0; i < count; i++) {
    const e = base + ifdOff + 2 + i * 12;
    if (e + 12 > view.length) break;
    const tag = u16(view, e, le);
    const type = u16(view, e + 2, le);
    const num = u32(view, e + 4, le);
    const size = (TAG_TYPES[type] ?? 1) * num;
    const valOff = size <= 4 ? e + 8 : base + u32(view, e + 8, le);
    if (valOff + size > view.length) continue;
    const name = TAGS[tag];
    try {
      if (tag === 0xc612) out.dngVersion = `${view[valOff]}.${view[valOff + 1]}.${view[valOff + 2]}.${view[valOff + 3]}`;
      else if (type === 2 && name) out[name] = readString(view, valOff, num);
      else if (type === 3 && name) out[name] = u16(view, valOff, le);
      else if (type === 4 && name) out[name] = u32(view, valOff, le);
      else if (type === 5 && name) out[name] = Math.round(readRational(view, valOff, le) * 1000) / 1000;
      else if (type === 10 && name) out[name] = readRational(view, valOff, le);
      else if (type === 7 && tag === 0x8769 + 0) { /* noop */ }
      if (tag === EXIF_IFD) parseIfd(view, base, u32(view, e + 8, le), le, out, depth + 1);
    } catch { /* tag illisible ignoré */ }
  }
}

/** Extrait les métadonnées EXIF d'un JPEG/TIFF/DNG/CR2/ORF. */
export function extractExif(bytes: Uint8Array): PhotoMetadata {
  const out: PhotoMetadata = { hasIccProfile: false };
  let tiffBase = -1, le = true;
  // JPEG : trouver le segment APP1 Exif
  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    let off = 2;
    while (off + 4 <= bytes.length) {
      if (bytes[off] !== 0xff) break;
      const marker = bytes[off + 1];
      const segLen = (bytes[off + 2] << 8) | bytes[off + 3];
      if (marker === 0xe1 && ascii(bytes, off + 4, 6) === "Exif\0\0") { tiffBase = off + 10; le = bytes[tiffBase] === 0x49; break; }
      if (marker === 0xe2 && ascii(bytes, off + 4, 4) === "ICC_") out.hasIccProfile = true;
      if (marker === 0xda) break; // début du scan
      off += 2 + segLen;
    }
  } else if (bytes[0] === 0x49 || bytes[0] === 0x4d) {
    tiffBase = 0; le = bytes[0] === 0x49;
  }
  if (tiffBase < 0) return out;
  const view = bytes;
  const ifd0 = u32(view, tiffBase + 4, le);
  parseIfd(view, tiffBase, ifd0, le, out as Record<string, unknown>, 0);
  // Normalisation des champs texte date "YYYY:MM:DD HH:MM:SS" -> ISO
  if (typeof out.dateTimeOriginal === "string") {
    const m = out.dateTimeOriginal.match(/^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})/);
    if (m) out.dateTimeOriginal = `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}`;
  }
  if (typeof out.exposureTime === "number" && out.exposureTime > 0) {
    const t = out.exposureTime as number;
    out.exposureTime = t >= 1 ? String(Math.round(t * 100) / 100) : `1/${Math.round(1 / t)}`;
  }
  return out;
}
