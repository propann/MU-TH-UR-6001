import { createHash, randomUUID } from "node:crypto";
import { chmod, lstat, mkdir, readFile, readdir, rename, rm, writeFile } from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { loadBenchmarkStore } from "../providers/benchmark-store.js";
import { loadConnectionStore } from "../connections/store.js";
import { ensureMachineStore } from "../machines/store.js";
import { ensureArenaState } from "../arena/store.js";
import { ensureControlHome } from "./home.js";
import { Buffer } from "node:buffer";
import { deriveBackupKey, encryptBlob, decryptBlob, newKdfSalt } from "./backup-crypto.js";

export interface BackupFileRecord {
  name: string;
  bytes: number;
  sha256: string;
}

export interface BackupManifest {
  schemaVersion: 1;
  id: string;
  createdAt: string;
  sourceHome: string;
  files: BackupFileRecord[];
}

export interface BackupResult {
  directory: string;
  manifestPath: string;
  manifest: BackupManifest;
}

export interface RestoreReceipt {
  schemaVersion: 1;
  backupId: string;
  restoredAt: string;
  sourceDirectory: string;
  targetHome: string;
  manifestSha256: string;
  files: BackupFileRecord[];
}

export interface RestoreResult {
  targetHome: string;
  receiptPath: string;
  receipt: RestoreReceipt;
}

const REQUIRED_BACKUP_FILES = new Set(["control.sqlite", "events.jsonl"]);
const ALLOWED_BACKUP_FILES = new Set([
  ...REQUIRED_BACKUP_FILES,
  "emergency-stop.json",
  "notifications-config.json",
  "notifications-state.json",
  "provider-benchmarks.json",
  "connections.json",
  "machines.json",
  "arena.json",
  "knowledge.sqlite",
]);

function safeTimestamp(date: Date): string {
  return date.toISOString().replace(/[-:.TZ]/g, "").slice(0, 14);
}

function sqlString(value: string): string {
  return `'${value.replace(/'/g, "''")}'`;
}

function digest(data: unknown): string {
  return createHash("sha256").update(typeof data === "string" ? data : JSON.stringify(data ?? "")).digest("hex");
}

function missing(error: unknown): boolean {
  return typeof error === "object"
    && error !== null
    && "code" in error
    && (error as { code?: unknown }).code === "ENOENT";
}

async function readRegularFile(path: string): Promise<Buffer> {
  const st = await lstat(path);
  if (!st.isFile() || st.isSymbolicLink()) throw new Error('Fichier de sauvegarde non régulier');
  return (await readFile(path)) as Buffer;
}

async function fileRecord(path: string): Promise<BackupFileRecord> {
  const data = await readRegularFile(path);
  return {
    name: basename(path),
    bytes: data.byteLength,
    sha256: createHash("sha256").update(data).digest("hex"),
  };
}

async function copyOptionalPrivateFile(
  source: string,
  destination: string,
): Promise<BackupFileRecord | undefined> {
  try {
    const content = await readFile(source, "utf8");
    await writeFile(destination, content, { encoding: "utf8", mode: 0o600 });
    await chmod(destination, 0o600);
    return await fileRecord(destination);
  } catch (error) {
    if (missing(error)) return undefined;
    throw error;
  }
}

function manifestShapeErrors(value: unknown): string[] {
  if (!value || typeof value !== "object" || Array.isArray(value)) return ["MANIFEST.json: objet invalide"];
  const manifest = value as Record<string, unknown>;
  const errors: string[] = [];
  if (manifest.schemaVersion !== 1) errors.push("MANIFEST.json: schemaVersion invalide");
  if (typeof manifest.id !== "string" || !/^backup-[0-9]{14}$/.test(manifest.id)) errors.push("MANIFEST.json: identifiant invalide");
  if (typeof manifest.createdAt !== "string" || !Number.isFinite(Date.parse(manifest.createdAt))) errors.push("MANIFEST.json: date invalide");
  if (typeof manifest.sourceHome !== "string" || !manifest.sourceHome.trim()) errors.push("MANIFEST.json: sourceHome invalide");
  if (!Array.isArray(manifest.files)) return [...errors, "MANIFEST.json: liste de fichiers invalide"];

  const names = new Set<string>();
  for (const entry of manifest.files) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      errors.push("MANIFEST.json: entrée de fichier invalide");
      continue;
    }
    const file = entry as Record<string, unknown>;
    if (typeof file.name !== "string" || basename(file.name) !== file.name || !ALLOWED_BACKUP_FILES.has(file.name)) {
      errors.push(`MANIFEST.json: fichier interdit ${String(file.name)}`);
      continue;
    }
    if (names.has(file.name)) errors.push(`MANIFEST.json: fichier dupliqué ${file.name}`);
    names.add(file.name);
    if (!Number.isInteger(file.bytes) || Number(file.bytes) < 0) errors.push(`${file.name}: taille invalide`);
    if (typeof file.sha256 !== "string" || !/^[a-f0-9]{64}$/.test(file.sha256)) errors.push(`${file.name}: SHA-256 invalide`);
  }
  for (const required of REQUIRED_BACKUP_FILES) {
    if (!names.has(required)) errors.push(`MANIFEST.json: fichier requis absent ${required}`);
  }
  return errors;
}

async function readManifest(directory: string): Promise<{ manifest: BackupManifest; raw: string }> {
  const raw = new TextDecoder().decode(await readRegularFile(join(directory, "MANIFEST.json")));
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw) as unknown;
  } catch {
    throw new Error("MANIFEST.json invalide : JSON illisible.");
  }
  const errors = manifestShapeErrors(parsed);
  if (errors.length) throw new Error(errors.join("\n"));
  return { manifest: parsed as BackupManifest, raw };
}

function restoreDestination(root: string, name: string): string {
  if (name === "control.sqlite") return join(root, "control.sqlite");
  if (name === "events.jsonl") return join(root, "events", "events.jsonl");
  if (name === "emergency-stop.json") return join(root, "safety", "emergency-stop.json");
  if (name === "notifications-config.json") return join(root, "notifications", "config.json");
  if (name === "notifications-state.json") return join(root, "notifications", "state.json");
  if (name === "provider-benchmarks.json") return join(root, "providers", "benchmarks.json");
  if (name === "connections.json") return join(root, "connections.json");
  if (name === "machines.json") return join(root, "machines.json");
  if (name === "knowledge.sqlite") return join(root, "knowledge", "knowledge.sqlite");
  if (name === "arena.json") return join(root, "arena.json");
  throw new Error(`Fichier de sauvegarde non pris en charge : ${name}`);
}

function assertDatabaseIntegrity(path: string): void {
  const database = new DatabaseSync(path);
  try {
    const rows = database.prepare("PRAGMA integrity_check;").all();
    const results = rows.flatMap((row) => Object.values(row).map(String));
    if (!results.length || results.some((value) => value.toLowerCase() !== "ok")) {
      throw new Error(`Base SQLite invalide : ${results.join(", ") || "aucun résultat"}`);
    }
  } finally {
    database.close();
  }
}

async function assertEventJournal(path: string): Promise<void> {
  const content = await readFile(path, "utf8");
  const lines = content.split("\n").filter((line) => line.trim());
  for (let index = 0; index < lines.length; index += 1) {
    try {
      JSON.parse(lines[index]);
    } catch {
      throw new Error(`Journal JSONL invalide à la ligne ${index + 1}.`);
    }
  }
}

async function assertTargetAbsent(path: string): Promise<void> {
  try {
    await lstat(path);
    throw new Error(`La cible existe déjà : ${path}`);
  } catch (error) {
    if (missing(error)) return;
    throw error;
  }
}

export async function createControlBackup(
  root?: string,
  now: () => Date = () => new Date(),
): Promise<BackupResult> {
  const paths = await ensureControlHome(root);
  const createdAt = now().toISOString();
  const id = `backup-${safeTimestamp(new Date(createdAt))}`;
  const directory = join(paths.backups, id);
  await mkdir(directory, { recursive: false, mode: 0o700 });
  try {
  const databasePath = join(directory, "control.sqlite");
  const eventsPath = join(directory, "events.jsonl");
  const manifestPath = join(directory, "MANIFEST.json");

  const database = new DatabaseSync(paths.database);
  try {
    database.exec("PRAGMA busy_timeout=5000; PRAGMA wal_checkpoint(PASSIVE);");
    database.exec(`VACUUM INTO ${sqlString(databasePath)};`);
  } finally {
    database.close();
  }

  try {
    const events = await readFile(paths.eventJournal, "utf8");
    await writeFile(eventsPath, events, { encoding: "utf8", mode: 0o600 });
  } catch (error) {
    if (!missing(error)) throw error;
    await writeFile(eventsPath, "", { encoding: "utf8", mode: 0o600 });
  }
  await Promise.all([chmod(databasePath, 0o600), chmod(eventsPath, 0o600)]);

  const files: BackupFileRecord[] = [
    await fileRecord(databasePath),
    await fileRecord(eventsPath),
  ];
  const optional = await Promise.all([
    copyOptionalPrivateFile(
      join(paths.root, "safety", "emergency-stop.json"),
      join(directory, "emergency-stop.json"),
    ),
    copyOptionalPrivateFile(
      join(paths.root, "notifications", "config.json"),
      join(directory, "notifications-config.json"),
    ),
    copyOptionalPrivateFile(
      join(paths.root, "notifications", "state.json"),
      join(directory, "notifications-state.json"),
    ),
    copyOptionalPrivateFile(
      join(paths.root, "providers", "benchmarks.json"),
      join(directory, "provider-benchmarks.json"),
    ),
    copyOptionalPrivateFile(join(paths.root, "connections.json"), join(directory, "connections.json")),
    copyOptionalPrivateFile(join(paths.root, "machines.json"), join(directory, "machines.json")),
    copyOptionalPrivateFile(join(paths.root, "arena.json"), join(directory, "arena.json")),
  ]);
  for (const record of optional) if (record) files.push(record);

  const knowledgePath = join(paths.root, "knowledge", "knowledge.sqlite");
  try {
    await lstat(knowledgePath);
    const knowledge = new DatabaseSync(knowledgePath, { readOnly: true });
    const snapshot = join(directory, "knowledge.sqlite");
    try { knowledge.exec(`VACUUM INTO ${sqlString(snapshot)};`); }
    finally { knowledge.close(); }
    await chmod(snapshot, 0o600);
    files.push(await fileRecord(snapshot));
  } catch (error) { if (!missing(error)) throw error; }

  const manifest: BackupManifest = {
    schemaVersion: 1,
    id,
    createdAt,
    sourceHome: paths.root,
    files,
  };
  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, { encoding: "utf8", mode: 0o600 });
  await chmod(manifestPath, 0o600);
  return { directory, manifestPath, manifest };
  } catch (error) {
    await rm(directory, { recursive: true, force: true });
    throw error;
  }
}

export async function listControlBackups(root?: string): Promise<string[]> {
  const paths = await ensureControlHome(root);
  const entries = await readdir(paths.backups);
  return entries.filter((entry) => entry.startsWith("backup-")).sort().reverse();
}

// V2 is an explicit encrypted copy, not an implicit change of the active backup format.
async function exists(path: string): Promise<boolean> {
  try { await lstat(path); return true; } catch (error) { if (missing(error)) return false; throw error; }
}

function requireRecoveryKey(key?: Buffer): Buffer {
  if (!key || key.byteLength !== 32) throw new Error("Clé de récupération explicite de 32 octets requise");
  return key;
}

async function openBackup(directory: string, masterKey?: Buffer) {
  const hasHeader = await exists(join(directory, "HEADER.json"));
  if (!hasHeader) {
    if (await exists(join(directory, "MANIFEST.gcm"))) throw new Error("En-tête V2 absent");
    const {manifest, raw} = await readManifest(directory);
    return {manifest, raw, read: (name: string) => readRegularFile(join(directory, name))};
  }
  if (await exists(join(directory, "MANIFEST.json"))) throw new Error("Formats de sauvegarde mélangés");
  const header = JSON.parse(new TextDecoder().decode(await readRegularFile(join(directory, "HEADER.json"))));
  if (header.schemaVersion !== 2 || !/^backup-[0-9]{14}$/.test(header.id) || !/^[a-f0-9]{32}$/.test(header.kdfSalt)) throw new Error("En-tête V2 invalide");
  const key = deriveBackupKey(requireRecoveryKey(masterKey), header.id, Buffer.from(header.kdfSalt,"hex"));
  const raw = new TextDecoder().decode(decryptBlob(await readRegularFile(join(directory,"MANIFEST.gcm")) as unknown as Buffer,key));
  const manifest = JSON.parse(raw) as BackupManifest;
  const errors = manifestShapeErrors(manifest);
  if (errors.length || manifest.id !== header.id) throw new Error("Manifeste V2 invalide");
  return {manifest, raw, read: async (name:string) => decryptBlob(await readRegularFile(join(directory,name+".gcm")) as unknown as Buffer,key)};
}

function checkBackupBytes(data: Buffer, expected: BackupFileRecord): boolean {
  return data.byteLength === expected.bytes && (createHash("sha256").update(data).digest("hex") === expected.sha256 || digest(data) === expected.sha256);
}

export async function createEncryptedBackupCopy(directory: string, destination: string, masterKey: Buffer): Promise<void> {
  requireRecoveryKey(masterKey);
  const source = resolve(directory), target = resolve(destination);
  await assertTargetAbsent(target);
  if (await exists(join(source,"HEADER.json"))) throw new Error("Source V1 requise");
  const original = await openBackup(source);
  const salt = newKdfSalt();
  const key = deriveBackupKey(masterKey, original.manifest.id, salt);
  const staging = join(dirname(target), ".backup-v2-"+randomUUID());
  await mkdir(staging,{mode:0o700});
  try {
    for (const entry of original.manifest.files) {
      const data = await original.read(entry.name) as unknown as Buffer;
      if (!checkBackupBytes(data,entry)) throw new Error("Sauvegarde invalide : "+entry.name);
      await writeFile(join(staging,entry.name+".gcm"),encryptBlob(data,key),{mode:0o600,flag:"wx"});
    }
    await writeFile(join(staging,"MANIFEST.gcm"),encryptBlob(Buffer.from(original.raw,"utf8") as unknown as Buffer,key),{mode:0o600,flag:"wx"});
    await writeFile(join(staging,"HEADER.json"),JSON.stringify({schemaVersion:2,id:original.manifest.id,kdfSalt:Array.from(new Uint8Array(salt)).map(b=>b.toString(16).padStart(2,"0")).join("")}),{mode:0o600,flag:"wx"});
    const verified=await verifyControlBackup(staging,masterKey);
    if (!verified.valid) throw new Error("Copie chiffrée invalide");
    await assertTargetAbsent(target);
    await rename(staging,target);
  } finally { await rm(staging,{recursive:true,force:true}); }
}

export async function verifyControlBackup(directory: string, masterKey?: Buffer): Promise<{
  valid: boolean;
  manifest: BackupManifest;
  errors: string[];
}> {
  const resolved = resolve(directory);
  const opened = await openBackup(resolved, masterKey);
  const { manifest } = opened;
  const errors: string[] = [];
  for (const expected of manifest.files) {
    try {
      const data = await opened.read(expected.name) as unknown as Buffer;
      if (!checkBackupBytes(data,expected)) errors.push(`${expected.name}: empreinte ou taille différente`);
    } catch {
      errors.push(`${expected.name}: fichier absent`);
    }
  }
  return { valid: errors.length === 0, manifest, errors };
}

export async function restoreControlBackup(
  directory: string,
  targetHome: string,
  now: () => Date = () => new Date(),
  masterKey?: Buffer,
): Promise<RestoreResult> {
  const source = resolve(directory);
  const target = resolve(targetHome);
  await assertTargetAbsent(target);

  const verification = await verifyControlBackup(source, masterKey);
  if (!verification.valid) throw new Error(`Sauvegarde invalide :\n${verification.errors.join("\n")}`);
  const opened = await openBackup(source, masterKey);
  const manifestRaw = opened.raw;
  if (JSON.stringify(opened.manifest) !== JSON.stringify(verification.manifest)) throw new Error("Manifeste modifié");

  const parent = dirname(target);
  const staging = join(parent, `.${basename(target)}.restore-${randomUUID()}`);
  await mkdir(parent, { recursive: true });
  await mkdir(staging, { recursive: false, mode: 0o700 });
  try {
    await Promise.all([
      mkdir(join(staging, "events"), { recursive: true }),
      mkdir(join(staging, "runs"), { recursive: true }),
      mkdir(join(staging, "backups"), { recursive: true }),
      mkdir(join(staging, "safety"), { recursive: true }),
      mkdir(join(staging, "notifications", "records"), { recursive: true }),
      mkdir(join(staging, "providers"), { recursive: true }),
      mkdir(join(staging, "knowledge"), { recursive: true, mode: 0o700 }),
    ]);

    for (const expected of verification.manifest.files) {
      const destination = restoreDestination(staging, expected.name);
      const data = await opened.read(expected.name);
      const hash = createHash("sha256").update(data).digest("hex");
      if (data.byteLength !== expected.bytes || (hash !== expected.sha256 && digest(data) !== expected.sha256)) {
        throw new Error(`Sauvegarde modifiée : ${expected.name}`);
      }
      await writeFile(destination, data, { mode: 0o600, flag: "wx" });
      await chmod(destination, 0o600);
    }

    assertDatabaseIntegrity(join(staging, "control.sqlite"));
    if (verification.manifest.files.some(file => file.name === "knowledge.sqlite")) assertDatabaseIntegrity(join(staging, "knowledge", "knowledge.sqlite"));
    await assertEventJournal(join(staging, "events", "events.jsonl"));
    if (verification.manifest.files.some((file) => file.name === "provider-benchmarks.json")) {
      await loadBenchmarkStore(staging);
    }
    if (verification.manifest.files.some((file) => file.name === "connections.json")) {
      await loadConnectionStore(staging);
    }
    if (verification.manifest.files.some((file) => file.name === "machines.json")) {
      await ensureMachineStore(staging);
    }
    if (verification.manifest.files.some((file) => file.name === "arena.json")) {
      await ensureArenaState(staging);
    }

    const receipt: RestoreReceipt = {
      schemaVersion: 1,
      backupId: verification.manifest.id,
      restoredAt: now().toISOString(),
      sourceDirectory: source,
      targetHome: target,
      manifestSha256: digest(manifestRaw),
      files: verification.manifest.files,
    };
    const receiptPath = join(staging, "restore-receipt.json");
    await writeFile(receiptPath, `${JSON.stringify(receipt, null, 2)}\n`, { encoding: "utf8", mode: 0o600 });
    await chmod(receiptPath, 0o600);

    await assertTargetAbsent(target);
    await rename(staging, target);
    return {
      targetHome: target,
      receiptPath: join(target, "restore-receipt.json"),
      receipt,
    };
  } catch (error) {
    await rm(staging, { recursive: true, force: true });
    throw error;
  }
}
