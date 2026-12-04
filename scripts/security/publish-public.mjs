#!/usr/bin/env node
/**
 * publish-public.mjs — mécanisme reproductible de publication contrôlée.
 * Produit une copie publique assainie depuis le dépôt interne, UNIQUEMENT à partir
 * de .public-allowlist, la scanne (scan-public-safety --all), et écrit la correspondance
 * SHA interne de référence <-> arborescence publique.
 *
 * Usage :
 *   node scripts/security/publish-public.mjs --out /tmp/public-tree [--internal-sha <sha>]
 *   --dry-run : liste ce qui serait publié sans rien écrire.
 * Ne publie rien sur GitHub : la poussée vers le dépôt public reste une action
 * opérateur manuelle, après revue du scan.
 */
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync, rmSync, readdirSync, statSync } from "node:fs";
import { resolve, dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const outIdx = args.indexOf("--out");
const out = outIdx >= 0 ? resolve(args[outIdx + 1]) : null;
const shaIdx = args.indexOf("--internal-sha");
const internalSha = shaIdx >= 0 ? args[shaIdx + 1] : execFileSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8" }).trim();

if (!dryRun && !out) { console.error("--out requis (sauf --dry-run)"); process.exit(2); }

const allow = readFileSync(join(root, ".public-allowlist"), "utf8")
  .split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));

const allFiles = execFileSync("git", ["ls-files"], { cwd: root, encoding: "utf8" }).trim().split("\n").filter(Boolean);
const published = allFiles.filter((f) => allow.some((a) => a.endsWith("/") ? f.startsWith(a) : f === a || f.endsWith("/" + a) || f === a.replace(/^\*\//, "")));

console.log(`Version interne de référence: ${internalSha}`);
console.log(`Fichiers publies (allowlist): ${published.length}/${allFiles.length}`);
if (dryRun) { published.slice(0, 20).forEach((f) => console.log("  " + f)); console.log("  ..."); process.exit(0); }

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
for (const f of published) {
  const dest = join(out, f);
  mkdirSync(dirname(dest), { recursive: true });
  cpSync(join(root, f), dest);
}
// Scan de sécurité obligatoire avant toute publication
console.log("Scan public-safety de l'arbre produit...");
try {
  execFileSync("node", [join(root, "scripts/security/scan-public-safety.mjs"), "--all"], { cwd: out, stdio: "inherit" });
} catch {
  console.error("ECHEC: l'arbre public contient des fuites — publication annulée.");
  process.exit(1);
}
writeFileSync(join(out, "PUBLICATION-MANIFEST.json"), JSON.stringify({
  internalSha,
  publishedAt: new Date().toISOString(),
  fileCount: published.length,
  allowlist: ".public-allowlist",
  scan: "scan-public-safety --all : 0 fuite (obligatoire)",
}, null, 2) + "\n");
console.log(`Arbre public prêt: ${out} (${published.length} fichiers) — à pousser manuellement après revue opérateur.`);
