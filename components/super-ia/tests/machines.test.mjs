import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ensureMachineStore, inspectMachines, inspectMachine, removeMachine, saveMachine, validateMachine } from "../dist/machines/store.js";

function machine(overrides = {}) {
  const now = new Date().toISOString();
  return { id: "pi5", label: "Pi 5", platform: "linux", transport: "ssh", host: "192.0.2.10", port: 22, user: "azoth", enabled: true, authMode: "key", identityFile: "~/.ssh/super-agent-pi", shell: "bash", sessionName: "super-agent-pi", notes: "test", createdAt: now, updatedAt: now, ...overrides };
}

test("machine registry supports Linux SSH, Windows SSH and manual WinRM without secrets", async () => {
  const root = await mkdtemp(join(tmpdir(), "superia-machines-"));
  const previous = process.env.SUPERIA_HOME;
  process.env.SUPERIA_HOME = root;
  try {
    await saveMachine(machine());
    await saveMachine(machine({ id: "windows", label: "Windows", platform: "windows", host: "192.0.2.20", shell: "powershell", sessionName: "superia-windows" }));
    await saveMachine(machine({ id: "winrm", label: "WinRM", platform: "windows", transport: "winrm", port: 5985, shell: "powershell", sessionName: "superia-winrm" }));
    const store = await ensureMachineStore();
    // LOT 2 : aucune machine historique (win11) n'est recréée automatiquement.
    assert.deepEqual(store.store.machines.map(item => item.id).sort(), ["pi5", "windows", "winrm"].sort());
    assert.equal(store.store.machines.find(item => item.id === "pi5").host, "192.0.2.10");
    assert.equal((await stat(store.path)).mode & 0o777, 0o600);
    assert.doesNotMatch(await readFile(store.path, "utf8"), /password|secret|token/i);
    assert.equal((await inspectMachine(machine(), async () => "/usr/bin/ssh")).state, "configured"); // LOT 3 : SSH présent = configurée, pas opérationnelle
    assert.equal((await inspectMachine(machine({ id: "windows", platform: "windows", shell: "powershell" }), async () => "/usr/bin/ssh")).state, "configured");
    assert.equal((await inspectMachine(machine({ id: "winrm", platform: "windows", transport: "winrm", port: 5985, shell: "powershell" }), async () => undefined)).state, "manual");
  } finally {
    process.env.SUPERIA_HOME = previous;
    await rm(root, { recursive: true, force: true });
  }
});

test("machine validation rejects a Windows SSH target without a shell", () => {
  assert.throws(() => validateMachine(machine({ platform: "windows", shell: undefined })), /déclarer son shell/);
  assert.throws(() => validateMachine(machine({ transport: "winrm", platform: "linux" })), /réservé à Windows/);
});

test("LOT 2: installation neuve = registre vide, jamais de machines historiques recréées", async () => {
  const root = await mkdtemp(join(tmpdir(), "superia-machines-empty-"));
  const previous = process.env.SUPERIA_HOME;
  process.env.SUPERIA_HOME = root;
  try {
    const fresh = await ensureMachineStore();
    assert.equal(fresh.created, true);
    assert.deepEqual(fresh.store.machines, []);
    // Un registre vide reste vide, même après relecture.
    const again = await ensureMachineStore();
    assert.deepEqual(again.store.machines, []);
    assert.deepEqual((await inspectMachines()).length, 0);
    // Une machine supprimée n'est jamais recréée automatiquement.
    await saveMachine(machine());
    assert.equal(await removeMachine("pi5"), true);
    const afterRemove = await ensureMachineStore();
    assert.deepEqual(afterRemove.store.machines, []);
    assert.deepEqual((await inspectMachines()).length, 0);
  } finally {
    process.env.SUPERIA_HOME = previous;
    await rm(root, { recursive: true, force: true });
  }
});

test("LOT 2: écritures atomiques et concurrentes — JSON jamais tronqué, aucun fichier tmp résiduel", async () => {
  const root = await mkdtemp(join(tmpdir(), "superia-machines-atomic-"));
  const previous = process.env.SUPERIA_HOME;
  process.env.SUPERIA_HOME = root;
  try {
    await ensureMachineStore();
    await Promise.all(Array.from({ length: 20 }, (_, i) => saveMachine(machine({ id: `m${i}`, host: "192.0.2.10" }))));
    const store = await ensureMachineStore();
    assert.equal(store.store.machines.length, 20);
    JSON.parse(await readFile(store.path, "utf8")); // JSON valide après écritures concurrentes
    const files = await readdir(root);
    assert.equal(files.filter((f) => f.includes(".tmp-")).length, 0);
    assert.equal((await stat(store.path)).mode & 0o777, 0o600);
  } finally {
    process.env.SUPERIA_HOME = previous;
    await rm(root, { recursive: true, force: true });
  }
});

test("LOT 2: migration non destructive — un registre invalide est signalé, jamais écrasé", async () => {
  const root = await mkdtemp(join(tmpdir(), "superia-machines-invalid-"));
  const previous = process.env.SUPERIA_HOME;
  process.env.SUPERIA_HOME = root;
  try {
    const fresh = await ensureMachineStore();
    await writeFile(fresh.path, JSON.stringify({ schemaVersion: 99, machines: "nope" }), "utf8");
    const before = await readFile(fresh.path, "utf8");
    await assert.rejects(() => ensureMachineStore(), /invalide|incompatible/);
    assert.equal(await readFile(fresh.path, "utf8"), before); // contenu inchangé
  } finally {
    process.env.SUPERIA_HOME = previous;
    await rm(root, { recursive: true, force: true });
  }
});
