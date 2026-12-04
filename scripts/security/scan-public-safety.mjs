#!/usr/bin/env node
/**
 * scan-public-safety.mjs — contrôle anti-fuite pour dépôt PUBLIC (Mother).
 * Détecte les informations opérationnelles interdites dans les fichiers modifiés
 * (ou tout l'arbre avec --all) :
 *   - IP publiques/privées/Tailscale réelles de notre infrastructure
 *   - domaine opérationnel réel et ses sous-domaines
 *   - emails personnels, noms de machines internes, comptes tailnet
 * Usage :
 *   node scripts/security/scan-public-safety.mjs            # fichiers modifiés vs origin/develop
 *   node scripts/security/scan-public-safety.mjs --all      # arbre complet
 *   node scripts/security/scan-public-safety.mjs --staged   # fichiers indexés (pre-commit)
 * Exit 1 si fuite trouvée.
 */
import { execFileSync } from "node:child_process";
import { readFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const args = process.argv.slice(2);
const mode = args.includes("--all") ? "all" : args.includes("--staged") ? "staged" : "diff";

// Motifs interdits (valeurs réelles de l'infrastructure — tenus hors dépôt public,
// cf. docs/mother/PUBLIC-REPO-SECURITY-01.md). Les plages TEST-NET (192.0.2/198.51.100/203.0.113)
// et example.com/example.invalid sont autorisés.
const FORBIDDEN = [
  { re: /87\.106\.53\.52/g, label: "IP publique serveur cloud" },
  { re: /\b100\.(67\.97\.17|70\.76\.71|72\.170\.51|95\.193\.27|87\.191\.72)\b/g, label: "IP Tailscale machine" },
  { re: /\b192\.168\.(2|1|10)\.\d{1,3}\b/g, label: "IP LAN privée" },
  { re: /\bazoth\.cloud\b/gi, label: "domaine opérationnel" },
  { re: /\b(?:mother|wg|n8n|pedago|api|www)\.azoth\.cloud\b/gi, label: "sous-domaine opérationnel" },
  { re: /[A-Za-z0-9._%+-]+@(gmail\.com|me\.com|icloud\.com)\b/g, label: "email personnel" },
  { re: /\b000\.enzo\.000\b/g, label: "compte tailnet" },
  { re: /(?<![\w/-])mother-(alpha|beta|gamma|cloud)\b/g, label: "nom de machine interne" },
  { re: /\btail872a97\.ts\.net\b/g, label: "tailnet" },
  { re: /duckdns\.org/g, label: "domaine dynamique personnel" },
  { re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/g, label: "clé privée" },
];
const SKIP_DIRS = new Set([".git", "node_modules", "dist", "__pycache__", "coverage"]);
const SKIP_EXT = new Set([".png", ".jpg", ".jpeg", ".gif", ".webp", ".mp3", ".wav", ".mp4", ".zip", ".gz", ".tgz", ".woff", ".woff2", ".ttf", ".ico", ".pdf", ".lock"]);

let files;
if (mode === "staged") {
  files = execFileSync("git", ["diff", "--cached", "--name-only", "--diff-filter=ACM"], { cwd: root, encoding: "utf8" }).trim().split("\n").filter(Boolean);
} else if (mode === "all") {
  files = execFileSync("git", ["ls-files"], { cwd: root, encoding: "utf8" }).trim().split("\n").filter(Boolean);
} else {
  let base = "origin/develop";
  try { execFileSync("git", ["rev-parse", "--verify", base], { cwd: root, stdio: "ignore" }); } catch { base = "HEAD"; }
  files = execFileSync("git", ["diff", "--name-only", `${base}...HEAD`], { cwd: root, encoding: "utf8" }).trim().split("\n").filter(Boolean);
  files.push(...execFileSync("git", ["diff", "--name-only", "--diff-filter=ACM"], { cwd: root, encoding: "utf8" }).trim().split("\n").filter(Boolean));
  files = [...new Set(files)];
}

let findings = 0, scanned = 0;
for (const rel of files) {
  const p = resolve(root, rel);
  if (!existsSync(p)) continue;
  const ext = rel.slice(rel.lastIndexOf("."));
  if (SKIP_EXT.has(ext) || SKIP_DIRS.has(rel.split("/")[0])) continue;
  let text;
  try { text = readFileSync(p, "utf8"); } catch { continue; }
  if (text.includes("\0")) continue;
  scanned++;
  for (const { re, label } of FORBIDDEN) {
    const m = text.match(re);
    if (m) {
      findings++;
      // Ne JAMAIS afficher les valeurs détectées (le rapport lui-même deviendrait une fuite) :
      // uniquement le type, le fichier et le nombre d'occurrences.
      console.error(`FUITE [${label}] ${rel}: ${new Set(m).size} occurrence(s), valeurs redactées`);
    }
  }
}
console.log(`scan-public-safety (${mode}): ${scanned} fichiers scannés, ${findings} fuite(s)`);
process.exit(findings ? 1 : 0);
