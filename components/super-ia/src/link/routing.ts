/**
 * NETWORK-EXPANSION-02 — routage local/distante (LOT 6) + indépendance hors ligne (LOT 4/5).
 *
 * Doctrine : chaque Mother fonctionne seule (sans Internet, sans IONOS, sans pairs).
 * Le réseau ajoute des capacités, jamais une dépendance de démarrage.
 * routeJob choisit : 1) machine distante authentifiée+autorisée si disponible,
 * 2) sinon exécution LOCALE si la capacité est opérationnelle localement,
 * 3) sinon indisponibilité ANNONCÉE clairement (jamais d'attente infinie).
 */
import type { CapabilityRegistry, JobCapability } from "./capabilities.js";
import type { JobQueue, JobRecord } from "./jobs.js";

export type RouteDecision =
  | { route: "remote"; machineId: string; job: JobRecord }
  | { route: "local"; reason: string; job: JobRecord }
  | { route: "unavailable"; reason: string };

export interface LocalCapabilities {
  has(cap: JobCapability): boolean;
}

/**
 * Décide du routage d'une tâche. Ne JAMAIS bloquer : si aucune machine distante
 * n'est disponible, on retombe sur le local, sinon on annonce l'indisponibilité.
 */
export async function routeJob(
  queue: JobQueue,
  registry: CapabilityRegistry,
  input: { type: JobCapability; inputs: Record<string, unknown>; requestedBy: string; permission: string; localCaps: LocalCapabilities },
): Promise<RouteDecision> {
  const job = await queue.enqueue({ type: input.type, implemented: true, inputs: input.inputs, requestedBy: input.requestedBy });
  const remote = registry.select({ capability: input.type, permission: input.permission });
  if (remote.length > 0) {
    return { route: "remote", machineId: remote[0].id, job };
  }
  if (input.localCaps.has(input.type)) {
    return { route: "local", reason: "Aucune machine distante disponible — exécution locale (nœud autonome).", job };
  }
  await queue.update(job.id, { state: "failed", error: "Indisponible : aucune machine distante ni capacité locale pour cette tâche.", finishedAt: new Date().toISOString() });
  return { route: "unavailable", reason: `Capacité "${input.type}" indisponible localement et sur le réseau. Aucune attente infinie.` };
}
