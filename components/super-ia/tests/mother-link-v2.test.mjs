import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createCapabilityRegistry } from '../dist/link/capabilities.js';
import { createPersistentJobQueue } from '../dist/link/jobs.js';
import { createSimulatedWorker } from '../dist/link/worker.js';

// V06 : registre de capacités, file persistante bornée, worker simulé, sélection machine.
// Machines et transports simulés uniquement ; aucune donnée personnelle réelle.

const machine = (over = {}) => ({
  id: 'node-001', arch: 'x86_64', cpuCores: 8, ramMiB: 32768, gpus: [{ name: 'RTX', vramMiB: 8192 }],
  storageMiB: 500000, models: ['qwen3:8b'], capabilities: { thumbnail: 'operational', inference: 'operational' },
  state: 'online', load: 0.2, permissions: ['job:thumbnail', 'job:inference'], ...over,
});

test('registre de capacités : sélection selon capacité + permission + charge, refus des non autorisées', () => {
  const reg = createCapabilityRegistry();
  reg.register(machine());
  reg.register(machine({ id: 'node-002', capabilities: { thumbnail: 'planned' }, permissions: ['job:thumbnail'], load: 0.1 })); // planned = non opérationnel
  reg.register(machine({ id: 'node-003', capabilities: { thumbnail: 'operational' }, permissions: [], load: 0.05 })); // sans permission
  reg.register(machine({ id: 'node-004', capabilities: { thumbnail: 'operational' }, permissions: ['job:thumbnail'], state: 'offline' }));
  const sel = reg.select({ capability: 'thumbnail', permission: 'job:thumbnail' });
  assert.deepEqual(sel.map((m) => m.id), ['node-001']);
  assert.equal(reg.select({ capability: 'raw-develop', permission: 'job:raw-develop' }).length, 0); // type planned partout
  assert.throws(() => reg.register(machine({ id: 'BAD' })), /invalide/);
  assert.throws(() => reg.register(machine()), /déjà enregistrée/);
});

test('file persistante bornée : enqueue idempotent, persistance, reprise après interruption, annulation', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'jobs-'));
  try {
    const q = createPersistentJobQueue(dir);
    const j1 = await q.enqueue({ type: 'thumbnail', implemented: true, inputs: { asset: 'sha256:abc' }, requestedBy: 'test' });
    const j1b = await q.enqueue({ type: 'thumbnail', implemented: true, inputs: { asset: 'sha256:abc' }, requestedBy: 'test' });
    assert.equal(j1.id, j1b.id); // idempotence
    const claimed = await q.claim();
    assert.equal(claimed.id, j1.id);
    assert.equal(claimed.state, 'running');
    // Simule une interruption : nouvelle instance de file -> running redevient queued.
    const q2 = createPersistentJobQueue(dir);
    const list = await q2.list();
    assert.equal(list[0].state, 'queued');
    assert.match(list[0].log.at(-1), /reprise/);
    // Annulation.
    const cancelled = await q2.cancel(j1.id);
    assert.equal(cancelled.state, 'cancelled');
    assert.equal(await q2.claim(), undefined); // plus rien à réclamer
    // Type non implémenté : jamais réclamé.
    await q2.enqueue({ type: 'backtest', implemented: false, inputs: {}, requestedBy: 'test' });
    assert.equal(await q2.claim(), undefined);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('worker simulé : exécution sur machine autorisée, refus si aucune, pas de shell', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'worker-'));
  try {
    const reg = createCapabilityRegistry();
    reg.register(machine());
    const q = createPersistentJobQueue(dir);
    const w = createSimulatedWorker(q);
    let executed = 0;
    w.registerHandler('thumbnail', async (job) => { executed++; return { output: 'deriv/' + job.inputs.asset + '.webp' }; });
    await q.enqueue({ type: 'thumbnail', implemented: true, inputs: { asset: 'sha256:deadbeef' }, requestedBy: 'test', priority: 10 });
    const done = await w.runOnce(reg, 'job:thumbnail');
    assert.equal(done.state, 'done');
    assert.equal(executed, 1);
    assert.equal(done.result.output, 'deriv/sha256:deadbeef.webp');
    // Refus : aucune machine avec la permission audio-render.
    await q.enqueue({ type: 'audio-render', implemented: true, inputs: {}, requestedBy: 'test' });
    w.registerHandler('audio-render', async () => ({}));
    const refused = await w.runOnce(reg, 'job:audio-render');
    assert.equal(refused.state, 'failed');
    assert.match(refused.error, /Aucune machine autorisée/);
    // Le worker n'expose aucun shell : aucune chaîne de commande dans les sources.
    const { readFile } = await import('node:fs/promises');
    const src = await readFile(new URL('../dist/link/worker.js', import.meta.url), 'utf8');
    assert.doesNotMatch(src, /exec|spawn|child_process/);
  } finally { await rm(dir, { recursive: true, force: true }); }
});
