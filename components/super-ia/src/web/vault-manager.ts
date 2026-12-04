/**
 * V08B — Vault Connect : gestionnaire de coffres Markdown montables.
 *
 * - Plusieurs racines documentaires, chacune explicitement autorisée (API loopback).
 * - Montage en LECTURE SEULE par défaut ; le coffre "memory" (racine V08) reste read-write.
 * - Jamais d'écriture dans un coffre monté : l'index de balayage (liens, changements)
 *   vit dans le home de contrôle, pas dans le coffre. Les originaux ne sont jamais modifiés.
 * - Anti-traversée et anti-lien symbolique délégués à DocumentStore.
 */
import { createHash } from "node:crypto";
import { REMOTE_CRED_PROVIDER, RemoteDocumentStore, validateRemoteUrl } from "./remote-store.js";
import { getDecryptedApiKey } from "../security/vault.js";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { lstat, mkdir, readFile, realpath, readdir, writeFile } from "node:fs/promises";
import { basename, join, relative, resolve, sep } from "node:path";
import { DocumentStore, extractLinks, parseFrontmatter } from "./document-store.js";

export type VaultMode = "read-only" | "read-write";

export interface VaultMount {
  id: string;
  name: string;
  root: string;
  mode: VaultMode;
  addedAt: string;
  /** Coffre distant (API HTTP) : root = URL d'origine, aucun credential stocké ici. */
  remote?: boolean;
}

export interface VaultStatus extends VaultMount {
  available: boolean;      // montage réellement accessible (ex. rclone FUSE vivant)
  files: number;           // nb de fichiers dans le cache d'index local (hors coffre)
  scannedAt: string;       // date de dernière indexation réussie
  isDefault: boolean;      // coffre documentaire affiché par défaut dans Mother Desktop
}

interface VaultIndex {
  files: Record<string, { mtime: string; size: number; sha256?: string }>;
  links: Record<string, string[]>; // note -> liens sortants
  backlinks: Record<string, string[]>; // note -> notes entrantes
  scannedAt: string;
}

const MIME: Record<string, string> = {
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif",
  ".webp": "image/webp", ".svg": "image/svg+xml", ".pdf": "application/pdf",
  ".md": "text/markdown; charset=utf-8", ".txt": "text/plain; charset=utf-8",
};

export class VaultManager {
  private mounts = new Map<string, VaultMount>();
  private defaultVault: string | null = null;
  private constructor(private controlHome: string, private memoryRoot: string, private file: string) {}

  static async open(controlHome: string, memoryRoot: string): Promise<VaultManager> {
    const file = join(controlHome, "vaults.json");
    await mkdir(controlHome, { recursive: true });
    await mkdir(memoryRoot, { recursive: true });
    const manager = new VaultManager(controlHome, await realpath(memoryRoot), file);
    // Le coffre Memory (V08) est toujours présent, read-write, id stable.
    manager.mounts.set("memory", { id: "memory", name: "Mother Memory", root: manager.memoryRoot, mode: "read-write", addedAt: new Date().toISOString() });
    try {
      const saved = JSON.parse(await readFile(file, "utf8"));
      // Format courant : { vaults: [...], defaultVault } — migration depuis l'ancien tableau.
      const list: VaultMount[] = Array.isArray(saved) ? saved : (saved.vaults ?? []);
      if (!Array.isArray(saved) && typeof saved.defaultVault === "string") manager.defaultVault = saved.defaultVault;
      for (const mount of list) {
        if (mount.id === "memory" || !mount.root || !mount.id) continue;
        if (mount.remote) {
          // Coffre distant : jamais de realpath local, jamais de credential en clair.
          manager.mounts.set(mount.id, { ...mount, mode: mount.mode === "read-write" ? "read-write" : "read-only" });
          continue;
        }
        const real = await realpath(mount.root).catch(() => null);
        // Racine disparue (ex. montage FUSE non monté) : conservée mais marquée indisponible au listing.
        manager.mounts.set(mount.id, { ...mount, root: real ?? mount.root, mode: mount.mode === "read-write" ? "read-write" : "read-only" });
      }
    } catch { /* première fois */ }
    return manager;
  }

  private async persist(): Promise<void> {
    const list = [...this.mounts.values()].filter((m) => m.id !== "memory");
    await writeFile(this.file, JSON.stringify({ vaults: list, defaultVault: this.defaultVault }, null, 2), { encoding: "utf8", mode: 0o600 });
  }

  /** Disponibilité réelle d'une racine : répertoire lisible (readdir) requis. */
  private isAvailable(root: string, remote?: boolean): boolean {
    if (remote) return true; // la disponibilité réelle est testée à l'appel (HTTP)
    try {
      statSync(root);
      readdirSync(root);
      return true;
    } catch { return false; }
  }

  /** Lecture du cache d'index local (hors coffre) : jamais un parcours du coffre ici. */
  private indexStats(id: string): { files: number; scannedAt: string } {
    try {
      const index = JSON.parse(readFileSync(this.indexFile(id), "utf8"));
      return { files: Object.keys(index.files ?? {}).length, scannedAt: String(index.scannedAt ?? "") };
    } catch { return { files: 0, scannedAt: "" }; }
  }

  async list(): Promise<{ vaults: VaultStatus[]; defaultVault: string | null }> {
    const vaults = [...this.mounts.values()].map((m) => {
      const stats = this.indexStats(m.id);
      return { ...m, available: this.isAvailable(m.root, m.remote), files: stats.files, scannedAt: stats.scannedAt, isDefault: this.defaultVault === m.id };
    });
    return { vaults, defaultVault: this.defaultVault };
  }

  /** Définit le coffre documentaire par défaut (affichage Mother Desktop). */
  async setDefault(id: string): Promise<VaultStatus> {
    const mount = this.get(id);
    if (!mount) throw Object.assign(new Error("Coffre inconnu."), { status: 404 });
    this.defaultVault = mount.id;
    await this.persist();
    const [status] = (await this.list()).vaults.filter((v) => v.id === mount.id);
    return status;
  }

  /** Home de contrôle (pour le stockage chiffré du credential distant). */
  get controlRoot(): string { return this.controlHome; }

  get(id: string): VaultMount | undefined {
    return this.mounts.get(id ?? "memory") ?? (id === "" || id === undefined ? this.mounts.get("memory") : undefined);
  }

  /** Monte une racine existante. Lecture seule par défaut. Jamais d'écriture dans le coffre monté. */
  async mount(path: string, name?: string, mode: VaultMode = "read-only"): Promise<VaultMount> {
    const real = await realpath(String(path || "")).catch(() => null);
    if (!real) throw Object.assign(new Error("Racine introuvable."), { status: 404 });
    const info = await lstat(real);
    if (!info.isDirectory() || info.isSymbolicLink()) throw Object.assign(new Error("Racine invalide (dossier régulier requis)."), { status: 400 });
    if (real === this.memoryRoot) throw Object.assign(new Error("C'est déjà le coffre Memory."), { status: 409 });
    const id = "vault-" + createHash("sha256").update(real).digest("hex").slice(0, 12);
    if (this.mounts.has(id)) throw Object.assign(new Error("Coffre déjà monté."), { status: 409 });
    const mount: VaultMount = { id, name: (name || basename(real)).slice(0, 80), root: real, mode, addedAt: new Date().toISOString() };
    this.mounts.set(id, mount);
    await this.persist();
    return mount;
  }

  async unmount(id: string): Promise<void> {
    if (id === "memory") throw Object.assign(new Error("Le coffre Memory ne peut pas être démonté."), { status: 403 });
    if (!this.mounts.delete(id)) throw Object.assign(new Error("Coffre inconnu."), { status: 404 });
    if (this.defaultVault === id) this.defaultVault = null; // pas de défaut fantôme
    await this.persist();
  }

  /** Store lecture seule pour un coffre monté (aucune création de répertoires internes). */
  /** Monte un coffre distant (API HTTP d'une autre instance Mother). Aucun secret persisté. */
  async mountRemote(url: string, name?: string, mode: VaultMode = "read-only"): Promise<VaultMount> {
    const base = validateRemoteUrl(url);
    const id = "remote-" + createHash("sha256").update(base).digest("hex").slice(0, 12);
    if (this.mounts.has(id)) throw Object.assign(new Error("Coffre distant déjà monté."), { status: 409 });
    const mount: VaultMount = { id, name: (name || base).slice(0, 80), root: base, mode, addedAt: new Date().toISOString(), remote: true };
    this.mounts.set(id, mount);
    await this.persist();
    return mount;
  }

  private remoteStore(mount: VaultMount): RemoteDocumentStore {
    return new RemoteDocumentStore(mount.root, () => getDecryptedApiKey(REMOTE_CRED_PROVIDER, this.controlHome));
  }

  async storeFor(id: string): Promise<{ store: DocumentStore; mode: VaultMode }> {
    const mount = this.get(id);
    if (!mount) throw Object.assign(new Error("Coffre inconnu."), { status: 404 });
    if (mount.remote) {
      // L'écriture sur un coffre distant passe UNIQUEMENT par l'API (jamais SFTP) ;
      // le mode read-only est appliqué exactement comme un montage local.
      return { store: this.remoteStore(mount) as unknown as DocumentStore, mode: mount.mode };
    }
    const store = mount.mode === "read-write"
      ? await DocumentStore.open(mount.root)
      : await DocumentStore.openReadOnly(mount.root);
    return { store, mode: mount.mode };
  }

  private indexFile(id: string): string {
    return join(this.controlHome, "vault-index", `${id}.json`);
  }

  private async readIndex(id: string): Promise<VaultIndex> {
    try { return JSON.parse(await readFile(this.indexFile(id), "utf8")); }
    catch { return { files: {}, links: {}, backlinks: {}, scannedAt: "" }; }
  }

  /**
   * Balayage incrémental d'un coffre monté : détecte ajouts/modifications/suppressions
   * externes et reconstruit les liens/backlinks. L'index est stocké hors du coffre.
   */
  async scan(id: string): Promise<{ added: string[]; modified: string[]; removed: string[]; files: number; scannedAt: string }> {
    const mount = this.get(id);
    if (!mount) throw Object.assign(new Error("Coffre inconnu."), { status: 404 });
    if (mount.remote) {
      // Pas d'index local pour un coffre distant : on rapporte l'état distant (lecture seule).
      const rs = await this.remoteStore(mount).remoteStatus();
      return { added: [], modified: [], removed: [], files: rs.files ?? 0, scannedAt: rs.scannedAt ?? new Date().toISOString() };
    }
    // Panne réseau / montage FUSE indisponible : on refuse le balayage et on
    // PRÉSERVE l'index local existant — jamais de vidage massif de l'index.
    if (!this.isAvailable(mount.root)) {
      throw Object.assign(new Error("Coffre indisponible (montage inaccessible) : index local conservé."), { status: 503 });
    }
    let rootEntries;
    try { rootEntries = await readdir(mount.root, { withFileTypes: true }); }
    catch { throw Object.assign(new Error("Coffre illisible (montage indisponible) : index local conservé."), { status: 503 }); }
    const previous = await this.readIndex(id);
    const files: VaultIndex["files"] = {};
    const links: VaultIndex["links"] = {};
    const walk = async (dir: string, rel: string, depth: number): Promise<void> => {
      if (depth > 30) return;
      let entries = rel === "" ? rootEntries : undefined;
      if (!entries) { try { entries = await readdir(dir, { withFileTypes: true }); } catch { return; } }
      for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
        if (entry.name.startsWith(".")) continue;
        const full = join(dir, entry.name);
        const info = await lstat(full).catch(() => null);
        if (!info || info.isSymbolicLink()) continue;
        const childRel = rel ? `${rel}/${entry.name}` : entry.name;
        if (info.isDirectory()) { await walk(full, childRel, depth + 1); continue; }
        if (!info.isFile()) continue;
        files[childRel] = { mtime: info.mtime.toISOString(), size: info.size };
        if (entry.name.toLowerCase().endsWith(".md") && info.size <= 2_000_000) {
          const content = await readFile(full, "utf8").catch(() => "");
          links[childRel] = extractLinks(content);
        }
      }
    };
    await walk(mount.root, "", 0);
    // Garde-fou anti-vidage : un balayage qui aboutirait à 0 fichier alors que
    // l'index précédent en contenait est refusé (FUSE mort, vidage, etc.).
    const previousCount = Object.keys(previous.files ?? {}).length;
    if (previousCount > 0 && Object.keys(files).length === 0) {
      throw Object.assign(new Error("Balayage vide suspect (montage illisible ?) : index local conservé."), { status: 503 });
    }
    const backlinks: VaultIndex["backlinks"] = {};
    for (const [note, targets] of Object.entries(links)) {
      for (const target of targets) {
        const key = target.replace(/\.md$/i, "");
        (backlinks[key] ??= []).push(note);
      }
    }
    const added: string[] = [], modified: string[] = [], removed: string[] = [];
    for (const [path, info] of Object.entries(files)) {
      const prev = previous.files[path];
      if (!prev) added.push(path);
      else if (prev.mtime !== info.mtime || prev.size !== info.size) modified.push(path);
    }
    for (const path of Object.keys(previous.files)) if (!files[path]) removed.push(path);
    const index: VaultIndex = { files, links, backlinks, scannedAt: new Date().toISOString() };
    await mkdir(join(this.controlHome, "vault-index"), { recursive: true });
    await writeFile(this.indexFile(id), JSON.stringify(index), { encoding: "utf8", mode: 0o600 });
    return { added, modified, removed, files: Object.keys(files).length, scannedAt: index.scannedAt };
  }

  /** Documents récents d'un coffre monté, calculés depuis l'index local (mtime), sans toucher au coffre. */
  async recent(id: string, limit = 10): Promise<string[]> {
    const mount = this.get(id);
    if (mount?.remote) {
      const r = await this.remoteStore(mount).recent();
      return r.slice(0, Math.min(limit, 50));
    }
    const index = await this.readIndex(id);
    return Object.entries(index.files)
      .filter(([p]) => p.toLowerCase().endsWith(".md"))
      .sort((a, b) => (b[1].mtime ?? "").localeCompare(a[1].mtime ?? ""))
      .slice(0, Math.min(limit, 50))
      .map(([p]) => p);
  }

  /**
   * Knowledge Studio — graphe documentaire d'un coffre monté, calculé depuis l'index
   * local : nœuds (notes .md), arêtes (wikilinks résolus), liens cassés, orphelins.
   */
  async graph(id: string): Promise<{
    nodes: { path: string; folder: string; links: number; backlinks: number }[];
    edges: { from: string; to: string }[];
    broken: { from: string; target: string }[];
    placeholders: { from: string; target: string }[];
    orphans: string[];
  }> {
    const mount = this.get(id);
    if (mount?.remote) return (await this.remoteStore(mount).remoteGraph()) as any;
    const index = await this.readIndex(id);
    const allFiles = Object.keys(index.files);
    const mdFiles = allFiles.filter((p) => p.toLowerCase().endsWith(".md"));
    const set = new Set(mdFiles);
    const allSet = new Set(allFiles); // inclut images, PDF, etc. : un lien vers une pièce jointe existante est valide
    // Résolution façon Obsidian : on ignore ancre (#titre) et bloc (^id), on normalise
    // les séparateurs et l'Unicode (NFC/NFD), puis : chemin exact → relatif au dossier → nom unique.
    const stripRef = (t: string) => t.replace(/[#^].*$/, "").trim();
    // Normalisations façon Obsidian : NFC/NFD + sans accents + casse insensitive.
    const fold = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
    const variants = (t: string) => [t, t.normalize("NFC"), t.normalize("NFD"), fold(t)];
    const dirs = new Set(Object.keys(index.files).filter((p) => !p.toLowerCase().endsWith(".md")).map((p) => p));
    const allDirs = new Set<string>();
    for (const p of Object.keys(index.files)) { const parts = p.split("/"); for (let i = 1; i < parts.length; i++) allDirs.add(parts.slice(0, i).join("/")); }
    const byBase = new Map<string, string[]>();
    for (const p of mdFiles) {
      const b = p.replace(/\.md$/i, "").split("/").pop()!;
      for (const v of variants(b)) (byBase.get(v) ?? byBase.set(v, []).get(v)!).push(p);
    }
    const resolveTarget = (from: string, target: string): string | null => {
      let decoded = target;
      try { decoded = decodeURIComponent(target); } catch { /* cible mal encodée : on garde la version brute */ }
      // ancre seule ([[#Titre]]) = lien vers soi-même : valide. Échappement Obsidian en fin de cible.
      const stripped = stripRef(decoded);
      if (!stripped) return from; // ancre interne à la note source
      const raw0 = stripped.replace(/\.md$/i, "").replace(/\\+$/g, "").replace(/\\/g, "/");
      for (const raw of variants(raw0)) {
        if (set.has(raw + ".md")) return raw + ".md";
        if (allSet.has(raw)) return raw; // pièce jointe (image, PDF…) existante : lien valide
        const dir = from.includes("/") ? from.slice(0, from.lastIndexOf("/")) : "";
        const rel = (dir ? dir + "/" : "") + raw + ".md";
        if (set.has(rel)) return rel;
        const relAll = (dir ? dir + "/" : "") + raw;
        if (allSet.has(relAll)) return relAll;
        // cible = dossier existant (lien vers un dossier, valide dans Obsidian)
        if (allDirs.has(raw)) return raw;
        if (allDirs.has(rel)) return raw;
      }
      const base0 = raw0.split("/").pop()!;
      for (const v of variants(base0)) {
        const cands = byBase.get(v) ?? [];
        if (cands.length === 1) return cands[0];
        if (cands.length > 1) return cands[0]; // ambiguïté : premier candidat (Obsidian choisit aussi)
      }
      // même recherche sur le nom de base des pièces jointes (images, PDF)
      const byBaseAll = new Map<string, string[]>();
      for (const p of allFiles) {
        if (p.toLowerCase().endsWith(".md")) continue;
        const b = p.split("/").pop()!;
        for (const v of variants(b)) (byBaseAll.get(v) ?? byBaseAll.set(v, []).get(v)!).push(p);
      }
      for (const v of variants(base0)) {
        const cands = byBaseAll.get(v) ?? [];
        if (cands.length >= 1) return cands[0];
      }
      return null;
    };
    const edges: { from: string; to: string }[] = [];
    const broken: { from: string; target: string }[] = [];
    const placeholders: { from: string; target: string }[] = [];
    // cibles de gabarits Obsidian (templates) : jamais résolubles, classées à part
    const PLACEHOLDER_RE = /^(note name|other note|nom de la note|nom du dessin|\.\.\.|nouvelle note|untitled|sans titre|image\.png|document\.pdf|audio\.mp3|video\.mp4|my base\.base|#heading in this note)$/i;
    for (const [note, targets] of Object.entries(index.links)) {
      for (const t of targets) {
        const resolved = resolveTarget(note, t);
        if (resolved && resolved.toLowerCase().endsWith(".md")) edges.push({ from: note, to: resolved });
        else if (resolved) { /* lien vers un dossier ou une pièce jointe : valide, pas d'arête de note */ }
        else if (PLACEHOLDER_RE.test(stripRef(t))) placeholders.push({ from: note, target: t });
        else broken.push({ from: note, target: t });
      }
    }
    const backCount: Record<string, number> = {};
    for (const e of edges) backCount[e.to] = (backCount[e.to] ?? 0) + 1;
    const nodes = mdFiles.map((p) => ({
      path: p,
      folder: p.includes("/") ? p.slice(0, p.lastIndexOf("/")) : "(racine)",
      links: (index.links[p] ?? []).length,
      backlinks: backCount[p] ?? 0,
    }));
    const orphans = nodes.filter((n) => n.backlinks === 0 && n.links === 0).map((n) => n.path);
    return { nodes, edges, broken, placeholders, orphans };
  }

  /**
   * Knowledge Studio — Mother Library : ressources non-Markdown d'un coffre (depuis l'index
   * local, sans parcours du coffre) : PDF, images, audio, vidéo, dessins, archives…
   */
  async library(id: string): Promise<{ path: string; folder: string; ext: string; size: number; mtime: string; kind: string }[]> {
    const mount = this.get(id);
    if (mount?.remote) return (await this.remoteStore(mount).remoteLibrary()) as any;
    const index = await this.readIndex(id);
    const kindOf = (ext: string): string => {
      if (["png", "jpg", "jpeg", "gif", "webp", "svg", "bmp"].includes(ext)) return "image";
      if (ext === "pdf") return "pdf";
      if (["mp3", "wav", "ogg", "flac", "m4a"].includes(ext)) return "audio";
      if (["mp4", "webm", "mkv", "mov"].includes(ext)) return "video";
      if (["canvas", "excalidraw", "excalidraw.md"].some((k) => ext === k || ext === "md" && false)) return "dessin";
      if (["zip", "tar", "gz", "7z", "rar"].includes(ext)) return "archive";
      if (["docx", "xlsx", "pptx", "odt"].includes(ext)) return "document";
      if (["json", "base"].includes(ext)) return "données";
      return "autre";
    };
    return Object.entries(index.files)
      .filter(([p]) => !p.toLowerCase().endsWith(".md") || p.toLowerCase().endsWith(".excalidraw.md"))
      .map(([p, info]) => {
        const ext = (p.split(".").pop() ?? "").toLowerCase();
        const folder = p.includes("/") ? p.slice(0, p.lastIndexOf("/")) : "(racine)";
        let kind = kindOf(ext);
        if (p.toLowerCase().endsWith(".excalidraw.md")) kind = "dessin";
        if (p.toLowerCase().endsWith(".canvas")) kind = "dessin";
        return { path: p, folder, ext, size: info.size, mtime: info.mtime, kind };
      })
      .sort((a, b) => a.kind.localeCompare(b.kind) || a.path.localeCompare(b.path));
  }

  async backlinks(id: string, path: string): Promise<{ links: string[]; backlinks: string[] }> {
    const mount = this.get(id);
    if (mount?.remote) {
      const r = await this.remoteStore(mount).backlinks(path);
      return { links: [], backlinks: r.backlinks ?? [] };
    }
    const index = await this.readIndex(id);
    const normalized = path.replace(/\.md$/i, "");
    return { links: index.links[path] ?? [], backlinks: index.backlinks[normalized] ?? index.backlinks[path] ?? [] };
  }

  async attachment(id: string, rel: string): Promise<{ body: Buffer; mime: string }> {
    const mount = this.get(id);
    if (mount?.remote) return this.remoteStore(mount).attachment(rel);
    const { store } = await this.storeFor(id);
    let target = await store.safeResolve(rel);
    let info = await lstat(target).catch(() => null);
    if (!info || !info.isFile() || info.isSymbolicLink()) {
      // Repli compatible Obsidian : si le chemin relatif ne mène à rien, on résout
      // par suffixe de chemin puis par nom de fichier dans tout le coffre indexé
      // (les embeds ![[...]] ne sont pas toujours relatifs au dossier de la note).
      const index = await this.readIndex(id);
      const norm = rel.replace(/\\/g, "/").replace(/^\/+/, "").toLowerCase();
      const base = norm.slice(norm.lastIndexOf("/") + 1);
      const candidates = Object.keys(index.files)
        .filter((p) => {
          const pl = p.toLowerCase();
          return pl === norm || pl.endsWith("/" + norm) || pl.endsWith("/" + base);
        })
        .sort((a, b) => a.length - b.length); // chemin le plus court, comme Obsidian
      for (const candidate of candidates) {
        const alt = await store.safeResolve(candidate);
        const altInfo = await lstat(alt).catch(() => null);
        if (altInfo && altInfo.isFile() && !altInfo.isSymbolicLink()) { target = alt; info = altInfo; break; }
      }
    }
    if (!info || !info.isFile() || info.isSymbolicLink()) throw Object.assign(new Error("Pièce jointe introuvable."), { status: 404 });
    if (info.size > 20_000_000) throw Object.assign(new Error("Pièce jointe trop volumineuse."), { status: 413 });
    const ext = target.slice(target.lastIndexOf(".")).toLowerCase();
    const mime = MIME[ext] ?? "application/octet-stream";
    return { body: await readFile(target), mime };
  }
}
