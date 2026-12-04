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
import { mkdir, readFile, rename, unlink, writeFile } from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";
import type { AssetCategory, AssetDescriptor, AssetId, AssetStore, DerivativeJob, PreviewKind, ProvenanceRecord } from "./contracts.js";
import type { CreativeRecipe, RecipeOp } from "./contracts.js";
import type { StorageBackend } from "./backends/types.js";

const ID_RE = /^[0-9a-f]{64}$/;
const MAX_IMPORT_BYTES = 25 * 1024 * 1024;
/** Limite relevée pour les originaux RAW/TIFF 16 bits (cohérente avec le plafond LibRaw de 300 Mo). */
export const MAX_RAW_IMPORT_BYTES = 300 * 1024 * 1024;

let atomicSeq = 0;
const RETRY_RENAME_CODES = new Set(["EPERM", "EACCES", "EEXIST", "EBUSY", "ENOTEMPTY"]);
const ATOMIC_MAX_TRIES = 5;

/**
 * Écriture atomique robuste (Windows) : tmp unique, rename avec retries bornés en cas de
 * verrouillage temporaire (EPERM/EACCES/...). En cas d'échec définitif, le tmp est nettoyé,
 * l'ANCIENNE destination est laissée intacte (rename jamais effectué) et l'erreur est relancée.
 * L'existence de la destination n'est JAMAIS considérée comme preuve de succès.
 */
export async function writeFileAtomicRetried(
  path: string,
  content: string,
  renameFn: (typeof rename) = rename,
): Promise<void> {
  const tmp = `${path}.tmp-${process.pid}-${++atomicSeq}-${Math.random().toString(36).slice(2, 8)}`;
  await writeFile(tmp, content, "utf8");
  for (let attempt = 1; ; attempt++) {
    try {
      await renameFn(tmp, path);
      return;
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code ?? "";
      if (RETRY_RENAME_CODES.has(code) && attempt < ATOMIC_MAX_TRIES) {
        await new Promise((r) => setTimeout(r, 40 * attempt));
        continue;
      }
      await unlink(tmp).catch(() => {});
      throw error;
    }
  }
}

// ---------------------------------------------------------------------------
// Classification des ressources (ASSET-STORE-RELEASE-01).
// La catégorie et le kind de prévisualisation sont dérivés du mime/extension :
// on ne déclare jamais prévisualisable un format que le navigateur ne rend pas.
// ---------------------------------------------------------------------------

const EXT_CATEGORY: Record<string, AssetCategory> = {
  jpg: "image", jpeg: "image", png: "image", webp: "image", gif: "image", svg: "image", bmp: "image", avif: "image", ico: "image",
  cr2: "raw", cr3: "raw", nef: "raw", arw: "raw", dng: "raw", orf: "raw", rw2: "raw", pef: "raw", raf: "raw",
  wav: "audio", flac: "audio", mp3: "audio", ogg: "audio", m4a: "audio", aac: "audio", opus: "audio",
  mid: "midi", midi: "midi",
  strudel: "pattern", pattern: "pattern",
  mp4: "video", webm: "video", mov: "video", mkv: "video", avi: "video",
  md: "document", markdown: "document", txt: "document", pdf: "document", doc: "document", docx: "document", csv: "document", json: "document", yaml: "document", yml: "document",
  zip: "archive", tar: "archive", gz: "archive", "7z": "archive", rar: "archive",
};

const MIME_CATEGORY: Record<string, AssetCategory> = {
  "image": "image", "audio": "audio", "video": "video", "text": "document", "application": "other", "font": "other",
};

export function categoryOf(mime: string, logicalPath: string): AssetCategory {
  const ext = logicalPath.split(".").pop()?.toLowerCase() ?? "";
  if (EXT_CATEGORY[ext]) return EXT_CATEGORY[ext];
  const top = mime.split("/")[0]?.toLowerCase() ?? "";
  if (top === "image") return "image";
  if (top === "audio") return "audio";
  if (top === "video") return "video";
  if (top === "text") return "document";
  if (mime === "application/midi" || mime === "audio/midi") return "midi";
  if (mime === "application/pdf") return "document";
  if (mime === "application/zip" || mime.includes("compressed") || mime.includes("tar")) return "archive";
  void MIME_CATEGORY;
  return "other";
}

export function previewKindOf(mime: string, logicalPath: string): PreviewKind {
  const cat = categoryOf(mime, logicalPath);
  if (cat === "image") return mime === "image/svg+xml" ? "image" : "image"; // rendu navigateur natif
  if (cat === "audio") return "audio";
  if (cat === "video") return "video";
  const ext = logicalPath.split(".").pop()?.toLowerCase() ?? "";
  if (cat === "document" && ["md", "markdown", "txt", "csv", "json", "yaml", "yml"].includes(ext)) return "text";
  if (cat === "pattern") return "text";
  return null; // raw, midi, archive, autres : stockage seul, aucune prévisualisation revendiquée
}

/** Métadonnées techniques lues dans les en-têtes uniquement (aucun décodage lourd). */
export function extractTechnical(mime: string, logicalPath: string, bytes: Uint8Array): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  const ext = logicalPath.split(".").pop()?.toLowerCase() ?? "";
  try {
    if ((mime === "image/png" || ext === "png") && bytes.length > 24 && bytes[0] === 0x89 && bytes[1] === 0x50) {
      const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      out.width = dv.getUint32(16); out.height = dv.getUint32(20);
    } else if ((mime === "image/gif" || ext === "gif") && bytes.length > 10 && bytes[0] === 0x47 && bytes[1] === 0x49) {
      const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      out.width = dv.getUint16(6, true); out.height = dv.getUint16(8, true);
    } else if ((mime === "image/webp" || ext === "webp") && bytes.length > 30 && bytes[8] === 0x57 && bytes[9] === 0x45) {
      const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      if (bytes[12] === 0x56 && bytes[13] === 0x50) { // VP8
        out.width = dv.getUint16(26, true) & 0x3fff; out.height = dv.getUint16(28, true) & 0x3fff;
      } else if (bytes[12] === 0x56 && bytes[13] === 0x50 && false) { /* VP8L/VP8X non gérés */ }
    } else if ((mime === "image/jpeg" || ext === "jpg" || ext === "jpeg") && bytes.length > 4 && bytes[0] === 0xff && bytes[1] === 0xd8) {
      let i = 2;
      while (i + 9 < bytes.length) {
        if (bytes[i] !== 0xff) { i++; continue; }
        const marker = bytes[i + 1];
        if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
          const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
          out.height = dv.getUint16(i + 5); out.width = dv.getUint16(i + 7);
          break;
        }
        const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
        i += 2 + dv.getUint16(i + 2);
      }
    } else if ((mime === "audio/wav" || ext === "wav") && bytes.length >= 44 && bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[8] === 0x57) {
      const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      const byteRate = dv.getUint32(28, true);
      const dataSize = dv.getUint32(40, true);
      out.channels = dv.getUint16(22, true);
      out.sampleRate = dv.getUint32(24, true);
      if (byteRate > 0) out.durationSec = Math.round((dataSize / byteRate) * 1000) / 1000;
    }
  } catch { /* en-tête illisible : pas de métadonnées techniques, jamais d'erreur d'import */ }
  return out;
}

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
    // Sérialise les écritures d'index ; écriture atomique avec retries bornés (Windows).
    const run = this.persistLock.then(async () => {
      await mkdir(dirname(this.indexPath), { recursive: true });
      await writeFileAtomicRetried(this.indexPath, JSON.stringify(this.index, null, 2));
    });
    // La file reste utilisable après un échec ; l'erreur est remontée à l'appelant via `run`.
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

  async putOriginal(logicalPath: string, bytes: Uint8Array, meta: Omit<Partial<AssetDescriptor>, "id" | "sha256" | "provenance" | "createdAt"> & { provenance?: Partial<ProvenanceRecord> }, opts: { maxBytes?: number } = {}): Promise<AssetDescriptor> {
    this.checkLogicalPath(logicalPath);
    const maxBytes = opts.maxBytes ?? MAX_IMPORT_BYTES;
    if (bytes.length > maxBytes) throw new Error(`Asset trop volumineux (max ${maxBytes / 1048576} Mo).`);
    const id = sha256Hex(bytes);
    await this.backend.putOriginal(id, bytes);
    const now = new Date().toISOString();
    const existing = this.index.assets[id];
    const mime = meta.mime && /^[a-z0-9.+-]+\/[a-z0-9.+-]+$/i.test(meta.mime) ? meta.mime : "application/octet-stream";
    const descriptor: AssetDescriptor = {
      id,
      logicalPath: existing?.logicalPath ?? logicalPath,
      size: bytes.length,
      mime,
      sha256: id,
      createdAt: existing?.createdAt ?? now,
      metadata: { ...(meta.metadata ?? {}) },
      tags: [...new Set((meta.tags ?? []).map((t) => String(t).trim().toLowerCase()).filter((t) => /^[a-z0-9-_]{1,32}$/.test(t)))],
      project: meta.project,
      derivesFrom: meta.derivesFrom && ID_RE.test(meta.derivesFrom) ? meta.derivesFrom : undefined,
      category: existing?.category ?? categoryOf(mime, logicalPath),
      preview: existing?.preview ?? previewKindOf(mime, logicalPath),
      technical: existing?.technical ?? extractTechnical(mime, logicalPath, bytes),
      favorite: existing?.favorite ?? false,
      collections: existing?.collections ?? [],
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
    const a = this.index.assets[id];
    return a ? this.normalize(a) : undefined;
  }

  async getOriginal(id: AssetId): Promise<Uint8Array | undefined> {
    if (!ID_RE.test(id)) throw new Error("Identifiant invalide.");
    return this.backend.getOriginal(id);
  }

  async verify(id: AssetId, bytes: Uint8Array): Promise<boolean> {
    if (sha256Hex(bytes) !== id) return false;
    return this.backend.hasOriginal(id);
  }

  /** Normalise un descripteur d'index historique (champs V14 absents). */
  private normalize(a: AssetDescriptor): AssetDescriptor {
    return {
      ...a,
      category: a.category ?? categoryOf(a.mime, a.logicalPath),
      preview: a.preview === undefined ? previewKindOf(a.mime, a.logicalPath) : a.preview,
      technical: a.technical ?? {},
      favorite: a.favorite ?? false,
      collections: a.collections ?? [],
    };
  }

  async list(options: { includeTrashed?: boolean; trashOnly?: boolean; category?: AssetCategory; collection?: string; favorite?: boolean } = {}): Promise<AssetDescriptor[]> {
    let out = Object.values(this.index.assets).map((a) => this.normalize(a));
    const { includeTrashed, trashOnly, category, collection, favorite } = options;
    if (trashOnly) out = out.filter((a) => !!a.trashedAt);
    else if (!includeTrashed) out = out.filter((a) => !a.trashedAt);
    if (category) out = out.filter((a) => a.category === category);
    if (collection) out = out.filter((a) => (a.collections ?? []).includes(collection));
    if (favorite) out = out.filter((a) => a.favorite);
    return out.sort((a, b) => a.logicalPath.localeCompare(b.logicalPath));
  }

  async listCategories(): Promise<{ category: AssetCategory; count: number }[]> {
    const counts = new Map<AssetCategory, number>();
    for (const a of await this.list()) counts.set(a.category ?? "other", (counts.get(a.category ?? "other") ?? 0) + 1);
    return [...counts.entries()].map(([category, count]) => ({ category, count })).sort((a, b) => a.category.localeCompare(b.category));
  }

  async listCollections(): Promise<{ name: string; count: number }[]> {
    const counts = new Map<string, number>();
    for (const a of await this.list({ includeTrashed: true })) {
      for (const c of a.collections ?? []) counts.set(c, (counts.get(c) ?? 0) + 1);
    }
    return [...counts.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => a.name.localeCompare(b.name));
  }

  async listByProject(project: string): Promise<AssetDescriptor[]> {
    return (await this.list()).filter((a) => a.project === project);
  }

  async search(query: string, limit = 50, includeTrashed = false, trashOnly = false): Promise<AssetDescriptor[]> {
    const q = query.trim().toLowerCase();
    const base = await this.list({ includeTrashed, trashOnly });
    if (!q) return base;
    return base
      .filter((a) => a.logicalPath.toLowerCase().includes(q) || a.tags.some((t) => t.includes(q)) || JSON.stringify(a.metadata).toLowerCase().includes(q) || (a.project ?? "").toLowerCase().includes(q) || (a.collections ?? []).some((c) => c.toLowerCase().includes(q)))
      .slice(0, Math.min(limit, 200));
  }

  /** Bascule favori (versionnée comme une métadonnée). */
  async setFavorite(id: AssetId, favorite: boolean): Promise<AssetDescriptor> {
    const current = await this.getDescriptor(id);
    if (!current) throw new Error("Asset inconnu.");
    const next = this.normalize({ ...current, favorite });
    this.index.assets[id] = next;
    this.index.versions[id] = [...(this.index.versions[id] ?? []), next];
    await this.persist();
    return next;
  }

  /** Définit les collections d'un asset (noms normalisés, max 16). */
  async setCollections(id: AssetId, collections: string[]): Promise<AssetDescriptor> {
    const current = await this.getDescriptor(id);
    if (!current) throw new Error("Asset inconnu.");
    const clean = [...new Set(collections.map((c) => String(c).trim().toLowerCase()).filter((c) => /^[a-z0-9-_ ]{1,40}$/.test(c)))].slice(0, 16);
    const next = this.normalize({ ...current, collections: clean });
    this.index.assets[id] = next;
    this.index.versions[id] = [...(this.index.versions[id] ?? []), next];
    await this.persist();
    return next;
  }

  /** Corbeille (soft-delete) : l'original reste dans le backend, restaurable. */
  async trash(id: AssetId): Promise<AssetDescriptor> {
    const current = await this.getDescriptor(id);
    if (!current) throw new Error("Asset inconnu.");
    if (current.trashedAt) return this.normalize(current);
    const next = this.normalize({ ...current, trashedAt: new Date().toISOString() });
    this.index.assets[id] = next;
    await this.persist();
    return next;
  }

  /** Restauration depuis la corbeille (aucun écrasement : l'original est immuable). */
  async restore(id: AssetId): Promise<AssetDescriptor> {
    const current = await this.getDescriptor(id);
    if (!current) throw new Error("Asset inconnu.");
    if (!current.trashedAt) return this.normalize(current);
    const { trashedAt: _omit, ...rest } = current;
    const next = this.normalize(rest);
    this.index.assets[id] = next;
    await this.persist();
    return next;
  }

  /** Met à jour tags/projet/métadonnées en conservant une version du descripteur. */
  async updateMetadata(id: AssetId, patch: { tags?: string[]; project?: string | null; metadata?: Record<string, unknown> }): Promise<AssetDescriptor> {
    const current = await this.getDescriptor(id);
    if (!current) throw new Error("Asset inconnu.");
    const next: AssetDescriptor = this.normalize({
      ...current,
      tags: patch.tags ? [...new Set(patch.tags.map((t) => String(t).trim().toLowerCase()).filter((t) => /^[a-z0-9-_]{1,32}$/.test(t)))] : current.tags,
      project: patch.project === null ? undefined : (patch.project ?? current.project),
      metadata: patch.metadata ? { ...current.metadata, ...patch.metadata } : current.metadata,
    });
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
