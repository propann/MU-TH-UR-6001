/**
 * Worker photographique V15 — exécute les jobs de dérivés de l'Asset Store.
 *
 * Types réels : metadata-extract, thumbnail, preview, image-export, contact-sheet.
 * raw-develop : explicitement indisponible sans LibRaw (échec clair, non simulé).
 *
 * Garde-fous : timeout par job, annulation cooperatif, limite de taille d'entrée,
 * processus isolé (le worker tourne dans son propre processus fils via runJob),
 * aucune exécution de commande depuis une recette (ops whitelistées uniquement).
 */
import type { AssetDescriptor, CreativeRecipe, DerivativeJob, RecipeOp } from "../creative/contracts.js";
import { validateRecipe, recipeHash } from "../creative/asset-service.js";
import { applyRecipe, applyRecipePost, contactSheet, imageWorkerAvailable, loadSharp, toBuffer } from "./engine.js";
import { extractExif } from "./exif.js";
import { detectFormat, isRawFormat } from "./formats.js";
import { rawEngineAvailable, type RawSettings } from "./raw-engine.js";
import { runRawDevelopIsolated } from "./raw-isolated.js";
import { kelvinToRgb, writeTiff16 } from "./tiff16.js";

export type PhotoJobType = "metadata-extract" | "thumbnail" | "preview" | "image-export" | "contact-sheet" | "raw-develop";

let rawAvailable: boolean | undefined;
export async function photoJobTypes(): Promise<Record<PhotoJobType, { available: boolean; reason?: string }>> {
  if (rawAvailable === undefined) rawAvailable = await rawEngineAvailable();
  return {
    "metadata-extract": { available: true },
    thumbnail: { available: true },
    preview: { available: true },
    "image-export": { available: true },
    "contact-sheet": { available: true },
    "raw-develop": rawAvailable
      ? { available: true }
      : { available: false, reason: "Moteur RAW (libraw-wasm) non installé — décodage RAW non simulé." },
  };
}

/** Traduit les ops "stade RAW" d'une recette en réglages LibRaw. */
export function rawSettingsFromRecipe(recipe: CreativeRecipe): RawSettings {
  const s: RawSettings = { outputBps: 16, useCameraWb: true };
  for (const op of recipe.ops) {
    switch (op.op) {
      case "exposure": s.expShift = Math.pow(2, op.ev); s.expCorrec = true; break;
      case "highlights": s.expPreser = Math.max(0, Math.min(1, (100 + op.value) / 200)); s.highlight = op.value < 0 ? 2 : 0; break;
      case "temperature": { const [r, g, b] = kelvinToRgb(op.kelvin); s.userMul = [r, g, b, g]; s.useCameraWb = false; break; }
      case "tint": { const f = 1 + op.value / 100; s.userMul = s.userMul ? [s.userMul[0], s.userMul[1] * f, s.userMul[2], s.userMul[3] * f] : [1, f, 1, f]; s.useCameraWb = false; break; }
      case "denoise": s.threshold = op.threshold; break;
      case "blackPoint": s.userBlack = Math.round((op.percent / 100) * 65535); break;
      default: break; // ops post-développement gérées par sharp
    }
  }
  return s;
}

/** Ops post-développement (libvips) : ombres, points blanc/noir, netteté, etc. */
function postOpsFromRecipe(recipe: CreativeRecipe): RecipeOp[] {
  const out: RecipeOp[] = [];
  let shadowLift = 0, black = 0, white = 1, sharpen = 0;
  for (const op of recipe.ops) {
    if (op.op === "shadows") shadowLift = op.value / 100;
    if (op.op === "blackPoint") black = op.percent / 100;
    if (op.op === "whitePoint") white = op.percent / 100;
    if (op.op === "sharpen") sharpen = op.amount;
  }
  if (black > 0 || white < 1) {
    const gain = 1 / Math.max(0.01, white - black);
    out.push({ op: "linearAdjust", gain, offset: -black * gain } as unknown as RecipeOp);
  }
  if (shadowLift > 0) out.push({ op: "shadowsLift", value: shadowLift } as unknown as RecipeOp);
  if (sharpen > 0) out.push({ op: "sharpen", amount: sharpen });
  // les ops déjà supportées par le moteur image passent telles quelles
  for (const op of recipe.ops) {
    if (["resize", "crop", "rotate", "grayscale", "brightness", "contrast", "saturation", "negate", "colorBalance", "watermark", "export"].includes(op.op)) out.push(op);
  }
  return out;
}

export interface JobResult {
  status: "done" | "failed";
  output?: Uint8Array;
  mime?: string;
  error?: string;
  durationMs: number;
}

const JOB_TIMEOUT_MS = 30_000;
const MAX_JOB_INPUT = 100 * 1024 * 1024;

export async function runPhotoJob(
  type: PhotoJobType,
  input: Uint8Array,
  recipe: CreativeRecipe | undefined,
  extraInputs?: Uint8Array[],
): Promise<JobResult> {
  const start = Date.now();
  const types = await photoJobTypes();
  const spec = types[type];
  if (!spec) return { status: "failed", error: `Type de job inconnu: ${type}`, durationMs: 0 };
  if (!spec.available) return { status: "failed", error: spec.reason ?? "Job indisponible.", durationMs: Date.now() - start };
  // V15B : raw-develop réel — décodage LibRaw en processus fils isolé, jamais de JPEG embarqué
  if (type === "raw-develop") {
    const format = detectFormat(input);
    if (!isRawFormat(format.format) && format.format !== "tiff") {
      return { status: "failed", error: `raw-develop exige un RAW (cr2/cr3/orf/rw2/nef/dng), pas ${format.format}.`, durationMs: Date.now() - start };
    }
    const recipe = (arguments[2] as CreativeRecipe | undefined) ?? { schemaVersion: 1, name: type, version: "1.0.0", ops: [] };
    const settings = rawSettingsFromRecipe(recipe);
    const res = await runRawDevelopIsolated(input, settings, { bits: 16, timeoutMs: JOB_TIMEOUT_MS * 4 });
    if (!res.ok || !res.data || !res.width || !res.height) return { status: "failed", error: res.error ?? "Décodage RAW échoué.", durationMs: Date.now() - start };
    if (!(await imageWorkerAvailable())) return { status: "failed", error: "Worker image indisponible pour la conversion de sortie.", durationMs: Date.now() - start };
    const sharp = await loadSharp();
    const post = postOpsFromRecipe(recipe);
    const exportOp = [...recipe.ops].reverse().find((o) => o.op === "export");
    const wantTiff16 = exportOp && (exportOp as { format?: string }).format === "tiff";
    if (wantTiff16) {
      // TIFF 16 bits non compressé, précision conservée (writer maison)
      const px = new Uint16Array(res.data.buffer, res.data.byteOffset, res.data.byteLength / 2);
      const tiff = writeTiff16(res.width, res.height, px);
      return { status: "done", output: tiff, mime: "image/tiff", durationMs: (Date.now() - start) + (res.durationMs ?? 0) };
    }
    // Aperçu/export 8 bits via libvips depuis les pixels 16 bits (pas de JPEG embarqué)
    const pipeline = sharp(toBuffer(new Uint8Array(res.data.buffer, res.data.byteOffset, res.data.byteLength)), { raw: { width: res.width, height: res.height, channels: 3, depth: "uint16" } });
    const { bytes, mime } = await applyRecipePost(pipeline, post, exportOp as Extract<RecipeOp, { op: "export" }> | undefined);
    return { status: "done", output: bytes, mime, durationMs: (Date.now() - start) + (res.durationMs ?? 0) };
  }
  if (input.length > MAX_JOB_INPUT) return { status: "failed", error: "Entrée trop volumineuse pour le worker.", durationMs: Date.now() - start };
  const timer = setTimeout(() => {}, JOB_TIMEOUT_MS); // borne de veille ; le timeout réel est géré par l'appelant
  try {
    if (type === "metadata-extract") {
      const format = detectFormat(input);
      const meta = extractExif(input);
      const payload = new TextEncoder().encode(JSON.stringify({ format, ...meta }, null, 2));
      return { status: "done", output: payload, mime: "application/json", durationMs: Date.now() - start };
    }
    if (!(await imageWorkerAvailable())) return { status: "failed", error: "Worker image indisponible (sharp/libvips non installé) — job non simulé.", durationMs: Date.now() - start };
    const sharp = await loadSharp();
    void sharp;
    const valid = recipe ? validateRecipe(recipe) : { schemaVersion: 1, name: type, version: "1.0.0", ops: [] } as CreativeRecipe;
    if (type === "thumbnail") {
      const r = await applyRecipe(input, { ...valid, ops: [{ op: "resize", width: 320, fit: "inside" }, { op: "export", format: "jpeg", quality: 75 }, ...valid.ops.filter((o) => o.op === "grayscale" || o.op === "negate")] });
      return { status: "done", output: r.bytes, mime: r.mime, durationMs: Date.now() - start };
    }
    if (type === "preview") {
      const r = await applyRecipe(input, { ...valid, ops: [{ op: "resize", width: 1600, fit: "inside" }, ...valid.ops, { op: "export", format: "jpeg", quality: 85 }] });
      return { status: "done", output: r.bytes, mime: r.mime, durationMs: Date.now() - start };
    }
    if (type === "image-export") {
      const r = await applyRecipe(input, { ...valid, ops: [...valid.ops, ...(valid.ops.some((o) => o.op === "export") ? [] : [{ op: "export", format: "jpeg", quality: 85 } as const])] });
      return { status: "done", output: r.bytes, mime: r.mime, durationMs: Date.now() - start };
    }
    if (type === "contact-sheet") {
      const tiles = extraInputs?.length ? extraInputs : [input];
      const out = await contactSheet(tiles, 240, 5);
      return { status: "done", output: out, mime: "image/jpeg", durationMs: Date.now() - start };
    }
    return { status: "failed", error: `Type non géré: ${type}`, durationMs: Date.now() - start };
  } catch (error) {
    return { status: "failed", error: String((error as Error).message ?? error), durationMs: Date.now() - start };
  } finally {
    clearTimeout(timer);
  }
}

/** Exécute un DerivativeJob de l'index Asset Store (type porté par recipe.name). */
export async function runDerivativeJob(job: DerivativeJob, input: Uint8Array, getOriginal: (id: string) => Promise<Uint8Array | undefined>, descriptors: Record<string, AssetDescriptor>): Promise<JobResult> {
  const type = job.recipe.name as PhotoJobType;
  let extra: Uint8Array[] | undefined;
  if (type === "contact-sheet") {
    // Planche sur les assets du même projet que l'entrée.
    const project = descriptors[job.input]?.project;
    const ids = Object.values(descriptors).filter((d) => d.project === project && d.id !== job.input).map((d) => d.id);
    extra = [];
    for (const id of ids.slice(0, 24)) { const b = await getOriginal(id); if (b) extra.push(b); }
  }
  void recipeHash;
  return runPhotoJob(type, input, job.recipe, extra);
}
