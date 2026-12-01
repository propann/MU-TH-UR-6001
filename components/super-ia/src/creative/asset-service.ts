/**
 * Asset Store V14 — moteur métier (indépendant du backend de stockage).
 *
 * Implémente les contrats V05B (AssetStore, AssetDescriptor, ProvenanceRecord,
 * DerivativeJob, CreativeRecipe) au-dessus d'un StorageBackend. Le backend
 * local SSD est branché par défaut ; les backends distants (Mother Cloud…)
 * se pluggeront via la même interface sans toucher à ce fichier.
 *
 * Règles : originaux immuables (id = SHA256), jamais dans Git ; chemins logiques
 * validés (pas de traversée) ; recettes validées contre un schéma fermé (aucune
 * exécution de code) ; versions des métadonnées conservées ; manifeste de
 * sauvegarde par empreintes.
 */
import { createHash } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";
import type { AssetDescriptor, AssetId, AssetStore, DerivativeJob, ProvenanceRecord } from "./contracts.js";
import type { CreativeRecipe, RecipeOp } from "./contracts.js";
import type { StorageBackend } from "./backends/types.js";

const ID_RE = /^[0-9a-f]{64}$/;
const MAX_IMPORT_BYTES = 25 * 1024 * 1024;

const sha256Hex = (bytes: Uint8Array): string => createHash("sha256").update(bytes).digest("hex");

interface AssetIndex {
  schemaVersion: 1;
  assets: Record<AssetId, AssetDescriptor>;
  versions: Record<AssetId, AssetDescriptor[]>;
  jobs: DerivativeJob[];
}

const RECIPE_OPS: Record<RecipeOp["op"], (op: Record<string, unknown>) => void> = {
  resize: (o) => { if (o.width !== undefined && (!Number.isInteger(o.width) || (o.width as number) <= 0 || (o.width as number) > 20000)) throw new Error("resize.width invalide"); if (o.height !== undefined && (!Number.isInteger(o.height) || (o.height as number) <= 0 || (o.height as number) > 20000)) throw new Error("resize.height invalide"); if (o.fit !== undefined && !["cover", "contain", "inside"].includes(String(o.fit))) throw new Error("resize.fit invalide"); },
  crop: (o) => { for (const k of ["x", "y", "width", "height"] as const) { if (!Number.isInteger(o[k]) || (o[k] as number) < 0) throw new Error(`crop.${k} invalide`); } },
  rotate: (o) => { if (!Number.isFinite(o.degrees) || Math.abs(Number(o.degrees)) > 360) throw new Error("rotate.degrees invalide"); },
  grayscale: () => {},
  brightness: (o) => { if (!Number.isFinite(o.factor) || Number(o.factor) < 0 || Number(o.factor) > 2) throw new Error("brightness.factor hors 0..2"); },
  contrast: (o) => { if (!Number.isFinite(o.factor) || Number(o.factor) < 0 || Number(o.factor) > 2) throw new Error("contrast.factor hors 0..2"); },
  saturation: (o) => { if (!Number.isFinite(o.factor) || Number(o.factor) < 0 || Number(o.factor) > 2) throw new Error("saturation.factor hors 0..2"); },
  exposure: (o) => { if (!Number.isFinite(o.ev) || Number(o.ev) < -3 || Number(o.ev) > 3) throw new Error("exposure.ev hors -3..+3"); },
  temperature: (o) => { if (!Number.isFinite(o.kelvin) || Number(o.kelvin) < 2000 || Number(o.kelvin) > 12000) throw new Error("temperature.kelvin hors 2000..12000"); },
  tint: (o) => { if (!Number.isFinite(o.value) || Math.abs(Number(o.value)) > 100) throw new Error("tint.value hors -100..100"); },
  highlights: (o) => { if (!Number.isFinite(o.value) || Math.abs(Number(o.value)) > 100) throw new Error("highlights.value hors -100..100"); },
  shadows: (o) => { if (!Number.isFinite(o.value) || Math.abs(Number(o.value)) > 100) throw new Error("shadows.value hors -100..100"); },
  blackPoint: (o) => { if (!Number.isFinite(o.percent) || Number(o.percent) < 0 || Number(o.percent) > 50) throw new Error("blackPoint.percent hors 0..50"); },
  whitePoint: (o) => { if (!Number.isFinite(o.percent) || Number(o.percent) < 50 || Number(o.percent) > 100) throw new Error("whitePoint.percent hors 50..100"); },
  sharpen: (o) => { if (!Number.isFinite(o.amount) || Number(o.amount) < 0 || Number(o.amount) > 3) throw new Error("sharpen.amount hors 0..3"); },
  denoise: (o) => { if (!Number.isFinite(o.threshold) || Number(o.threshold) < 0 || Number(o.threshold) > 100) throw new Error("denoise.threshold hors 0..100"); },
  linearAdjust: (o) => { if (!Number.isFinite(o.gain) || Number(o.gain) <= 0 || Number(o.gain) > 100 || !Number.isFinite(o.offset)) throw new Error("linearAdjust invalide"); },
  shadowsLift: (o) => { if (!Number.isFinite(o.value) || Number(o.value) < 0 || Number(o.value) > 1) throw new Error("shadowsLift.value hors 0..1"); },
  negate: () => {},
  colorBalance: (o) => { for (const k of ["red", "green", "blue"] as const) { if (!Number.isFinite(o[k]) || Number(o[k]) < -1 || Number(o[k]) > 1) throw new Error(`colorBalance.${k} hors -1..1`); } },
  iccp: (o) => { if (typeof o.profile !== "string" || !/^[a-z0-9-]{1,64}$/i.test(o.profile)) throw new Error("iccp.profile invalide"); },
  watermark: (o) => { if (typeof o.text !== "string" || o.text.length > 200) throw new Error("watermark.text invalide"); },
  export: (o) => { if (!["jpeg", "png", "webp", "tiff"].includes(String(o.format))) throw new Error("export.format invalide"); if (!Number.isInteger(o.quality) || (o.quality as number) < 1 || (o.quality as number) > 100) throw new Error("export.quality hors 1..100"); },
};

export function validateRecipe(recipe: unknown): CreativeRecipe {
  const r = recipe as CreativeRecipe;
  if (!r || typeof r !== "object") throw new Error("Recette invalide.");
  if (r.schemaVersion !== 1) throw new Error("schemaVersion doit être 1.");
  if (typeof r.name !== "string" || r.name.length < 1 || r.name.length > 100) throw new Error("Recette: nom invalide.");
  if (typeof r.version !== "string" || !/^\d+\.\d+\.\d+$/.test(r.version)) throw new Error("Recette: version semver requise.");
  if (!Array.isArray(r.ops) || r.ops.length > 32) throw new Error("Recette: ops doit être un tableau (max 32).");
  for (const op of r.ops) {
    if (!op || typeof op !== "object" || typeof (op as RecipeOp).op !== "string") throw new Error("Op invalide.");
    const fn = RECIPE_OPS[(op as RecipeOp).op];
    if (!fn) throw new Error(`Op non supportée: ${(op as RecipeOp).op}`);
    fn(op as unknown as Record<string, unknown>);
  }
  return r;
}

export const recipeHash = (recipe: CreativeRecipe): string => sha256Hex(new TextEncoder().encode(JSON.stringify(recipe)));

export class AssetService implements AssetStore {
  private index: AssetIndex = { schemaVersion: 1, assets: {}, versions: {}, jobs: [] };
  private constructor(private readonly backend: StorageBackend, private readonly indexPath: string) {}

  static async open(backend: StorageBackend, home: string): Promise<AssetService> {
    const dir = join(home, "assets");
    await mkdir(dir, { recursive: true });
    const indexPath = join(dir, "index.json");
    let index: AssetIndex | undefined;
    try { index = JSON.parse(await readFile(indexPath, "utf8")) as AssetIndex; } catch { /* première ouverture */ }
    const svc = new AssetService(backend, indexPath);
    svc.index = index && index.schemaVersion === 1 ? index : svc.index;
    await svc.persist();
    return svc;
  }

  private persistSeq = 0;
  private persistLock: Promise<void> = Promise.resolve();

  private async persist(): Promise<void> {
    // Sérialise les écritures d'index et utilise un tmp unique (concurrence import batch).
    const run = this.persistLock.then(async () => {
      await mkdir(dirname(this.indexPath), { recursive: true });
      const tmp = `${this.indexPath}.tmp-${process.pid}-${++this.persistSeq}`;
      await writeFile(tmp, JSON.stringify(this.index, null, 2));
      await rename(tmp, this.indexPath);
    });
    this.persistLock = run.catch(() => {});
    return run;
  }

  private checkLogicalPath(p: string): void {
    if (!p || p.length > 512) throw new Error("Chemin logique invalide.");
    if (p.includes("\\") || p.includes("\0") || p.startsWith("/") || p.includes("//")) throw new Error("Chemin logique invalide (traversée interdite).");
    for (const segment of p.split("/")) {
      if (segment === "" || segment === "." || segment === "..") throw new Error("Chemin logique invalide (traversée interdite).");
      if (!/^[\p{L}\p{N} ._()\[\]-]+$/u.test(segment)) throw new Error("Chemin logique invalide (caractères non autorisés).");
    }
    if (!/\.[A-Za-z0-9]{1,10}$/.test(p)) throw new Error("Chemin logique invalide (extension requise).");
  }

  async putOriginal(logicalPath: string, bytes: Uint8Array, meta: Omit<Partial<AssetDescriptor>, "id" | "sha256" | "provenance" | "createdAt"> & { provenance?: Partial<ProvenanceRecord> }): Promise<AssetDescriptor> {
    this.checkLogicalPath(logicalPath);
    if (bytes.length > MAX_IMPORT_BYTES) throw new Error(`Asset trop volumineux (max ${MAX_IMPORT_BYTES / 1048576} Mo).`);
    const id = sha256Hex(bytes);
    await this.backend.putOriginal(id, bytes);
    const now = new Date().toISOString();
    const existing = this.index.assets[id];
    const descriptor: AssetDescriptor = {
      id,
      logicalPath: existing?.logicalPath ?? logicalPath,
      size: bytes.length,
      mime: meta.mime && /^[a-z0-9.+-]+\/[a-z0-9.+-]+$/i.test(meta.mime) ? meta.mime : "application/octet-stream",
      sha256: id,
      createdAt: existing?.createdAt ?? now,
      metadata: { ...(meta.metadata ?? {}) },
      tags: [...new Set((meta.tags ?? []).map((t) => String(t).trim().toLowerCase()).filter((t) => /^[a-z0-9-_]{1,32}$/.test(t)))],
      project: meta.project,
      derivesFrom: meta.derivesFrom && ID_RE.test(meta.derivesFrom) ? meta.derivesFrom : undefined,
      provenance: {
        source: String(meta.provenance?.source ?? "import manuel"),
        importedAt: now,
        tool: String(meta.provenance?.tool ?? "mother-asset-store"),
        toolVersion: String(meta.provenance?.toolVersion ?? "0.1.0"),
        recipeHash: meta.provenance?.recipeHash,
      },
    };
    this.index.assets[id] = descriptor;
    if (!this.index.versions[id]) this.index.versions[id] = [];
    if (!existing) this.index.versions[id].push(descriptor);
    await this.persist();
    return descriptor;
  }

  async getDescriptor(id: AssetId): Promise<AssetDescriptor | undefined> {
    if (!ID_RE.test(id)) throw new Error("Identifiant invalide.");
    return this.index.assets[id];
  }

  async getOriginal(id: AssetId): Promise<Uint8Array | undefined> {
    if (!ID_RE.test(id)) throw new Error("Identifiant invalide.");
    return this.backend.getOriginal(id);
  }

  async verify(id: AssetId, bytes: Uint8Array): Promise<boolean> {
    if (sha256Hex(bytes) !== id) return false;
    return this.backend.hasOriginal(id);
  }

  async list(): Promise<AssetDescriptor[]> {
    return Object.values(this.index.assets).sort((a, b) => a.logicalPath.localeCompare(b.logicalPath));
  }

  async listByProject(project: string): Promise<AssetDescriptor[]> {
    return (await this.list()).filter((a) => a.project === project);
  }

  async search(query: string, limit = 50): Promise<AssetDescriptor[]> {
    const q = query.trim().toLowerCase();
    if (!q) return this.list();
    return (await this.list())
      .filter((a) => a.logicalPath.toLowerCase().includes(q) || a.tags.some((t) => t.includes(q)) || JSON.stringify(a.metadata).toLowerCase().includes(q) || (a.project ?? "").toLowerCase().includes(q))
      .slice(0, Math.min(limit, 200));
  }

  /** Met à jour tags/projet/métadonnées en conservant une version du descripteur. */
  async updateMetadata(id: AssetId, patch: { tags?: string[]; project?: string | null; metadata?: Record<string, unknown> }): Promise<AssetDescriptor> {
    const current = await this.getDescriptor(id);
    if (!current) throw new Error("Asset inconnu.");
    const next: AssetDescriptor = {
      ...current,
      tags: patch.tags ? [...new Set(patch.tags.map((t) => String(t).trim().toLowerCase()).filter((t) => /^[a-z0-9-_]{1,32}$/.test(t)))] : current.tags,
      project: patch.project === null ? undefined : (patch.project ?? current.project),
      metadata: patch.metadata ? { ...current.metadata, ...patch.metadata } : current.metadata,
    };
    this.index.assets[id] = next;
    this.index.versions[id] = [...(this.index.versions[id] ?? []), next];
    await this.persist();
    return next;
  }

  async listVersions(id: AssetId): Promise<AssetDescriptor[]> {
    if (!ID_RE.test(id)) throw new Error("Identifiant invalide.");
    return this.index.versions[id] ?? [];
  }

  /** File de jobs de dérivés (recette validée, déterministe, sans exécution de code). */
  async queueDerivative(id: AssetId, recipe: unknown): Promise<DerivativeJob> {
    const descriptor = await this.getDescriptor(id);
    if (!descriptor) throw new Error("Asset inconnu.");
    const valid = validateRecipe(recipe);
    const rh = recipeHash(valid);
    const job: DerivativeJob = {
      id: sha256Hex(new TextEncoder().encode(`${id}:${rh}:${Date.now()}:${Math.random()}`)),
      input: id,
      recipe: valid,
      status: "queued",
      createdAt: new Date().toISOString(),
      worker: "local-ssd",
    };
    this.index.jobs.push(job);
    await this.persist();
    return job;
  }

  async listJobs(id?: AssetId): Promise<DerivativeJob[]> {
    return this.index.jobs.filter((j) => !id || j.input === id);
  }

  /** Exécution locale : aucun worker image (LibRaw/sharp = V15 Photo Lab) — échec explicite, jamais simulé. */
  async processJobs(): Promise<DerivativeJob[]> {
    const done: DerivativeJob[] = [];
    for (const job of this.index.jobs) {
      if (job.status !== "queued") continue;
      const descriptor = this.index.assets[job.input];
      if (!descriptor) { job.status = "failed"; job.error = "Asset d'entrée introuvable."; }
      else if (!descriptor.mime.startsWith("image/")) { job.status = "failed"; job.error = `Aucun worker local pour ${descriptor.mime} (V15 Photo Lab requis pour le traitement d'images).`; }
      else { job.status = "failed"; job.error = "Aucun worker d'images local (V15 Photo Lab requis) — job conservé, non simulé."; }
      done.push(job);
    }
    if (done.length) await this.persist();
    return done;
  }

  /** Manifeste de sauvegarde : empreintes de tous les originaux (pour restic externe). */
  async backupManifest(): Promise<{ kind: string; createdAt: string; count: number; totalBytes: number; assets: { id: AssetId; sha256: AssetId; size: number; logicalPath: string }[] }> {
    const assets = await this.list();
    return {
      kind: this.backend.kind,
      createdAt: new Date().toISOString(),
      count: assets.length,
      totalBytes: assets.reduce((n, a) => n + a.size, 0),
      assets: assets.map((a) => ({ id: a.id, sha256: a.sha256, size: a.size, logicalPath: a.logicalPath })),
    };
  }

  async backendStats() {
    return this.backend.stats();
  }

  /** Stocke un dérivé (cache régénérable) : derivatives/<assetId>/<recipeHash>.<ext>. */
  async storeDerivative(assetId: AssetId, rh: string, ext: string, bytes: Uint8Array): Promise<string> {
    if (!ID_RE.test(assetId) || !/^[0-9a-f]{64}$/.test(rh) || !/^[a-z0-9]{1,8}$/.test(ext)) throw new Error("Clé de dérivé invalide.");
    const key = `${assetId}/${rh}.${ext}`;
    await this.backend.putDerivative(key, bytes);
    return key;
  }

  async getDerivative(key: string): Promise<Uint8Array | undefined> {
    return this.backend.getDerivative(key);
  }

  async listDerivativeKeys(assetId?: AssetId): Promise<string[]> {
    const all = await this.backend.listDerivatives();
    return assetId ? all.filter((k) => k.startsWith(assetId + "/")) : all;
  }

  static resolveRoot(home: string): string {
    const root = process.env.MOTHER_ASSET_ROOT ?? join(home, "assets-store");
    return resolve(root);
  }
}

export { resolve as resolvePath, sep as sepChar };
