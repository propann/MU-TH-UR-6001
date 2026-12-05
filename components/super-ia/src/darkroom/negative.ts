import type { NegativeRecipe } from "./filmroll.js";

/**
 * V16 — traitement de négatifs (non destructif : s'applique à des dérivés, jamais à l'original).
 * sharp importé dynamiquement (specifier variable) pour ne pas casser les shims de test.
 */

type SharpFactory = (input?: unknown, opts?: unknown) => any;
let sharpFactory: SharpFactory | null = null;
export async function getSharp(): Promise<SharpFactory> {
  if (sharpFactory) return sharpFactory;
  const name = "sharp";
  const mod = await import(name);
  sharpFactory = (mod.default ?? mod) as SharpFactory;
  return sharpFactory!;
}

export interface FrameRect { x: number; y: number; w: number; h: number }

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

/** Recadrage relatif + rotation. */
export async function cropRotate(input: Buffer, frame: FrameRect | null | undefined, rotation: number): Promise<Buffer> {
  const sharp = await getSharp();
  let img = sharp(input, { limitInputPixels: 100_000_000 });
  if (frame) {
    // recadrage AVANT rotation (les coordonnées sont relatives à l'original)
    const meta = await sharp(input).metadata();
    const w = meta.width ?? 0, h = meta.height ?? 0;
    const left = Math.round(clamp01(frame.x) * w);
    const top = Math.round(clamp01(frame.y) * h);
    const width = Math.max(1, Math.round(clamp01(frame.w) * w));
    const height = Math.max(1, Math.round(clamp01(frame.h) * h));
    if (left + width <= w && top + height <= h) img = img.extract({ left, top, width, height });
  }
  if (rotation === 90 || rotation === 180 || rotation === 270) img = img.rotate(rotation);
  return img.toBuffer();
}

/** Échantillonne la moyenne RGB d'une zone relative (base du film pour le masque orange). */
export async function sampleRegion(input: Buffer, rect: FrameRect): Promise<{ r: number; g: number; b: number }> {
  const sharp = await getSharp();
  const meta = await sharp(input).metadata();
  const w = meta.width ?? 0, h = meta.height ?? 0;
  const left = Math.round(clamp01(rect.x) * w), top = Math.round(clamp01(rect.y) * h);
  const width = Math.max(1, Math.round(clamp01(rect.w) * w)), height = Math.max(1, Math.round(clamp01(rect.h) * h));
  const { data, info } = await sharp(input).extract({ left, top, width, height }).raw().toBuffer({ resolveWithObject: true });
  let r = 0, g = 0, b = 0, n = 0;
  const ch = info.channels;
  for (let i = 0; i + ch <= data.length; i += ch) { r += data[i]; g += data[i + 1]; b += data[i + 2]; n++; }
  return n ? { r: r / n, g: g / n, b: b / n } : { r: 0, g: 0, b: 0 };
}

/**
 * Applique la recette négative. Ordre : N&B -> inversion -> niveaux -> contraste -> densité -> gamma
 * -> (expérimental) correction du masque orange par échantillonnage de la base du film.
 * Le masque orange est une approximation par canaux ; JAMAIS présentée comme un développement pro.
 */
export async function applyNegativeRecipe(input: Buffer, recipe: NegativeRecipe, opts: { colorMaskSample?: { r: number; g: number; b: number } } = {}): Promise<Buffer> {
  const sharp = await getSharp();
  let img = sharp(input, { limitInputPixels: 100_000_000 });
  if (recipe.grayscale) img = img.grayscale();
  if (recipe.invert) img = img.negate();
  // niveaux : [blackPoint%, whitePoint%] -> [0,1]
  const bp = Math.min(49, Math.max(0, recipe.blackPoint)) / 100;
  const wp = Math.max(51, Math.min(100, recipe.whitePoint)) / 100;
  const a = 1 / Math.max(1e-3, wp - bp);
  const b = -bp * a;
  img = img.linear(a, b);
  // contraste : pente autour de 0.5
  if (recipe.contrast !== 0) {
    const slope = 1 + Math.max(-100, Math.min(100, recipe.contrast)) / 100;
    img = img.linear(slope, 0.5 - 0.5 * slope);
  }
  // densité : multiplication
  if (recipe.density !== 0) {
    const m = 1 + Math.max(-100, Math.min(100, recipe.density)) / 200;
    img = img.linear(m, 0);
  }
  if (recipe.gamma !== 1 && recipe.gamma > 0) img = img.gamma(Math.max(0.2, Math.min(3, recipe.gamma)));
  const out = await img.toBuffer();
  if (recipe.colorMask && !recipe.grayscale) {
    // EXPÉRIMENTAL : correction du masque orange par inversion canal à canal
    // normalisée sur l'échantillon de base du film. Approximation, pas un développement pro.
    const s = opts.colorMaskSample ?? await sampleRegion(input, { x: 0.02, y: 0.02, w: 0.1, h: 0.1 });
    const kr = s.r > 0 ? 255 / s.r : 1, kg = s.g > 0 ? 255 / s.g : 1, kb = s.b > 0 ? 255 / s.b : 1;
    const s3 = await getSharp();
    const { data, info } = await s3(out).raw().toBuffer({ resolveWithObject: true });
    const ch = info.channels;
    for (let i = 0; i + ch <= data.length; i += ch) {
      data[i] = Math.min(255, data[i] * kr);
      if (ch >= 3) { data[i + 1] = Math.min(255, data[i + 1] * kg); data[i + 2] = Math.min(255, data[i + 2] * kb); }
    }
    const s4 = await getSharp();
    // Ré-encodage obligatoire : un pipeline construit depuis du raw brut ne produit
    // pas d'image décodable sans format de sortie explicite (défaut Windows constaté).
    return s4(data, { raw: { width: info.width, height: info.height, channels: ch } }).png().toBuffer();
  }
  return out;
}

/**
 * Détection des cadres sur une bande de négatifs numérisée (niveaux de gris, projection verticale).
 * Retourne des rectangles relatifs. Algorithme simple et testable : projection des moyennes de colonnes,
 * lissage, minima locaux séparés d'au moins minGapPx (dans l'espace réduit) = frontières de cadres.
 */
export async function detectFrames(input: Buffer, opts: { probeWidth?: number; minGapRatio?: number; darkFrames?: boolean } = {}): Promise<FrameRect[]> {
  const sharp = await getSharp();
  const probeWidth = opts.probeWidth ?? 240;
  const meta = await sharp(input).metadata();
  const w = meta.width ?? 0, h = meta.height ?? 0;
  if (!w || !h) return [];
  const { data, info } = await sharp(input, { limitInputPixels: 100_000_000 })
    .resize({ width: probeWidth, height: Math.max(1, Math.round((probeWidth * h) / w)), kernel: "nearest" })
    .grayscale().raw().toBuffer({ resolveWithObject: true });
  const pw = info.width, ph = info.height;
  // projection horizontale (moyenne par colonne) — la bande est supposée horizontale
  const colMean = new Float64Array(pw);
  for (let x = 0; x < pw; x++) {
    let s = 0;
    for (let y = 0; y < ph; y++) s += data[y * pw + x];
    colMean[x] = s / ph;
  }
  // lissage
  const smooth = new Float64Array(pw);
  for (let x = 0; x < pw; x++) {
    let s = 0, n = 0;
    for (let k = -3; k <= 3; k++) { const i = x + k; if (i >= 0 && i < pw) { s += colMean[i]; n++; } }
    smooth[x] = s / n;
  }
  // seuils : les cadres sont les zones claires (négatif scanné en positif) séparées par des bandes sombres
  const min = Math.min(...smooth), max = Math.max(...smooth);
  const thresh = min + (max - min) * 0.35;
  const minGap = Math.max(4, Math.round((opts.minGapRatio ?? 0.03) * pw));
  const frames: FrameRect[] = [];
  let start = -1;
  // lastEnd à -Inf : le premier cadre ne doit pas être écarté par la contrainte d'écart
  // (avec -1, un cadre proche du bord gauche voyait start-lastEnd < minGap et était perdu).
  let lastEnd = -Infinity;
  for (let x = 0; x < pw; x++) {
    const bright = smooth[x] > thresh;
    if (bright && start < 0) start = x;
    if (!bright && start >= 0) {
      if (x - start >= minGap && (start - lastEnd) >= minGap) {
        frames.push({ x: start / pw, y: 0.06, w: (x - start) / pw, h: 0.88 });
        lastEnd = x;
      }
      start = -1;
    }
  }
  if (start >= 0 && pw - start >= minGap) frames.push({ x: start / pw, y: 0.06, w: (pw - start) / pw, h: 0.88 });
  return frames;
}

/** Histogramme de luminance 32 bins depuis un buffer image. */
export async function luminanceHistogram(input: Buffer, bins = 32): Promise<number[]> {
  const sharp = await getSharp();
  const { data, info } = await sharp(input, { limitInputPixels: 100_000_000 })
    .resize({ width: 256, kernel: "nearest" }).grayscale().raw().toBuffer({ resolveWithObject: true });
  const hist = new Array(bins).fill(0);
  for (let i = 0; i < data.length; i++) {
    const b = Math.min(bins - 1, Math.floor((data[i] / 256) * bins));
    hist[b]++;
  }
  return hist;
}
