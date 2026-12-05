/**
 * PhotoService V15 — couche photo au-dessus de l'Asset Store (V14).
 * Import non destructif (originaux immuables SHA256), EXIF, recettes non
 * destructives par asset, jobs worker réels, export et planches-contact.
 * Les jobs raw-* restent explicitement indisponibles sans LibRaw.
 */
import { createHash } from "node:crypto";
import type { AssetDescriptor, AssetId, CreativeRecipe } from "../creative/contracts.js";
import { AssetService, MAX_RAW_IMPORT_BYTES, recipeHash, validateRecipe } from "../creative/asset-service.js";
import { extractExif, type PhotoMetadata } from "./exif.js";
import { detectFormat, type DetectedFormat, SUPPORTED_FORMATS } from "./formats.js";
import { photoJobTypes, runDerivativeJob, type PhotoJobType } from "./worker.js";

export interface PhotoImportResult {
  descriptor: AssetDescriptor;
  format: DetectedFormat;
  exif: PhotoMetadata;
  deduplicated: boolean;
}

export class PhotoService {
  constructor(private readonly assets: AssetService) {}

  /** Import un fichier photo : détection réelle du format, dédup SHA256, EXIF. */
  async importPhoto(logicalPath: string, bytes: Uint8Array, opts: { project?: string; tags?: string[] } = {}): Promise<PhotoImportResult> {
    const format = detectFormat(bytes); // lève si non supporté
    if (!SUPPORTED_FORMATS.includes(format.format)) throw new Error(`Format non supporté: ${format.format}`);
    const exif = extractExif(bytes);
    if (exif.dngVersion) format.format = "dng";
    const before = await this.assets.getDescriptor(createHash("sha256").update(bytes).digest("hex"));
    // RAW et TIFF 16 bits : limite relevée (300 Mo, cohérente avec le plafond LibRaw) ;
    // les autres formats restent à 25 Mo.
    const maxBytes = format.kind === "raw" || format.format === "tiff" ? MAX_RAW_IMPORT_BYTES : undefined;
    const descriptor = await this.assets.putOriginal(logicalPath, bytes, {
      mime: format.mime,
      tags: [...(opts.tags ?? []), "photo", format.format],
      project: opts.project,
      metadata: { exif, format: format.format, kind: format.kind, decodable: format.decodable },
      provenance: { source: exif.make ? `${exif.make} ${exif.model ?? ""}`.trim() : "import photo", tool: "mother-photo-lab", toolVersion: "0.1.0" },
    }, { maxBytes });
    return { descriptor, format, exif, deduplicated: before !== undefined };
  }

  async importBatch(files: { logicalPath: string; bytes: Uint8Array }[], opts: { project?: string } = {}): Promise<PhotoImportResult[]> {
    const out: PhotoImportResult[] = [];
    for (const f of files) out.push(await this.importPhoto(f.logicalPath, f.bytes, opts)); // séquentiel : dédup sûre
    return out;
  }

  async listPhotos(filter: { project?: string; tag?: string; format?: string } = {}): Promise<AssetDescriptor[]> {
    let all = (await this.assets.list()).filter((a) => a.tags.includes("photo"));
    const proj = filter.project, tag = filter.tag;
    if (proj) all = all.filter((a) => a.project === proj);
    if (tag) all = all.filter((a) => a.tags.includes(tag));
    const fmt = filter.format;
    if (fmt) all = all.filter((a) => String(a.metadata?.format) === fmt);
    return all;
  }

  async getPhoto(id: AssetId) {
    const d = await this.assets.getDescriptor(id);
    if (!d || !d.tags.includes("photo")) throw new Error("Photo inconnue.");
    return d;
  }

  /** Recette non destructive attachée à une photo (stockée dans les métadonnées versionnées). */
  async getRecipe(id: AssetId): Promise<CreativeRecipe | undefined> {
    const d = await this.getPhoto(id);
    return d.metadata?.photoRecipe as CreativeRecipe | undefined;
  }

  async setRecipe(id: AssetId, recipe: unknown): Promise<CreativeRecipe> {
    const valid = validateRecipe(recipe);
    const d = await this.getPhoto(id);
    await this.assets.updateMetadata(id, { metadata: { ...d.metadata, photoRecipe: valid } });
    return valid;
  }

  /** File un job photo réel et stocke le dérivé avec provenance (recipeHash). */
  async runJob(id: AssetId, type: string, recipe?: unknown): Promise<{ jobId: string; status: string; derivativeKey?: string; error?: string }> {
    const jobType = type as PhotoJobType;
    const spec = (await photoJobTypes())[jobType];
    if (!spec) throw new Error(`Type de job inconnu: ${type}`);
    if (!spec.available) throw new Error(spec.reason ?? "Job indisponible.");
    const d = await this.getPhoto(id);
    const input = await this.assets.getOriginal(id);
    if (!input) throw new Error("Original absent du backend.");
    const validRecipe: CreativeRecipe = recipe
      ? validateRecipe(recipe)
      : { schemaVersion: 1, name: type, version: "1.0.0", ops: [] };
    validRecipe.name = jobType;
    const job = await this.assets.queueDerivative(id, validRecipe);
    const result = await runDerivativeJob({ ...job, recipe: validRecipe }, input, (x) => this.assets.getOriginal(x), Object.fromEntries((await this.assets.list()).map((a) => [a.id, a])));
    if (result.status === "done" && result.output) {
      const rh = recipeHash(validRecipe);
      const ext = result.mime === "image/png" ? "png" : result.mime === "image/webp" ? "webp" : result.mime === "application/json" ? "json" : "jpg";
      const key = await this.assets.storeDerivative(id, rh, ext, result.output);
      return { jobId: job.id, status: "done", derivativeKey: key };
    }
    return { jobId: job.id, status: "failed", error: result.error };
  }

  /** Vérifie l'intégrité de tous les originaux (SHA256) — avant/après toute opération. */
  async verifyAllOriginals(): Promise<{ checked: number; ok: number }> {
    let checked = 0, ok = 0;
    for (const a of await this.assets.list()) {
      const bytes = await this.assets.getOriginal(a.id);
      checked++;
      if (bytes && (await this.assets.verify(a.id, bytes))) ok++;
    }
    return { checked, ok };
  }

  async jobTypes() {
    return photoJobTypes();
  }

  async listDerivativeKeys(id: AssetId): Promise<string[]> {
    return this.assets.listDerivativeKeys(id);
  }

  async getDerivativeBytes(key: string): Promise<Uint8Array | undefined> {
    if (!/^[0-9a-f]{64}\/[0-9a-f]{64}\.[a-z0-9]{1,8}$/.test(key)) throw new Error("Clé de dérivé invalide.");
    return this.assets.getDerivative(key);
  }

  /** V16 Darkroom : lecture de l'original immuable (jamais modifié). */
  async getOriginalBytes(id: AssetId): Promise<Uint8Array | undefined> {
    return this.assets.getOriginal(id);
  }
}

