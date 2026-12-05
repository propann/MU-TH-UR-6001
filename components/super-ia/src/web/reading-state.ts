/**
 * Knowledge Studio — état de lecture PAR COFFRE, stocké côté serveur dans le home
 * de contrôle (JAMAIS dans le coffre documentaire, surtout monté lecture seule) :
 * favoris, historique de consultation, annotations (surlignages/notes) séparées
 * des documents originaux.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

export interface Annotation {
  id: string;
  vault: string;
  path: string;
  quote: string;      // extrait surligné (≤ 500 caractères)
  note: string;       // commentaire (≤ 4000 caractères)
  createdAt: string;
}

interface ReadingFile {
  favorites: { vault: string; path: string; at: string }[];
  history: { vault: string; path: string; at: string }[];
  annotations: Annotation[];
}

const empty = (): ReadingFile => ({ favorites: [], history: [], annotations: [] });

export class ReadingState {
  private constructor(private file: string, private data: ReadingFile) {}

  static async open(controlHome: string): Promise<ReadingState> {
    const dir = join(controlHome, "reading");
    await mkdir(dir, { recursive: true });
    const file = join(dir, "state.json");
    let data = empty();
    try {
      const parsed = JSON.parse(await readFile(file, "utf8"));
      data = { favorites: parsed.favorites ?? [], history: parsed.history ?? [], annotations: parsed.annotations ?? [] };
    } catch { /* première fois */ }
    return new ReadingState(file, data);
  }

  private async persist(): Promise<void> {
    await writeFile(this.file, JSON.stringify(this.data, null, 2), { encoding: "utf8", mode: 0o600 });
  }

  private clean(s: unknown, max: number): string {
    return String(s ?? "").slice(0, max);
  }

  listFavorites(vault: string): string[] {
    return this.data.favorites.filter((f) => f.vault === vault).map((f) => f.path);
  }

  async toggleFavorite(vault: string, path: string): Promise<{ favorite: boolean }> {
    const i = this.data.favorites.findIndex((f) => f.vault === vault && f.path === path);
    let favorite: boolean;
    if (i >= 0) { this.data.favorites.splice(i, 1); favorite = false; }
    else { this.data.favorites.unshift({ vault, path, at: new Date().toISOString() }); favorite = true; }
    this.data.favorites = this.data.favorites.slice(0, 500);
    await this.persist();
    return { favorite };
  }

  listHistory(vault: string, limit = 50): string[] {
    return this.data.history.filter((h) => h.vault === vault).slice(0, limit).map((h) => h.path);
  }

  async touchHistory(vault: string, path: string): Promise<void> {
    this.data.history = [{ vault, path, at: new Date().toISOString() }, ...this.data.history.filter((h) => !(h.vault === vault && h.path === path))].slice(0, 500);
    await this.persist();
  }

  listAnnotations(vault: string, path: string): Annotation[] {
    return this.data.annotations.filter((a) => a.vault === vault && a.path === path);
  }

  async addAnnotation(vault: string, path: string, quote: string, note: string): Promise<Annotation> {
    const a: Annotation = {
      id: "ann-" + Math.random().toString(36).slice(2, 10),
      vault, path,
      quote: this.clean(quote, 500),
      note: this.clean(note, 4000),
      createdAt: new Date().toISOString(),
    };
    if (!a.quote && !a.note) throw Object.assign(new Error("Annotation vide."), { status: 400 });
    this.data.annotations.unshift(a);
    this.data.annotations = this.data.annotations.slice(0, 5000);
    await this.persist();
    return a;
  }

  async deleteAnnotation(id: string): Promise<boolean> {
    const i = this.data.annotations.findIndex((a) => a.id === id);
    if (i < 0) return false;
    this.data.annotations.splice(i, 1);
    await this.persist();
    return true;
  }
}
