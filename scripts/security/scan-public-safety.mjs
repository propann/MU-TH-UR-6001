#!/usr/bin/env node
/**
 * scan-public-safety.mjs — contrôle anti-fuite pour publication PUBLIQUE (Mother).
 *
 * v2 (SECURITY-P0-01) :
 *   - AUCUNE valeur opérationnelle réelle dans ce fichier : les règles privées sont
 *     chargées depuis un fichier EXTERNE non versionné (--rules <path>, ou env
 *     MOTHER_PUBLIC_SAFETY_RULES, ou ~/.config/mother/public-safety.rules.json).
 *     Le script ÉCHOUE (exit 2) si la configuration obligatoire est absente ou illisible.
 *   - --root <dir> explicite : périmètre autorisé. Tout chemin résolu hors de ce
 *     périmètre est REFUSÉ (exit 2) — aucune fuite par traversal.
 *   - --base <ref> / --head <ref> : références Git explicites pour le mode diff.
 *   - --staged : scanne le CONTENU INDEXÉ (git show :<path>), pas l'arbre de travail.
 *   - Chemins gérés avec -z (espaces, renommages), liens symboliques résolus et
 *     confinés au périmètre (sinon refus).
 *   - Toute erreur de lecture = échec (exit 2) : jamais de faux PASS.
 *   - Les valeurs détectées ne sont JAMAIS affichées (type + fichier + compte seulement).
 *
 * Exclusions de formats documentées (contenu non textuel, jamais scanné) :
 *   SKIP_EXT ci-dessous (images, audio, vidéo, archives, polices, PDF, .lock...).
 *   SKIP_DIRS : .git, node_modules, dist, __pycache__, coverage.
 *   Tout fichier contenant un octet NUL est traité comme binaire et ignoré.
 *
 * Usage :
 *   node scripts/security/scan-public-safety.mjs --root .                 # diff base...head + modifs
 *   node scripts/security/scan-public-safety.mjs --root . --all           # arbre complet versionné
 *   node scripts/security/scan-public-safety.mjs --root . --staged        # contenu indexé
 *   node scripts/security/scan-public-safety.mjs --root . --base origin/develop --head HEAD
 * Exit 0 = propre, 1 = fuite détectée, 2 = erreur de config/lecture (jamais un PASS).
 */
import { execFileSync } from "node:child_process";
import { readFileSync, existsSync, lstatSync, realpathSync, readdirSync } from "node:fs";
import { resolve, dirname, sep, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");

// ---------- arguments ----------
const args = process.argv.slice(2);
function argValue(name) {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
}
const mode = args.includes("--all") ? "all" : args.includes("--staged") ? "staged" : "diff";
const rootArg = argValue("--root");
if (!rootArg) {
  console.error("ERREUR: --root <dir> obligatoire (périmètre autorisé explicite).");
  process.exit(2);
}
const root = realpathSync(resolve(rootArg));
const baseRef = argValue("--base") ?? "origin/develop";
const headRef = argValue("--head") ?? "HEAD";
const rulesPath = argValue("--rules")
  ?? process.env.MOTHER_PUBLIC_SAFETY_RULES
  ?? resolve(process.env.HOME ?? "~", ".config/mother/public-safety.rules.json");

// ---------- règles privées (externes, non versionnées) ----------
let RULES, ALLOW;
try {
  const raw = JSON.parse(readFileSync(rulesPath, "utf8"));
  if (!Array.isArray(raw.rules) || raw.rules.length === 0) throw new Error("champ 'rules' vide");
  RULES = raw.rules.map((r) => ({ id: r.id ?? r.label, label: r.label ?? r.id, re: new RegExp(r.pattern, r.flags ?? "g") }));
  ALLOW = (raw.allow ?? []).map((r) => new RegExp(r.pattern, r.flags ?? "g"));
} catch (e) {
  console.error(`ERREUR: règles illisibles ou manquantes (${rulesPath}): ${e.message}. Config obligatoire — AUCUN scan effectué.`);
  process.exit(2);
}

// ---------- exclusions de formats (documentées en en-tête) ----------
const SKIP_DIRS = new Set([".git", "node_modules", "dist", "__pycache__", "coverage"]);
const SKIP_EXT = new Set([".png", ".jpg", ".jpeg", ".gif", ".webp", ".mp3", ".wav", ".mp4", ".zip", ".gz", ".tgz", ".woff", ".woff2", ".ttf", ".ico", ".pdf", ".lock"]);

function git(args, opts = {}) {
  return execFileSync("git", ["-C", root, ...args], { encoding: "utf8", maxBuffer: 256 * 1024 * 1024, ...opts });
}
const isGitRepo = existsSync(join(root, ".git"));
function walk(dir, acc = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(e.name)) continue;
    const full = join(dir, e.name);
    if (e.isDirectory()) walk(full, acc);
    else if (e.isFile()) acc.push(relative(root, full));
  }
  return acc;
}
function refExists(ref) {
  try { execFileSync("git", ["-C", root, "rev-parse", "--verify", "--quiet", ref + "^{commit}"], { stdio: "ignore" }); return true; } catch { return false; }
}

// ---------- périmètre : refuse tout chemin hors de root ----------
function safePath(rel) {
  if (rel.includes("\0")) return null;
  const abs = resolve(root, rel);
  if (abs !== root && !abs.startsWith(root + sep)) return null; // traversal -> refus
  return abs;
}

// ---------- collecte des fichiers ----------
let entries = []; // { rel, read: () => string }
if ((mode === "staged" || mode === "diff") && !isGitRepo) {
  console.error("ERREUR: --staged/--diff exigent un dépôt git sous --root. Pour un arbre exporté, utiliser --all.");
  process.exit(2);
}
if (mode === "staged") {
  // contenu INDEXÉ (jamais l'arbre de travail) ; -z : espaces/renames sûrs
  const out = git(["diff", "--cached", "--name-only", "--diff-filter=ACMR", "-z"]);
  for (const rel of out.split("\0").filter(Boolean)) entries.push({ rel, read: () => git(["show", `:${rel}`]) });
} else if (mode === "all") {
  if (isGitRepo) {
    const out = git(["ls-files", "-z"]);
    for (const rel of out.split("\0").filter(Boolean)) entries.push({ rel, read: () => readFileSync(resolve(root, rel), "utf8") });
  } else {
    // arbre exporté (pas de .git) : parcours du système de fichiers
    for (const rel of walk(root)) entries.push({ rel, read: () => readFileSync(resolve(root, rel), "utf8") });
  }
} else {
  const base = refExists(baseRef) ? baseRef : "HEAD";
  const out = git(["diff", "--name-only", "--diff-filter=ACMR", "-z", `${base}...${headRef}`]);
  const seen = new Set();
  for (const rel of out.split("\0").filter(Boolean)) { if (!seen.has(rel)) { seen.add(rel); entries.push({ rel, read: () => readFileSync(resolve(root, rel), "utf8") }); } }
  // modifications non commitées (arbre de travail vs HEAD)
  const out2 = git(["diff", "--name-only", "--diff-filter=ACMR", "-z", "HEAD"]);
  for (const rel of out2.split("\0").filter(Boolean)) { if (!seen.has(rel)) { seen.add(rel); entries.push({ rel, read: () => readFileSync(resolve(root, rel), "utf8") }); } }
}

// ---------- scan ----------
let findings = 0, scanned = 0;
for (const { rel, read } of entries) {
  const abs = safePath(rel);
  if (!abs) { console.error(`REFUS: chemin hors périmètre: ${JSON.stringify(rel)}`); process.exit(2); }
  if (!existsSync(abs)) continue; // supprimé dans le diff
  const st = lstatSync(abs);
  if (st.isSymbolicLink()) {
    // lien symbolique : autorisé seulement s'il résout DANS le périmètre
    let target;
    try { target = realpathSync(abs); } catch { console.error(`REFUS: lien symbolique illisible: ${rel}`); process.exit(2); }
    if (target !== root && !target.startsWith(root + sep)) { console.error(`REFUS: lien symbolique hors périmètre: ${rel}`); process.exit(2); }
    continue; // le contenu de la cible est scanné via son propre chemin versionné
  }
  if (!st.isFile()) continue;
  const ext = rel.slice(rel.lastIndexOf("."));
  if (SKIP_EXT.has(ext) || SKIP_DIRS.has(rel.split("/")[0])) continue;
  let text;
  try { text = read(); } catch (e) { console.error(`ERREUR lecture (${rel}): ${e.message} — échec, jamais de faux PASS`); process.exit(2); }
  if (text.includes("\0")) continue; // binaire
  scanned++;
  const allowed = (m) => ALLOW.some((re) => { re.lastIndex = 0; return re.test(m); });
  for (const { id, label, re } of RULES) {
    re.lastIndex = 0;
    let m, count = 0;
    while ((m = re.exec(text)) !== null) { if (!allowed(m[0])) count++; if (re.lastIndex === m.index) re.lastIndex++; }
    if (count) {
      findings++;
      // JAMAIS de valeur affichée : type + fichier + nombre d'occurrences seulement
      console.error(`FUITE [${id} / ${label}] ${rel}: ${count} occurrence(s), valeurs redactées`);
    }
  }
}
console.log(`scan-public-safety (${mode}, root=${rootArg}): ${scanned} fichiers scannés, ${findings} fuite(s)`);
process.exit(findings ? 1 : 0);
