import test from 'node:test';

import assert from 'node:assert/strict';

import { mkdtemp, readFile, rm } from 'node:fs/promises';

import { tmpdir } from 'node:os';

import { join } from 'node:path';

import { execFile } from 'node:child_process';

import http from 'node:http';

import { fileURLToPath } from 'node:url';

import {
  GAMMA_IMPLEMENTED,
  GAMMA_MACHINE_ID,
  GAMMA_PERMISSIONS,
  assertLoopbackUrl,
  buildHeartbeat,
  buildMachineDescriptor,
  computeLoad,
  createGammaAgent,
  createGammaWorker,
} from '../dist/link/gamma.js';

import { createOllamaProbe, probeGpusViaNvidiaSmi } from '../dist/link/gamma-probes.js';

import { IdentityStore } from '../dist/link/connect/identity.js';

import { createPersistentJobQueue } from '../dist/link/jobs.js';

// Adaptateur Gamma (V06) : descripteur, allowlist loopback, worker typé réel
// contre un stub Ollama loopback, annulation/arrêt, sondes réelles de la machine.

const systemSample = { arch: 'x86_64', cpuCores: 16, ramMiB: 32768, storageMiB: 900000, cpuLoad: 0.3 };

const gpusSample = [{ name: 'NVIDIA GeForce RTX 4060 Ti', vramMiB: 16380, usedMiB: 1700, utilization: 5 }];

const ollamaSample = {
  reachable: true,
  models: [{ name: 'qwen3:8b', digest: 'sha256:aaa' }, { name: 'qwen2.5-coder:7b', digest: 'sha256:bbb' }],
  loaded: ['qwen3:8b'],
};

/** Stub Ollama strictement loopback. */
async function startStubOllama({ delayMs = 0 } = {}) {
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (c) => { body += c; });
    req.on('end', () => {
      const send = () => {
        if (req.url === '/api/tags') {
          res.setHeader('content-type', 'application/json');
          res.end(JSON.stringify({ models: ollamaSample.models.map((m) => ({ name: m.name, digest: m.digest })) }));
        } else if (req.url === '/api/ps') {
          res.setHeader('content-type', 'application/json');
          res.end(JSON.stringify({ models: ollamaSample.loaded.map((n) => ({ name: n })) }));
        } else if (req.url === '/api/generate') {
          const parsed = JSON.parse(body || '{}');
          res.setHeader('content-type', 'application/json');
          res.end(JSON.stringify({
            model: parsed.model, done: true, response: 'réponse simulée',
            load_duration: 24_000_000, prompt_eval_count: 10, eval_count: 100, eval_duration: 2_000_000_000, total_duration: 2_100_000_000,
          }));
        } else if (req.url === '/api/embed') {
          res.setHeader('content-type', 'application/json');
          res.end(JSON.stringify({ model: JSON.parse(body || '{}').model, embeddings: [[0.1, 0.2, 0.3]] }));
        } else {
          res.statusCode = 404; res.end('{}');
        }
      };
      if (delayMs > 0) setTimeout(send, delayMs); else send();
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { server, baseUrl: `http://127.0.0.1:${server.address().port}` };
}

test('loopback obligatoire : 0.0.0.0 et hôte public refusés, 127.0.0.1/localhost acceptés', () => {
  assert.equal(assertLoopbackUrl('http://127.0.0.1:11434').hostname, '127.0.0.1');
  assert.equal(assertLoopbackUrl('http://localhost:11434').hostname, 'localhost');
  assert.throws(() => assertLoopbackUrl('http://0.0.0.0:11434'), /loopback/);
  assert.throws(() => assertLoopbackUrl('http://192.168.2.10:11434'), /loopback/);
  assert.throws(() => assertLoopbackUrl('http://gamma.example.com:11434'), /loopback/);
  assert.throws(() => assertLoopbackUrl('pas-une-url'), /invalide/);
});

test('descripteur machine : capacités operational uniquement pour inference/embedding avec Ollama joignable', () => {
  const d = buildMachineDescriptor({ id: GAMMA_MACHINE_ID, system: systemSample, gpus: gpusSample, ollama: ollamaSample, load: computeLoad(0.3, 5) });
  assert.equal(d.id, GAMMA_MACHINE_ID);
  assert.deepEqual(d.gpus, [{ name: 'NVIDIA GeForce RTX 4060 Ti', vramMiB: 16380 }]);
  assert.deepEqual(d.models, ['qwen3:8b', 'qwen2.5-coder:7b']);
  assert.equal(d.capabilities.inference, 'operational');
  assert.equal(d.capabilities.embedding, 'operational');
  for (const cap of ['thumbnail', 'raw-develop', 'image-analysis', 'audio-render', 'backtest']) {
    assert.equal(d.capabilities[cap], 'planned', `${cap} doit rester planned`);
  }
  assert.deepEqual(d.permissions, ['job:inference', 'job:embedding']);
  assert.equal(d.state, 'online');
  // Ollama coupé -> tout repasse en planned, jamais de capacité fictive.
  const off = buildMachineDescriptor({ id: GAMMA_MACHINE_ID, system: systemSample, gpus: gpusSample, ollama: { reachable: false, models: [], loaded: [] }, load: 0 });
  assert.equal(off.capabilities.inference, 'planned');
  assert.equal(computeLoad(0.3, 96), 0.96);
  assert.equal(computeLoad(2, 500), 1);
  assert.equal(computeLoad(-1, -5), 0);
});

test('worker Gamma réel : exécute inference/embedding via stub loopback, refuse modèle inconnu et type non allowlisté', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'gamma-'));
  const { server, baseUrl } = await startStubOllama();
  try {
    const queue = createPersistentJobQueue(dir);
    const ollama = createOllamaProbe(baseUrl);
    const worker = createGammaWorker(queue, ollama, { installedModels: () => ollamaSample.models.map((m) => m.name) });

    // Type non implémenté par Gamma : jamais réclamé même si implemented=true.
    await queue.enqueue({ type: 'backtest', implemented: true, inputs: {}, requestedBy: 'test' });
    assert.equal(await worker.runOnce(), undefined);

    // Inférence réelle (stub) : résultat remonté avec débit.
    await queue.enqueue({ type: 'inference', implemented: true, inputs: { model: 'qwen3:8b', prompt: 'test', numPredict: 100 }, requestedBy: 'test' });
    const done = await worker.runOnce();
    assert.equal(done.state, 'done');
    assert.equal(done.result.model, 'qwen3:8b');
    assert.equal(done.result.tokensPerSec, 50);
    assert.equal(done.result.evalCount, 100);
    assert.equal(done.result.response, 'réponse simulée');

    // Modèle absent localement -> échec explicite, pas d'inférence fictive.
    await queue.enqueue({ type: 'inference', implemented: true, inputs: { model: 'modele-fantome:99b', prompt: 'x' }, requestedBy: 'test' });
    const ko = await worker.runOnce();
    assert.equal(ko.state, 'failed');
    assert.match(ko.error, /non disponible/);

    // Embedding.
    await queue.enqueue({ type: 'embedding', implemented: true, inputs: { model: 'qwen2.5-coder:7b', input: 'hello' }, requestedBy: 'test' });
    const emb = await worker.runOnce();
    assert.equal(emb.state, 'done');
    assert.equal(emb.result.count, 1);
    assert.equal(emb.result.dimensions, 3);
  } finally {
    server.close();
    await rm(dir, { recursive: true, force: true });
  }
});

test("annulation/arrêt propre : la tâche en cours est annulée, arrêt propre", async () => {
  const dir = await mkdtemp(join(tmpdir(), 'gamma-cancel-'));
  const { server, baseUrl } = await startStubOllama({ delayMs: 5_000 });
  try {
    const queue = createPersistentJobQueue(dir);
    const ollama = createOllamaProbe(baseUrl);
    const worker = createGammaWorker(queue, ollama, { installedModels: () => ['qwen3:8b'] });
    await queue.enqueue({ type: 'inference', implemented: true, inputs: { model: 'qwen3:8b', prompt: 'long' }, requestedBy: 'test', timeoutMs: 60_000 });
    const pending = worker.runOnce();
    await new Promise((r) => setTimeout(r, 100)); // la tâche est en cours
    await worker.cancelCurrent(); // annulation opérateur
    await worker.stop(); // arrêt propre
    const job = await pending;
    assert.equal(job.state, 'cancelled');
  } finally {
    server.close();
    await rm(dir, { recursive: true, force: true });
  }
});

test('heartbeat V06B : identité signée, empreinte, aucune clé privée transmise', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'gamma-id-'));
  try {
    const identity = await IdentityStore.open(join(dir, 'identity'), GAMMA_MACHINE_ID);
    const d = buildMachineDescriptor({ id: identity.id, system: systemSample, gpus: gpusSample, ollama: ollamaSample, load: 0.1 });
    const hb = buildHeartbeat(identity, d);
    assert.equal(hb.machineId, GAMMA_MACHINE_ID);
    assert.ok(hb.cert.includes('BEGIN MOTHER IDENTITY'));
    assert.ok(hb.capabilities.fingerprint === identity.fingerprint);
    assert.ok(!JSON.stringify(hb).includes('PRIVATE KEY'), 'clé privée jamais dans le heartbeat');
    assert.deepEqual(GAMMA_IMPLEMENTED, ['inference', 'embedding']);
    assert.deepEqual(GAMMA_PERMISSIONS, ['job:inference', 'job:embedding']);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('agent complet avec sondes injectées : descripteur + heartbeat cohérents', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'gamma-agent-'));
  const { server, baseUrl } = await startStubOllama();
  try {
    const identity = IdentityStore.generate(GAMMA_MACHINE_ID);
    const queue = createPersistentJobQueue(dir);
    const ollama = createOllamaProbe(baseUrl);
    const agent = createGammaAgent({
      identity, queue, ollama,
      sampleSystem: async () => systemSample,
      sampleGpus: async () => gpusSample,
      sampleOllama: () => ollama.state(),
      lastModels: [],
    });
    const d = await agent.descriptor();
    assert.equal(d.id, GAMMA_MACHINE_ID);
    assert.equal(d.capabilities.inference, 'operational');
    const hb = await agent.heartbeat();
    assert.equal(hb.machineId, GAMMA_MACHINE_ID);
    await agent.stop();
  } finally {
    server.close();
    await rm(dir, { recursive: true, force: true });
  }
});

test('sécurité source : aucun shell arbitraire, aucune exposition réseau, allowlist nvidia-smi', async () => {
  const core = await readFile(new URL('../dist/link/gamma.js', import.meta.url), 'utf8');
  const probes = await readFile(new URL('../dist/link/gamma-probes.js', import.meta.url), 'utf8');
  const cli = await readFile(new URL('../dist/link/gamma-cli.js', import.meta.url), 'utf8');
  for (const [name, src] of [['gamma.js', core], ['gamma-probes.js', probes], ['gamma-cli.js', cli]]) {
    assert.doesNotMatch(src, /execSync|\bexec\(|spawnSync|\bspawn\(|shell\s*:\s*true/i, `${name} ne doit pas ouvrir de shell`);
  }
  // La seule exécution de processus est execFile sur le binaire allowlisté.
  assert.match(probes, /execFile\(/);
  assert.match(probes, /"nvidia-smi"/);
  assert.doesNotMatch(probes, /0\.0\.0\.0(?!.*loopback)/);
});

// --- Qualification réelle de CETTE machine (Windows GPU) : sondes live ---

const liveGpus = await probeGpusViaNvidiaSmi();
const liveOllama = createOllamaProbe('http://127.0.0.1:11434');
const liveOllamaState = await liveOllama.state();

test('sonde réelle GPU : nvidia-smi inventorié sur cette machine', { skip: liveGpus.length === 0 && 'pas de GPU NVIDIA détecté' }, () => {
  assert.ok(liveGpus[0].name.includes('RTX'), `GPU attendu RTX, reçu ${liveGpus[0].name}`);
  assert.ok(liveGpus[0].vramMiB >= 8000, `VRAM attendue >= 8 Go, reçu ${liveGpus[0].vramMiB} MiB`);
});

test('sonde réelle Ollama loopback : état + modèles réellement installés', { skip: !liveOllamaState.reachable && 'Ollama non joignable en loopback' }, () => {
  assert.ok(liveOllamaState.models.length > 0, 'au moins un modèle installé');
  assert.ok(liveOllama.baseUrl.startsWith('http://127.0.0.1'), 'loopback uniquement');
});

test('CLI réelle sous Windows : `status` produit un descripteur JSON valide', async () => {
  const home = await mkdtemp(join(tmpdir(), 'gamma-cli-'));
  try {
    const node = process.execPath;
    const cliPath = fileURLToPath(new URL('../dist/link/gamma-cli.js', import.meta.url));
    const out = await new Promise((resolve, reject) => {
      execFile(node, [cliPath, 'status'], { env: { ...process.env, MOTHER_GAMMA_HOME: home }, timeout: 60_000, windowsHide: true }, (e, stdout) => (e ? reject(e) : resolve(stdout)));
    });
    const parsed = JSON.parse(out);
    assert.equal(parsed.descriptor.id, GAMMA_MACHINE_ID);
    assert.ok(parsed.descriptor.cpuCores >= 1);
    assert.ok(Array.isArray(parsed.descriptor.models));
    assert.ok(!out.includes('PRIVATE KEY'));
  } finally {
    await rm(home, { recursive: true, force: true });
  }
});
