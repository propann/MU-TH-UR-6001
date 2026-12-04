import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, rm, stat, writeFile, truncate } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import {
  createControlBackup,
  listControlBackups,
  restoreControlBackup,
  verifyControlBackup,
} from "../dist/control/backup-manager.js";
import { deriveBackupKey, decryptBlob, encryptBlob, sha256Hex } from "../dist/control/backup-crypto.js";
import { ensureVaultMasterKey } from "../dist/security/vault.js";
import { openControlPlane } from "../dist/control/control-plane.js";
import { runControlRecoveryDrill } from "../dist/control/recovery-drill.js";
import {
  loadNotificationConfig,
  loadNotificationState,
  saveNotificationConfig,
  saveNotificationState,
} from "../dist/notifications/store.js";
import { loadBenchmarkStore, recordBenchmark } from "../dist/providers/benchmark-store.js";
import { engageEmergencyStop, loadEmergencyStop } from "../dist/safety/store.js";

function scan(root) {
  return {
    root,
    name: "backup-demo",
    isGitRepository: true,
    branch: "main",
    dirty: false,
    manifests: [],
    languages: ["TypeScript"],
    instructions: [],
    scripts: {},
    recommendedChecks: [],
  };
}

async function addBenchmark(home) {
  return recordBenchmark({
    providerId: "codex-cli",
    mode: "plan",
    success: true,
    durationMs: 1_500,
    costEur: 0,
    qualityScore: 88,
  }, home, () => new Date("2026-08-14T21:59:00.000Z"));
}

async function seedHome(home) {
  const control = await openControlPlane(home);
  control.registerProject(scan("/srv/git/backup-demo"));
  control.close();
  await engageEmergencyStop("maintenance", home);
  await saveNotificationConfig({
    schemaVersion: 1,
    enabled: true,
    stdout: false,
    notifyRuns: true,
    notifyBlockedTasks: false,
  }, home);
  await saveNotificationState({ schemaVersion: 1, lastEventId: 42 }, home);
  return addBenchmark(home);
}

test("control backup v2 is chiffrée (AES-256-GCM), privée, listée et vérifiable", async () => {
  const home = await mkdtemp(join(tmpdir(), "superia-backup-"));
  try {
    await seedHome(home);
    const masterKey = await ensureVaultMasterKey(home);
    const backup = await createControlBackup(home, () => new Date("2026-08-14T22:00:00.000Z"));
    const names = backup.manifest.files.map((file) => file.name).sort();
    assert.deepEqual(names, [
      "control.sqlite",
      "emergency-stop.json",
      "events.jsonl",
      "notifications-config.json",
      "notifications-state.json",
      "provider-benchmarks.json",
    ]);
    // Aucun contenu clair sur disque : HEADER.json + MANIFEST.gcm + <name>.gcm uniquement.
    const onDisk = (await readdir(backup.directory)).sort();
    assert.deepEqual(onDisk, [...names.map((n) => `${n}.gcm`), "HEADER.json", "MANIFEST.gcm"].sort());
    for (const name of onDisk) {
      assert.equal((await stat(join(backup.directory, name))).mode & 0o777, 0o600);
    }
    const header = JSON.parse(await readFile(join(backup.directory, "HEADER.json"), "utf8"));
    assert.equal(header.schemaVersion, 2);

    const verification = await verifyControlBackup(backup.directory, masterKey);
    assert.equal(verification.valid, true, verification.errors.join("\n"));
    assert.equal(verification.manifest.schemaVersion, 2);
    assert.deepEqual(await listControlBackups(home), [backup.manifest.id]);

    // Altération d'un blob chiffré → refus systématique (tag GCM).
    const blobPath = join(backup.directory, "emergency-stop.json.gcm");
    const blob = await readFile(blobPath);
    blob[blob.length - 1] ^= 0xff;
    await writeFile(blobPath, blob);
    const corrupted = await verifyControlBackup(backup.directory, masterKey);
    assert.equal(corrupted.valid, false);
    assert.ok(corrupted.errors.some((error) => error.includes("emergency-stop.json")));
  } finally {
    await rm(home, { recursive: true, force: true });
  }
});

test("MCM-PSSI-02 LOT 1 : sauvegarde tronquée / altérée / mauvaise clé / v1 → toujours refusées", async () => {
  const home = await mkdtemp(join(tmpdir(), "superia-backup-pssi-"));
  try {
    await seedHome(home);
    const masterKey = await ensureVaultMasterKey(home);
    const backup = await createControlBackup(home, () => new Date("2026-08-14T23:00:00.000Z"));

    // 1. Sauvegarde valide (référence)
    const valid = await verifyControlBackup(backup.directory, masterKey);
    assert.equal(valid.valid, true, valid.errors.join("\n"));

    // 2. Blob tronqué → refus
    const truncatedDir = join(home, "backups", "backup-tronque");
    await createControlBackup(home, () => new Date("2026-08-14T23:01:00.000Z"));
    const src = (await listControlBackups(home))[0];
    const { cp } = await import("node:fs/promises");
    await cp(join(home, "backups", src), truncatedDir, { recursive: true });
    await truncate(join(truncatedDir, "control.sqlite.gcm"), 20);
    const truncated = await verifyControlBackup(truncatedDir, masterKey);
    assert.equal(truncated.valid, false);
    assert.ok(truncated.errors.some((e) => e.includes("control.sqlite")));
    await assert.rejects(restoreControlBackup(truncatedDir, join(home, "x-tronque"), undefined, masterKey), /Sauvegarde invalide/);

    // 3. Manifeste authentifié altéré → refus (tag GCM du manifeste)
    const tamperedDir = join(home, "backups", "backup-tampered");
    await cp(join(home, "backups", src), tamperedDir, { recursive: true });
    const man = await readFile(join(tamperedDir, "MANIFEST.gcm"));
    man[man.length - 3] ^= 0x01;
    await writeFile(join(tamperedDir, "MANIFEST.gcm"), man);
    const tampered = await verifyControlBackup(tamperedDir, masterKey);
    assert.equal(tampered.valid, false);
    assert.ok(tampered.errors.some((e) => e.includes("MANIFEST.gcm")));

    // 4. Mauvaise clé → refus (GCM échoue partout)
    const wrongKey = randomBytes(32);
    const wrong = await verifyControlBackup(join(home, "backups", src), wrongKey);
    assert.equal(wrong.valid, false);
    assert.ok(wrong.errors.some((e) => e.includes("AES-256-GCM")));
    await assert.rejects(
      restoreControlBackup(join(home, "backups", src), join(home, "x-wrongkey"), undefined, wrongKey),
      /Sauvegarde invalide/,
    );

    // 5. Manifeste v1 non chiffré → refusé explicitement
    const v1Dir = join(home, "backups", "backup-v1");
    await (await import("node:fs/promises")).mkdir(v1Dir, { recursive: true });
    await writeFile(join(v1Dir, "HEADER.json"), JSON.stringify({ schemaVersion: 1, id: "backup-20260814230000", createdAt: "2026-08-14T23:00:00.000Z", sourceHome: home }));
    const v1 = await verifyControlBackup(v1Dir, masterKey);
    assert.equal(v1.valid, false);
    assert.ok(v1.errors.some((e) => e.includes("non chiffrées sont refusées") || e.includes("schemaVersion")));

    // 6. Contenu déchiffré incohérent (blob ré-encrypté valide mais hash clair faux) → refus
    const mismatchDir = join(home, "backups", "backup-mismatch");
    await cp(join(home, "backups", src), mismatchDir, { recursive: true });
    const header = JSON.parse(await readFile(join(mismatchDir, "HEADER.json"), "utf8"));
    const key = deriveBackupKey(masterKey, header.id, Buffer.from(header.kdfSalt, "hex"));
    const { manifest, raw } = await (async () => {
      const m = await readFile(join(mismatchDir, "MANIFEST.gcm"));
      const rawM = decryptBlob(m, key);
      return { manifest: JSON.parse(rawM.toString("utf8")), raw: rawM };
    })();
    manifest.files.find((f) => f.name === "events.jsonl").sha256 = "0".repeat(64);
    const newRaw = Buffer.from(`${JSON.stringify(manifest, null, 2)}\n`, "utf8");
    await writeFile(join(mismatchDir, "MANIFEST.gcm"), encryptBlob(newRaw, key));
    const mismatch = await verifyControlBackup(mismatchDir, masterKey);
    assert.equal(mismatch.valid, false);
    assert.ok(mismatch.errors.some((e) => e.includes("events.jsonl")));
  } finally {
    await rm(home, { recursive: true, force: true });
  }
});

test("verified restore v2 recreates a private control home et vérifie le contenu restauré", async () => {
  const root = await mkdtemp(join(tmpdir(), "superia-restore-"));
  const sourceHome = join(root, "source");
  const targetHome = join(root, "restored");
  try {
    await seedHome(sourceHome);
    const masterKey = await ensureVaultMasterKey(sourceHome);
    const benchmark = (await loadBenchmarkStore(sourceHome)).records[0];

    const backup = await createControlBackup(sourceHome, () => new Date("2026-08-15T00:00:00.000Z"));
    const restored = await restoreControlBackup(
      backup.directory,
      targetHome,
      () => new Date("2026-08-15T00:01:00.000Z"),
      masterKey,
    );

    assert.equal(restored.targetHome, targetHome);
    assert.equal(restored.receipt.backupId, backup.manifest.id);
    assert.equal(restored.receipt.schemaVersion, 2);
    for (const p of [restored.receiptPath, join(targetHome, "control.sqlite"), join(targetHome, "events", "events.jsonl"), join(targetHome, "providers", "benchmarks.json")]) {
      assert.equal((await stat(p)).mode & 0o777, 0o600);
    }
    // Le contenu restauré est vérifié : mêmes données que la source.
    const restoredControl = await openControlPlane(targetHome);
    assert.equal(restoredControl.listProjects().length, 1);
    assert.equal(restoredControl.listProjects()[0].name, "backup-demo");
    restoredControl.close();
    assert.equal((await loadEmergencyStop(targetHome)).engaged, true);
    assert.equal((await loadEmergencyStop(targetHome)).category, "maintenance");
    assert.equal((await loadNotificationConfig(targetHome)).enabled, true);
    assert.equal((await loadNotificationState(0, targetHome)).lastEventId, 42);
    assert.equal((await loadBenchmarkStore(targetHome)).records[0].id, benchmark.id);

    // Collision de cible refusée.
    await assert.rejects(
      restoreControlBackup(backup.directory, targetHome, undefined, masterKey),
      /cible existe déjà/,
    );

    // Journal invalide (contenu clair cohérent mais sémantiquement faux) → refus.
    const badDir = join(root, "backup-bad-journal");
    const { cp } = await import("node:fs/promises");
    await cp(backup.directory, badDir, { recursive: true });
    const header = JSON.parse(await readFile(join(badDir, "HEADER.json"), "utf8"));
    const key = deriveBackupKey(masterKey, header.id, Buffer.from(header.kdfSalt, "hex"));
    const manBlob = decryptBlob(await readFile(join(badDir, "MANIFEST.gcm")), key);
    const man = JSON.parse(manBlob.toString("utf8"));
    const evEntry = man.files.find((f) => f.name === "events.jsonl");
    const badContent = Buffer.from("not-json\n", "utf8");
    const badBlob = encryptBlob(badContent, key);
    await writeFile(join(badDir, evEntry.blob), badBlob);
    evEntry.blobSha256 = sha256Hex(badBlob);
    evEntry.bytes = badContent.byteLength;
    evEntry.sha256 = sha256Hex(badContent);
    await writeFile(join(badDir, "MANIFEST.gcm"), encryptBlob(Buffer.from(`${JSON.stringify(man, null, 2)}\n`, "utf8"), key));
    await assert.rejects(
      restoreControlBackup(badDir, join(root, "invalid"), undefined, masterKey),
      /Journal JSONL invalide|Sauvegarde invalide/,
    );
    await assert.rejects(stat(join(root, "invalid")), /ENOENT/);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("offline recovery drill compares durable data and removes its temporary copy", async () => {
  const home = await mkdtemp(join(tmpdir(), "superia-drill-"));
  try {
    const control = await openControlPlane(home);
    const project = control.registerProject(scan("/srv/git/drill-demo"));
    control.createRun({ projectId: project.id, provider: "codex-cli", taskId: "TASK-0001" });
    control.close();
    await addBenchmark(home);

    const result = await runControlRecoveryDrill(
      home,
      false,
      () => new Date("2026-08-15T00:02:00.000Z"),
    );
    assert.equal(result.report.passed, true);
    assert.deepEqual(result.report.source, result.report.restored);
  } finally {
    await rm(home, { recursive: true, force: true });
  }
});
