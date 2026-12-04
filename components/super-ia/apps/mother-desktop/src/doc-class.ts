/**
 * MCM-PSSI-02 LOT 3 — classification des documents du coffre (module existant réutilisé,
 * aucun second moteur documentaire). Nostromo = espace privé opérationnel du coffre maître.
 *
 * - "private"   : tout chemin sous Nostromo/ (espace privé) — jamais de contexte automatique
 *                 pour une IA généraliste ; index FTS exclu côté serveur si nom sensible.
 * - "credential": contenu interdit dans le coffre documentaire (credentials, secrets, clés) —
 *                 les noms correspondants sont exclus de l'index par `excluded()` (knowledge-store).
 * - "ordinary"  : document ordinaire.
 */
export type DocClass = "ordinary" | "private" | "credential";

const PRIVATE_ROOT = "nostromo/";
const CREDENTIAL_NAME = /(^|\/)(credentials?|secrets?|backups?)(\/|$)/i;
const CREDENTIAL_FILE = /credential|secret|\.pem$|\.key$|\.p12$|\.asc$/i;

export function classifyDocPath(path: string): DocClass {
  const p = path.replace(/\\/g, "/").toLowerCase().replace(/^\.\//, "");
  if (CREDENTIAL_NAME.test(p) || CREDENTIAL_FILE.test(p.split("/").pop() ?? "")) return "credential";
  if (p.startsWith(PRIVATE_ROOT)) return "private";
  return "ordinary";
}

/** Un document privé n'est jamais injecté automatiquement dans le contexte d'une IA. */
export function isPrivateDoc(path: string): boolean {
  return classifyDocPath(path) !== "ordinary";
}
