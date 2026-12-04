import { randomUUID } from "node:crypto";
import { chmod, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { backupKeyFor, createControlBackup, restoreControlBackup } from "./backup-manager.js";
import { decryptBlob } from "./backup-crypto.js";
import { ensureVaultMasterKey } from "../security/vault.js";
import { ensureControlHome } from "./home.js";

export interface RecoveryCounts {
  projects: number;
  tasks: number;
  runs: number;
  events: number;
  journalLines: number;
  providerBenchmarks: number;
}

export interface RecoveryDrillReport {
  schemaVersion: 1;
  backupId: string;
  createdAt: string;
  sourceHome: string;
  restoredHome: string;
  kept: boolean;
  source: RecoveryCounts;
  restored: RecoveryCounts;
  passed: boolean;
}

export interface RecoveryDrillResult {
  backupDirectory: string;
  reportPath: string;
  report: RecoveryDrillReport;
}

function tableCount(database: DatabaseSync, table: string): number {
  const row = database.prepare(`SELECT COUNT(*) AS count FROM ${table};`).get();
  const count = Number(row?.count ?? Number.NaN);
  if (!Number.isSafeInteger(count) || count < 0) throw new Error(`Comptage SQLite invalide pour ${table}.`);
  return count;
}

function missing(error: unknown): boolean {
  return typeof error === "object"
    && error !== null
    && "code" in error
    && (error as { code?: unknown }).code === "ENOENT";
}

async function journalLineCount(path: string): Promise<number> {
  const content = await readFile(path, "utf8");
  return content.split("\n").filter((line) => line.trim()).length;
}

async function benchmarkCount(path: string): Promise<number> {
  try {
    const parsed = JSON.parse(await readFile(path, "utf8")) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Registre de benchmarks invalide pendant le drill.");
    const records = (parsed as Record<string, unknown>).records;
    if (!Array.isArray(records)) throw new Error("Registre de benchmarks invalide pendant le drill.");
    return records.length;
  } catch (error) {
    if (missing(error)) return 0;
    throw error;
  }
}

async function recoveryCounts(
  databasePath: string,
  journalPath: string,
  benchmarkPath: string,
): Promise<RecoveryCounts> {
  const database = new DatabaseSync(databasePath);
  try {
    return {
      projects: tableCount(database, "projects"),
      tasks: tableCount(database, "project_tasks"),
      runs: tableCount(database, "runs"),
      events: tableCount(database, "events"),
      journalLines: await journalLineCount(journalPath),
      providerBenchmarks: await benchmarkCount(benchmarkPath),
    };
  } finally {
    database.close();
  }
}

function sameCounts(left: RecoveryCounts, right: RecoveryCounts): boolean {
  return left.projects === right.projects
    && left.tasks === right.tasks
    && left.runs === right.runs
    && left.events === right.events
    && left.journalLines === right.journalLines
    && left.providerBenchmarks === right.providerBenchmarks;
}

export async function runControlRecoveryDrill(
  root?: string,
  keepRestoredCopy = false,
  now: () => Date = () => new Date(),
): Promise<RecoveryDrillResult> {
  const paths = await ensureControlHome(root);
  const masterKey = await ensureVaultMasterKey(paths.root);
  const backup = await createControlBackup(paths.root, now);
  const restoredHome = join(backup.directory, `.drill-restored-${randomUUID()}`);
  const { key } = await backupKeyFor(backup.directory, masterKey);

  try {
    await restoreControlBackup(backup.directory, restoredHome, now, masterKey);
    // Source déchiffrée à la volée (les blobs v2 sont chiffrés AES-256-GCM).
    const clear = join(backup.directory, `.drill-clear-${randomUUID()}`);
    await (await import("node:fs/promises")).mkdir(clear, { recursive: true });
    for (const name of ["control.sqlite", "events.jsonl", "provider-benchmarks.json"]) {
      const blob = await readFile(join(backup.directory, `${name}.gcm`));
      await writeFile(join(clear, name), decryptBlob(blob, key));
    }
    const source = await recoveryCounts(
      join(clear, "control.sqlite"),
      join(clear, "events.jsonl"),
      join(clear, "provider-benchmarks.json"),
    );
    await rm(clear, { recursive: true, force: true });
    const restored = await recoveryCounts(
      join(restoredHome, "control.sqlite"),
      join(restoredHome, "events", "events.jsonl"),
      join(restoredHome, "providers", "benchmarks.json"),
    );
    const report: RecoveryDrillReport = {
      schemaVersion: 1,
      backupId: backup.manifest.id,
      createdAt: now().toISOString(),
      sourceHome: paths.root,
      restoredHome,
      kept: keepRestoredCopy,
      source,
      restored,
      passed: sameCounts(source, restored),
    };
    const reportPath = join(backup.directory, "DRILL.json");
    await writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`, { encoding: "utf8", mode: 0o600 });
    await chmod(reportPath, 0o600);
    if (!report.passed) throw new Error(`Drill de restauration incohérent : ${reportPath}`);
    return { backupDirectory: backup.directory, reportPath, report };
  } finally {
    if (!keepRestoredCopy) await rm(restoredHome, { recursive: true, force: true });
  }
}
