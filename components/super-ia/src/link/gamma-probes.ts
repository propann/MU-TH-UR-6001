/**
 * Sondes réelles de l'adaptateur Gamma (Windows) — SEUL endroit où un
 * processus externe est lancé : `nvidia-smi` via execFile (jamais de shell,
 * binaire allowlisté, arguments fixes). Ollama n'est appelé qu'en loopback.
 */
import { execFile } from "node:child_process";
import { statfs } from "node:fs/promises";
import { arch, cpus, totalmem, homedir } from "node:os";
import { join } from "node:path";

import { assertLoopbackUrl, type GpuSample, type OllamaClient, type OllamaModelInfo, type OllamaState, type SystemSample } from "./gamma.js";

const NVIDIA_SMI = "nvidia-smi"; // allowlist : ce binaire uniquement, args fixes
const SMI_ARGS = ["--query-gpu=name,memory.total,memory.used,utilization.gpu", "--format=csv,noheader,nounits"];

/** Inventaire GPU via nvidia-smi (Windows : binaire sur le PATH). Aucune entrée utilisateur. */
export function probeGpusViaNvidiaSmi(timeoutMs = 10_000): Promise<GpuSample[]> {
  return new Promise((resolve) => {
    execFile(NVIDIA_SMI, SMI_ARGS, { timeout: timeoutMs, windowsHide: true, maxBuffer: 1024 * 1024 }, (error, stdout) => {
      if (error || !stdout) return resolve([]); // pas de GPU NVIDIA -> liste vide, jamais d'erreur fictive
      const gpus: GpuSample[] = [];
      for (const line of stdout.split(/\r?\n/)) {
        const [name, total, used, util] = line.split(",").map((s) => s.trim());
        const vramMiB = Number(total);
        if (!name || !Number.isFinite(vramMiB) || vramMiB <= 0) continue;
        gpus.push({ name, vramMiB, usedMiB: Number(used) || undefined, utilization: Number.isFinite(Number(util)) ? Number(util) : undefined });
      }
      resolve(gpus);
    });
  });
}

/** Charge CPU 0..1 par échantillonnage des compteurs sur ~250 ms. */
export function sampleCpuLoad(sampleMs = 250): Promise<number> {
  const snap = () => cpus().flatMap((c) => Object.values(c.times));
  const a = snap();
  return new Promise((resolve) => {
    setTimeout(() => {
      const b = snap();
      let idle = 0, total = 0;
      for (let i = 0; i < a.length; i++) {
        const d = b[i] - a[i];
        total += d;
        if (i % 5 === 3) idle += d; // champs cpu.times : user, nice, system, idle, irq
      }
      resolve(total > 0 ? Math.max(0, Math.min(1, 1 - idle / total)) : 0);
    }, sampleMs);
  });
}

/** Sonde système portable (Windows/Linux) : arch, cœurs, RAM, stockage, charge CPU. */
export async function probeSystem(): Promise<SystemSample> {
  let storageMiB = 0;
  try {
    const st = await statfs(homedir());
    storageMiB = Math.round((st.bavail * st.bsize) / 2 ** 20);
  } catch { storageMiB = 0; }
  const cpuLoad = await sampleCpuLoad();
  return {
    arch: arch(),
    cpuCores: cpus().length,
    ramMiB: Math.round(totalmem() / 2 ** 20),
    storageMiB,
    cpuLoad: Math.round(cpuLoad * 1000) / 1000,
  };
}

/**
 * Client Ollama strictement loopback. Le port 11434 n'est jamais exposé
 * publiquement (LOT 4) : assertLoopbackUrl lève sinon.
 */
export function createOllamaProbe(baseUrlRaw = "http://127.0.0.1:11434"): OllamaClient & { baseUrl: string } {
  const base = assertLoopbackUrl(baseUrlRaw);
  const baseUrl = base.toString().replace(/\/$/, "");

  async function get(path: string, signal?: AbortSignal): Promise<unknown> {
    const res = await fetch(`${baseUrl}${path}`, { signal: signal ?? AbortSignal.timeout(5_000) });
    if (!res.ok) throw new Error(`Ollama ${path} -> HTTP ${res.status}`);
    return res.json();
  }

  async function post(path: string, body: Record<string, unknown>, signal?: AbortSignal): Promise<Record<string, unknown>> {
    const res = await fetch(`${baseUrl}${path}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: signal ?? AbortSignal.timeout(120_000),
    });
    if (!res.ok) throw new Error(`Ollama ${path} -> HTTP ${res.status}`);
    return (await res.json()) as Record<string, unknown>;
  }

  return {
    baseUrl,
    async state(signal): Promise<OllamaState> {
      try {
        const tags = (await get("/api/tags", signal)) as { models?: Array<{ name: string; digest: string }> };
        const ps = (await get("/api/ps", signal)) as { models?: Array<{ name: string }> };
        const models: OllamaModelInfo[] = (tags.models ?? []).map((m) => ({ name: m.name, digest: m.digest }));
        return { reachable: true, models, loaded: (ps.models ?? []).map((m) => m.name) };
      } catch {
        return { reachable: false, models: [], loaded: [] };
      }
    },
    generate: (body, signal) => post("/api/generate", body, signal),
    embed: (body, signal) => post("/api/embed", body, signal),
  };
}

/** Sonde Ollama agrégée (état + modèles) pour l'agent. */
export function sampleOllamaState(client: OllamaClient) {
  return () => client.state();
}

export function gammaHome(env: NodeJS.ProcessEnv = process.env): string {
  return env.MOTHER_GAMMA_HOME ?? join(homedir(), ".mother", "gamma");
}
