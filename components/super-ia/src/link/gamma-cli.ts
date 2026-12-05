/**
 * CLI de l'adaptateur Gamma (Windows) : démarrage/arrêt propres, status, bench.
 *
 *   node dist/link/gamma-cli.js status   — descripteur machine + heartbeat (JSON)
 *   node dist/link/gamma-cli.js run      — boucle de consommation des tâches V06
 *   node dist/link/gamma-cli.js bench    — inférence réelle mesurée (modèle installé)
 *
 * Variables : MOTHER_GAMMA_HOME (défaut %USERPROFILE%\.mother\gamma),
 * MOTHER_OLLAMA_BASE_URL (défaut http://127.0.0.1:11434, loopback obligatoire).
 * Aucune clé ni secret n'est lu depuis Git : l'identité est générée/stockée
 * localement (0600) sous MOTHER_GAMMA_HOME.
 */
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

import { IdentityStore } from "./connect/identity.js";
import { createPersistentJobQueue } from "./jobs.js";
import {
  GAMMA_AGENT_VERSION,
  GAMMA_MACHINE_ID,
  createGammaAgent,
  type GammaAgent,
} from "./gamma.js";
import { createOllamaProbe, gammaHome, probeGpusViaNvidiaSmi, probeSystem, sampleOllamaState } from "./gamma-probes.js";

const LOOP_MS = 2_000;

async function buildAgent(): Promise<{ agent: GammaAgent; home: string }> {
  const home = gammaHome();
  await mkdir(join(home, "queue"), { recursive: true, mode: 0o700 });
  const identity = await IdentityStore.open(join(home, "identity"), GAMMA_MACHINE_ID);
  const queue = createPersistentJobQueue(join(home, "queue"));
  const ollama = createOllamaProbe(process.env.MOTHER_OLLAMA_BASE_URL ?? "http://127.0.0.1:11434");
  const agent = createGammaAgent({
    identity,
    queue,
    ollama,
    sampleSystem: probeSystem,
    sampleGpus: () => probeGpusViaNvidiaSmi(),
    sampleOllama: sampleOllamaState(ollama),
    lastModels: [],
  });
  return { agent, home };
}

async function cmdStatus(): Promise<void> {
  const { agent, home } = await buildAgent();
  const [descriptor, heartbeat, ollama] = await Promise.all([agent.descriptor(), agent.heartbeat(), agent.ollamaState()]);
  console.log(JSON.stringify({ agent: GAMMA_AGENT_VERSION, home, descriptor, ollama, heartbeat: { ...heartbeat, cert: "<cert-present>" } }, null, 2));
}

async function cmdRun(): Promise<void> {
  const { agent } = await buildAgent();
  let running = true;
  const onSignal = () => { running = false; };
  process.on("SIGINT", onSignal);
  process.on("SIGTERM", onSignal);
  console.log(`[gamma] démarrage ${GAMMA_AGENT_VERSION} sur ${GAMMA_MACHINE_ID}, boucle ${LOOP_MS} ms — Ctrl+C pour arrêter`);
  while (running) {
    const job = await agent.worker.runOnce();
    if (job) console.log(`[gamma] tâche ${job.id} ${job.type} -> ${job.state}${job.error ? ` (${job.error})` : ""}`);
    else await new Promise((r) => setTimeout(r, LOOP_MS));
  }
  await agent.worker.cancelCurrent();
  await agent.stop();
  console.log("[gamma] arrêt propre");
}

async function cmdBench(): Promise<void> {
  const model = process.env.MOTHER_BENCH_MODEL ?? "qwen3:8b";
  const { agent } = await buildAgent();
  const state = await agent.ollamaState();
  if (!state.reachable) throw new Error("Ollama injoignable en loopback (127.0.0.1:11434).");
  if (!state.models.some((m) => m.name === model)) throw new Error(`Modèle absent localement : ${model}`);
  const res = await createOllamaProbe(process.env.MOTHER_OLLAMA_BASE_URL ?? "http://127.0.0.1:11434")
    .generate({ model, prompt: "Résume en une phrase ce qu'est un nœud de calcul GPU.", stream: false, options: { num_predict: 80 } });
  const evalCount = Number(res.eval_count ?? 0);
  const evalS = Number(res.eval_duration ?? 0) / 1e9;
  console.log(JSON.stringify({
    model,
    loadDurationMs: Math.round(Number(res.load_duration ?? 0) / 1e6),
    evalCount,
    evalDurationS: Math.round(evalS * 1000) / 1000,
    tokensPerSec: evalS > 0 ? Math.round((evalCount / evalS) * 100) / 100 : null,
  }, null, 2));
}

async function main(): Promise<void> {
  const cmd = process.argv[2] ?? "status";
  if (cmd === "status") return cmdStatus();
  if (cmd === "run") return cmdRun();
  if (cmd === "bench") return cmdBench();
  console.error("usage: gamma-cli.js [status|run|bench]");
  process.exitCode = 2;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(`[gamma] erreur: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  });
}
