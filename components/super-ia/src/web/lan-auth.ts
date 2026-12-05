/**
 * Authentification Bearer de l'entrée LAN (port Obsidian 8765) et futur cockpit web.
 * Module indépendant d'Obsidian : réutilisable tel quel par toute interface web locale.
 *
 * Règles :
 * - le jeton n'est jamais versionné, jamais journalisé, stocké en 0600 hors Git ;
 * - comparaison à temps constant (timingSafeEqual) ;
 * - génération / rotation / révocation supportées, révocation effective à la prochaine requête ;
 * - un Bearer transmis en HTTP clair ne vaut que pour le LAN de confiance, pas pour Internet
 *   (TLS ou réseau privé requis pour toute exposition, voir rapport FIX-03).
 */
import { randomUUID, timingSafeEqual } from "node:crypto";
import { chmod, lstat, mkdir, readFile, rename, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";

export const LAN_TOKEN_FILE = "lan-token";
const TOKEN_RE = /^[a-f0-9]{64}$/;

/** Jeton 256 bits, 64 caractères hexadécimaux. */
export function generateLanToken(): string {
  return (randomUUID() + randomUUID()).replaceAll("-", "");
}

export async function loadLanToken(controlHome: string): Promise<string | null> {
  try {
    // Jamais de lecture à travers un lien symbolique.
    const info = await lstat(join(controlHome, LAN_TOKEN_FILE));
    if (info.isSymbolicLink()) return null;
    const value = (await readFile(join(controlHome, LAN_TOKEN_FILE), "utf8")).trim();
    return TOKEN_RE.test(value) ? value : null;
  } catch {
    return null;
  }
}

/** Écriture atomique (tmp + rename) en 0600. */
export async function saveLanToken(controlHome: string, token: string): Promise<void> {
  if (!TOKEN_RE.test(token)) throw new Error("Format de jeton LAN invalide.");
  // Répertoire de stockage : resserré à 0700 s'il est écrivable par groupe/autrui.
  // Le répertoire de stockage peut ne pas exister (environnement CI neuf) : on le crée.
  await mkdir(controlHome, { recursive: true });
  const dirInfo = await lstat(controlHome).catch(() => null);
  if (dirInfo && dirInfo.isDirectory() && (dirInfo.mode & 0o022)) await chmod(controlHome, 0o700).catch(() => {});
  const path = join(controlHome, LAN_TOKEN_FILE);
  // Jamais d'écriture à travers un lien symbolique : on le supprime d'abord.
  const existing = await lstat(path).catch(() => null);
  if (existing?.isSymbolicLink()) await unlink(path);
  const tmp = join(controlHome, `.${LAN_TOKEN_FILE}.tmp`);
  await writeFile(tmp, token + "\n", { encoding: "utf8", mode: 0o600 });
  await chmod(tmp, 0o600);
  await rename(tmp, path);
}

export async function loadOrCreateLanToken(controlHome: string): Promise<string> {
  const existing = await loadLanToken(controlHome);
  if (existing) {
    // Durcissement : resserre les permissions si le fichier existe avec un mode trop ouvert.
    await chmod(join(controlHome, LAN_TOKEN_FILE), 0o600).catch(() => {});
    return existing;
  }
  const token = generateLanToken();
  await saveLanToken(controlHome, token);
  return token;
}

/** Rotation : nouveau jeton, l'ancien cesse immédiatement d'être accepté. */
export async function rotateLanToken(controlHome: string): Promise<string> {
  const token = generateLanToken();
  await saveLanToken(controlHome, token);
  return token;
}

/** Révocation : plus aucun jeton accepté tant qu'aucun n'est regénéré. */
export async function revokeLanToken(controlHome: string): Promise<void> {
  await unlink(join(controlHome, LAN_TOKEN_FILE)).catch(() => {});
}

/** Comparaison à temps constant ; longueurs différentes -> faux sans fuite de timing. */
export function tokenEquals(provided: string, expected: string): boolean {
  const a = Buffer.from(String(provided), "utf8");
  const b = Buffer.from(String(expected), "utf8");
  return a.byteLength === b.byteLength && timingSafeEqual(a, b);
}

/** Extrait le jeton d'un en-tête Authorization: Bearer … (format strict, sans journalisation). */
export function extractBearerToken(request: { headers?: Record<string, unknown> }): string | null {
  const raw = String(request.headers?.authorization ?? "").trim();
  const match = /^Bearer ([a-f0-9]{64})$/i.exec(raw);
  return match ? match[1].toLowerCase() : null;
}

/** Vérifie la requête ; le jeton attendu est relu à chaque appel (révocation/rotation effectives). */
export async function isLanRequestAuthorized(
  request: { headers?: Record<string, unknown> },
  controlHome: string,
): Promise<boolean> {
  const expected = await loadLanToken(controlHome);
  if (!expected) return false;
  const provided = extractBearerToken(request);
  return provided !== null && tokenEquals(provided, expected);
}
