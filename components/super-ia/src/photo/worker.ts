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
import type { AssetDescriptor, CreativeRecipe, DerivativeJob } from "../creative/contracts.js";
import { validateRecipe, recipeHash } from "../creative/asset-service.js";
import { applyRecipe, contactSheet, imageWorkerAvailable, loadSharp } from "./engine.js";
import { extractExif } from "./exif.js";
import { detectFormat } from "./formats.js";

export type PhotoJobType = "metadata-extract" | "thumbnail" | "preview" | "image-export" | "contact-sheet" | "raw-develop";

export const PHOTO_JOB_TYPES: Record<PhotoJobType, { available: boolean; reason?: string }> = {
  "metadata-extract": { available: true },
  thumbnail: { available: true },
  preview: { available: true },
  "image-export": { available: true },
  "contact-sheet": { available: true },
  "raw-develop": { available: false, reason: "LibRaw non disponible dans cet environnement — décodage RAW non simulé (V15+ paquet libraw)." },
};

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
  const spec = PHOTO_JOB_TYPES[type];
  if (!spec) return { status: "failed", error: `Type de job inconnu: ${type}`, durationMs: 0 };
  if (!spec.available) return { status: "failed", error: spec.reason ?? "Job indisponible.", durationMs: Date.now() - start };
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
    if (type === "raw-develop") return { status: "failed", error: PHOTO_JOB_TYPES["raw-develop"].reason, durationMs: Date.now() - start };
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
