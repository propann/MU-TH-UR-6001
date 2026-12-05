import { createHash, randomUUID } from "node:crypto";
import { FilmRollStore, defaultRecipe, type FilmRoll, type FilmView, type NegativeRecipe, type FilmFormat } from "./filmroll.js";
import { applyNegativeRecipe, cropRotate, detectFrames, getSharp, luminanceHistogram, sampleRegion, type FrameRect } from "./negative.js";
import type { PhotoService } from "../photo/service.js";
import { writeTiff16 } from "../photo/tiff16.js";

/**
 * V16 — DarkroomService : pellicules, numérisation, traitement des négatifs, exports.
 * Réutilise Asset Store (originaux immuables SHA256) + Photo Lab (décodage RAW) + Photo Recipe.
 * Aucun traitement ne touche l'original.
 */

export interface DarkroomHealth {
  rolls: number;
  views: number;
  engine: string;
}

export class DarkroomService {
  constructor(
    private readonly rolls: FilmRollStore,
    private readonly photos: PhotoService,
  ) {}

  static async open(home: string, photos: PhotoService): Promise<DarkroomService> {
    return new DarkroomService(await FilmRollStore.open(home), photos);
  }

  async health(): Promise<DarkroomHealth> {
    const all = this.rolls.list();
    // Moteurs réellement chargés (et non supposés) : sharp pour le rendu pixel, libraw-wasm pour le RAW.
    const { imageWorkerAvailable } = await import("../photo/engine.js");
    const { rawEngineAvailable } = await import("../photo/raw-engine.js");
    const sharpOk = await imageWorkerAvailable();
    const rawOk = await rawEngineAvailable();
    const engines: string[] = [];
    engines.push(sharpOk ? "sharp" : "sharp indisponible");
    engines.push(rawOk ? "libraw-wasm" : "libraw-wasm indisponible");
    return { rolls: all.length, views: all.reduce((n, r) => n + r.views.length, 0), engine: engines.join(" + ") };
  }

  listRolls(): FilmRoll[] { return this.rolls.list(); }
  getRoll(id: string): FilmRoll | undefined { return this.rolls.get(id); }
  createRoll(input: Partial<FilmRoll> & { label: string }): FilmRoll { return this.rolls.create(input); }
  updateRoll(id: string, patch: Partial<FilmRoll>): FilmRoll | undefined { return this.rolls.update(id, patch); }
  deleteRoll(id: string): boolean { return this.rolls.remove(id); }

  /**
   * Numérisation : importe le scan (RAW/TIFF/JPEG) dans l'Asset Store, crée la vue,
   * tente la détection des cadres. Retourne la pellicule + la vue + les cadres détectés.
   */
  async importScan(rollId: string, logicalPath: string, bytes: Uint8Array, opts: { detectFrames?: boolean; grayscale?: boolean } = {}): Promise<{ view: FilmView; frames: FrameRect[]; assetSha256: string }> {
    const roll = this.rolls.get(rollId);
    if (!roll) throw Object.assign(new Error("Pellicule introuvable."), { status: 404 });
    const imported = await this.photos.importPhoto(logicalPath, bytes, { project: `darkroom/${rollId}`, tags: ["darkroom", "scan", roll.format] });
    const assetSha256 = imported.descriptor.sha256;
    const view = this.rolls.addView(rollId, {
      number: String(roll.views.length + 1), assetId: imported.descriptor.id, frame: null, rotation: 0,
      recipe: defaultRecipe(opts.grayscale ?? true), note: logicalPath,
    })!;
    let frames: FrameRect[] = [];
    if (opts.detectFrames !== false) {
      const buf = await this.originalBytes(view);
      frames = await detectFrames(buf, {});
      if (frames.length > 0) this.rolls.updateView(rollId, view.id, { frame: frames[0] });
    }
    return { view: this.rolls.get(rollId)!.views.find((v) => v.id === view.id)!, frames, assetSha256 };
  }

  async originalBytes(view: FilmView): Promise<Buffer> {
    const asset = await this.photos.getPhoto(view.assetId as never);
    if (!asset) throw Object.assign(new Error("Asset introuvable."), { status: 404 });
    // lit l'original via le backend Asset Store
    const bytes = await this.photos.getOriginalBytes(view.assetId as never);
    if (bytes) return Buffer.from(bytes as unknown as string) as unknown as Buffer;
    throw Object.assign(new Error("Lecture de l'original non disponible."), { status: 500 });
  }

  /** Décode le scan (RAW via raw-develop si dispo, sinon image directe) puis applique cadre + recette. */
  async renderView(rollId: string, viewId: string, recipeOverride?: Partial<NegativeRecipe>, maxWidth = 1200): Promise<{ buffer: Buffer; histogram: number[]; recipe: NegativeRecipe; sha256: string }> {
    const roll = this.rolls.get(rollId);
    const view = roll?.views.find((v) => v.id === viewId);
    if (!roll || !view) throw Object.assign(new Error("Vue introuvable."), { status: 404 });
    const recipe: NegativeRecipe = { ...view.recipe, ...(recipeOverride ?? {}) };
    const asset = await this.photos.getPhoto(view.assetId as never);
    const original = await this.originalBytes(view);
    // RAW ? -> développement réel, sinon lecture directe
    let base: Buffer;
    const isRaw = /\.(cr2|cr3|orf|nef|rw2|dng|arw|raf)$/i.test(asset?.logicalPath ?? "");
    if (isRaw) {
      const job = await this.photos.runJob(view.assetId as never, "raw-develop", {});
      if (job.status !== "done") throw Object.assign(new Error("raw-develop requis pour ce scan."), { status: 400 });
      const der = await this.photos.getDerivativeBytes(job.derivativeKey!);
      if (!der) throw Object.assign(new Error("Dérivé illisible."), { status: 500 });
      base = Buffer.from(der as unknown as string) as unknown as Buffer;
    } else {
      base = original;
    }
    const sharp = await getSharp();
    let img = sharp(base, { limitInputPixels: 100_000_000 });
    if (view.rotation) img = img.rotate(view.rotation);
    const cropped = await cropRotate(base, view.frame, view.rotation);
    const maskSample = recipe.colorMask && !recipe.grayscale ? await sampleRegion(cropped, recipe.maskSample ?? { x: 0.02, y: 0.02, w: 0.1, h: 0.1 }) : undefined;
    let out = await applyNegativeRecipe(cropped, recipe, { colorMaskSample: maskSample });
    const meta = await sharp(out).metadata();
    if ((meta.width ?? 0) > maxWidth) {
      const s2 = await getSharp();
      out = await s2(out, { limitInputPixels: 100_000_000 }).resize({ width: maxWidth }).toBuffer();
    }
    void img;
    const histogram = await luminanceHistogram(out);
    return { buffer: out, histogram, recipe, sha256: createHash("sha256").update(out).digest("hex") };
  }

  updateViewRecipe(rollId: string, viewId: string, recipe: Partial<NegativeRecipe>): FilmView | undefined {
    const roll = this.rolls.get(rollId);
    const view = roll?.views.find((v) => v.id === viewId);
    if (!view) return undefined;
    return this.rolls.updateView(rollId, viewId, { recipe: { ...view.recipe, ...recipe } });
  }

  setViewFrame(rollId: string, viewId: string, frame: FrameRect | null, rotation?: 0 | 90 | 180 | 270): FilmView | undefined {
    return this.rolls.updateView(rollId, viewId, { frame, ...(rotation !== undefined ? { rotation } : {}) });
  }

  /** Export d'une vue : JPEG / PNG / TIFF 16 bits. */
  async exportView(rollId: string, viewId: string, format: "jpeg" | "png" | "tiff", maxWidth = 4000): Promise<{ bytes: Uint8Array; mime: string; ext: string }> {
    const { buffer } = await this.renderView(rollId, viewId, undefined, maxWidth);
    const sharp = await getSharp();
    if (format === "jpeg") return { bytes: new Uint8Array(await sharp(buffer).jpeg({ quality: 92 }).toBuffer()), mime: "image/jpeg", ext: "jpg" };
    if (format === "png") return { bytes: new Uint8Array(await sharp(buffer).png().toBuffer()), mime: "image/png", ext: "png" };
    // TIFF 16 bits via writer maison (sharp ne préserve pas le 16 bits) — conversion RGB 16 bits
    const { data, info } = await sharp(buffer).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const ch = info.channels;
    let rgb: Uint16Array;
    if (ch >= 3) {
      rgb = new Uint16Array(info.width * info.height * 3);
      for (let i = 0, j = 0; i + 2 < data.length; i += ch, j += 3) {
        rgb[j] = data[i] * 257; rgb[j + 1] = data[i + 1] * 257; rgb[j + 2] = data[i + 2] * 257;
      }
    } else {
      rgb = new Uint16Array(info.width * info.height * 3);
      for (let i = 0, j = 0; i < data.length; i += ch, j += 3) { const v = data[i] * 257; rgb[j] = v; rgb[j + 1] = v; rgb[j + 2] = v; }
    }
    const tiff = writeTiff16(info.width, info.height, rgb);
    return { bytes: new Uint8Array(tiff), mime: "image/tiff", ext: "tif" };
  }

  /** Planche-contact d'une pellicule : toutes les vues en vignettes sur une grille. */
  async contactSheet(rollId: string, cols = 6, thumb = 320): Promise<{ bytes: Uint8Array; mime: string }> {
    const roll = this.rolls.get(rollId);
    if (!roll) throw Object.assign(new Error("Pellicule introuvable."), { status: 404 });
    const sharp = await getSharp();
    const tiles: Buffer[] = [];
    for (const v of roll.views) {
      const { buffer } = await this.renderView(rollId, v.id, undefined, thumb);
      tiles.push(await sharp(buffer).resize({ width: thumb, height: Math.round(thumb * 0.66), fit: "cover" }).jpeg({ quality: 80 }).toBuffer());
    }
    if (!tiles.length) throw Object.assign(new Error("Aucune vue."), { status: 400 });
    const rows = Math.ceil(tiles.length / cols);
    const h = Math.round(thumb * 0.66);
    const sheet = await sharp({ create: { width: cols * thumb, height: rows * h, channels: 3, background: "#111" } })
      .composite(tiles.map((t, i) => ({ input: t, left: (i % cols) * thumb, top: Math.floor(i / cols) * h })))
      .jpeg({ quality: 88 }).toBuffer();
    return { bytes: new Uint8Array(sheet), mime: "image/jpeg" };
  }

  /** Diptyque demi-format : deux vues côte à côte (1A/1B). */
  async diptych(rollId: string, viewA: string, viewB: string, width = 1600): Promise<{ bytes: Uint8Array; mime: string }> {
    const sharp = await getSharp();
    const a = await this.renderView(rollId, viewA, undefined, width / 2);
    const b = await this.renderView(rollId, viewB, undefined, width / 2);
    const ia = await sharp(a.buffer).metadata();
    const ib = await sharp(b.buffer).metadata();
    const h = Math.max(ia.height ?? 1, ib.height ?? 1);
    const left = await sharp(a.buffer).resize({ width: Math.round(width / 2), height: h, fit: "fill" }).toBuffer();
    const right = await sharp(b.buffer).resize({ width: Math.round(width / 2), height: h, fit: "fill" }).toBuffer();
    const out = await sharp({ create: { width, height: h, channels: 3, background: "#000" } })
      .composite([{ input: left, left: 0, top: 0 }, { input: right, left: Math.round(width / 2), top: 0 }])
      .jpeg({ quality: 90 }).toBuffer();
    return { bytes: new Uint8Array(out), mime: "image/jpeg" };
  }
}

export type { FilmFormat };
