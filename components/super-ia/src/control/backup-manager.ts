import { randomUUID } from "node:crypto";
import { chmod, lstat, mkdir, readFile, readdir, rename, rm, writeFile } from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { loadBenchmarkStore } from "../providers/benchmark-store.js";
import { loadConnectionStore } from "../connections/store.js";
import { ensureMachineStore } from "../machines/store.js";
import { ensureArenaState } from "../arena/store.js";
import { ensureVaultMasterKey } from "../security/vault.js";
import { BACKUP_SCHEMA_VERSION, deriveBackupKey, decryptBlob, encryptBlob, newKdfSalt, sha256Hex } from "./backup-crypto.js";
import { ensureControlHome } from "./home.js";

export interface BackupFileRecord {
  name: string;
  /** Taille et empreinte du contenu CLAIR (vérifiées après déchiffrement GCM). */
  bytes: number;
  sha256: string;
  /** Blob chiffré AES-256-GCM : `<name>.gcm` (iv || tag || ciphertext). */
  blob: string;
  blobSha256: string;
}

export interface BackupManifest {
  schemaVersion: 2;
  id: string;
  createdAt: string;
  sourceHome: string;
  files: BackupFileRecord[];
}

/** En-tête public minimal ; le sel KDF n'est pas secret, la clé maître ne figure jamais ici. */
export interface BackupHeader {
  schemaVersion: 2;
  id: string;
  createdAt: string;
  sourceHome: string;
  kdfSalt: string;
}

export interface BackupResult {
  directory: string;
  headerPath: string;
  manifestPath: string;
  manifest: BackupManifest;
}

export interface RestoreReceipt {
  schemaVersion: 2;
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

// MCM-PSSI-02 : plus de fonction digest() à double représentation — le hachage
// historique « JSON du Buffer » (tautologie de compatibilité) est supprimé.

function missing(error: unknown): boolean {
  return typeof error === "object"
    && error !== null
    && "code" in error
    && (error as { code?: unknown }).code === "ENOENT";
}

async function fileRecord(path: string): Promise<{ name: string; bytes: number; sha256: string }> {
  const data = await readFile(path);
  return {
    name: basename(path),
    bytes: data.byteLength,
    sha256: sha256Hex(data),
  };
}

async function copyOptionalPrivateFile(
  source: string,
  destination: string,
): Promise<{ name: string; bytes: number; sha256: string } | undefined> {
  try {
    const content = await readFile(source);
    await writeFile(destination, content, { mode: 0o600 });
    await chmod(destination, 0o600);
    return await fileRecord(destination);
  } catch (error) {
    if (missing(error)) return undefined;
    throw error;
  }
}

function headerShapeErrors(value: unknown): string[] {
  if (!value || typeof value !== "object" || Array.isArray(value)) return ["HEADER.json: objet invalide"];
  const header = value as Record<string, unknown>;
  const errors: string[] = [];
  if (header.schemaVersion !== BACKUP_SCHEMA_VERSION) errors.push(`HEADER.json: schemaVersion ${String(header.schemaVersion)} non supporté (v2 chiffré requis ; les sauvegardes v1 non chiffrées sont refusées)`);
  if (typeof header.id !== "string" || !/^backup-[0-9]{14}$/.test(header.id)) errors.push("HEADER.json: identifiant invalide");
  if (typeof header.createdAt !== "string" || !Number.isFinite(Date.parse(header.createdAt))) errors.push("HEADER.json: date invalide");
  if (typeof header.sourceHome !== "string" || !header.sourceHome.trim()) errors.push("HEADER.json: sourceHome invalide");
  if (typeof header.kdfSalt !== "string" || !/^[a-f0-9]{32}$/.test(header.kdfSalt)) errors.push("HEADER.json: kdfSalt invalide");
  return errors;
}

function manifestShapeErrors(value: unknown): string[] {
  if (!value || typeof value !== "object" || Array.isArray(value)) return ["MANIFEST: objet invalide"];
  const manifest = value as Record<string, unknown>;
  const errors: string[] = [];
  if (manifest.schemaVersion !== BACKUP_SCHEMA_VERSION) errors.push("MANIFEST: schemaVersion invalide");
  if (typeof manifest.id !== "string" || !/^backup-[0-9]{14}$/.test(manifest.id)) errors.push("MANIFEST: identifiant invalide");
  if (typeof manifest.createdAt !== "string" || !Number.isFinite(Date.parse(manifest.createdAt))) errors.push("MANIFEST: date invalide");
  if (typeof manifest.sourceHome !== "string" || !manifest.sourceHome.trim()) errors.push("MANIFEST: sourceHome invalide");
  if (!Array.isArray(manifest.files)) return [...errors, "MANIFEST: liste de fichiers invalide"];

  const names = new Set<string>();
  for (const entry of manifest.files) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      errors.push("MANIFEST: entrée de fichier invalide");
      continue;
    }
    const file = entry as Record<string, unknown>;
    if (typeof file.name !== "string" || basename(file.name) !== file.name || !ALLOWED_BACKUP_FILES.has(file.name)) {
      errors.push(`MANIFEST: fichier interdit ${String(file.name)}`);
      continue;
    }
    if (names.has(file.name)) errors.push(`MANIFEST: fichier dupliqué ${file.name}`);
    names.add(file.name);
    if (!Number.isInteger(file.bytes) || Number(file.bytes) < 0) errors.push(`${file.name}: taille invalide`);
    if (typeof file.sha256 !== "string" || !/^[a-f0-9]{64}$/.test(file.sha256)) errors.push(`${file.name}: SHA-256 invalide`);
    if (typeof file.blob !== "string" || file.blob !== `${file.name}.gcm`) errors.push(`${file.name}: blob invalide`);
    if (typeof file.blobSha256 !== "string" || !/^[a-f0-9]{64}$/.test(file.blobSha256)) errors.push(`${file.name}: empreinte du blob invalide`);
  }
  for (const required of REQUIRED_BACKUP_FILES) {
    if (!names.has(required)) errors.push(`MANIFEST: fichier requis absent ${required}`);
  }
  return errors;
}

async function readHeader(directory: string): Promise<BackupHeader> {
  const raw = await readFile(join(directory, "HEADER.json"), "utf8");
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw) as unknown;
  } catch {
    throw new Error("HEADER.json invalide : JSON illisible.");
  }
  const errors = headerShapeErrors(parsed);
  if (errors.length) throw new Error(errors.join("\n"));
  return parsed as BackupHeader;
}

/** Manifeste authentifié : MANIFEST.gcm = iv || tag GCM || JSON chiffré. */
async function readManifest(directory: string, key: Buffer): Promise<{ manifest: BackupManifest; raw: Buffer }> {
  const blob = await readFile(join(directory, "MANIFEST.gcm"));
  const raw = decryptBlob(blob, key); // lève si le tag GCM est invalide (altération / mauvaise clé)
  let parsed: unknown;
  try {
    parsed = JSON.parse((raw as any).toString("utf8")) as unknown;
  } catch {
    throw new Error("MANIFEST chiffré : JSON illisible après déchiffrement.");
  }
  const errors = manifestShapeErrors(parsed);
  if (errors.length) throw new Error(errors.join("\n"));
  return { manifest: parsed as BackupManifest, raw };
}

export async function backupKeyFor(directory: string, masterKey?: Buffer): Promise<{ key: Buffer; header: BackupHeader }> {
  const header = await readHeader(directory);
  const key = deriveBackupKey(masterKey ?? (await ensureVaultMasterKey()), header.id, Buffer.from(header.kdfSalt, "hex") as any);
  return { key, header };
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
  await mkdir(directory, { recursive: false });
  const staging = join(directory, ".staging");
  await mkdir(staging);
  const masterKey = await ensureVaultMasterKey(paths.root);
  const kdfSalt = newKdfSalt();
  const key = deriveBackupKey(masterKey, id, kdfSalt);

  try {
    const databasePath = join(staging, "control.sqlite");
    const eventsPath = join(staging, "events.jsonl");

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
    } catch {
      await writeFile(eventsPath, "", { encoding: "utf8", mode: 0o600 });
    }
    await Promise.all([chmod(databasePath, 0o600), chmod(eventsPath, 0o600)]);

    const plain: { name: string; bytes: number; sha256: string }[] = [
      await fileRecord(databasePath),
      await fileRecord(eventsPath),
    ];
    const optional = await Promise.all([
      copyOptionalPrivateFile(
        join(paths.root, "safety", "emergency-stop.json"),
        join(staging, "emergency-stop.json"),
      ),
      copyOptionalPrivateFile(
        join(paths.root, "notifications", "config.json"),
        join(staging, "notifications-config.json"),
      ),
      copyOptionalPrivateFile(
        join(paths.root, "notifications", "state.json"),
        join(staging, "notifications-state.json"),
      ),
      copyOptionalPrivateFile(
        join(paths.root, "providers", "benchmarks.json"),
        join(staging, "provider-benchmarks.json"),
      ),
      copyOptionalPrivateFile(join(paths.root, "connections.json"), join(staging, "connections.json")),
      copyOptionalPrivateFile(join(paths.root, "machines.json"), join(staging, "machines.json")),
      copyOptionalPrivateFile(join(paths.root, "arena.json"), join(staging, "arena.json")),
    ]);
    for (const record of optional) if (record) plain.push(record);

    const knowledgePath = join(paths.root, "knowledge", "knowledge.sqlite");
    try {
      await lstat(knowledgePath);
      const knowledge = new DatabaseSync(knowledgePath, { readOnly: true });
      const snapshot = join(staging, "knowledge.sqlite");
      try { knowledge.exec(`VACUUM INTO ${sqlString(snapshot)};`); }
      finally { knowledge.close(); }
      await chmod(snapshot, 0o600);
      plain.push(await fileRecord(snapshot));
    } catch (error) { if (!missing(error)) throw error; }

    // Chaque fichier est chiffré individuellement (AES-256-GCM) : `<name>.gcm`.
    const files: BackupFileRecord[] = [];
    for (const record of plain) {
      const plainData = await readFile(join(staging, record.name));
      const blob = encryptBlob(plainData, key);
      const blobPath = join(directory, `${record.name}.gcm`);
      await writeFile(blobPath, blob, { mode: 0o600 });
      await chmod(blobPath, 0o600);
      files.push({ ...record, blob: `${record.name}.gcm`, blobSha256: sha256Hex(blob) });
      await rm(join(staging, record.name), { force: true });
    }

    const manifest: BackupManifest = {
      schemaVersion: BACKUP_SCHEMA_VERSION,
      id,
      createdAt,
      sourceHome: paths.root,
      files,
    };
    const manifestRaw: Buffer = Buffer.from(`${JSON.stringify(manifest, null, 2)}\n`, "utf8") as unknown as Buffer;
    const manifestPath = join(directory, "MANIFEST.gcm");
    await writeFile(manifestPath, encryptBlob(manifestRaw, key), { mode: 0o600 });
    await chmod(manifestPath, 0o600);

    const header: BackupHeader = {
      schemaVersion: BACKUP_SCHEMA_VERSION,
      id,
      createdAt,
      sourceHome: paths.root,
      kdfSalt: (kdfSalt as any).toString("hex"),
    };
    const headerPath = join(directory, "HEADER.json");
    await writeFile(headerPath, `${JSON.stringify(header, null, 2)}\n`, { encoding: "utf8", mode: 0o600 });
    await chmod(headerPath, 0o600);

    await rm(staging, { recursive: true, force: true });
    return { directory, headerPath, manifestPath, manifest };
  } catch (error) {
    await rm(staging, { recursive: true, force: true });
    throw error;
  }
}

export async function listControlBackups(root?: string): Promise<string[]> {
  const paths = await ensureControlHome(root);
  const entries = await readdir(paths.backups);
  return entries.filter((entry) => entry.startsWith("backup-")).sort().reverse();
}

export async function verifyControlBackup(
  directory: string,
  masterKey?: Buffer,
): Promise<{
  valid: boolean;
  manifest: BackupManifest | null;
  errors: string[];
}> {
  const resolved = resolve(directory);
  const errors: string[] = [];
  let header: BackupHeader;
  let key: Buffer;
  try {
    ({ key, header } = await backupKeyFor(resolved, masterKey));
  } catch (error) {
    return { valid: false, manifest: null, errors: [`HEADER.json: ${String((error as Error).message)}`] };
  }
  let manifest: BackupManifest;
  let manifestRaw: Buffer;
  try {
    ({ manifest, raw: manifestRaw } = await readManifest(resolved, key));
  } catch (error) {
    // Tag GCM invalide (manifeste altéré / tronqué / mauvaise clé) → refus systématique.
    return { valid: false, manifest: null, errors: [`MANIFEST.gcm: authentification AES-256-GCM échouée (${String((error as Error).message)})`] };
  }
  for (const expected of manifest.files) {
    try {
      const blob = (await readFile(join(resolved, expected.blob))) as any;
      if (sha256Hex(blob) !== expected.blobSha256) {
        errors.push(`${expected.name}: empreinte du blob chiffré différente`);
        continue;
      }
      let plain: Buffer;
      try {
        plain = decryptBlob(blob, key); // lève si le tag GCM est invalide
      } catch {
        errors.push(`${expected.name}: authentification AES-256-GCM échouée (contenu altéré, tronqué ou mauvaise clé)`);
        continue;
      }
      if (plain.byteLength !== expected.bytes) errors.push(`${expected.name}: taille déchiffrée différente`);
      if (sha256Hex(plain) !== expected.sha256) errors.push(`${expected.name}: empreinte du contenu déchiffré différente`);
    } catch {
      errors.push(`${expected.name}: blob absent`);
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
  if (!verification.valid || !verification.manifest) throw new Error(`Sauvegarde invalide :\n${verification.errors.join("\n")}`);
  const { key } = await backupKeyFor(source, masterKey);
  const { raw: manifestRaw } = await readManifest(source, key);

  const parent = dirname(target);
  const staging = join(parent, `.${basename(target)}.restore-${randomUUID()}`);
  await mkdir(parent, { recursive: true });
  await mkdir(staging, { recursive: false });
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
      const blob = await readFile(join(source, expected.blob));
      const plain = decryptBlob(blob, key); // tag GCM re-vérifié à la restauration
      await mkdir(dirname(destination), { recursive: true });
      await writeFile(destination, plain, { mode: 0o600 });
      await chmod(destination, 0o600);
      // Vérification du contenu restauré : empreinte et taille du fichier restauré.
      const restored = await readFile(destination);
      if (restored.byteLength !== expected.bytes || sha256Hex(restored) !== expected.sha256) {
        throw new Error(`Contenu restauré incohérent : ${expected.name}`);
      }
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
      schemaVersion: BACKUP_SCHEMA_VERSION,
      backupId: verification.manifest.id,
      restoredAt: now().toISOString(),
      sourceDirectory: source,
      targetHome: target,
      manifestSha256: sha256Hex(manifestRaw),
      files: verification.manifest.files,
    };
    const receiptPath = join(staging, "restore-receipt.json");
    await writeFile(receiptPath, `${JSON.stringify(receipt, null, 2)}\n`, { encoding: "utf8", mode: 0o600 });
    await chmod(receiptPath, 0o600);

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
