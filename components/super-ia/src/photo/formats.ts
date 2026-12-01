/**
 * Détection de formats photographiques par octets magiques (V15).
 * Aucune confiance dans l'extension : le contenu décide.
 *
 * Formats cibles : JPEG, PNG, TIFF, DNG, Canon CR2, Olympus ORF.
 * Décodage pixels : JPEG/PNG/TIFF via sharp/libvips ; RAW (CR2/ORF/DNG) exige
 * LibRaw (non présent ici) -> jobs raw-develop explicitement indisponibles.
 */

export type PhotoFormat = "jpeg" | "png" | "tiff" | "dng" | "cr2" | "orf" | "webp";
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
  // TIFF-based : II* / MM* — variantes RAW selon marqueur
  const le = bytes[0] === 0x49 && bytes[1] === 0x49;
  const be = bytes[0] === 0x4d && bytes[1] === 0x4d;
  if (le || be) {
    const magic = u16(bytes, 2, le);
    if (magic !== 42 && magic !== 0x4f52 /* 'OR' Olympus */ && magic !== 0x5352 /* 'RS' */) throw new Error("TIFF invalide.");
    // ORF Olympus : IIRO (0x4f52 little-endian) ou MMOR
    if (magic === 0x4f52 || (le && ascii(bytes, 2, 2) === "RO") || (!le && ascii(bytes, 2, 2) === "OR")) {
      return { format: "orf", kind: "raw", decodable: false, mime: "image/x-olympus-orf", ext: "orf" };
    }
    // CR2 Canon : TIFF standard + bloc 'CR' \x02\x00 en tête du premier IFD area (offset 8: 'CR' 02 00)
    if (bytes.length > 16 && ascii(bytes, 8, 2) === "CR" && bytes[10] === 0x02) {
      return { format: "cr2", kind: "raw", decodable: false, mime: "image/x-canon-cr2", ext: "cr2" };
    }
    // DNG : tag DNGVersion (0xC612) présent dans IFD0 — détecté finement par le parseur EXIF ;
    // ici on classe TIFF générique ; le service photo requalifie en DNG si DNGVersion trouvé.
    return { format: "tiff", kind: "raster", decodable: true, mime: "image/tiff", ext: "tif" };
  }
  throw new Error("Format non reconnu (attendu : JPEG, PNG, WebP, TIFF, DNG, CR2, ORF).");
}

export const SUPPORTED_FORMATS: PhotoFormat[] = ["jpeg", "png", "tiff", "dng", "cr2", "orf", "webp"];

export { u16, u32, ascii };
