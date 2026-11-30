/**
 * Validation des recettes photographiques (V05B / Phase C).
 * Format : JSON déclaratif versionné. AUCUNE exécution de JavaScript.
 * Opérations : allowlist fermée, paramètres numériques bornés, déterministes.
 */
import type { CreativeRecipe, RecipeOp } from "./contracts.js";

const OP_NAMES = new Set([
  "resize", "crop", "rotate", "grayscale", "brightness", "contrast",
  "negate", "colorBalance", "iccp", "watermark", "export",
]);

const NAME_RE = /^[a-z0-9][a-z0-9 -]{1,62}$/;
const VERSION_RE = /^[0-9]+\.[0-9]+\.[0-9]+$/;

function isNum(v: unknown, lo: number, hi: number): v is number {
  return typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi;
}

function validateOp(op: unknown, index: number): RecipeOp {
  if (!op || typeof op !== "object" || Array.isArray(op)) throw new Error(`Recette: op[${index}] invalide.`);
  const o = op as Record<string, unknown>;
  if (typeof o.op !== "string" || !OP_NAMES.has(o.op)) throw new Error(`Recette: opération inconnue à l'index ${index} (allowlist fermée, pas de JS).`);
  switch (o.op) {
    case "resize":
      if (o.width !== undefined && !isNum(o.width, 1, 32768)) throw new Error("resize.width hors bornes");
      if (o.height !== undefined && !isNum(o.height, 1, 32768)) throw new Error("resize.height hors bornes");
      if (o.fit !== undefined && !["cover", "contain", "inside"].includes(String(o.fit))) throw new Error("resize.fit invalide");
      break;
    case "crop":
      for (const k of ["x", "y", "width", "height"]) if (!isNum(o[k], 0, 32768)) throw new Error(`crop.${k} invalide`);
      break;
    case "rotate":
      if (!isNum(o.degrees, -360, 360)) throw new Error("rotate.degrees hors bornes");
      break;
    case "brightness":
    case "contrast":
      if (!isNum(o.factor, 0, 2)) throw new Error(`${o.op}.factor hors bornes [0,2]`);
      break;
    case "colorBalance":
      for (const k of ["red", "green", "blue"]) if (!isNum(o[k], -1, 1)) throw new Error(`colorBalance.${k} hors bornes [-1,1]`);
      break;
    case "iccp":
      if (typeof o.profile !== "string" || !/^[a-z0-9][a-z0-9._-]{0,62}$/i.test(o.profile)) throw new Error("iccp.profile invalide (profil local nommé uniquement)");
      break;
    case "watermark":
      if (typeof o.text !== "string" || o.text.length > 200) throw new Error("watermark.text invalide");
      break;
    case "export":
      if (!["jpeg", "png", "webp"].includes(String(o.format))) throw new Error("export.format invalide");
      if (!isNum(o.quality, 1, 100)) throw new Error("export.quality hors bornes [1,100]");
      break;
    default:
      break; // grayscale, negate : sans paramètre
  }
  return o as unknown as RecipeOp;
}

/** Valide une recette ; lève une erreur descriptive sinon. Jamais d'eval/Function. */
export function validateRecipe(raw: unknown): CreativeRecipe {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("Recette: objet JSON requis.");
  const r = raw as Record<string, unknown>;
  if (r.schemaVersion !== 1) throw new Error("Recette: schemaVersion 1 requis.");
  if (typeof r.name !== "string" || !NAME_RE.test(r.name)) throw new Error("Recette: name invalide.");
  if (typeof r.version !== "string" || !VERSION_RE.test(r.version)) throw new Error("Recette: version semver requise.");
  if (!Array.isArray(r.ops) || !r.ops.length || r.ops.length > 64) throw new Error("Recette: 1 à 64 opérations requises.");
  const ops = r.ops.map(validateOp);
  if (r.presets !== undefined && (typeof r.presets !== "object" || Array.isArray(r.presets))) throw new Error("Recette: presets doit être un objet.");
  return { schemaVersion: 1, name: r.name, version: r.version, ops, ...(r.presets !== undefined ? { presets: r.presets as Record<string, unknown> } : {}) };
}

/** Hash déterministe d'une recette validée (reproductibilité). */
export async function recipeHash(recipe: CreativeRecipe): Promise<string> {
  const { createHash } = await import("node:crypto");
  return createHash("sha256").update(JSON.stringify(recipe)).digest("hex");
}
