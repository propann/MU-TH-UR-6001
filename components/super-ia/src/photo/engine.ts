/**
 * Moteur d'image V15 — wrapper sharp/libvips (dépendance optionnelle).
 *
 * Si sharp n'est pas installé (ex. paquet .deb minimal), les jobs image
 * échouent explicitement ("worker image indisponible") — jamais simulés.
 * Les recettes V05B (ops whitelistées) sont appliquées ici, de façon
 * déterministe, uniquement sur des dérivés : l'original n'est jamais modifié.
 */
import { createHash } from "node:crypto";
import type { CreativeRecipe, RecipeOp } from "../creative/contracts.js";

type Sharp = any;
let sharpModule: Sharp | undefined;
let sharpTried = false;

/** Conversion Uint8Array -> Buffer (le shim de types n'accepte que string, le runtime accepte les deux). */
export const toBuffer = (u8: Uint8Array): Buffer => Buffer.from(u8 as unknown as string) as unknown as Buffer;
/** sha256 hex d'un buffer (shim crypto étroit). */
export const sha256 = (u8: Uint8Array): string => createHash("sha256").update(u8 as unknown as string).digest("hex");

export async function loadSharp(): Promise<Sharp | undefined> {
  if (sharpTried) return sharpModule;
  sharpTried = true;
  try {
    // Import via variable : isole les types de sharp (qui redéclarent des globaux node
    // et casseraient les shims maison). Runtime inchangé, typé any volontairement.
    const specifier = "sharp";
    sharpModule = ((await import(specifier)) as { default: Sharp }).default;
  } catch {
    sharpModule = undefined;
  }
  return sharpModule;
}

export const imageWorkerAvailable = async (): Promise<boolean> => (await loadSharp()) !== undefined;

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Applique une recette validée à un buffer image via sharp. Déterministe. */
export async function applyRecipe(input: Uint8Array, recipe: CreativeRecipe): Promise<{ bytes: Uint8Array; mime: string }> {
  const sharp = await loadSharp();
  if (!sharp) throw new Error("Worker image indisponible (sharp/libvips non installé) — job non simulé.");
  // ~16k x 16k, borne dure sur les pixels d'entrée (option constructeur sharp 0.35).
  let pipeline = sharp(toBuffer(input), { failOn: "none", limitInputPixels: 268402689 });
  for (const op of recipe.ops) {
    pipeline = applyOp(pipeline, op);
  }
  return finishExport(pipeline, recipe.ops);
}

/** Applique des ops sur un pipeline existant puis exporte (chemin RAW 16 bits -> 8 bits). */
export async function applyRecipePost(pipeline: any, ops: RecipeOp[], exportOp?: Extract<RecipeOp, { op: "export" }>): Promise<{ bytes: Uint8Array; mime: string }> {
  for (const op of ops) pipeline = applyOp(pipeline, op);
  return finishExport(pipeline, exportOp ? [exportOp] : []);
}

async function finishExport(pipeline: any, ops: RecipeOp[]): Promise<{ bytes: Uint8Array; mime: string }> {
  const exportOp = [...ops].reverse().find((o) => o.op === "export") as Extract<RecipeOp, { op: "export" }> | undefined;
  const format = exportOp?.format ?? "jpeg";
  const quality = clamp(exportOp?.quality ?? 85, 1, 100);
  // Confidentialité : les dérivés embarquent le profil ICC de l'entrée (keepIccProfile)
  // mais pas les métadonnées EXIF (GPS, etc.) ; l'original les conserve, intact, dans l'Asset Store.
  if (typeof pipeline.keepIccProfile === "function") pipeline = pipeline.keepIccProfile();
  const out = await pipeline.toFormat(format as "jpeg", { quality }).toBuffer();
  return { bytes: new Uint8Array(out), mime: (format as string) === "tiff" ? "image/tiff" : `image/${format === "jpeg" ? "jpeg" : format}` };
}

function applyOp(pipeline: any, op: RecipeOp): any {
  switch (op.op) {
    case "resize": {
      const opts: Record<string, unknown> = {};
      if (op.width) opts.width = Math.floor(op.width);
      if (op.height) opts.height = Math.floor(op.height);
      if (op.fit) opts.fit = op.fit;
      return pipeline.resize(opts);
    }
    case "crop":
      return pipeline.extract({ left: Math.floor(op.x), top: Math.floor(op.y), width: Math.floor(op.width), height: Math.floor(op.height) });
    case "rotate":
      return pipeline.rotate(op.degrees);
    case "grayscale":
      return pipeline.grayscale();
    case "brightness":
      return pipeline.modulate({ brightness: clamp(op.factor, 0, 2) });
    case "contrast": {
      // Contraste autour du pivot 0.5 via transformation linéaire par canal.
      const f = clamp(op.factor, 0, 2);
      return pipeline.linear(f, -(0.5 * f) + 0.5);
    }
    case "saturation":
      return pipeline.modulate({ saturation: clamp(op.factor, 0, 2) });
    case "negate":
      return pipeline.negate();
    case "colorBalance": {
      // Balance par canal via linear : offset = -1..1 appliqué en gain relatif.
      const g = (v: number) => 1 + clamp(v, -1, 1);
      return pipeline.linear([g(op.red), g(op.green), g(op.blue)], [0, 0, 0]);
    }
    case "iccp":
      // Profil ICC nommé : non embarqué sans fichier de profil local ; on conserve
      // celui de l'entrée (withMetadata icc) et on trace l'intention dans la recette.
      return pipeline;
    case "watermark": {
      const svg = `<svg width="800" height="100"><text x="10" y="60" font-size="40" fill="rgba(255,255,255,0.75)" font-family="monospace">${escapeXml(op.text)}</text></svg>`;
      return pipeline.composite([{ input: Buffer.from(svg), gravity: "southeast" }]);
    }
    case "export":
      return pipeline; // appliqué en sortie
    case "sharpen" as never:
      return pipeline.sharpen({ sigma: clamp((op as unknown as { amount: number }).amount, 0, 3) });
    case "linearAdjust" as never: {
      const { gain, offset } = op as unknown as { gain: number; offset: number };
      return pipeline.linear(gain, offset);
    }
    case "shadowsLift" as never: {
      // Relèvement des ombres : gamma doux (approximation documentée, pas une courbe pro)
      const v = clamp((op as unknown as { value: number }).value, 0, 1);
      return pipeline.gamma(1 + v);
    }
    default:
      throw new Error(`Op non supportée par le moteur image: ${(op as RecipeOp).op}`);
  }
}

function escapeXml(s: string): string {
  return s.replace(/[<>&'"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" }[c] as string));
}

/** Histogramme RGB 32 bins depuis un buffer image (pour le panneau de droite). */
export async function histogram(input: Uint8Array): Promise<{ r: number[]; g: number[]; b: number[] }> {
  const sharp = await loadSharp();
  if (!sharp) throw new Error("Worker image indisponible (sharp/libvips non installé).");
  const { data, info } = await sharp(toBuffer(input)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const bins = { r: new Array(32).fill(0), g: new Array(32).fill(0), b: new Array(32).fill(0) };
  for (let i = 0; i < data.length; i += info.channels) {
    bins.r[data[i] >> 3]++;
    bins.g[data[i + 1] >> 3]++;
    bins.b[data[i + 2] >> 3]++;
  }
  return bins;
}

/** Planche-contact : grille de miniatures composite. */
export async function contactSheet(inputs: Uint8Array[], thumbSize: number, columns: number): Promise<Uint8Array> {
  const sharp = await loadSharp();
  if (!sharp) throw new Error("Worker image indisponible (sharp/libvips non installé).");
  const rows = Math.max(1, Math.ceil(inputs.length / Math.max(1, columns)));
  const tiles = await Promise.all(inputs.map((b) => sharp(toBuffer(b)).resize(thumbSize, thumbSize, { fit: "cover" }).jpeg({ quality: 70 }).toBuffer()));
  const composites = tiles.map((t, i) => ({ input: t, left: (i % columns) * thumbSize, top: Math.floor(i / columns) * thumbSize }));
  const out = await sharp({ create: { width: columns * thumbSize, height: rows * thumbSize, channels: 3, background: { r: 20, g: 22, b: 20 } } })
    .composite(composites).jpeg({ quality: 85 }).toBuffer();
  return new Uint8Array(out);
}
