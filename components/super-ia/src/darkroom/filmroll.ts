import { mkdir, readFile, rename, stat, unlink, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { join } from "node:path";

/**
 * V16 — FilmRoll : modèle de pellicule argentique.
 * Stockage JSON persistant (pas de base partagée), originaux toujours dans l'Asset Store.
 */

export type FilmFormat = "24x36" | "18x24"; // 24x36 plein format, 18x24 demi-format (Pen FT)

export interface FilmView {
  id: string;
  index: number;            // ordre dans la pellicule
  number: string;           // numéro de vue : "1", "1A"/"1B" (demi-format) ou continu
  assetId: string;          // original (scan) dans l'Asset Store
  frame?: { x: number; y: number; w: number; h: number } | null; // cadre détecté ou manuel (relatif 0..1)
  rotation: 0 | 90 | 180 | 270;
  recipe: NegativeRecipe;   // réglages non destructifs de la vue
  note?: string;
}

export interface NegativeRecipe {
  invert: boolean;          // inversion négatif -> positif
  blackPoint: number;       // 0..50 (%)
  whitePoint: number;       // 50..100 (%)
  contrast: number;         // -100..100
  density: number;          // -100..100 (densité du négatif)
  gamma: number;            // 0.2..3
  grayscale: boolean;       // N&B
  colorMask: boolean;       // correction masque orange (expérimental, couleur uniquement)
  maskSample?: { x: number; y: number; w: number; h: number }; // zone de base du film (relatif)
}

export const defaultRecipe = (grayscale: boolean): NegativeRecipe => ({
  invert: true, blackPoint: 2, whitePoint: 98, contrast: 0, density: 0, gamma: 1, grayscale, colorMask: false,
});

export interface FilmRoll {
  id: string;
  label: string;
  camera?: string;
  lens?: string;
  emulsion?: string;
  iso?: number;
  date?: string;            // ISO
  developer?: string;
  devTimeMin?: number;
  devTempC?: number;
  format: FilmFormat;
  notes?: string;
  createdAt: string;
  views: FilmView[];
}

export class FilmRollStore {
  private file: string;
  private rolls = new Map<string, FilmRoll>();
  private constructor(file: string) { this.file = file; }

  static async open(home: string): Promise<FilmRollStore> {
    const dir = join(home, "darkroom");
    await mkdir(dir, { recursive: true });
    const s = new FilmRollStore(join(dir, "rolls.json"));
    try {
      const raw = JSON.parse(await readFile(s.file, "utf8")) as { rolls: FilmRoll[] };
      for (const r of raw.rolls ?? []) s.rolls.set(r.id, r);
    } catch { /* première ouverture */ }
    return s;
  }

  private persistQueue: Promise<void> = Promise.resolve();
  private persistSeq = 0;
  private persist(): Promise<void> {
    // sérialise les écritures + tmp unique (même correctif Windows que l'Asset Store :
    // sous Windows, rename peut remonter EPERM quand la destination existe ou est verrouillée
    // brièvement par l'AV ; on supprime le tmp et on vérifie que la destination est bien là).
    this.persistQueue = this.persistQueue.then(async () => {
      const tmp = `${this.file}.tmp-${process.pid}-${++this.persistSeq}`;
      await writeFile(tmp, JSON.stringify({ rolls: [...this.rolls.values()] }, null, 2), "utf8");
      try {
        await rename(tmp, this.file);
      } catch (error) {
        await unlink(tmp).catch(() => {});
        const code = (error as NodeJS.ErrnoException).code;
        if (code !== "ENOENT" && code !== "EPERM" && code !== "EEXIST") throw error;
        try { await stat(this.file); } catch { throw error; }
      }
    });
    return this.persistQueue;
  }

  list(): FilmRoll[] { return [...this.rolls.values()]; }
  get(id: string): FilmRoll | undefined { return this.rolls.get(id); }

  create(input: Partial<FilmRoll> & { label: string }): FilmRoll {
    const roll: FilmRoll = {
      id: randomUUID(), label: input.label, camera: input.camera, lens: input.lens,
      emulsion: input.emulsion, iso: input.iso, date: input.date, developer: input.developer,
      devTimeMin: input.devTimeMin, devTempC: input.devTempC,
      format: input.format === "18x24" ? "18x24" : "24x36",
      notes: input.notes, createdAt: new Date().toISOString(), views: [],
    };
    this.rolls.set(roll.id, roll);
    void this.persist();
    return roll;
  }

  update(id: string, patch: Partial<Omit<FilmRoll, "id" | "views" | "createdAt">>): FilmRoll | undefined {
    const r = this.rolls.get(id);
    if (!r) return undefined;
    Object.assign(r, patch);
    void this.persist();
    return r;
  }

  remove(id: string): boolean {
    const ok = this.rolls.delete(id);
    if (ok) void this.persist();
    return ok;
  }

  addView(rollId: string, view: Omit<FilmView, "id" | "index" | "recipe"> & { recipe?: NegativeRecipe }): FilmView | undefined {
    const r = this.rolls.get(rollId);
    if (!r) return undefined;
    const v: FilmView = { ...view, id: randomUUID(), index: r.views.length, recipe: view.recipe ?? defaultRecipe(true) };
    r.views.push(v);
    void this.persist();
    return v;
  }

  updateView(rollId: string, viewId: string, patch: Partial<Omit<FilmView, "id" | "assetId">>): FilmView | undefined {
    const r = this.rolls.get(rollId);
    const v = r?.views.find((x) => x.id === viewId);
    if (!r || !v) return undefined;
    Object.assign(v, patch);
    void this.persist();
    return v;
  }

  removeView(rollId: string, viewId: string): boolean {
    const r = this.rolls.get(rollId);
    if (!r) return false;
    const i = r.views.findIndex((x) => x.id === viewId);
    if (i < 0) return false;
    r.views.splice(i, 1);
    r.views.forEach((x, idx) => { x.index = idx; });
    void this.persist();
    return true;
  }
}
