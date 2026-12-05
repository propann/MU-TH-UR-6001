/**
 * Contrats du noyau modulaire Mother V2 (V05).
 * Un module déclare son identité, ses capacités, ses dépendances, sa santé
 * et ses permissions. Aucune donnée secrète ni information système sensible
 * ne transite par ces contrats (utilisés par l'endpoint d'inventaire /api/modules).
 */

export type ModuleState = "active" | "degraded" | "disabled" | "planned";

export type Permission =
  | "chat"
  | "memory-read"
  | "memory-propose"
  | "memory-write"
  | "vault-read"
  | "vault-draft"
  | "speech"
  | "trading-read"
  | "quant-read"
  | "link-inspect"
  | "diagnostics"
  | "modules-inventory"
  // V07 — Mother Desktop : interface web servie localement
  | "ui-read"
  // V09 — Mother Watch : veille RSS/Atom locale
  | "watch-read"
  | "watch-write"
  // V05B — Creative Foundation : permissions distinctes lecture / import / transformation / export
  | "asset-read"
  | "asset-import"
  | "asset-transform"
  | "asset-export"
  | "photo-read"
  | "photo-write"
  | "darkroom-read"
  | "darkroom-write"
  | "creative-read"
  | "creative-write";

export interface Capability {
  id: string;
  description: string;
  permissions: Permission[];
}

export interface HealthProbe {
  ok: boolean;
  detail?: string;
}

export interface ModuleDescriptor {
  id: string;
  version: string;
  state: ModuleState;
  capabilities: Capability[];
  dependencies: string[];
  permissions: Permission[];
  /** Sonde de santé légère, sans secret ni appel réseau bloquant. */
  health?: () => HealthProbe | Promise<HealthProbe>;
}

/** Vue publique (sans secrets) sérialisée vers /api/modules. */
export interface ModuleInventoryEntry {
  id: string;
  version: string;
  state: ModuleState;
  capabilities: { id: string; description: string; permissions: Permission[] }[];
  dependencies: string[];
  permissions: Permission[];
  health: HealthProbe;
}

export interface ModuleRegistry {
  register(module: ModuleDescriptor): void;
  get(id: string): ModuleDescriptor | undefined;
  list(): ModuleDescriptor[];
  /** Inventaire public : jamais de secrets, jamais de chemins absolus. */
  inventory(): Promise<ModuleInventoryEntry[]>;
}
