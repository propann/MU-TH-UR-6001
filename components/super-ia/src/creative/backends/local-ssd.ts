/**
 * Backend de stockage local SSD (V14) — premier backend du Asset Store.
 *
 * Layout sous <root> (racine explicite, hors coffre documentaire, sur SSD) :
 *   originals/<id[0:2]>/<id>            originaux immuables (id = SHA256)
 *   derivatives/<assetId>/<recipeHash>.<ext>
 *   backend.json                        marqueur de backend
 *
 * Écritures atomiques (tmp + rename). Aucun chemin logique n'entre ici :
 * seuls des identifiants hex 64 et des clés de dérivés validées sont acceptées.
 */
import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, rename, stat, unlink, writeFile } from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";
import type { StorageBackend } from "./types.js";

const ID_RE = /^[0-9a-f]{64}$/;
const DERIV_RE = /^[0-9a-f]{64}\/[0-9a-f]{64}\.[a-z0-9]{1,8}$/;
let tmpCounter = 0;

export class LocalSsdBackend implements StorageBackend {
  readonly kind = "local-ssd";
  private constructor(private readonly root: string) {}

  static async open(root: string): Promise<LocalSsdBackend> {
    const abs = resolve(root);
    await mkdir(join(abs, "originals"), { recursive: true });
    await mkdir(join(abs, "derivatives"), { recursive: true });
    await writeFile(join(abs, "backend.json"), JSON.stringify({ kind: "local-ssd", createdAt: new Date().toISOString() }, null, 2));
    return new LocalSsdBackend(abs);
  }

  private originalPath(id: string): string {
    if (!ID_RE.test(id)) throw new Error("Identifiant d'asset invalide (SHA256 hex 64 requis).");
    return join(this.root, "originals", id.slice(0, 2), id);
  }

  private derivativePath(key: string): string {
    if (!DERIV_RE.test(key)) throw new Error("Clé de dérivé invalide.");
    const target = resolve(this.root, "derivatives", key);
    if (!target.startsWith(join(this.root, "derivatives") + sep)) throw new Error("Chemin de dérivé hors du backend.");
    return target;
  }

  private async atomicWrite(path: string, bytes: Uint8Array): Promise<void> {
    await mkdir(dirname(path), { recursive: true });
    // Nom de tmp unique (pid + compteur + aléatoire) : deux écritures concurrentes du
    // même contenu adressé par hash ne doivent pas partager le même fichier temporaire.
    const tmp = join(dirname(path), `.tmp-${process.pid}-${++tmpCounter}-${Math.random().toString(36).slice(2, 10)}`);
    await writeFile(tmp, bytes);
    try {
      await rename(tmp, path);
    } catch (error) {
      // Course perdue : un autre writer a posé le fichier (contenu identique par hash) -> OK.
      // Windows remonte EPERM/EEXIST (et non ENOENT) quand la destination existe déjà.
      await unlink(tmp).catch(() => {});
      const code = (error as NodeJS.ErrnoException).code;
      if (code !== "ENOENT" && code !== "EPERM" && code !== "EEXIST") throw error;
      try { await stat(path); } catch { throw error; }
    }
  }

  async putOriginal(id: string, bytes: Uint8Array): Promise<void> {
    const digest = createHash("sha256").update(bytes).digest("hex");
    if (digest !== id) throw new Error("L'identifiant ne correspond pas au contenu (SHA256).");
    const path = this.originalPath(id);
    try {
      const existing = await stat(path);
      if (existing.size !== bytes.length) throw new Error("Original déjà présent avec une taille différente (contenu adressé par hash).");
      return; // immuable : déjà là, identique par construction
    } catch {
      await this.atomicWrite(path, bytes);
    }
  }

  async getOriginal(id: string): Promise<Uint8Array | undefined> {
    try { return new Uint8Array(await readFile(this.originalPath(id))); } catch { return undefined; }
  }

  async hasOriginal(id: string): Promise<boolean> {
    try { await stat(this.originalPath(id)); return true; } catch { return false; }
  }

  async listOriginals(): Promise<string[]> {
    const out: string[] = [];
    const base = join(this.root, "originals");
    for (const shard of await readdir(base)) {
      if (!/^[0-9a-f]{2}$/.test(shard)) continue;
      for (const f of await readdir(join(base, shard))) if (ID_RE.test(f)) out.push(f);
    }
    return out.sort();
  }

  async putDerivative(key: string, bytes: Uint8Array): Promise<void> {
    await this.atomicWrite(this.derivativePath(key), bytes);
  }

  async getDerivative(key: string): Promise<Uint8Array | undefined> {
    try { return new Uint8Array(await readFile(this.derivativePath(key))); } catch { return undefined; }
  }

  async deleteDerivative(key: string): Promise<void> {
    try { await unlink(this.derivativePath(key)); } catch { /* cache régénérable : absent = ok */ }
  }

  async listDerivatives(): Promise<string[]> {
    const out: string[] = [];
    const base = join(this.root, "derivatives");
    for (const asset of await readdir(base)) {
      if (!ID_RE.test(asset)) continue;
      for (const f of await readdir(join(base, asset))) if (DERIV_RE.test(`${asset}/${f}`)) out.push(`${asset}/${f}`);
    }
    return out.sort();
  }

  async stats(): Promise<{ originals: number; derivatives: number; originalBytes: number; derivativeBytes: number }> {
    let originalBytes = 0, derivativeBytes = 0;
    for (const id of await this.listOriginals()) originalBytes += (await stat(this.originalPath(id))).size;
    for (const key of await this.listDerivatives()) derivativeBytes += (await stat(this.derivativePath(key))).size;
    return { originals: (await this.listOriginals()).length, derivatives: (await this.listDerivatives()).length, originalBytes, derivativeBytes };
  }
}
