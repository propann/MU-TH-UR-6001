#!/usr/bin/env node
/**
 * migrate-mdf.mjs — Migration MDF 1.0 (MEMORY-MIGRATION-02, LOT 5).
 *
 * Transforme un coffre Markdown vers le schéma MDF 1.0 (docs/migration/memory/MDF-01-SPEC.md) :
 * - ajoute `schema: mdf/1.0` si absent ;
 * - attribue un `id` stable `YYYYMMDD-<slug>` si absent (marqué `id_genere: true`) ;
 * - harmonise `status` -> `statut` et `Related` -> `related` (valeurs copiées, champs d'origine conservés) ;
 * - conserve tous les champs inconnus et le corps Markdown ;
 * - jamais de valeur inventée (date/auteur/statut manquants = laissés absents).
 *
 * Propriétés : idempotent (second passage = aucun changement), réversible
 * (copie de sauvegarde dans .mdf-backup/ + journal .mdf-journal.json), simulation
 * préalable avec --dry-run.
 *
 * Usage :
 *   node scripts/migrate-mdf.mjs <coffre> --dry-run          # simulation, aucun écrit
 *   node scripts/migrate-mdf.mjs <coffre> --sample 10          # applique sur 10 notes
 *   node scripts/migrate-mdf.mjs <coffre>                      # applique sur tout le coffre
 *   node scripts/migrate-mdf.mjs <coffre> --rollback           # restaure depuis .mdf-backup/
 */
import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, rename, stat, writeFile } from "node:fs/promises";
import { basename, join, relative, resolve, sep } from "node:path";

const args = process.argv.slice(2);
const root = resolve(args[0] ?? "");
const dryRun = args.includes("--dry-run");
const rollback = args.includes("--rollback");
const sampleIdx = args.indexOf("--sample");
const sampleN = sampleIdx >= 0 ? Number(args[sampleIdx + 1] ?? 0) : Infinity;

if (!root) {
  console.error("usage: migrate-mdf.mjs <coffre> [--dry-run|--sample N|--rollback]");
  process.exit(2);
}

const slug = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "note";
const dateOf = (fm, st) => {
  const d = fm.date ?? fm.created ?? "";
  if (/^\d{4}-\d{2}-\d{2}/.test(d)) return d.slice(0, 10).replace(/-/g, "");
  const m = st.mtime.toISOString().slice(0, 10).replace(/-/g, "");
  return m;
};

async function* walk(dir) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    if (e.name.startsWith(".") || e.isSymbolicLink()) continue;
    const p = join(dir, e.name);
    if (e.isDirectory()) yield* walk(p);
    else if (e.name.toLowerCase().endsWith(".md")) yield p;
  }
}

/** Parse/rewrite frontmatter ligne à ligne (préserve l'ordre et les champs inconnus). */
function transform(content, st, baseName) {
  const m = content.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!m) return null; // pas de frontmatter : on n'invente rien, on laisse tel quel
  const lines = m[1].split(/\r?\n/);
  const fm = {};
  for (const ln of lines) { const kv = ln.match(/^([A-Za-z0-9_-]+)\s*:\s*(.*)$/); if (kv) fm[kv[1].toLowerCase()] = kv[2]; }
  const changes = [];
  const hasSchema = lines.some((l) => /^schema\s*:\s*mdf\/1\.0/i.test(l));
  if (!hasSchema) changes.push("ajout schema: mdf/1.0");
  let hasId = !!fm.id;
  let newId = fm.id ? String(fm.id).replace(/^["']|["']$/g, "") : null;
  if (!newId) {
    newId = `${dateOf(fm, st)}-${slug(baseName.replace(/\.md$/i, "").replace(/^\d{4}-\d{2}-\d{2}\s*[—-]\s*/i, ""))}`;
    changes.push("id généré (id_genere)");
  }
  const out = [];
  out.push("---");
  if (!hasSchema) out.push("schema: mdf/1.0");
  for (const ln of lines) {
    const kv = ln.match(/^([A-Za-z0-9_-]+)\s*:/);
    const key = kv ? kv[1].toLowerCase() : null;
    if (key === "id" && !ln.match(/^\s*id\s*:\s*\S/)) { out.push(`id: ${newId}`); out.push("id_genere: true"); continue; }
    if (key === "status" && !("statut" in fm)) { out.push(ln); out.push(`statut: ${fm.status.replace(/^["']|["']$/g, "")}`); changes.push("status -> statut (copie)"); continue; }
    if (key === "related" && !("related" in fm)) { out.push(ln); out.push(`related: ${fm.related}`); changes.push("Related -> related (copie)"); continue; }
    out.push(ln);
  }
  if (!lines.some((l) => /^id\s*:/i.test(l))) { out.push(`id: ${newId}`); out.push("id_genere: true"); }
  out.push("---");
  const body = content.slice(m[0].length);
  return { text: out.join("\n") + "\n" + body, changes };
}

async function main() {
  const backupDir = join(root, ".mdf-backup");
  const journalPath = join(root, ".mdf-journal.json");

  if (rollback) {
    const journal = JSON.parse(await readFile(journalPath, "utf8"));
    let n = 0;
    for (const e of journal) {
      await rename(join(backupDir, e.backup), join(root, e.path));
      n++;
    }
    console.log(`rollback: ${n} fichiers restaurés depuis .mdf-backup/`);
    return;
  }

  const journal = [];
  let scanned = 0, changed = 0, skipped = 0;
  for await (const file of walk(root)) {
    scanned++;
    if (scanned > sampleN) break;
    const rel = relative(root, file).split(sep).join("/");
    if (rel.startsWith(".mdf-backup/") || rel === ".mdf-journal.json") continue;
    const st = await stat(file);
    const content = await readFile(file, "utf8");
    const t = transform(content, st, basename(file));
    if (!t) { skipped++; continue; }
    if (t.text === content) { skipped++; continue; }
    changed++;
    console.log(`${dryRun ? "[dry-run] " : ""}${rel} — ${t.changes.join(", ")}`);
    if (!dryRun) {
      await mkdir(backupDir, { recursive: true });
      const backupRel = rel.split("/").join("__");
      await writeFile(join(backupDir, backupRel), content, { encoding: "utf8" });
      await writeFile(file, t.text, { encoding: "utf8" });
      journal.push({ path: rel, backup: backupRel, at: new Date().toISOString(), sha256: createHash("sha256").update(content).digest("hex") });
    }
  }
  if (!dryRun && journal.length) {
    let prev = [];
    try { prev = JSON.parse(await readFile(journalPath, "utf8")); } catch {}
    await writeFile(journalPath, JSON.stringify([...prev, ...journal], null, 2), { encoding: "utf8", mode: 0o600 });
  }
  console.log(`\nscannés: ${scanned}, modifiés: ${changed}, inchangés: ${skipped}${dryRun ? " (dry-run, aucune écriture)" : ""}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
