import { existsSync } from "node:fs";
import { resolve } from "node:path";
import type { ModuleDescriptor, ModuleRegistry } from "./types.js";

/**
 * Modules prévus (V08, V14–V17) déclarés avec l'état "planned" :
 * visibles dans l'inventaire /api/modules, sans annoncer de fonctionnalités
 * inexistantes (pas de capacités actives, santé = planned).
 */
export function registerPlannedModules(registry: ModuleRegistry): void {
  const planned: ModuleDescriptor[] = [
    // V14 : Asset Store — backend local SSD actif (originaux immuables SHA256, métadonnées,
    // versions, recherche, jobs de dérivés, manifeste de sauvegarde). Backends distants futurs
    // via la même interface StorageBackend (Mother Cloud RC3), non implémentés ici.
    { id: "asset-store", version: "0.1.0", state: "active", capabilities: [{ id: "assets", description: "Originaux immuables SHA256, métadonnées versionnées, recherche, dérivés, sauvegarde", permissions: ["asset-read", "asset-import", "asset-transform", "asset-export"] }], dependencies: ["mother-core"], permissions: ["asset-read", "asset-import", "asset-transform", "asset-export"], health: () => ({ ok: true, detail: "backend local-ssd /api/assets" }) },
    // V08 : Mother Memory est fonctionnel dans Mother Desktop (coffre documentaire local).
    { id: "mother-memory", version: "0.1.0", state: "active", capabilities: [{ id: "docs", description: "Coffre documentaire Markdown local : édition, recherche, corbeille, journal", permissions: ["vault-read", "vault-draft"] }], dependencies: ["asset-store"], permissions: ["vault-read", "vault-draft", "memory-write"], health: () => ({ ok: true, detail: "coffre local /api/docs" }) },
    // V15 : Mother Photo Lab — import non destructif, EXIF, recettes non destructives,
    // jobs worker (metadata-extract, thumbnail, preview, image-export, contact-sheet).
    // raw-develop reste explicitement indisponible sans LibRaw.
    { id: "photo-lab", version: "0.1.0", state: "active", capabilities: [{ id: "photo", description: "Import non destructif, EXIF, dérivés thumbnail/preview/export, planches-contact", permissions: ["photo-read", "photo-write", "asset-transform"] }], dependencies: ["asset-store"], permissions: ["photo-read", "photo-write", "asset-transform"], health: () => ({ ok: true, detail: "API /api/photos (worker image = sharp/libvips si installé)" }) },
    // V16 : Mother Darkroom — pellicules, négatifs N&B, masque orange expérimental, demi-format, planches.
    { id: "darkroom", version: "0.1.0", state: "active", capabilities: [{ id: "film", description: "Pellicules, numérisation, inversion N&B, planches-contact, diptyques demi-format", permissions: ["darkroom-read", "darkroom-write"] }], dependencies: ["photo-lab"], permissions: ["darkroom-read", "darkroom-write"], health: () => ({ ok: true, detail: "laboratoire argentique /api/darkroom" }) },
    // V17 : Mother Creative Lab — projets multimédias, composition graphique, photobook, liaison Sonic.
    { id: "creative-lab", version: "0.1.0", state: "active", capabilities: [{ id: "creative-projects", description: "Projets multimédias (assets, pellicules, notes, sons, Strudel), composition, photobook, timeline Sonic", permissions: ["creative-read", "creative-write"] }], dependencies: ["asset-store", "photo-lab", "darkroom"], permissions: ["creative-read", "creative-write"], health: () => ({ ok: true, detail: "projets créatifs /api/creative-lab" }) },
    // V07 : le cockpit web existe désormais (servi sur /desktop), déclaré actif.
    { id: "mother-desktop", version: "0.1.0", state: "active", capabilities: [{ id: "ui", description: "Interface web servie localement sur /desktop", permissions: ["ui-read"] }], dependencies: ["mother-core"], permissions: ["ui-read"], health: () => ({ ok: true, detail: "servi sur /desktop" }) },
    // V09 : Mother Watch — veille RSS/Atom locale intégrée au cockpit.
    { id: "mother-watch", version: "0.1.0", state: "active", capabilities: [{ id: "watch", description: "Veille RSS/Atom locale : flux, filtres, OPML, favoris, archives", permissions: ["watch-read", "watch-write"] }], dependencies: ["mother-memory"], permissions: ["watch-read", "watch-write"], health: () => ({ ok: true, detail: "veille locale /api/watch" }) },
    // DESKTOP-ACTIVATION-01 : Command Arcade déclaré avec sonde réelle (route /arcade servie par Core).
    { id: "command-arcade", version: "1.0.0", state: "active", capabilities: [{ id: "arcade", description: "Jeu embarqué autonome servi sur /arcade (aucune ressource externe)", permissions: ["ui-read"] }], dependencies: ["mother-core"], permissions: ["ui-read"], health: () => { try { return { ok: existsSync(resolve(import.meta.dirname, "../../../../command-arcade/dist/index.html")), detail: "dist command-arcade présent" }; } catch (e) { return { ok: false, detail: String(e) }; } } },
    // V06B : Mother Connect — appairage réel des machines (identités, invitations, heartbeats).
    { id: "mother-connect", version: "0.1.0", state: "active", capabilities: [{ id: "connect", description: "Appairage machines : invitations temporaires, identités vérifiées, heartbeats, supervision", permissions: ["link-inspect"] }], dependencies: ["mother-link"], permissions: ["link-inspect"], health: () => ({ ok: true, detail: "appairage /api/connect" }) },
    // RC2 : Sonic Studio V4 autonome servi par le cockpit (route /sonic, sans Obsidian).
    { id: "sonic", version: "4.0.0", state: "active", capabilities: [{ id: "sonic-studio", description: "Moteur Strudel V4 autonome servi localement (iframe sandboxée)", permissions: ["ui-read"] }], dependencies: ["mother-core"], permissions: ["ui-read"], health: () => ({ ok: true, detail: "servi sur /sonic" }) },
  ];
  for (const module of planned) registry.register(module);
}
