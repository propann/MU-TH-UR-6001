/**
 * Détection de formats photographiques par octets magiques (V15).
 * Aucune confiance dans l'extension : le contenu décide.
 *
 * Formats cibles : JPEG, PNG, TIFF, DNG, Canon CR2, Olympus ORF.
 * Décodage pixels : JPEG/PNG/TIFF via sharp/libvips ; RAW (CR2/ORF/DNG) exige
 * LibRaw (non présent ici) -> jobs raw-develop explicitement indisponibles.
 */

export type PhotoFormat = "jpeg" | "png" | "tiff" | "dng" | "cr2" | "cr3" | "orf" | "rw2" | "nef" | "webp";
export type PhotoKind = "raster" | "raw";

export interface DetectedFormat {
  format: PhotoFormat;
  kind: PhotoKind;
  /** Décodage de pixels possible localement (sharp) sans LibRaw. */
  decodable: boolean;
  mime: string;
  ext: string;
}

const u16 = (b: Uint8Array, o: number, le: boolean) => (le ? b[o] | (b[o + 1] << 8) : (b[o] << 8) | b[o + 1]);
const u32 = (b: Uint8Array, o: number, le: boolean) => (le ? (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) : ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3])) >>> 0;
const ascii = (b: Uint8Array, o: number, n: number) => String.fromCharCode(...b.subarray(o, o + n));

/** Détecte le format réel d'un fichier image. Lève si inconnu/non supporté. */
export function detectFormat(bytes: Uint8Array): DetectedFormat {
  if (bytes.length < 12) throw new Error("Fichier trop petit pour être une image reconnue.");
  // JPEG
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return { format: "jpeg", kind: "raster", decodable: true, mime: "image/jpeg", ext: "jpg" };
  // PNG
  if (bytes[0] === 0x89 && ascii(bytes, 1, 3) === "PNG") return { format: "png", kind: "raster", decodable: true, mime: "image/png", ext: "png" };
  // WebP (RIFF....WEBP)
  if (ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 4) === "WEBP") return { format: "webp", kind: "raster", decodable: true, mime: "image/webp", ext: "webp" };
  // CR3 Canon : ISO-BMFF, ftyp avec marque 'crx '
  if (ascii(bytes, 4, 4) === "ftyp" && ascii(bytes, 8, 4) === "crx ") {
    return { format: "cr3", kind: "raw", decodable: false, mime: "image/x-canon-cr3", ext: "cr3" };
  }
  // TIFF-based : II* / MM* — variantes RAW selon marqueur
  const le = bytes[0] === 0x49 && bytes[1] === 0x49;
  const be = bytes[0] === 0x4d && bytes[1] === 0x4d;
  if (le || be) {
    const magic = u16(bytes, 2, le);
    if (![42, 0x4f52, 0x5352, 0x55].includes(magic)) throw new Error("TIFF invalide.");
    // ORF Olympus : IIRO (0x4f52 little-endian) ou MMOR
    if (magic === 0x4f52 || (le && ascii(bytes, 2, 2) === "RO") || (!le && ascii(bytes, 2, 2) === "OR")) {
      return { format: "orf", kind: "raw", decodable: false, mime: "image/x-olympus-orf", ext: "orf" };
    }
    // RW2 Panasonic : IIU\0 (0x55 0x00)
    if (le && bytes[2] === 0x55 && bytes[3] === 0x00) {
      return { format: "rw2", kind: "raw", decodable: false, mime: "image/x-panasonic-rw2", ext: "rw2" };
    }
    // CR2 Canon : TIFF standard + bloc 'CR' \x02\x00 (offset 8: 'CR' 02 00) — AVANT le TIFF générique
    if (bytes.length > 16 && ascii(bytes, 8, 2) === "CR" && bytes[10] === 0x02) {
      return { format: "cr2", kind: "raw", decodable: false, mime: "image/x-canon-cr2", ext: "cr2" };
    }
    // TIFF / NEF / DNG génériques (DNG requalifié par le parseur EXIF via DNGVersion)
    if (magic === 42) {
      // NEF Nikon : pas de magic propre (TIFF 42 comme le TIFF), mais la marque "NIKON"
      // apparaît dans l'IFD0 (tag Make) en tête de fichier -> distingué du TIFF générique.
      const head = ascii(bytes, 0, Math.min(bytes.length, 4096));
      if (head.includes("NIKON")) return { format: "nef", kind: "raw", decodable: false, mime: "image/x-nikon-nef", ext: "nef" };
      return { format: "tiff", kind: "raster", decodable: true, mime: "image/tiff", ext: "tif" };
    }
    return { format: "tiff", kind: "raster", decodable: true, mime: "image/tiff", ext: "tif" };
  }
  throw new Error("Format non reconnu (attendu : JPEG, PNG, WebP, TIFF, DNG, CR2, CR3, ORF, RW2, NEF).");
}

export const SUPPORTED_FORMATS: PhotoFormat[] = ["jpeg", "png", "tiff", "dng", "cr2", "cr3", "orf", "rw2", "nef", "webp"];

/** Vrai si le format est un RAW nécessitant LibRaw pour les pixels. */
export const isRawFormat = (f: PhotoFormat): boolean => ["dng", "cr2", "cr3", "orf", "rw2", "nef"].includes(f) && f !== "tiff";

export { u16, u32, ascii };
