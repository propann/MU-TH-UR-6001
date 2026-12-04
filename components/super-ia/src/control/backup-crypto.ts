import { createCipheriv, createDecipheriv, createHash, hkdfSync, randomBytes } from "node:crypto";

/**
 * MCM-PSSI-02 LOT 1 — chiffrement authentifié des sauvegardes de contrôle.
 * Chaque sauvegarde v2 est chiffrée avec AES-256-GCM ; la clé de sauvegarde est
 * dérivée par HKDF-SHA256 de la clé maître du coffre-fort (security/vault.ts)
 * avec un sel aléatoire par sauvegarde. La clé maître n'est JAMAIS dans la
 * sauvegarde (voir LOT 2 : copie scellée de la clé de récupération).
 */

export const BACKUP_SCHEMA_VERSION = 2;
const IV_LENGTH = 12; // IV 96 bits standard GCM
const TAG_LENGTH = 16;
const KDF_INFO = "mother-control-backup-v2";

export function deriveBackupKey(masterKey: any, backupId: string, salt: any): Buffer {
  const dk = hkdfSync("sha256", masterKey as any, salt as any, `${KDF_INFO}:${backupId}` as any, 32);
  return Buffer.from(dk as any) as unknown as Buffer;
}

/** Blob sérialisé : iv(12) || tag(16) || ciphertext. */
export function encryptBlob(plain: Buffer, key: any): Buffer {
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv("aes-256-gcm", key, iv as any);
  const data = Buffer.concat([cipher.update(plain), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv as any, tag as any, data]);
}

/** Lève une erreur si le tag GCM ne correspond pas (altération, troncature, mauvaise clé). */
export function decryptBlob(blob: Buffer, key: any): Buffer {
  if (blob.length < IV_LENGTH + TAG_LENGTH) throw new Error("Blob chiffré tronqué.");
  const iv = blob.subarray(0, IV_LENGTH) as any;
  const tag = blob.subarray(IV_LENGTH, IV_LENGTH + TAG_LENGTH) as any;
  const data = blob.subarray(IV_LENGTH + TAG_LENGTH) as any;
  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]);
}

export function sha256Hex(data: Buffer): string {
  return createHash("sha256").update(data).digest("hex");
}

export function newKdfSalt(): Buffer {
  return randomBytes(16) as unknown as Buffer;
}
