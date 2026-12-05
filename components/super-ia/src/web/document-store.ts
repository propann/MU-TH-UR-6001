/**
 * V08 — Mother Memory : coffre documentaire local de Mother OS V2.
 *
 * Principes (Phase D) :
 * - racine documentaire explicitement configurée (jamais le système de fichiers global) ;
 * - aucune traversée de chemin, aucun lien symbolique suivi ;
 * - écritures atomiques (tmp + rename), aucune écrasement silencieux :
 *   chaque sauvegarde conserve une version dans .versions/ et peut détecter
 *   un conflit via le hash de base fourni par le client ;
 * - corbeille récupérable (.trash/) ;
 * - aucun contenu n'est envoyé vers un fournisseur IA distant (recherche locale).
 */
import { createHash, randomUUID } from "node:crypto";
import { lstat, mkdir, readdir, readFile, realpath, rename, rm, writeFile } from "node:fs/promises";
import { basename, dirname, join, normalize, relative, resolve, sep } from "node:path";

export interface DocNode {
  name: string;
  path: string; // relatif à la racine, séparateurs '/'
  type: "file" | "dir";
  size: number;
  mtime: string;
}

export interface DocContent {
  path: string;
  content: string;
  sha256: string;
  mtime: string;
  frontmatter: Record<string, string>;
  tags: string[];
  links: string[];
}

export interface SaveResult {
  ok: boolean;
  path: string;
  sha256: string;
  conflict: boolean;
  currentSha256?: string;
  version?: string;
}

const RESERVED = new Set([".versions", ".trash", ".meta"]);

export function sha256Of(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex");
}

export function parseFrontmatter(content: string): { frontmatter: Record<string, string>; body: string } {
  const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  const frontmatter: Record<string, string> = {};
  if (!match) return { frontmatter, body: content };
  for (const line of match[1].split(/\r?\n/)) {
    const kv = line.match(/^([A-Za-z0-9_-]+)\s*:\s*(.*)$/);
    if (kv) frontmatter[kv[1].toLowerCase()] = kv[2].trim().replace(/^["']|["']$/g, "");
  }
  return { frontmatter, body: content.slice(match[0].length) };
}

export function extractLinks(content: string): string[] {
  const links = new Set<string>();
  for (const m of content.matchAll(/\[\[([^\]|]+)(?:\|[^\]]*)?\]\]/g)) links.add(m[1].trim());
  return [...links].sort();
}

export function extractTags(content: string, frontmatter: Record<string, string>): string[] {
  const tags = new Set<string>();
  const fm = frontmatter["tags"];
  if (fm) for (const t of fm.split(/[,\s]+/)) if (t) tags.add(t.replace(/^#/, ""));
  for (const m of content.matchAll(/(?:^|\s)#([A-Za-z0-9_-À-ÿ]{2,30})/g)) tags.add(m[1]);
  return [...tags].sort();
}

export class DocumentStore {
  private static writes = new Map<string, Promise<void>>();
  private constructor(readonly root: string, private readonly readOnly = false) {}

  private async mutate<T>(action: () => Promise<T>): Promise<T> {
    if (this.readOnly) throw Object.assign(new Error("Coffre en lecture seule."), { status: 403 });
    const previous = DocumentStore.writes.get(this.root) ?? Promise.resolve();
    let release!: () => void;
    const tail = new Promise<void>(resolve => { release = resolve; });
    DocumentStore.writes.set(this.root, tail);
    await previous;
    try { return await action(); }
    finally {
      release();
      if (DocumentStore.writes.get(this.root) === tail) DocumentStore.writes.delete(this.root);
    }
  }

  static async open(root: string): Promise<DocumentStore> {
    const real = await realpath(root).catch(async () => {
      await mkdir(root, { recursive: true });
      return realpath(root);
    });
    for (const sub of [".versions", ".trash", ".meta", "Inbox", "Journal"]) {
      const path = join(real, sub);
      await mkdir(path, { recursive: true, mode: 0o700 });
      const info = await lstat(path);
      if (!info.isDirectory() || info.isSymbolicLink()) throw new Error("Répertoire documentaire invalide");
    }
    return new DocumentStore(real);
  }

  /** V08B : ouverture en lecture seule d'un coffre monté — AUCUN répertoire créé, originaux intacts. */
  static async openReadOnly(root: string): Promise<DocumentStore> {
    const real = await realpath(root);
    const info = await lstat(real);
    if (!info.isDirectory() || info.isSymbolicLink()) throw Object.assign(new Error("Coffre invalide."), { status: 400 });
    return new DocumentStore(real, true);
  }

  /** Résout un chemin relatif en restant strictement dans la racine ; refuse symlinks et traversées. */
  async safeResolve(rel: string): Promise<string> {
    if (typeof rel !== "string" || /^[\\/]|^[A-Za-z]:|\0/.test(rel) || rel.split(/[/\\]/).includes("..")) throw Object.assign(new Error("Chemin refusé."), { status: 403 });
    const cleaned = normalize(String(rel || "")).replace(/^([/\\])+/, "");
    if (!cleaned || cleaned.split(/[/\\]/).includes("..")) throw Object.assign(new Error("Chemin refusé."), { status: 403 });
    const parts = cleaned.split(/[/\\]/);
    if (parts.some((p) => RESERVED.has(p.toLowerCase()) || p === "")) throw Object.assign(new Error("Chemin réservé refusé."), { status: 403 });
    const target = resolve(this.root, cleaned);
    if (target !== this.root && !target.startsWith(this.root + sep)) throw Object.assign(new Error("Chemin hors de la racine."), { status: 403 });
    // Refuse tout composant étant un lien symbolique.
    let current = this.root;
    for (const part of parts) {
      current = join(current, part);
      try {
        const info = await lstat(current);
        if (info.isSymbolicLink()) throw Object.assign(new Error("Lien symbolique refusé."), { status: 403 });
      } catch (e) {
        if ((e as any)?.code !== "ENOENT") throw e;
        // n'existe pas encore : acceptable pour une création
      }
    }
    return target;
  }

  /** Résolution interne : autorise les répertoires réservés (.trash/.versions), jamais les écritures utilisateur. */
  private async safeResolveInternal(rel: string): Promise<string> {
    const cleaned = normalize(String(rel || "")).replace(/^([/\\])+/, "");
    if (!cleaned || cleaned.includes("..")) throw Object.assign(new Error("Chemin refusé."), { status: 403 });
    const target = resolve(this.root, cleaned);
    if (target !== this.root && !target.startsWith(this.root + sep)) throw Object.assign(new Error("Chemin hors de la racine."), { status: 403 });
    let current = this.root;
    for (const part of cleaned.split(/[/\\]/)) {
      current = join(current, part);
      try {
        const info = await lstat(current);
        if (info.isSymbolicLink()) throw Object.assign(new Error("Lien symbolique refusé."), { status: 403 });
      } catch (e) {
        if ((e as any)?.code !== "ENOENT") throw e;
      }
    }
    return target;
  }

  async list(rel = ""): Promise<DocNode[]> {
    const dir = await this.safeResolve(rel);
    const entries = await readdir(dir, { withFileTypes: true });
    const nodes: DocNode[] = [];
    for (const entry of entries) {
      if (entry.name.startsWith(".")) continue;
      const full = join(dir, entry.name);
      const info = await lstat(full);
      if (info.isSymbolicLink()) continue;
      nodes.push({
        name: entry.name,
        path: relative(this.root, full).split(sep).join("/"),
        type: info.isDirectory() ? "dir" : "file",
        size: info.size,
        mtime: info.mtime.toISOString(),
      });
    }
    return nodes.sort((a, b) => (a.type === b.type ? a.name.localeCompare(b.name, "fr") : a.type === "dir" ? -1 : 1));
  }

  async read(rel: string): Promise<DocContent> {
    const target = await this.safeResolve(rel);
    const info = await lstat(target).catch(() => null);
    if (!info) throw Object.assign(new Error("Document introuvable."), { status: 404 });
    if (!info.isFile()) throw Object.assign(new Error("Pas un fichier."), { status: 400 });
    if (info.size > 2_000_000) throw Object.assign(new Error("Fichier trop volumineux."), { status: 413 });
    const content = await readFile(target, "utf8");
    const { frontmatter } = parseFrontmatter(content);
    return {
      path: rel.split(/[/\\]/).join("/"),
      content,
      sha256: sha256Of(content),
      mtime: info.mtime.toISOString(),
      frontmatter,
      tags: extractTags(content, frontmatter),
      links: extractLinks(content),
    };
  }

  /** Écriture atomique + versionnement ; signale un conflit si baseSha256 ne correspond plus. */
  async save(rel: string, content: string, baseSha256?: string): Promise<SaveResult> {
    return this.mutate(() => this.saveUnlocked(rel, content, baseSha256));
  }

  private async saveUnlocked(rel: string, content: string, baseSha256?: string): Promise<SaveResult> {
    if (content.length > 500_000) throw Object.assign(new Error("Contenu trop long."), { status: 413 });
    const target = await this.safeResolve(rel);
    // ACCEPTANCE-01 : les dessins .canvas sont acceptés (créés/édités par le Canvas du Desktop) en plus des notes .md.
    if (!rel.toLowerCase().endsWith(".md") && !rel.toLowerCase().endsWith(".canvas"))
      throw Object.assign(new Error("Seules les notes Markdown (.md) et dessins (.canvas) sont acceptés."), { status: 400 });
    await mkdir(dirname(target), { recursive: true });
    let currentSha256: string | undefined;
    let existing: string | undefined;
    try {
      existing = await readFile(target, "utf8");
      currentSha256 = sha256Of(existing);
    } catch (e) { if ((e as any)?.code !== "ENOENT") throw e; }
    if (baseSha256 !== undefined && baseSha256 !== currentSha256) {
      return { ok: false, path: rel, sha256: currentSha256 ?? "", conflict: true, currentSha256 };
    }
    // Version récupérable de l'ancien contenu.
    if (currentSha256) {
      const version = new Date().toISOString().replace(/[:.]/g, "-");
      const versionPath = await this.safeResolveInternal(join(".versions", rel, `${version}-${randomUUID().replace(/-/g, "")}.md`));
      await mkdir(dirname(versionPath), { recursive: true });
      await writeFile(versionPath, existing!, { encoding: "utf8", mode: 0o600, flag: "wx" });
    }
    const tmp = await this.safeResolveInternal(join(".meta", `tmp-${randomUUID()}`));
    try {
      await writeFile(tmp, content, { encoding: "utf8", mode: 0o600, flag: "wx" });
      await rename(tmp, target);
    } finally { await rm(tmp, { force: true }); }
    await this.touchRecent(rel);
    return { ok: true, path: rel, sha256: sha256Of(content), conflict: false };
  }

  async create(rel: string, content = ""): Promise<SaveResult> {
    return this.mutate(async () => {
      const target = await this.safeResolve(rel);
      try { await lstat(target); throw Object.assign(new Error("Existe déjà."), { status: 409 }); } catch (e) { if ((e as any)?.code !== "ENOENT") throw e; }
      return this.saveUnlocked(rel, content);
    });
  }

  async mkdir(rel: string): Promise<{ ok: boolean; path: string }> {
    return this.mutate(() => this.mkdirUnlocked(rel));
  }

  private async mkdirUnlocked(rel: string): Promise<{ ok: boolean; path: string }> {
    const target = await this.safeResolve(rel);
    await mkdir(target, { recursive: true });
    return { ok: true, path: rel };
  }

  async rename(from: string, to: string): Promise<{ ok: boolean; from: string; to: string; linksRewritten: number }> {
    return this.mutate(() => this.renameUnlocked(from, to));
  }

  private async renameUnlocked(from: string, to: string): Promise<{ ok: boolean; from: string; to: string; linksRewritten: number }> {
    const src = await this.safeResolve(from);
    const dst = await this.safeResolve(to);
    try { await lstat(dst); throw Object.assign(new Error("Destination existe déjà."), { status: 409 }); } catch (e) { if ((e as any)?.code !== "ENOENT") throw e; }
    await mkdir(dirname(dst), { recursive: true });
    await rename(src, dst);
    // MCM-UA03 : l'historique de versions suit le renommage (.versions/<from> -> .versions/<to>),
    // pour que listVersions/restoreVersion fonctionnent sur le nouveau chemin.
    const versionsFrom = join(this.root, ".versions", from);
    const versionsTo = join(this.root, ".versions", to);
    try {
      await lstat(versionsFrom);
      await mkdir(dirname(versionsTo), { recursive: true });
      try {
        await rename(versionsFrom, versionsTo);
      } catch {
        // .versions/<to> existe déjà : fusion fichier par fichier (versions horodatées).
        for (const name of await readdir(versionsFrom)) {
          await rename(join(versionsFrom, name), join(versionsTo, name)).catch(() => {});
        }
        await rm(versionsFrom, { recursive: true, force: true });
      }
    } catch { /* pas d'historique pour ce chemin : rien à migrer */ }
    // KNOWLEDGE-STUDIO-02 : préservation des liens internes (wikilinks [[...]] et
    // liens relatifs .md) pointant vers l'ancien chemin dans tout le coffre.
    const fromBase = from.split("/").pop()!.replace(/\.md$/i, "");
    const toBase = to.split("/").pop()!.replace(/\.md$/i, "");
    let linksRewritten = 0;
    const walk = async (rel: string): Promise<void> => {
      const nodes = await this.list(rel);
      for (const n of nodes) {
        const p = rel ? `${rel}/${n.name}` : n.name;
        if (n.type === "dir") { await walk(p); continue; }
        if (!/\.md$/i.test(n.name) || p === to) continue;
        const target = await this.safeResolve(p);
        const content = await readFile(target, "utf8");
        const next = content
          .replaceAll(`[[${fromBase}]]`, `[[${toBase}]]`)
          .replaceAll(`[[${fromBase}|`, `[[${toBase}|`)
          .replaceAll(`](${from})`, `](${to})`);
        if (next !== content) { await this.saveUnlocked(p, next, sha256Of(content)); linksRewritten++; }
      }
    };
    await walk("");
    return { ok: true, from, to, linksRewritten };
  }

  async delete(rel: string): Promise<{ ok: boolean; trash: string }> {
    return this.mutate(() => this.deleteUnlocked(rel));
  }

  private async deleteUnlocked(rel: string): Promise<{ ok: boolean; trash: string }> {
    const src = await this.safeResolve(rel);
    const trashRel = join(".trash", `${Date.now()}-${randomUUID()}-${basename(rel)}`);
    const dst = await this.safeResolveInternal(trashRel);
    await mkdir(dirname(dst), { recursive: true });
    await rename(src, dst);
    // Sidecar : conserve le chemin d'origine pour une restauration fidèle (dossier inclus).
    await writeFile(`${dst}.json`, JSON.stringify({ original: rel.split(sep).join("/"), deletedAt: new Date().toISOString() }), { encoding: "utf8", mode: 0o600 });
    return { ok: true, trash: trashRel.split(sep).join("/") };
  }

  async listTrash(): Promise<DocNode[]> {
    try {
      const dir = await this.safeResolveInternal(".trash");
      const entries = await readdir(dir, { withFileTypes: true });
      return entries
        .filter((e) => !e.name.startsWith(".") && !e.name.endsWith(".json")) // sidecars exclus du listing
        .map((e) => ({ name: e.name, path: `.trash/${e.name}`, type: e.isDirectory() ? "dir" : "file", size: 0, mtime: "" }));
    } catch { return []; }
  }

  async restore(trashRel: string): Promise<{ ok: boolean; path: string }> {
    return this.mutate(() => this.restoreUnlocked(trashRel));
  }

  private async restoreUnlocked(trashRel: string): Promise<{ ok: boolean; path: string }> {
    if (!trashRel.startsWith(".trash/")) throw Object.assign(new Error("Chemin de corbeille invalide."), { status: 403 });
    const src = await this.safeResolveInternal(trashRel);
    // Chemin d'origine : sidecar prioritaire, repli legacy (basename à la racine).
    let original: string | null = null;
    try {
      const sidecar = JSON.parse(await readFile(`${src}.json`, "utf8"));
      if (typeof sidecar.original === "string" && sidecar.original.length < 500) original = sidecar.original;
    } catch { /* pas de sidecar (legacy) */ }
    if (!original) original = basename(trashRel).replace(/^\d+-/, "");
    // safeResolve refuse traversées, chemins réservés et liens symboliques.
    const dst = await this.safeResolve(original);
    // Collision : jamais d'écrasement.
    try {
      await lstat(dst);
      throw Object.assign(new Error(`Destination existante, restauration refusée : ${original}`), { status: 409 });
    } catch (e) {
      if ((e as any)?.code !== "ENOENT") throw e;
    }
    await mkdir(dirname(dst), { recursive: true });
    await rename(src, dst);
    await rm(`${src}.json`, { force: true }).catch(() => {});
    return { ok: true, path: original.split(sep).join("/") };
  }

  /** Liste les versions archivées d'une note (.versions/<path>/). */
  async listVersions(rel: string): Promise<{ version: string; size: number; mtime: string }[]> {
    await this.safeResolve(rel);
    const dir = await this.safeResolveInternal(join(".versions", rel));
    let entries;
    try { entries = await readdir(dir); } catch { return []; }
    const out = [];
    for (const name of entries.sort().reverse()) {
      if (!name.endsWith(".md")) continue;
      const info = await lstat(join(dir, name));
      if (!info.isFile() || info.isSymbolicLink()) continue;
      out.push({ version: name.replace(/\.md$/, ""), size: info.size, mtime: info.mtime.toISOString() });
    }
    return out;
  }

  /** Restaure une ancienne version comme nouvelle sauvegarde versionnée (jamais d'écrasement silencieux). */
  async restoreVersion(rel: string, version: string): Promise<SaveResult> {
    return this.mutate(() => this.restoreVersionUnlocked(rel, version));
  }

  private async restoreVersionUnlocked(rel: string, version: string): Promise<SaveResult> {
    await this.safeResolve(rel);
    if (!/^\d{4}-\d{2}-\d{2}T[0-9-]+Z(?:-[a-f0-9]{32})?$/.test(version)) throw Object.assign(new Error("Version invalide."), { status: 400 });
    const versionPath = await this.safeResolveInternal(join(".versions", rel, `${version}.md`));
    const realVersion = await realpath(versionPath).catch(() => null);
    const versionsRoot = await realpath(join(this.root, ".versions"));
    if (!realVersion || !realVersion.startsWith(versionsRoot + sep)) throw Object.assign(new Error("Version introuvable."), { status: 404 });
    const content = await readFile(realVersion, "utf8");
    let baseSha256: string | undefined;
    try { baseSha256 = sha256Of(await readFile(await this.safeResolve(rel), "utf8")); } catch { /* nouveau */ }
    return this.saveUnlocked(rel, content, baseSha256);
  }

  async touchRecent(rel: string): Promise<void> {
    if (this.readOnly) throw Object.assign(new Error("Coffre en lecture seule."), { status: 403 });
    const metaPath = await this.safeResolveInternal(join(".meta", "recent.json"));
    let list: string[] = [];
    try { list = JSON.parse(await readFile(metaPath, "utf8")); } catch { /* première fois */ }
    list = [rel, ...list.filter((p) => p !== rel)].slice(0, 50);
    await writeFile(metaPath, JSON.stringify(list), { encoding: "utf8" });
  }

  async recent(): Promise<string[]> {
    try { return JSON.parse(await readFile(join(this.root, ".meta", "recent.json"), "utf8")); } catch { return []; }
  }

  async journal(date?: string): Promise<DocContent> {
    const day = (date || new Date().toISOString().slice(0, 10)).slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw Object.assign(new Error("Date invalide."), { status: 400 });
    const rel = `Journal/${day}.md`;
    try {
      return await this.read(rel);
    } catch (error) {
      if ((error as any)?.status !== 404) throw error;
      const content = `---\ncreated: ${new Date().toISOString()}\ntype: journal\ntags: journal\n---\n\n# Journal — ${day}\n\n`;
      try { await this.create(rel, content); }
      catch (error) { if ((error as any)?.status !== 409) throw error; }
      return this.read(rel);
    }
  }

  /** Recherche textuelle locale déterministe (aucun index externe, aucune inférence distante). */
  async search(query: string, limit = 12): Promise<Array<{ path: string; excerpt: string; score: number }>> {
    const terms = [...new Set(String(query || "").toLowerCase().match(/[\p{L}\p{N}]+/gu) || [])].filter((t) => t.length >= 2).slice(0, 20);
    if (!terms.length) return [];
    const hits: Array<{ path: string; excerpt: string; score: number }> = [];
    const walk = async (dir: string, rel: string, depth: number): Promise<void> => {
      if (depth > 20 || hits.length >= limit * 4) return;
      let entries;
      try { entries = await readdir(dir, { withFileTypes: true }); } catch { return; }
      for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
        if (entry.name.startsWith(".")) continue;
        const full = join(dir, entry.name);
        const childRel = rel ? `${rel}/${entry.name}` : entry.name;
        if (entry.isDirectory()) { await walk(full, childRel, depth + 1); continue; }
        if (!entry.name.toLowerCase().endsWith(".md")) continue;
        const info = await lstat(full).catch(() => null);
        if (!info || !info.isFile() || info.isSymbolicLink() || info.size > 2_000_000) continue;
        const content = await readFile(full, "utf8");
        const lower = content.toLowerCase();
        let score = 0;
        for (const term of terms) score += lower.split(term).length - 1;
        if (score > 0) {
          const at = lower.indexOf(terms[0]);
          const start = Math.max(0, at - 80);
          hits.push({ path: childRel, excerpt: content.slice(start, start + 240).replace(/\s+/g, " ").trim(), score });
        }
      }
    };
    await walk(this.root, "", 0);
    return hits.sort((a, b) => b.score - a.score).slice(0, limit);
  }

  status(): { root: string; available: boolean } {
    return { root: this.root, available: true };
  }
}
