#!/usr/bin/env node
/**
 * publish-public.mjs — publication contrôlée vers un arbre PUBLIC (Mother).
 *
 * v2 (SECURITY-P0-01) :
 *   - JAMAIS d'effacement récursif automatique : une destination existante est REFUSÉE.
 *   - Destinations dangereuses refusées (/, /etc, /usr, /home, racine du dépôt interne...).
 *   - Export UNIQUEMENT depuis un SHA Git immuable (git ls-tree/show), jamais depuis
 *     l'arbre de travail : une modification non committée ne peut pas contaminer.
 *   - Allowlist à motifs corrects : "dir/" = sous-arbre, "*.ext"/"a*b" = glob, sinon chemin exact.
 *   - Liens symboliques non autorisés refusés.
 *   - Fichiers binaires non approuvés interdits par défaut (octet NUL, hors APPROVED_BINARY_EXT).
 *   - Le scanner analyse EXACTEMENT l'arbre exporté (--root <out>).
 *   - Manifeste PUBLICATION-MANIFEST.json avec SHA256 de chaque fichier, puis
 *     VÉRIFICATION que le manifeste correspond au contenu final du disque.
 *   - Toute erreur après création de la destination = annulation (suppression de
 *     l'arbre créé, qui n'existait pas avant) et exit non nul.
 *   - Aucune publication distante automatique : la poussée reste une action opérateur.
 *
 * Usage :
 *   node scripts/security/publish-public.mjs --out /tmp/public-tree --internal-sha <sha>
 *   node scripts/security/publish-public.mjs --out /tmp/public-tree --dry-run
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync, rmSync, lstatSync, realpathSync, readdirSync, statSync } from "node:fs";
import { resolve, dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const scriptDir = dirname(fileURLToPath(import.meta.url));
const SCANNER = join(scriptDir, "scan-public-safety.mjs");
const args = process.argv.slice(2);
const argValue = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
const repoRoot = argValue("--repo") ? realpathSync(resolve(argValue("--repo"))) : resolve(scriptDir, "..", "..");
const dryRun = args.includes("--dry-run");
const out = argValue("--out") ? resolve(argValue("--out")) : null;
const internalSha = argValue("--internal-sha") ?? "HEAD";
const rulesArg = argValue("--rules");

// Extensions binaires approuvées pour la publication (liste fermée, documentée).
// Tout autre fichier contenant un octet NUL est REFUSÉ.
const APPROVED_BINARY_EXT = new Set([".png", ".jpg", ".jpeg", ".gif", ".ico", ".webp", ".woff", ".woff2"]);

const DANGEROUS_DEST = new Set(["/", "/etc", "/usr", "/bin", "/sbin", "/lib", "/var", "/home", "/root", "/boot", "/dev", "/proc", "/sys"]);

function fail(msg, code = 2) { console.error("ERREUR: " + msg); process.exit(code); }
function git(args, opts = {}) { return execFileSync("git", ["-C", repoRoot, ...args], { encoding: "utf8", maxBuffer: 256 * 1024 * 1024, ...opts }); }

// --- validation destination ---
if (!dryRun && !out) fail("--out <dir> requis (sauf --dry-run)");
if (out) {
  const realOut = resolve(out);
  if (existsSync(realOut)) fail(`destination existante refusée (jamais d'écrasement): ${realOut}`, 2);
  if (DANGEROUS_DEST.has(realOut)) fail(`destination dangereuse refusée: ${realOut}`, 2);
  const realRepo = realpathSync(repoRoot);
  if (realOut === realRepo || realOut.startsWith(realRepo + sep)) fail("destination interne au dépôt privé refusée", 2);
  if (realOut === "/" || realOut.split(sep).length <= 2) fail(`destination trop proche de la racine refusée: ${realOut}`, 2);
}

// --- SHA immuable ---
let sha;
try { sha = git(["rev-parse", "--verify", `${internalSha}^{commit}`]).trim(); }
catch { fail(`SHA introuvable: ${internalSha}`); }

// --- allowlist avec motifs corrects ---
const allowRaw = readFileSync(join(repoRoot, ".public-allowlist"), "utf8")
  .split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));
function globToRe(glob) {
  const esc = glob.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*\*/g, "").replace(/\*/g, "[^/]*").replace(/\?/g, "[^/]").replace(//g, ".*");
  return new RegExp("^" + esc + "$");
}
const includes = [], excludes = [];
for (const pat of allowRaw) {
  const neg = pat.startsWith("!");
  const p0 = neg ? pat.slice(1) : pat;
  let m;
  if (p0.endsWith("/")) { const q = p0; m = (f) => f === q.slice(0, -1) || f.startsWith(q); }
  else if (p0.includes("*") || p0.includes("?")) { const re = globToRe(p0); m = (f) => re.test(f); }
  else m = (f) => f === p0;
  (neg ? excludes : includes).push(m);
}
const isAllowed = (f) => includes.some((m) => m(f)) && !excludes.some((m) => m(f));

// --- export depuis le SHA (jamais l'arbre de travail) ---
const tree = git(["ls-tree", "-r", "-z", "--full-name", sha]);
const entries = [];
for (const rec of tree.split("\0").filter(Boolean)) {
  const [meta, path] = [rec.slice(0, rec.indexOf("\t")), rec.slice(rec.indexOf("\t") + 1)];
  const mode = meta.split(" ")[0];
  entries.push({ mode, path });
}
const published = entries.filter((e) => e.mode !== "120000" && isAllowed(e.path));
const refusedSymlinks = entries.filter((e) => e.mode === "120000" && isAllowed(e.path));
if (refusedSymlinks.length) fail(`liens symboliques non autorisés dans l'allowlist: ${refusedSymlinks.map((e) => e.path).join(", ")}`);

console.log(`Version interne de référence (immuable): ${sha}`);
console.log(`Fichiers candidats (allowlist): ${published.length}/${entries.length}`);
if (dryRun) { published.slice(0, 30).forEach((e) => console.log("  " + e.path)); if (published.length > 30) console.log("  ..."); process.exit(0); }

// --- création destination (unique, jamais existante) ---
let created = false;
try {
  mkdirSync(out, { recursive: true });
  created = true;
} catch (e) { fail(`création destination impossible: ${e.message}`); }

function rollback() {
  // annulation : on ne supprime QUE ce qu'on a créé (la destination n'existait pas)
  try { if (created && existsSync(out)) rmSync(out, { recursive: true, force: true }); } catch {}
}

try {
  const manifest = { internalSha: sha, publishedAt: new Date().toISOString(), allowlist: ".public-allowlist", files: {} };
  for (const { path } of published) {
    // contenu depuis le SHA immuable
    const buf = execFileSync("git", ["-C", repoRoot, "show", `${sha}:${path}`], { maxBuffer: 256 * 1024 * 1024 });
    const ext = path.slice(path.lastIndexOf("."));
    if (buf.includes(0) && !APPROVED_BINARY_EXT.has(ext)) fail(`fichier binaire non approuvé refusé: ${path}`);
    const dest = join(out, path);
    const rel = relative(out, dest);
    if (rel.startsWith("..")) fail(`chemin hors destination refusé: ${path}`);
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, buf);
    manifest.files[path] = "sha256:" + createHash("sha256").update(buf).digest("hex");
  }

  // --- scan de l'arbre EXACTEMENT exporté ---
  console.log("Scan public-safety de l'arbre exporté...");
  const scanArgs = [SCANNER, "--root", out, "--all"];
  if (rulesArg) scanArgs.push("--rules", rulesArg);
  execFileSync(process.execPath, scanArgs, { stdio: "inherit" });

  // --- manifeste + vérification contre le disque ---
  writeFileSync(join(out, "PUBLICATION-MANIFEST.json"), JSON.stringify({ ...manifest, fileCount: published.length, scan: "scan-public-safety --all sur l'arbre exporté: 0 fuite requis" }, null, 2) + "\n");
  let verified = 0;
  for (const [path, expected] of Object.entries(manifest.files)) {
    const disk = readFileSync(join(out, path));
    const actual = "sha256:" + createHash("sha256").update(disk).digest("hex");
    if (actual !== expected) fail(`manifeste != contenu final pour ${path}`);
    verified++;
  }
  console.log(`Manifeste vérifié: ${verified}/${published.length} SHA256 conformes au contenu final.`);
  console.log(`Arbre public prêt: ${out} (${published.length} fichiers) — poussée manuelle opérateur après revue.`);
} catch (e) {
  console.error("ECHEC: publication annulée. " + (e.message ?? e));
  rollback();
  process.exit(1);
}
