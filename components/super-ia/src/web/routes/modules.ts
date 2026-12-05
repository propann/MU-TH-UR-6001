import type { ModuleRegistry } from "../../core/modules/types.js";

/**
 * Route interne d'inventaire (V05 / futur cockpit V07) :
 * GET /api/modules -> { modules: ModuleInventoryEntry[] }
 * Aucun secret, aucun chemin absolu, aucune info système sensible.
 * Sur l'entrée LAN, la route n'est atteinte qu'avec un Bearer valide
 * (liste blanche + lan-auth, conservé pour le appairage loopback).
 */
export async function handleModulesRoute(
  registry: ModuleRegistry,
  sendJson: (response: any, status: number, payload: unknown) => void,
  response: any,
): Promise<boolean> {
  const modules = await registry.inventory();
  sendJson(response, 200, { schemaVersion: 1, generatedAt: new Date().toISOString(), modules });
  return true;
}
