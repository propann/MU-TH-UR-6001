/**
 * NETWORK-EXPANSION-02 / THINKPAD-MOBILE-AUTONOMY LOT 4 — cache documentaire local versionné.
 *
 * Un coffre Google Drive monté par FUSE ne garantit pas la disponibilité hors ligne.
 * Ce cache miroir (copie locale, hashée, versionnée par contenu) permet la LECTURE hors ligne.
 * RÈGLES : jamais de modification des originaux ; lecture seule ; borné (taille/nombre) ;
 * le cache est un dérivé, l'original Drive reste l'autorité ; les conflits hors ligne sont
 * détectés par comparaison de sha256 (jamais d'écrasement silencieux).
 */
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile, readdir, stat } from "node:fs/promises";
import { join, dirname, relative, sep } from "node:path";

export const CACHE_MAX_FILES = 5000;
export const CACHE_MAX_FILE_BYTES = 5 * 1024 * 1024;

export function sha256Of(content: string | Buffer): string {
  return createHash("sha256").update(content).digest("hex");
}

/** Chemin relatif sûr : .md uniquement, aucun segment "." ou "..". Null si invalide. */
function safeRel(relPath: string): string | null {
  if (!relPath.toLowerCase().endsWith(".md")) return null;
  const parts = relPath.split("/");
  if (parts.some((p) => p === "." || p === "..")) return null;
  return parts.filter(Boolean).join("/") || null;
}

/** Identifiant de coffre sûr (aucune traversée de chemin). */
function safeId(vaultId: string): string | null {
  const parts = vaultId.split("/");
  if (parts.some((p) => p === "." || p === "..")) return null;
  return parts.filter(Boolean).join("/") || null;
}

const SHA_RE = /^[0-9a-f]{64}$/i;

function cachePath(cacheRoot: string, vaultId: string, safe: string, sha: string): string {
  // versionné par contenu : <cache>/<vault>/<sha[:2]>/<sha>/<relPath>
  return join(cacheRoot, vaultId, sha.slice(0, 2), sha, safe);
}

function indexFile(cacheRoot: string, vaultId: string, safe: string): string {
  // index plat : relPath -> sha (dernier miroir)
  return join(cacheRoot, vaultId, "_index", safe.split("/").join("__") + ".sha");
}

/** Mirroir un fichier (contenu déjà lu) dans le cache versionné. Retourne le sha, ou null si refusé (hors plafond, chemin invalide). */
export async function mirrorFile(cacheRoot: string, vaultId: string, relPath: string, content: Buffer | string): Promise<string | null> {
  const id = safeId(vaultId);
  const safe = safeRel(relPath);
  const size = typeof content === "string" ? Buffer.byteLength(content, "utf8") : content.byteLength;
  if (!id || !safe || size > CACHE_MAX_FILE_BYTES) return null;
  const sha = sha256Of(content);
  const target = cachePath(cacheRoot, id, safe, sha);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, content, { mode: 0o600 });
  await mkdir(join(cacheRoot, id, "_index"), { recursive: true });
  await writeFile(indexFile(cacheRoot, id, safe), sha, { mode: 0o600 });
  return sha;
}

/** Lit dans le cache : par sha connu, sinon dernière version indexée. Retourne null si absent ou invalide. */
export async function readCached(cacheRoot: string, vaultId: string, relPath: string, sha?: string): Promise<{ content: Buffer; sha256: string } | null> {
  const id = safeId(vaultId);
  const safe = safeRel(relPath);
  if (!id || !safe) return null;
  if (sha !== undefined && !SHA_RE.test(sha)) return null;
  try {
    if (sha) {
      const target = cachePath(cacheRoot, id, safe, sha);
      const content = await readFile(target);
      return { content, sha256: sha256Of(content) };
    }
    const known = (await readFile(indexFile(cacheRoot, id, safe), "utf8")).trim();
    if (!SHA_RE.test(known)) return null;
    const target = cachePath(cacheRoot, id, safe, known);
    const content = await readFile(target);
    return { content, sha256: sha256Of(content) };
  } catch {
    return null;
  }
}

/** Mirroir borné d'un coffre monté (fichiers .md uniquement). Best-effort, jamais bloquant. */
export async function mirrorVault(cacheRoot: string, vaultId: string, root: string): Promise<{ mirrored: number; skipped: number }> {
  let mirrored = 0, skipped = 0;
  const walk = async (dir: string, depth: number): Promise<void> => {
    if (depth > 12 || mirrored + skipped > CACHE_MAX_FILES) return;
    let entries;
    try { entries = await readdir(dir, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      const full = join(dir, e.name);
      if (e.isDirectory()) { await walk(full, depth + 1); continue; }
      if (!e.name.toLowerCase().endsWith(".md")) { skipped++; continue; }
      try {
        const st = await stat(full);
        if (st.size > CACHE_MAX_FILE_BYTES) { skipped++; continue; }
        const content = await readFile(full);
        const sha = await mirrorFile(cacheRoot, vaultId, relative(root, full).split(sep).join("/"), content);
        if (sha) mirrored++; else skipped++;
      } catch { skipped++; }
    }
  };
  await walk(root, 0);
  return { mirrored, skipped };
}

/** Liste les entrées cachées d'un coffre (pour l'explorateur hors ligne). */
export async function listCached(cacheRoot: string, vaultId: string): Promise<string[]> {
  const id = safeId(vaultId);
  if (!id) return [];
  try {
    const idxDir = join(cacheRoot, id, "_index");
    const files = await readdir(idxDir);
    return files.filter((f) => f.endsWith(".sha")).map((f) => f.slice(0, -4).split("__").join("/"));
  } catch { return []; }
}
