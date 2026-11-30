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
  private constructor(private controlHome: string, private memoryRoot: string, private file: string) {}

  static async open(controlHome: string, memoryRoot: string): Promise<VaultManager> {
    const file = join(controlHome, "vaults.json");
    await mkdir(memoryRoot, { recursive: true });
    const manager = new VaultManager(controlHome, await realpath(memoryRoot), file);
    // Le coffre Memory (V08) est toujours présent, read-write, id stable.
    manager.mounts.set("memory", { id: "memory", name: "Mother Memory", root: manager.memoryRoot, mode: "read-write", addedAt: new Date().toISOString() });
    try {
      const saved = JSON.parse(await readFile(file, "utf8")) as VaultMount[];
      for (const mount of saved) {
        if (mount.id === "memory" || !mount.root || !mount.id) continue;
        const real = await realpath(mount.root).catch(() => null);
        if (!real) continue; // racine disparue : conservée mais indisponible
        manager.mounts.set(mount.id, { ...mount, root: real, mode: mount.mode === "read-write" ? "read-write" : "read-only" });
      }
    } catch { /* première fois */ }
    return manager;
  }

  private async persist(): Promise<void> {
    const list = [...this.mounts.values()].filter((m) => m.id !== "memory");
    await writeFile(this.file, JSON.stringify(list, null, 2), { encoding: "utf8", mode: 0o600 });
  }

  list(): (VaultMount & { available: boolean; files: number })[] {
    return [...this.mounts.values()].map((m) => ({ ...m, available: true, files: 0 }));
  }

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
    await this.persist();
  }

  /** Store lecture seule pour un coffre monté (aucune création de répertoires internes). */
  async storeFor(id: string): Promise<{ store: DocumentStore; mode: VaultMode }> {
    const mount = this.get(id);
    if (!mount) throw Object.assign(new Error("Coffre inconnu."), { status: 404 });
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
    const previous = await this.readIndex(id);
    const files: VaultIndex["files"] = {};
    const links: VaultIndex["links"] = {};
    const walk = async (dir: string, rel: string, depth: number): Promise<void> => {
      if (depth > 30) return;
      let entries;
      try { entries = await readdir(dir, { withFileTypes: true }); } catch { return; }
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

  async backlinks(id: string, path: string): Promise<{ links: string[]; backlinks: string[] }> {
    const index = await this.readIndex(id);
    const normalized = path.replace(/\.md$/i, "");
    return { links: index.links[path] ?? [], backlinks: index.backlinks[normalized] ?? index.backlinks[path] ?? [] };
  }

  async attachment(id: string, rel: string): Promise<{ body: Buffer; mime: string }> {
    const { store } = await this.storeFor(id);
    const target = await store.safeResolve(rel);
    const info = await lstat(target).catch(() => null);
    if (!info || !info.isFile() || info.isSymbolicLink()) throw Object.assign(new Error("Pièce jointe introuvable."), { status: 404 });
    if (info.size > 20_000_000) throw Object.assign(new Error("Pièce jointe trop volumineuse."), { status: 413 });
    const ext = target.slice(target.lastIndexOf(".")).toLowerCase();
    const mime = MIME[ext] ?? "application/octet-stream";
    return { body: await readFile(target), mime };
  }
}
