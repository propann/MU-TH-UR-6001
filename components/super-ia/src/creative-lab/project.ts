import { mkdir, readFile, rename, stat, unlink, writeFile, readdir, rm } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { createHash } from "node:crypto";

/**
 * V17 — Creative Lab : projet créatif multimédia.
 * Compatible ProjectManifest V05B (schemaVersion 1, assets, recipes, recipeHash)
 * + arborescence logique indépendante du stockage physique (Asset Store / Darkroom / coffre).
 * Aucun original dupliqué ni modifié.
 */

export type ProjectKind = "generic" | "gallery" | "photobook" | "poster" | "moodboard" | "sonic-visual";
export type ItemKind = "photo" | "derivative" | "filmroll" | "drawing" | "note" | "pdf" | "sound" | "strudel" | "reference" | "composition";

export interface CreativeProjectItem {
  id: string;
  kind: ItemKind;
  ref: string;            // AssetId (photo/dérivé/son) | rollId (pellicule) | chemin coffre (note/dessin/pdf) | URL (reference) | compositionId
  label: string;
  folder: string;         // arborescence logique virtuelle ("/" = racine)
  addedAt: string;
  meta?: Record<string, unknown>;
}

export interface SonicLink {
  pattern: string;        // code Strudel
  seriesAssetIds: string[]; // série photographique associée
  bpm?: number;
  note?: string;
}

export interface CreativeProject {
  schemaVersion: 1;
  id: string;
  name: string;
  kind: ProjectKind;
  items: CreativeProjectItem[];
  sonic?: SonicLink;
  recipes: unknown[];     // CreativeRecipe[] (contrat V05B)
  recipeHash: string;
  history: { at: string; action: string; detail?: string }[];
  createdAt: string;
  updatedAt: string;
}

export const hashRecipes = (recipes: unknown[]): string =>
  createHash("sha256").update(JSON.stringify(recipes ?? [])).digest("hex");

export class CreativeProjectStore {
  private dir: string;
  private indexFile: string;
  private index = new Map<string, { id: string; name: string; kind: ProjectKind; updatedAt: string }>();
  private queue: Promise<void> = Promise.resolve();

  private constructor(dir: string) { this.dir = dir; this.indexFile = join(dir, "projects.json"); }

  static async open(home: string): Promise<CreativeProjectStore> {
    const dir = join(home, "creative-lab", "projects");
    await mkdir(dir, { recursive: true });
    const s = new CreativeProjectStore(dir);
    try {
      const raw = JSON.parse(await readFile(s.indexFile, "utf8")) as { index: [string, { id: string; name: string; kind: ProjectKind; updatedAt: string }][] };
      s.index = new Map(raw.index ?? []);
    } catch { /* première ouverture */ }
    return s;
  }

  private file(id: string) { return join(this.dir, `${id}.json`); }

  private seq = 0;

  /** Écriture atomique Windows : tmp unique + rename ; en cas d'EPERM/EEXIST/ENOENT
   *  (destination verrouillée ou déjà écrite), on nettoie le tmp et on vérifie la cible. */
  private async atomicWriteJson(path: string, data: unknown): Promise<void> {
    const tmp = `${path}.tmp-${process.pid}-${++this.seq}`;
    await writeFile(tmp, JSON.stringify(data, null, 2), "utf8");
    try {
      await rename(tmp, path);
    } catch (error) {
      await unlink(tmp).catch(() => {});
      const code = (error as NodeJS.ErrnoException).code;
      if (code !== "ENOENT" && code !== "EPERM" && code !== "EEXIST") throw error;
      try { await stat(path); } catch { throw error; }
    }
  }

  private async writeIndex(): Promise<void> {
    await this.atomicWriteJson(this.indexFile, { index: [...this.index.entries()] });
  }

  private async writeProject(p: CreativeProject): Promise<void> {
    await this.atomicWriteJson(this.file(p.id), p);
    this.index.set(p.id, { id: p.id, name: p.name, kind: p.kind, updatedAt: p.updatedAt });
    await this.writeIndex();
  }

  private serialize<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.queue.then(fn, fn);
    this.queue = run.then(() => undefined, () => undefined);
    return run;
  }

  list(): { id: string; name: string; kind: ProjectKind; updatedAt: string }[] {
    return [...this.index.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async get(id: string): Promise<CreativeProject | undefined> {
    try { return JSON.parse(await readFile(this.file(id), "utf8")) as CreativeProject; }
    catch { return undefined; }
  }

  async create(input: { name: string; kind?: ProjectKind }): Promise<CreativeProject> {
    return this.serialize(async () => {
      const now = new Date().toISOString();
      const p: CreativeProject = {
        schemaVersion: 1, id: randomUUID(), name: input.name, kind: input.kind ?? "generic",
        items: [], recipes: [], recipeHash: hashRecipes([]),
        history: [{ at: now, action: "create", detail: input.name }],
        createdAt: now, updatedAt: now,
      };
      await this.writeProject(p);
      return p;
    });
  }

  async update(id: string, patch: Partial<Pick<CreativeProject, "name" | "kind" | "sonic">>, historyAction: string, detail?: string): Promise<CreativeProject | undefined> {
    return this.serialize(async () => {
      const p = await this.get(id);
      if (!p) return undefined;
      Object.assign(p, patch);
      p.updatedAt = new Date().toISOString();
      p.history.push({ at: p.updatedAt, action: historyAction, detail });
      if (p.history.length > 500) p.history = p.history.slice(-500);
      await this.writeProject(p);
      return p;
    });
  }

  async addItem(id: string, item: Omit<CreativeProjectItem, "id" | "addedAt">): Promise<CreativeProject | undefined> {
    return this.serialize(async () => {
      const p = await this.get(id);
      if (!p) return undefined;
      if (p.items.some((i) => i.kind === item.kind && i.ref === item.ref)) return p; // pas de doublon
      p.items.push({ ...item, id: randomUUID(), addedAt: new Date().toISOString() });
      p.updatedAt = new Date().toISOString();
      p.history.push({ at: p.updatedAt, action: "add-item", detail: `${item.kind}:${item.ref}` });
      await this.writeProject(p);
      return p;
    });
  }

  async removeItem(id: string, itemId: string): Promise<CreativeProject | undefined> {
    return this.serialize(async () => {
      const p = await this.get(id);
      if (!p) return undefined;
      const i = p.items.find((x) => x.id === itemId);
      if (!i) return p;
      p.items = p.items.filter((x) => x.id !== itemId);
      p.updatedAt = new Date().toISOString();
      p.history.push({ at: p.updatedAt, action: "remove-item", detail: `${i.kind}:${i.ref}` });
      await this.writeProject(p);
      return p;
    });
  }

  async delete(id: string): Promise<boolean> {
    return this.serialize(async () => {
      const existed = this.index.delete(id);
      try { await rm(this.file(id), { force: true }); } catch { /* absent */ }
      if (existed) await this.writeIndex();
      return existed;
    });
  }
}
