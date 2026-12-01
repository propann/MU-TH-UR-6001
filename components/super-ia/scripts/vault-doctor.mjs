#!/usr/bin/env node
/**
 * Vault Doctor — diagnostic et plan de nettoyage d'un coffre Markdown (LOT 7).
 *
 * Modes strictement NON DESTRUCTIFS : audit, report, plan.
 * Modes protégés (backup / archive / clean / restore) : exigent un manifeste précis,
 * une sauvegarde vérifiée, et REFUSENT d'agir si le coffre est indisponible (FUSE mort)
 * ou si un fichier a changé depuis l'audit (modification concurrente).
 *
 * Usage : node scripts/vault-doctor.mjs <mode> --vault <chemin> [--out <dir>] [--manifest <fichier>] [--backup <dir>]
 * Le coffre n'est JAMAIS modifié par audit/report/plan. Aucune donnée personnelle dans les rapports.
 */
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, lstatSync, statSync, writeFileSync, copyFileSync, renameSync } from "node:fs";
import { join, relative, basename } from "node:path";

const argv = process.argv.slice(2);
const mode = argv[0];
const args = {};
for (let i = 1; i < argv.length; i += 2) args[argv[i].replace(/^--/, "")] = argv[i + 1];
const vault = args.vault;
if (!mode || !vault) {
  console.error("Usage: vault-doctor.mjs <audit|report|plan|backup|archive|clean|restore> --vault <chemin> [--out <dir>] [--manifest f] [--backup dir]");
  process.exit(2);
}
if (!existsSync(vault) || !statSync(vault).isDirectory()) {
  console.error("Coffre indisponible (montage FUSE mort ?) — aucune opération effectuée.");
  process.exit(3);
}

const sha256 = (buf) => createHash("sha256").update(buf).digest("hex");
const walk = (dir, base = dir, out = []) => {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, base, out);
    else if (e.isFile()) out.push(relative(base, p));
  }
  return out;
};

/** Inventaire (Phase A) + index des liens (Phase B) — lecture seule. */
function audit() {
  const files = walk(vault);
  const byExt = {};
  const byDir = {};
  let totalBytes = 0;
  const hashes = new Map(); // sha256 -> [paths]
  const mdFiles = files.filter((f) => f.toLowerCase().endsWith(".md"));
  for (const f of files) {
    const st = lstatSync(join(vault, f));
    totalBytes += st.size;
    const ext = (f.split(".").pop() || "(sans)").toLowerCase();
    byExt[ext] = (byExt[ext] ?? 0) + 1;
    const top = f.split("/")[0];
    byDir[top] = (byDir[top] ?? 0) + 1;
    if (st.size <= 2_000_000) {
      const h = sha256(readFileSync(join(vault, f)));
      (hashes.get(h) ?? hashes.set(h, []).get(h)).push(f);
    }
  }
  // Liens
  const linkRe = /\[\[([^\]|]+)(?:\|[^\]]*)?\]\]/g;
  const stripRef = (t) => t.replace(/[#^].*$/, "").trim().replace(/\\/g, "/");
  const fold = (t) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const variants = (t) => [t, t.normalize("NFC"), t.normalize("NFD"), fold(t)];
  const set = new Set(mdFiles);
  const allDirs = new Set();
  for (const p of files) { const parts = p.split("/"); for (let i = 1; i < parts.length; i++) allDirs.add(parts.slice(0, i).join("/")); }
  const byBase = new Map();
  for (const p of mdFiles) for (const v of variants(p.replace(/\.md$/i, "").split("/").pop())) (byBase.get(v) ?? byBase.set(v, []).get(v)).push(p);
  // null = lien cassé ; "(dossier)" = cible dossier valide ; sinon chemin de note
  const resolve = (from, target) => {
    const raw0 = stripRef(target).replace(/\.md$/i, "");
    for (const raw of variants(raw0)) {
      if (set.has(raw + ".md")) return raw + ".md";
      if (set.has(raw)) return raw;
      const dir = from.includes("/") ? from.slice(0, from.lastIndexOf("/")) : "";
      const rel = (dir ? dir + "/" : "") + raw + ".md";
      if (set.has(rel)) return rel;
      if (allDirs.has(raw) || allDirs.has(rel)) return "(dossier)";
    }
    for (const v of variants(raw0.split("/").pop())) { const c = byBase.get(v) ?? []; if (c.length >= 1) return c[0]; }
    return null;
  };
  const links = {}; const broken = [];
  for (const f of mdFiles) {
    const content = readFileSync(join(vault, f), "utf8");
    links[f] = [];
    for (const m of content.matchAll(linkRe)) {
      links[f].push(m[1].trim());
      const r = resolve(f, m[1]);
      if (r === null) broken.push({ from: f, target: m[1].trim() });
    }
  }
  const back = {};
  for (const [from, ts] of Object.entries(links)) for (const t of ts) { const r = resolve(from, t); if (r) (back[r] ??= []).push(from); }
  const orphans = mdFiles.filter((f) => !back[f]?.length && !links[f]?.length);
  // Pièces jointes potentiellement inutilisées (non référencées par les .md)
  const referenced = new Set();
  for (const f of mdFiles) {
    const c = readFileSync(join(vault, f), "utf8");
    for (const m of c.matchAll(/!\[[^\]]*\]\(([^)]+)\)/g)) referenced.add(m[1].split("/").pop().toLowerCase());
    for (const m of c.matchAll(/\[([^\]]+)\]\((?!https?:)([^)]+)\)/g)) referenced.add(m[2].split("/").pop().toLowerCase());
  }
  const attachments = files.filter((f) => !f.toLowerCase().endsWith(".md") && !f.startsWith(".obsidian/") && !f.startsWith(".rss-dashboard-data/"));
  const unusedAttachments = attachments.filter((f) => !referenced.has(f.split("/").pop().toLowerCase()));
  // Dossiers de classification Phase A
  const plugins = files.filter((f) => f.startsWith(".obsidian/plugins/"));
  const themes = files.filter((f) => /\.obsidian\/(themes|snippets)/.test(f));
  const rss = files.filter((f) => f.startsWith(".rss-dashboard-data/"));
  const sonic = files.filter((f) => /^Strudel\//.test(f));
  const quant = files.filter((f) => /^Trading\//.test(f));
  const dupes = [...hashes.entries()].filter(([, ps]) => ps.length > 1).map(([h, ps]) => ({ sha256: h, files: ps }));
  return {
    vault, auditedAt: new Date().toISOString(), files: files.length, mdFiles: mdFiles.length,
    totalBytes, byExt, byDir, plugins: plugins.length, themes: themes.length, rssData: rss.length,
    sonicFiles: sonic.length, quantFiles: quant.length,
    duplicates: dupes, brokenLinks: broken, orphans, unusedAttachments,
    hashes: Object.fromEntries([...hashes.entries()].map(([h, ps]) => [h, ps])),
  };
}

function classify(a) {
  const plan = { KEEP: [], MIGRATE: [], ARCHIVE: [], CLEAN: [], REVIEW: [] };
  for (const f of Object.keys(a.byDir)) {
    if (f === ".obsidian") plan.REVIEW.push({ path: f + "/", reason: "config Obsidian (plugins, workspace) — décision humaine" });
    else if (f === ".rss-dashboard-data") plan.MIGRATE.push({ path: f + "/", reason: "veille RSS déjà importée dans Mother Watch" });
    else if (f === "Strudel") plan.KEEP.push({ path: f + "/", reason: "ressources Sonic" });
    else if (f === "Trading") plan.KEEP.push({ path: f + "/", reason: "documentation Quant (lecture seule)" });
    else plan.KEEP.push({ path: f + "/", reason: "contenu documentaire" });
  }
  for (const d of a.duplicates) for (const f of d.files.slice(1)) plan.REVIEW.push({ path: f, reason: `doublon exact sha256 ${d.sha256.slice(0, 12)}… de ${d.files[0]}` });
  for (const b of a.brokenLinks) plan.REVIEW.push({ path: b.from, reason: `lien non résolu [[${b.target}]]` });
  for (const o of a.orphans) plan.REVIEW.push({ path: o, reason: "note orpheline (ni lien ni backlink) — pas forcément inutile" });
  for (const u of a.unusedAttachments) plan.REVIEW.push({ path: u, reason: "pièce jointe non référencée" });
  return plan;
}

const outDir = args.out ?? join(vault, "..", ".vault-doctor-" + Date.now());
const a = audit();
const plan = classify(a);

switch (mode) {
  case "audit": {
    mkdirSync(outDir, { recursive: true });
    const f = join(outDir, "audit.json");
    writeFileSync(f, JSON.stringify(a, null, 2));
    console.log(`audit: ${a.files} fichiers (${a.mdFiles} notes, ${(a.totalBytes / 1e6).toFixed(1)} Mo), ${a.brokenLinks.length} liens cassés, ${a.orphans.length} orphelines, ${a.duplicates.length} doublons, ${a.unusedAttachments.length} PJ non référencées → ${f}`);
    break;
  }
  case "report": {
    mkdirSync(outDir, { recursive: true });
    const f = join(outDir, "report.md");
    const lines = [
      `# Vault Doctor — rapport (lecture seule)`, `Date: ${a.auditedAt}`, `Coffre: ${vault}`, ``,
      `## Inventaire`, `- ${a.files} fichiers, ${a.mdFiles} notes .md, ${(a.totalBytes / 1e6).toFixed(1)} Mo`,
      `- plugins Obsidian: ${a.plugins} · thèmes/snippets: ${a.themes} · données RSS: ${a.rssData} · Sonic: ${a.sonicFiles} · Quant: ${a.quantFiles}`, ``,
      `## Anomalies`, `- liens non résolus: ${a.brokenLinks.length}`, `- orphelines: ${a.orphans.length}`,
      `- doublons exacts: ${a.duplicates.length}`, `- pièces jointes non référencées: ${a.unusedAttachments.length}`, ``,
      `## Classification (plan)`, ...Object.entries(plan).map(([k, v]) => `- ${k}: ${v.length}`),
      ``, `Aucun contenu de note n'est reproduit dans ce rapport (chemins, tailles, raisons uniquement).`,
    ];
    writeFileSync(f, lines.join("\n"));
    console.log(`report → ${f}`);
    break;
  }
  case "plan": {
    mkdirSync(outDir, { recursive: true });
    const f = join(outDir, "cleanup-plan.json");
    writeFileSync(f, JSON.stringify({ vault, createdAt: new Date().toISOString(), classification: plan, destructive: false }, null, 2));
    console.log(`plan (non destructif) → ${f} — KEEP:${plan.KEEP.length} MIGRATE:${plan.MIGRATE.length} ARCHIVE:${plan.ARCHIVE.length} CLEAN:${plan.CLEAN.length} REVIEW:${plan.REVIEW.length}`);
    break;
  }
  case "backup": {
    const backupDir = args.backup;
    if (!backupDir) { console.error("backup exige --backup <dir> (hors coffre)"); process.exit(2); }
    mkdirSync(backupDir, { recursive: true });
    const manifest = [];
    for (const f of walk(vault)) {
      const src = join(vault, f);
      const dst = join(backupDir, f);
      mkdirSync(join(dst, ".."), { recursive: true });
      copyFileSync(src, dst);
      manifest.push({ path: f, sha256: sha256(readFileSync(src)) });
    }
    writeFileSync(join(backupDir, "backup-manifest.json"), JSON.stringify({ vault, createdAt: new Date().toISOString(), files: manifest }, null, 2));
    console.log(`backup: ${manifest.length} fichiers copiés + manifeste sha256 → ${backupDir}`);
    break;
  }
  case "clean": case "archive": {
    const manifest = args.manifest ? JSON.parse(readFileSync(args.manifest, "utf8")) : null;
    const backupDir = args.backup;
    if (!manifest || !Array.isArray(manifest.files)) { console.error(`${mode} exige --manifest <cleanup-plan/manifest json>`); process.exit(2); }
    if (!backupDir || !existsSync(join(backupDir, "backup-manifest.json"))) { console.error(`${mode} exige --backup <dir> vérifié (backup-manifest.json présent)`); process.exit(2); }
    // Protection FUSE : revérifier la disponibilité et l'empreinte de chaque fichier ciblé
    const bm = JSON.parse(readFileSync(join(backupDir, "backup-manifest.json"), "utf8"));
    const before = new Map(bm.files.map((x) => [x.path, x.sha256]));
    for (const f of walk(vault)) {
      const h = sha256(readFileSync(join(vault, f)));
      if (before.get(f) && before.get(f) !== h) { console.error(`REFUS: modification concurrente détectée sur ${f} — aucune action effectuée.`); process.exit(4); }
    }
    const targets = manifest.files.filter((x) => plan.CLEAN.includes?.(x) || (x.action === "clean") || (x.action === "archive"));
    if (!targets.length) { console.error(`REFUS: aucun fichier CLEAN/ARCHIVE désigné dans le manifeste — rien à faire.`); process.exit(4); }
    // Vérifier l'empreinte déclarée du manifeste contre le fichier réel AVANT tout déplacement.
    for (const t of targets) {
      const p = t.path ?? t;
      const src = join(vault, p);
      if (!existsSync(src)) continue;
      if (t.sha256 && sha256(readFileSync(src)) !== t.sha256) { console.error(`REFUS: empreinte du manifeste ne correspond pas pour ${p} — aucune action effectuée.`); process.exit(4); }
    }
    const moved = [];
    for (const t of targets) {
      const p = t.path ?? t;
      const src = join(vault, p);
      if (!existsSync(src)) continue;
      const dst = join(backupDir, mode === "archive" ? "archive" : "cleaned", p);
      mkdirSync(join(dst, ".."), { recursive: true });
      renameSync(src, dst);
      moved.push(p);
    }
    mkdirSync(outDir, { recursive: true });
    writeFileSync(join(outDir, `${mode}-done.json`), JSON.stringify({ done: moved, at: new Date().toISOString() }, null, 2));
    console.log(`${mode}: ${targets.length} élément(s) déplacé(s) vers la sauvegarde (aucune suppression définitive) → ${backupDir}`);
    break;
  }
  case "restore": {
    const backupDir = args.backup;
    if (!backupDir || !existsSync(join(backupDir, "backup-manifest.json"))) { console.error("restore exige --backup <dir> vérifié"); process.exit(2); }
    const bm = JSON.parse(readFileSync(join(backupDir, "backup-manifest.json"), "utf8"));
    let n = 0;
    for (const x of bm.files) {
      const src = join(backupDir, x.path);
      if (!existsSync(src)) continue;
      if (sha256(readFileSync(src)) !== x.sha256) { console.error(`REFUS: empreinte rompue pour ${x.path}`); process.exit(4); }
      const dst = join(vault, x.path);
      if (existsSync(dst)) {
        // Déjà présent : accepté uniquement si identique à la sauvegarde, sinon conflit réel.
        if (sha256(readFileSync(dst)) === x.sha256) continue;
        console.error(`REFUS: ${x.path} existe déjà dans le coffre avec un contenu différent (conflit)`); process.exit(4);
      }
      mkdirSync(join(dst, ".."), { recursive: true });
      copyFileSync(src, dst);
      n++;
    }
    console.log(`restore: ${n} fichiers restaurés depuis la sauvegarde vérifiée`);
    break;
  }
  default:
    console.error(`Mode inconnu: ${mode}`);
    process.exit(2);
}
