/**
 * Registre des capacités machines (V06, Phase B).
 * Une capacité n'est déclarée "operational" que si réellement disponible ;
 * l'identité/permission est vérifiée avant toute sélection (mTLS côté transport).
 */
export type MachineState = "online" | "busy" | "degraded" | "offline";

export type JobCapability =
  | "inference"
  | "embedding"
  | "thumbnail"
  | "raw-develop"
  | "image-analysis"
  | "audio-render"
  | "backtest";

export interface GpuInfo {
  name: string;
  vramMiB: number;
}

export interface MachineDescriptor {
  id: string; // identité vérifiée (certificat mTLS épinglé côté transport)
  arch: "x86_64" | "arm64" | string;
  cpuCores: number;
  ramMiB: number;
  gpus: GpuInfo[];
  storageMiB: number;
  models: string[]; // modèles IA réellement présents (digest vérifié)
  capabilities: Partial<Record<JobCapability, "operational" | "planned">>;
  state: MachineState;
  load: number; // 0..1
  permissions: string[]; // ex. ["job:inference", "job:thumbnail"]
}

export interface CapabilityQuery {
  capability: JobCapability;
  minVramMiB?: number;
  minRamMiB?: number;
  permission: string; // ex. "job:thumbnail"
  maxLoad?: number;
}

const ID_RE = /^[a-z0-9][a-z0-9-]{1,62}$/;

export function assertMachineDescriptor(m: MachineDescriptor): void {
  if (!ID_RE.test(m.id)) throw new Error(`Identifiant machine invalide : ${m.id}`);
  if (!(m.cpuCores >= 1) || !(m.ramMiB > 0) || !(m.storageMiB >= 0)) throw new Error(`Ressources invalides pour ${m.id}`);
  if (m.load < 0 || m.load > 1) throw new Error("Charge hors bornes.");
}

export interface CapabilityRegistry {
  register(m: MachineDescriptor): void;
  get(id: string): MachineDescriptor | undefined;
  list(): MachineDescriptor[];
  /** Sélectionne les machines opérationnelles, autorisées et disponibles. Jamais de machine inconnue. */
  select(q: CapabilityQuery): MachineDescriptor[];
}

export function createCapabilityRegistry(maxMachines = 32): CapabilityRegistry {
  const machines = new Map<string, MachineDescriptor>();
  return {
    register(m) {
      assertMachineDescriptor(m);
      if (machines.has(m.id)) throw new Error(`Machine déjà enregistrée : ${m.id}`);
      if (machines.size >= maxMachines) throw new Error("Registre de machines plein.");
      machines.set(m.id, m);
    },
    get: (id) => machines.get(id),
    list: () => [...machines.values()],
    select(q) {
      return [...machines.values()]
        .filter((m) => m.capabilities[q.capability] === "operational")
        .filter((m) => m.permissions.includes(q.permission))
        .filter((m) => m.state === "online" || m.state === "busy")
        .filter((m) => (q.minVramMiB ?? 0) <= m.gpus.reduce((a, g) => a + g.vramMiB, 0))
        .filter((m) => (q.minRamMiB ?? 0) <= m.ramMiB)
        .filter((m) => m.load <= (q.maxLoad ?? 1))
        .sort((a, b) => a.load - b.load);
    },
  };
}
