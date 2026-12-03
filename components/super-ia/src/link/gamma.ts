/**
 * Adaptateur Gamma (V06) — nœud de calcul GPU Windows (mother-gamma).
 *
 * Ce module est un AGENT nœud, pas un ordonnanceur : il ne décide jamais quelle
 * machine exécute quoi. Il reutilise les contrats existants (MachineDescriptor /
 * CapabilityRegistry côté serveur, JobQueue persistant, identité V06B) et n'en
 * crée aucun de concurrent.
 *
 * Fonctions : identification machine, inventaire GPU, capacités, charge CPU/GPU,
 * état Ollama, modèles disponibles, réception de tâches typées autorisées
 * (allowlist stricte), remontée des résultats, arrêt et annulation propres.
 *
 * Sécurité (LOT 4) : aucune shell distante/arbitraire (aucun exec de commande
 * fournie par un tiers ; seules des sondes allowlistées dans gamma-probes.ts),
 * Ollama strictement loopback (assertLoopbackUrl), aucune clé ni secret en Git.
 */
import type { JobCapability, MachineDescriptor } from "./capabilities.js";

import type { JobQueue, JobRecord } from "./jobs.js";

import type { IdentityStore } from "./connect/identity.js";

export const GAMMA_MACHINE_ID = "mother-gamma";
export const GAMMA_AGENT_VERSION = "gamma-agent 0.1.0";

/** Tâches typées réellement implémentées par Gamma (allowlist — jamais extensible par réseau). */
export const GAMMA_IMPLEMENTED: readonly JobCapability[] = ["inference", "embedding"];

/** Permissions accordées à Gamma : dérivées de l'allowlist, pas l'inverse. */
export const GAMMA_PERMISSIONS: readonly string[] = GAMMA_IMPLEMENTED.map((t) => `job:${t}`);

export interface GpuSample {
  name: string;
  vramMiB: number;
  usedMiB?: number;
  utilization?: number; // 0..100
}

export interface OllamaModelInfo {
  name: string;
  digest: string;
}

export interface OllamaState {
  reachable: boolean;
  models: OllamaModelInfo[];
  loaded: string[]; // modèles chargés en mémoire (ollama ps)
}

export interface SystemSample {
  arch: string;
  cpuCores: number;
  ramMiB: number;
  storageMiB: number;
  cpuLoad: number; // 0..1
}

/** Client Ollama minimal, injectable (tests) — toujours en loopback côté probes. */
export interface OllamaClient {
  state(signal?: AbortSignal): Promise<OllamaState>;
  generate(body: Record<string, unknown>, signal?: AbortSignal): Promise<Record<string, unknown>>;
  embed(body: Record<string, unknown>, signal?: AbortSignal): Promise<Record<string, unknown>>;
}

/**
 * Garde-fou loopback : l'URL Ollama doit être 127.0.0.1, [::1] ou localhost.
 * Aucun port Ollama exposé publiquement n'est accepté ici (LOT 4).
 */
export function assertLoopbackUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error(`URL Ollama invalide : ${raw}`);
  }
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (!["127.0.0.1", "::1", "localhost"].includes(host)) {
    throw new Error(`Ollama doit rester en loopback, hôte refusé : ${host}`);
  }
  return url;
}

/** Charge 0..1 = max(cpu, gpu) clampée. Jamais de valeur fictive. */
export function computeLoad(cpuLoad: number, gpuUtilPct?: number): number {
  const gpu = typeof gpuUtilPct === "number" ? gpuUtilPct / 100 : 0;
  return Math.max(0, Math.min(1, Math.max(cpuLoad, gpu)));
}

/** Construit le descripteur machine V06 (contrat existant, non dupliqué). */
export function buildMachineDescriptor(args: {
  id: string;
  system: SystemSample;
  gpus: GpuSample[];
  ollama: OllamaState;
  load: number;
}): MachineDescriptor {
  const { id, system, gpus, ollama, load } = args;
  const capabilities: MachineDescriptor["capabilities"] = {};
  for (const cap of ["inference", "embedding", "thumbnail", "raw-develop", "image-analysis", "audio-render", "backtest"] as JobCapability[]) {
    const implemented = (GAMMA_IMPLEMENTED as readonly JobCapability[]).includes(cap);
    capabilities[cap] = implemented && ollama.reachable && ollama.models.length > 0 ? "operational" : "planned";
  }
  return {
    id,
    arch: system.arch,
    cpuCores: system.cpuCores,
    ramMiB: system.ramMiB,
    gpus: gpus.map((g) => ({ name: g.name, vramMiB: g.vramMiB })),
    storageMiB: system.storageMiB,
    models: ollama.models.map((m) => m.name),
    capabilities,
    state: "online",
    load: Math.round(load * 1000) / 1000,
    permissions: [...GAMMA_PERMISSIONS],
  };
}

export interface InferenceJobInputs {
  model: string;
  prompt: string;
  numPredict?: number;
}

export interface GammaWorker {
  /** Tâche suivante éligible (type allowlisté) exécutée localement, résultat remonté. */
  runOnce(): Promise<JobRecord | undefined>;
  /** Annule la tâche en cours si présente. */
  cancelCurrent(): Promise<void>;
  /** Arrêt propre : avorte le handler en cours et rend la main. */
  stop(): Promise<void>;
}

/**
 * Worker Gamma : exécute UNIQUEMENT les gestionnaires typés enregistrés
 * (inference/embedding via Ollama loopback). Aucun shell, aucune commande
 * arbitraire, aucun type inconnu exécuté.
 */
export function createGammaWorker(queue: JobQueue, ollama: OllamaClient, opts: { installedModels: () => string[] }): GammaWorker {
  let current: { job: JobRecord; abort: AbortController } | null = null;

  async function runInference(job: JobRecord, signal: AbortSignal): Promise<unknown> {
    const inputs = job.inputs as unknown as Partial<InferenceJobInputs>;
    const model = String(inputs.model ?? "");
    if (!model || !opts.installedModels().includes(model)) {
      throw new Error(`Modèle non disponible localement : ${model || "(vide)"}`);
    }
    const started = Date.now();
    const res = await ollama.generate(
      { model, prompt: String(inputs.prompt ?? ""), stream: false, options: { num_predict: Math.max(1, Math.min(4096, Number(inputs.numPredict ?? 256))) } },
      signal,
    );
    const evalCount = Number(res.eval_count ?? 0);
    const evalDurationS = Number(res.eval_duration ?? 0) / 1e9;
    return {
      model,
      done: res.done === true,
      response: typeof res.response === "string" ? res.response.slice(0, 20000) : "",
      tokensPerSec: evalDurationS > 0 ? Math.round((evalCount / evalDurationS) * 100) / 100 : null,
      evalCount,
      loadDurationMs: Math.round(Number(res.load_duration ?? 0) / 1e6),
      wallMs: Date.now() - started,
    };
  }

  async function runEmbedding(job: JobRecord, signal: AbortSignal): Promise<unknown> {
    const inputs = job.inputs as unknown as { model?: string; input?: string | string[] };
    const model = String(inputs.model ?? "");
    if (!model || !opts.installedModels().includes(model)) {
      throw new Error(`Modèle non disponible localement : ${model || "(vide)"}`);
    }
    const res = await ollama.embed({ model, input: inputs.input ?? "" }, signal);
    const embeddings = Array.isArray(res.embeddings) ? res.embeddings : [];
    return { model, count: embeddings.length, dimensions: embeddings[0] && Array.isArray(embeddings[0]) ? (embeddings[0] as number[]).length : 0 };
  }

  const handlers: Record<string, (job: JobRecord, signal: AbortSignal) => Promise<unknown>> = {
    inference: runInference,
    embedding: runEmbedding,
  };

  return {
    async runOnce() {
      const job = await queue.claim((j) => (GAMMA_IMPLEMENTED as readonly string[]).includes(j.type) && j.type in handlers);
      if (!job) return undefined;
      const abort = new AbortController();
      current = { job, abort };
      const deadline = Date.now() + job.timeoutMs;
      try {
        await queue.update(job.id, { log: [`exécution locale sur ${GAMMA_MACHINE_ID}`] });
        const handler = handlers[job.type];
        const result = await Promise.race([
          handler(job, abort.signal),
          new Promise((_, reject) => {
            const t = setTimeout(() => reject(new Error("Délai de tâche dépassé.")), Math.max(1, deadline - Date.now()));
            if (typeof (t as { unref?: () => void }).unref === "function") (t as { unref: () => void }).unref();
          }),
        ]);
        return await queue.update(job.id, { state: "done", progress: 1, result, finishedAt: new Date().toISOString(), log: ["terminé"] });
      } catch (error) {
        const annule = abort.signal.aborted;
        return await queue.update(job.id, {
          state: annule ? "cancelled" : "failed",
          error: error instanceof Error ? error.message : String(error),
          finishedAt: new Date().toISOString(),
          log: [annule ? "annulé par l'opérateur" : "échec"],
        });
      } finally {
        current = null;
      }
    },

    async cancelCurrent() {
      if (!current) return;
      current.abort.abort();
      await queue.cancel(current.job.id);
    },

    async stop() {
      if (current) current.abort.abort();
    },
  };
}

export interface HeartbeatPayload {
  machineId: string;
  cert: string;
  agentVersion: string;
  capabilities: Record<string, unknown>;
}

/** Payload de heartbeat V06B (identité signée, jamais de clé privée). */
export function buildHeartbeat(identity: IdentityStore, descriptor: MachineDescriptor): HeartbeatPayload {
  return {
    machineId: identity.id,
    cert: identity.certPem,
    agentVersion: GAMMA_AGENT_VERSION,
    capabilities: {
      descriptor,
      fingerprint: identity.fingerprint,
      permissions: [...GAMMA_PERMISSIONS],
    },
  };
}

export interface GammaAgent {
  descriptor(): Promise<MachineDescriptor>;
  heartbeat(): Promise<HeartbeatPayload>;
  worker: GammaWorker;
  ollamaState(): Promise<OllamaState>;
  stop(): Promise<void>;
}

export interface GammaAgentDeps {
  identity: IdentityStore;
  queue: JobQueue;
  ollama: OllamaClient;
  sampleSystem: () => Promise<SystemSample>;
  sampleGpus: () => Promise<GpuSample[]>;
  sampleOllama: () => Promise<OllamaState>;
  /** Cache interne des modèles installés (renseigné par l'agent). */
  lastModels: string[];
}

/** Agent Gamma complet : identity + sondes + worker (aucun second ordonnanceur). */
export function createGammaAgent(deps: GammaAgentDeps): GammaAgent {
  const worker = createGammaWorker(deps.queue, deps.ollama, { installedModels: () => deps.lastModels });
  // Cache des modèles installés, rafraîchi à chaque heartbeat/descripteur.
  async function refresh(): Promise<{ descriptor: MachineDescriptor; ollama: OllamaState }> {
    const [system, gpus, ollama] = await Promise.all([deps.sampleSystem(), deps.sampleGpus(), deps.sampleOllama()]);
    deps.lastModels = ollama.models.map((m) => m.name);
    const gpuUtil = gpus.length > 0 ? Math.max(...gpus.map((g) => g.utilization ?? 0)) : undefined;
    const descriptor = buildMachineDescriptor({ id: deps.identity.id, system, gpus, ollama, load: computeLoad(system.cpuLoad, gpuUtil) });
    return { descriptor, ollama };
  }

  return {
    worker,
    async descriptor() {
      return (await refresh()).descriptor;
    },
    async heartbeat() {
      const { descriptor } = await refresh();
      return buildHeartbeat(deps.identity, descriptor);
    },
    async ollamaState() {
      return (await refresh()).ollama;
    },
    async stop() {
      await worker.stop();
    },
  };
}
