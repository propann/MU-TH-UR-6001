/**
 * Contrat commun des tâches distribuées (V06, Phase C) + file locale
 * persistante et bornée (Phase D).
 *
 * Règles : aucun shell arbitraire, aucun secret dans la tâche, types non
 * implémentés = "planned", idempotence par clé, journal d'exécution borné,
 * récupération après interruption (running -> queued au chargement).
 */
import { createHash, randomUUID } from "node:crypto";
import { chmod, mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { JobCapability } from "./capabilities.js";

export type JobType = JobCapability;

export type JobState = "queued" | "running" | "done" | "failed" | "cancelled";

export interface JobRecord {
  id: string;
  type: JobType;
  /** Type non implémenté : reste accepté en file mais jamais exécuté (planned). */
  implemented: boolean;
  inputs: Record<string, unknown>; // chemins/hash d'assets déclarés, jamais de secrets
  outputs: Record<string, unknown>;
  priority: number; // 0..100
  resources: { minVramMiB?: number; minRamMiB?: number };
  timeoutMs: number;
  idempotenceKey: string;
  state: JobState;
  progress: number; // 0..1
  provenance: { requestedBy: string; at: string };
  log: string[]; // borné
  createdAt: string;
  updatedAt: string;
  startedAt?: string;
  finishedAt?: string;
  result?: unknown;
  error?: string;
}

export interface EnqueueInput {
  type: JobType;
  implemented: boolean;
  inputs: Record<string, unknown>;
  priority?: number;
  resources?: { minVramMiB?: number; minRamMiB?: number };
  timeoutMs?: number;
  idempotenceKey?: string;
  requestedBy: string;
}

const MAX_JOBS = 1000;
const MAX_LOG = 200;
const STATE_RE = /^(queued|running|done|failed|cancelled)$/;

export interface JobQueue {
  enqueue(input: EnqueueInput): Promise<JobRecord>;
  claim(predicate?: (job: JobRecord) => boolean): Promise<JobRecord | undefined>;
  update(id: string, patch: Partial<JobRecord>): Promise<JobRecord>;
  get(id: string): Promise<JobRecord | undefined>;
  list(): Promise<JobRecord[]>;
  cancel(id: string): Promise<JobRecord | undefined>;
}

/** File persistante JSON (écriture atomique 0600), bornée, avec reprise. */
export function createPersistentJobQueue(dir: string): JobQueue {
  const file = join(dir, "job-queue.json");
  let jobs = new Map<string, JobRecord>();
  let loaded = false;

  async function load(): Promise<void> {
    if (loaded) return;
    loaded = true;
    try {
      const raw = JSON.parse(await readFile(file, "utf8"));
      if (!Array.isArray(raw)) throw new Error("File corrompue");
      for (const j of raw) {
        if (!j || typeof j.id !== "string" || !STATE_RE.test(j.state)) continue;
        // Reprise après interruption : running -> queued.
        if (j.state === "running") { j.state = "queued"; j.startedAt = undefined; j.log = [...(j.log ?? []), "reprise après interruption"].slice(-MAX_LOG); }
        jobs.set(j.id, j);
      }
      if (jobs.size > MAX_JOBS) throw new Error("File trop grande");
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
  }

  let persistChain: Promise<void> = Promise.resolve();
  async function persist(): Promise<void> {
    // Sérialisation : deux persist concurrents feraient échouer le rename du .tmp.
    persistChain = persistChain.then(async () => {
      await mkdir(dir, { recursive: true });
      const tmp = join(dir, ".job-queue.tmp");
      await writeFile(tmp, JSON.stringify([...jobs.values()], null, 2), { encoding: "utf8", mode: 0o600 });
      await chmod(tmp, 0o600);
      await rename(tmp, file);
    });
    return persistChain;
  }

  return {
    async enqueue(input) {
      await load();
      if (jobs.size >= MAX_JOBS) throw new Error("File pleine (borne atteinte).");
      const idempotenceKey = input.idempotenceKey ?? createHash("sha256").update(JSON.stringify([input.type, input.inputs])).digest("hex");
      const existing = [...jobs.values()].find((j) => j.idempotenceKey === idempotenceKey && (j.state === "queued" || j.state === "running"));
      if (existing) return existing; // idempotence
      const now = new Date().toISOString();
      const job: JobRecord = {
        id: randomUUID(),
        type: input.type,
        implemented: input.implemented,
        inputs: input.inputs,
        outputs: {},
        priority: Math.max(0, Math.min(100, input.priority ?? 50)),
        resources: input.resources ?? {},
        timeoutMs: Math.max(1000, Math.min(3_600_000, input.timeoutMs ?? 60_000)),
        idempotenceKey,
        state: "queued",
        progress: 0,
        provenance: { requestedBy: input.requestedBy, at: now },
        log: [],
        createdAt: now,
        updatedAt: now,
      };
      jobs.set(job.id, job);
      await persist();
      return job;
    },
    async claim(predicate) {
      await load();
      const candidates = [...jobs.values()]
        .filter((j) => j.state === "queued" && j.implemented && (!predicate || predicate(j)))
        .sort((a, b) => b.priority - a.priority || a.createdAt.localeCompare(b.createdAt));
      const job = candidates[0];
      if (!job) return undefined;
      job.state = "running";
      job.startedAt = new Date().toISOString();
      job.updatedAt = job.startedAt;
      job.log = [...job.log, `claim ${job.startedAt}`].slice(-MAX_LOG);
      await persist();
      return job;
    },
    async update(id, patch) {
      await load();
      const job = jobs.get(id);
      if (!job) throw new Error(`Tâche inconnue : ${id}`);
      Object.assign(job, patch, { updatedAt: new Date().toISOString() });
      if (patch.log) job.log = [...job.log, ...patch.log].slice(-MAX_LOG);
      await persist();
      return job;
    },
    async get(id) { await load(); return jobs.get(id); },
    async list() { await load(); return [...jobs.values()]; },
    async cancel(id) {
      await load();
      const job = jobs.get(id);
      if (!job || (job.state !== "queued" && job.state !== "running")) return undefined;
      job.state = "cancelled";
      job.finishedAt = new Date().toISOString();
      job.updatedAt = job.finishedAt;
      await persist();
      return job;
    },
  };
}
