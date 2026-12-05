#!/usr/bin/env node
// V08 Phase E — Inventaire à blanc d'un coffre Obsidian (AUDIT ONLY, aucun import).
// Usage : node scripts/obsidian-inventory.mjs <chemin-du-coffre> [--json]
// Produit un rapport : notes, liens internes, pièces jointes, dossiers, métadonnées,
// conflits de noms et fichiers non pris en charge. Ne lit que le coffre indiqué,
// n'écrit rien, n'importe rien.
import { readdir, readFile, lstat, realpath } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { createHash } from 'node:crypto';

const root = process.argv[2];
if (!root) {
  console.error('Usage : node scripts/obsidian-inventory.mjs <chemin-du-coffre> [--json]');
  process.exit(2);
}
const asJson = process.argv.includes('--json');
const realRoot = await realpath(root);
if (!(await lstat(realRoot)).isDirectory()) { console.error('Coffre introuvable : ' + root); process.exit(2); }

const SUPPORTED_ATTACHMENTS = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg', '.pdf', '.mp3', '.wav', '.ogg', '.mp4', '.mov', '.md']);
const report = {
  vault: realRoot,
  generatedAt: new Date().toISOString(),
  notes: 0,
  attachments: 0,
  folders: 0,
  totalBytes: 0,
  internalLinks: 0,
  brokenLinks: [],
  frontmatterKeys: new Map(),
  nameConflicts: [],
  unsupported: [],
  unreadable: [],
  largestNotes: [],
};

const noteNames = new Map();
const allLinks = [];
const walk = async (dir, depth) => {
  if (depth > 30) return;
  let entries;
  try { entries = await readdir(dir, { withFileTypes: true }); } catch { report.unreadable.push(relative(realRoot, dir)); return; }
  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    if (entry.name.startsWith('.')) continue;
    const full = join(dir, entry.name);
    const info = await lstat(full).catch(() => null);
    if (!info) continue;
    if (info.isSymbolicLink()) { report.unsupported.push(relative(realRoot, full).split(sep).join('/') + ' (lien symbolique)'); continue; }
    const rel = relative(realRoot, full).split(sep).join('/');
    if (info.isDirectory()) {
      report.folders++;
      await walk(full, depth + 1);
      continue;
    }
    if (!info.isFile()) continue;
    report.totalBytes += info.size;
    const ext = entry.name.slice(entry.name.lastIndexOf('.')).toLowerCase();
    if (ext === '.md') {
      report.notes++;
      const base = entry.name.replace(/\.md$/i, '').toLowerCase();
      if (noteNames.has(base)) report.nameConflicts.push([noteNames.get(base), rel]);
      else noteNames.set(base, rel);
      let content = '';
      try { content = await readFile(full, 'utf8'); } catch { report.unreadable.push(rel); continue; }
      report.largestNotes.push({ path: rel, bytes: info.size, sha256: createHash('sha256').update(content).digest('hex').slice(0, 16) });
      const fm = content.match(/^---\r?\n([\s\S]*?)\r?\n---/);
      if (fm) for (const line of fm[1].split(/\r?\n/)) {
        const kv = line.match(/^([A-Za-z0-9_-]+)\s*:/);
        if (kv) report.frontmatterKeys.set(kv[1].toLowerCase(), (report.frontmatterKeys.get(kv[1].toLowerCase()) || 0) + 1);
      }
      for (const m of content.matchAll(/\[\[([^\]|]+)/g)) {
        report.internalLinks++;
        allLinks.push(m[1].trim().replace(/\.md$/i, ''));
      }
    } else if (SUPPORTED_ATTACHMENTS.has(ext)) {
      report.attachments++;
    } else {
      report.unsupported.push(rel);
    }
  }
};
await walk(realRoot, 0);
// Seconde passe : liens vérifiés une fois tous les noms de notes connus.
for (const target of allLinks) {
  if (!noteNames.has(target.toLowerCase()) && !noteNames.has((target.split('/').pop() || '').toLowerCase())) {
    if (!report.brokenLinks.includes(target)) report.brokenLinks.push(target);
  }
}
report.largestNotes.sort((a, b) => b.bytes - a.bytes);
report.largestNotes = report.largestNotes.slice(0, 20);
report.frontmatterKeys = Object.fromEntries([...report.frontmatterKeys.entries()].sort((a, b) => b[1] - a[1]));

if (asJson) {
  console.log(JSON.stringify(report, null, 2));
} else {
  console.log(`Inventaire du coffre : ${realRoot}`);
  console.log(`- notes Markdown : ${report.notes}`);
  console.log(`- pièces jointes prises en charge : ${report.attachments}`);
  console.log(`- dossiers : ${report.folders}`);
  console.log(`- liens internes : ${report.internalLinks} (liens potentiellement rompus : ${report.brokenLinks.length})`);
  console.log(`- conflits de noms : ${report.nameConflicts.length}`);
  console.log(`- fichiers non pris en charge : ${report.unsupported.length}`);
  console.log(`- illisibles : ${report.unreadable.length}`);
  console.log(`- clés frontmatter : ${Object.entries(report.frontmatterKeys).map(([k, v]) => `${k}(${v})`).join(', ') || 'aucune'}`);
  if (report.brokenLinks.length) console.log('Liens rompus : ' + report.brokenLinks.slice(0, 20).join(', '));
  if (report.nameConflicts.length) console.log('Conflits : ' + report.nameConflicts.map(([a, b]) => `${a} <-> ${b}`).join(', '));
  if (report.unsupported.length) console.log('Non pris en charge : ' + report.unsupported.slice(0, 20).join(', '));
  console.log('Rapport JSON complet : relancer avec --json');
}
