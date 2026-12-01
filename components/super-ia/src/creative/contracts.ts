/**
 * Contrats communs Creative Foundation (V05B) — Asset Store, Photo Lab,
 * Darkroom, Creative Lab, Mother Memory.
 *
 * Règles absolues :
 * - originaux immuables, adressés par SHA256, jamais dans Git ;
 * - dérivés régénérables (recette + hash d'entrée) ;
 * - permissions distinctes : lecture / import / transformation / export ;
 * - aucune exécution de code arbitraire depuis une recette.
 */
import type { Permission } from "../core/modules/types.js";

/** Identifiant d'asset = hash SHA256 du contenu (hex 64). */
export type AssetId = string;

export interface ProvenanceRecord {
  source: string; // appareil, scanner, import…
  importedAt: string; // ISO
  tool: string;
  toolVersion: string;
  recipeHash?: string; // pour un dérivé
}

export interface AssetDescriptor {
  id: AssetId;
  logicalPath: string; // ex. photos/2026/...
  size: number;
  mime: string;
  sha256: AssetId;
  createdAt: string;
  metadata: Record<string, unknown>;
  tags: string[];
  project?: string;
  derivesFrom?: AssetId;
  provenance: ProvenanceRecord;
}

/** Originaux immuables ; dérivés en cache régénérable. */
export interface AssetStore {
  putOriginal(logicalPath: string, bytes: Uint8Array, meta: Partial<AssetDescriptor>): Promise<AssetDescriptor>;
  getDescriptor(id: AssetId): Promise<AssetDescriptor | undefined>;
  verify(id: AssetId, bytes: Uint8Array): Promise<boolean>;
  listByProject(project: string): Promise<AssetDescriptor[]>;
}

/** Document Markdown + frontmatter (Mother Memory). */
export interface DocumentStore {
  read(path: string): Promise<string>;
  writeExclusive(path: string, content: string): Promise<void>; // jamais d'écrasement
  listLinks(content: string): string[]; // backlinks [[...]]
}

/** Recherche locale : FTS lexical + (option) embeddings locaux. */
export interface SearchIndex {
  index(docId: string, text: string): Promise<void>;
  search(query: string, limit?: number): Promise<{ docId: string; score: number; excerpt: string }[]>;
}

/** Traitement = recette déterministe appliquée à un asset. */
export interface DerivativeJob {
  id: string;
  input: AssetId;
  recipe: CreativeRecipe;
  status: "queued" | "running" | "done" | "failed";
  output?: AssetId;
  error?: string;
  worker?: string;
  createdAt: string;
}

/** Recette créative/photo : JSON déclaratif versionné, schéma validé, déterministe. */
export interface CreativeRecipe {
  schemaVersion: 1;
  name: string;
  version: string;
  ops: RecipeOp[];
  presets?: Record<string, unknown>;
}

export type RecipeOp =
  | { op: "resize"; width?: number; height?: number; fit?: "cover" | "contain" | "inside" }
  | { op: "crop"; x: number; y: number; width: number; height: number }
  | { op: "rotate"; degrees: number }
  | { op: "grayscale" }
  | { op: "brightness"; factor: number } // 0..2
  | { op: "contrast"; factor: number } // 0..2
  | { op: "saturation"; factor: number } // 0..2 (V15 Photo Lab)
  // V15B — réglages photographiques (LOT 4). Appliqués au stade RAW (LibRaw)
  // ou post-développement (libvips) selon l'op ; les non qualifiés restent absents.
  | { op: "exposure"; ev: number } // -3..+3 EV, échelle linéaire 2^EV (LibRaw expShift)
  | { op: "temperature"; kelvin: number } // 2000..12000 K (balance des blancs manuelle)
  | { op: "tint"; value: number } // -100..+100 (magenta/vert)
  | { op: "highlights"; value: number } // -100..+100 (LibRaw expPreser/highlight)
  | { op: "shadows"; value: number } // -100..+100 (relèvement des ombres, linéaire)
  | { op: "blackPoint"; percent: number } // 0..50 %
  | { op: "whitePoint"; percent: number } // 50..100 %
  | { op: "sharpen"; amount: number } // 0..3 (libvips)
  | { op: "denoise"; threshold: number } // 0..100 (wavelet LibRaw)
  // Ops internes générées par le moteur à partir de blackPoint/whitePoint/shadows (V15B)
  | { op: "linearAdjust"; gain: number; offset: number } // normalisation point noir/blanc
  | { op: "shadowsLift"; value: number } // 0..1, gamma doux d'approximation (documenté)
  | { op: "negate" } // inversion négatif (Darkroom)
  | { op: "colorBalance"; red: number; green: number; blue: number } // -1..1
  | { op: "iccp"; profile: string } // profil ICC nommé, local uniquement
  | { op: "watermark"; text: string }
  | { op: "export"; format: "jpeg" | "png" | "webp"; quality: number }; // 1..100

/** Manifeste de projet (édition artistique reproductible). */
export interface ProjectManifest {
  schemaVersion: 1;
  id: string;
  name: string;
  assets: AssetId[];
  recipes: CreativeRecipe[];
  recipeHash: string;
  createdAt: string;
  updatedAt: string;
}

/** Permissions Creative Foundation. */
export const CREATIVE_PERMISSIONS: Record<string, Permission> = {
  read: "asset-read",
  import: "asset-import",
  transform: "asset-transform",
  export: "asset-export",
};
