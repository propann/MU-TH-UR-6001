import { randomUUID } from "node:crypto";
import { CreativeProjectStore, type CreativeProject, type SonicLink } from "./project.js";
import { renderComposition, type CompositionDoc, type PhotobookDoc } from "./composition.js";
import type { PhotoService } from "../photo/service.js";

/**
 * V17 — CreativeLabService : projets, compositions, photobook, liaison Sonic.
 * Les assets restent dans l'Asset Store ; les pellicules dans Darkroom. Rien n'est dupliqué.
 */

export class CreativeLabService {
  constructor(
    private readonly projects: CreativeProjectStore,
    private readonly photos: PhotoService,
  ) {}

  static async open(home: string, photos: PhotoService): Promise<CreativeLabService> {
    return new CreativeLabService(await CreativeProjectStore.open(home), photos);
  }

  listProjects() { return this.projects.list(); }
  getProject(id: string) { return this.projects.get(id); }
  createProject(name: string, kind?: CreativeProject["kind"]) { return this.projects.create({ name, kind }); }
  updateProject(id: string, patch: Partial<Pick<CreativeProject, "name" | "kind" | "sonic">>, action: string, detail?: string) {
    return this.projects.update(id, patch, action, detail);
  }
  addItem(projectId: string, item: Parameters<CreativeProjectStore["addItem"]>[1]) {
    return this.projects.addItem(projectId, item);
  }
  removeItem(projectId: string, itemId: string) { return this.projects.removeItem(projectId, itemId); }
  deleteProject(id: string) { return this.projects.delete(id); }
  setSonic(projectId: string, sonic: SonicLink) { return this.projects.update(projectId, { sonic }, "sonic-link", `${sonic.seriesAssetIds.length} images`); }

  /** Rend une composition en PNG (images résolues depuis l'Asset Store). */
  async renderCompositionPng(doc: CompositionDoc, outWidth?: number): Promise<Buffer> {
    return renderComposition(doc, async (layer) => {
      if (!layer.imageAssetId) return undefined;
      const bytes = await this.photos.getOriginalBytes(layer.imageAssetId as never);
      if (!bytes) return undefined;
      const asset = await this.photos.getPhoto(layer.imageAssetId as never);
      const mime = asset?.mime || "image/jpeg";
      const buf = (Buffer as unknown as { from(b: unknown, enc: string): { toString(enc: string): string } }).from(bytes, "latin1");
      return `data:${mime};base64,${buf.toString("base64")}`;
    }, outWidth);
  }

  /** Image d'un asset pour l'aperçu (dérivé preview si dispo, sinon original). */
  async imageUrlFor(assetId: string): Promise<string | null> {
    const keys = await this.photos.listDerivativeKeys(assetId as never);
    const preview = keys.find((k) => /preview|thumbnail/.test(k));
    return preview ?? null; // l'UI retombe sur l'original via /api/assets
  }
}

export type { CompositionDoc, PhotobookDoc };
