/**
 * Worker de test (V06, Phase D) : exécute UNIQUEMENT des gestionnaires
 * simulés enregistrés. Aucun shell, aucune commande distante, aucune donnée
 * personnelle réelle (entrées = descripteurs/hash fictifs).
 */
import type { CapabilityRegistry, MachineDescriptor } from "./capabilities.js";
import type { JobQueue, JobRecord } from "./jobs.js";

export type JobHandler = (job: JobRecord) => Promise<unknown>;

export interface SimulatedWorker {
  registerHandler(type: string, handler: JobHandler): void;
  /** Exécute la prochaine tâche éligible sur une machine autorisée. */
  runOnce(registry: CapabilityRegistry, permission: string): Promise<JobRecord | undefined>;
}

export function createSimulatedWorker(queue: JobQueue): SimulatedWorker {
  const handlers = new Map<string, JobHandler>();
  return {
    registerHandler(type, handler) {
      if (handlers.has(type)) throw new Error(`Gestionnaire déjà enregistré : ${type}`);
      handlers.set(type, handler);
    },
    async runOnce(registry, permission) {
      const job = await queue.claim((j) => handlers.has(j.type));
      if (!job) return undefined;
      // Sélection d'une machine selon capacités + permissions ; refus sinon.
      const machines = registry.select({
        capability: job.type,
        permission,
        minVramMiB: job.resources.minVramMiB,
        minRamMiB: job.resources.minRamMiB,
      });
      const machine: MachineDescriptor | undefined = machines[0];
      if (!machine) {
        await queue.update(job.id, { state: "failed", error: "Aucune machine autorisée/disponible pour cette capacité.", finishedAt: new Date().toISOString(), log: ["refus : machine non autorisée"] });
        return (await queue.get(job.id))!;
      }
      const handler = handlers.get(job.type)!;
      const deadline = Date.now() + job.timeoutMs;
      try {
        await queue.update(job.id, { log: [`démarrage sur ${machine.id}`] });
        const result = await Promise.race([
          handler(job),
          new Promise((_, reject) => setTimeout(() => reject(new Error("Délai de tâche dépassé.")), Math.max(1, deadline - Date.now())).unref?.() ?? undefined),
        ]);
        const done = await queue.update(job.id, { state: "done", progress: 1, result, finishedAt: new Date().toISOString(), log: [`terminé sur ${machine.id}`] });
        return done;
      } catch (error) {
        const failed = await queue.update(job.id, {
          state: "failed",
          error: error instanceof Error ? error.message : String(error),
          finishedAt: new Date().toISOString(),
          log: [`échec sur ${machine.id}`],
        });
        return failed;
      }
    },
  };
}
