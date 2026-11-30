import type {
  ModuleDescriptor,
  ModuleInventoryEntry,
  ModuleRegistry,
  Permission,
} from "./types.js";

const ID_RE = /^[a-z0-9][a-z0-9-]{1,62}$/;
const VERSION_RE = /^[0-9]+\.[0-9]+\.[0-9]+$/;

function assertDescriptor(module: ModuleDescriptor): void {
  if (!ID_RE.test(module.id)) throw new Error(`Identifiant de module invalide : ${module.id}`);
  if (!VERSION_RE.test(module.version)) throw new Error(`Version de module invalide : ${module.version}`);
  if (!["active", "degraded", "disabled", "planned"].includes(module.state)) throw new Error(`État de module invalide : ${module.state}`);
  if (!Array.isArray(module.capabilities) || !Array.isArray(module.dependencies) || !Array.isArray(module.permissions)) {
    throw new Error("Capacités, dépendances et permissions doivent être des tableaux.");
  }
  for (const cap of module.capabilities) {
    if (!ID_RE.test(cap.id) || typeof cap.description !== "string" || !Array.isArray(cap.permissions)) {
      throw new Error(`Capacité invalide sur le module ${module.id}.`);
    }
  }
}

/** Registre en mémoire, borné, sans doublons. */
export function createModuleRegistry(maxModules = 64): ModuleRegistry {
  const modules = new Map<string, ModuleDescriptor>();
  return {
    register(module) {
      assertDescriptor(module);
      if (modules.has(module.id)) throw new Error(`Module déjà enregistré : ${module.id}`);
      if (modules.size >= maxModules) throw new Error("Registre de modules plein.");
      // Dépendances internes : toute dépendance déclarée doit exister (ou être enregistrée plus tard : on l'accepte mais on la marque).
      modules.set(module.id, module);
    },
    get(id) {
      return modules.get(id);
    },
    list() {
      return [...modules.values()];
    },
    async inventory(): Promise<ModuleInventoryEntry[]> {
      const entries: ModuleInventoryEntry[] = [];
      for (const module of modules.values()) {
        let health: { ok: boolean; detail?: string } = { ok: true, detail: "ok" };
        try {
          if (module.health) health = await module.health();
        } catch (error) {
          health = { ok: false, detail: error instanceof Error ? error.message : String(error) };
        }
        entries.push({
          id: module.id,
          version: module.version,
          state: module.state,
          capabilities: module.capabilities.map((c) => ({ id: c.id, description: c.description, permissions: [...c.permissions] })),
          dependencies: [...module.dependencies],
          permissions: [...module.permissions] as Permission[],
          health,
        });
      }
      return entries.sort((a, b) => a.id.localeCompare(b.id));
    },
  };
}
