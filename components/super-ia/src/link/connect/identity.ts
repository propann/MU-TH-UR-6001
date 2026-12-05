/**
 * V06B — Identité machine (miroir du mécanisme Mother Link Go `pairing.go`).
 * Chaque machine a une paire ECDSA P-256 dédiée + certificat auto-signé ; le
 * fingerprint SHA256 du certificat est l'identifiant vérifiable. La clé privée
 * ne quitte jamais la machine (stockée 0600, jamais transmise).
 */
import { createHash, generateKeyPairSync, sign as cryptoSign, verify as cryptoVerify, type KeyObject } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

export interface MachineIdentity {
  id: string;
  role: "server" | "node";
  certPem: string;
  fingerprint: string; // SHA256 hex du DER du certificat
  publicKeyPem: string;
}

const ID_PATTERN = /^[a-z0-9][a-z0-9._-]{1,62}$/;

// Helpers compatibles avec le shim Buffer local (Buffer.concat → any).
const b64encode = (data: string): string => Buffer.concat([Buffer.from(data, "utf8")]).toString("base64");
const b64decode = (data: string): string => Buffer.concat([Buffer.from(data, "base64")]).toString("utf8");

function selfSignedCert(id: string, key: KeyObject, publicKey: KeyObject): { certPem: string; fingerprint: string } {
  // Certificat auto-signé minimal via node — on signe un manifeste d'identité plutôt
  // qu'un X.509 complet : l'empreinte SHA256 du manifeste signé fait office de identité vérifiable.
  const issuedAt = new Date().toISOString();
  const manifest = JSON.stringify({ v: 1, id, role: "node", iat: issuedAt, pub: publicKey.export({ type: "spki", format: "pem" }) });
  const signature = Buffer.concat([cryptoSign("sha256", Buffer.concat([Buffer.from(manifest, "utf8")]), key)]).toString("base64");
  const certPem = `-----BEGIN MOTHER IDENTITY-----\n${b64encode(JSON.stringify({ manifest, signature }))}\n-----END MOTHER IDENTITY-----\n`;
  const fingerprint = createHash("sha256").update(certPem).digest("hex");
  return { certPem, fingerprint };
}

export class IdentityStore {
  private constructor(
    readonly id: string,
    private key: KeyObject,
    readonly certPem: string,
    readonly fingerprint: string,
    readonly publicKeyPem: string,
  ) {}

  static generate(id: string): IdentityStore {
    if (!ID_PATTERN.test(id)) throw Object.assign(new Error("Identifiant machine invalide (a-z0-9._-, 2-63 car.)."), { status: 400 });
    const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
    const publicKeyPem = publicKey.export({ type: "spki", format: "pem" }) as string;
    const { certPem, fingerprint } = selfSignedCert(id, privateKey, publicKey);
    return new IdentityStore(id, privateKey, certPem, fingerprint, publicKeyPem);
  }

  static async open(dir: string, id: string): Promise<IdentityStore> {
    await mkdir(dir, { recursive: true, mode: 0o700 });
    const keyPath = join(dir, "identity.key");
    const certPath = join(dir, "identity.cert");
    try {
      const keyPem = await readFile(keyPath, "utf8");
      const certPem = await readFile(certPath, "utf8");
      const key = createPrivateKey(keyPem);
      const publicKeyPem = createPublicKey(key).export({ type: "spki", format: "pem" }) as string;
      const fingerprint = createHash("sha256").update(certPem).digest("hex");
      return new IdentityStore(id, key, certPem, fingerprint, publicKeyPem);
    } catch {
      const identity = IdentityStore.generate(id);
      await writeFile(keyPath, identity.key.export({ type: "pkcs8", format: "pem" }), { encoding: "utf8", mode: 0o600 });
      await writeFile(certPath, identity.certPem, { encoding: "utf8", mode: 0o644 });
      return identity;
    }
  }

  /** Signe un défi (preuve de possession de la clé privée, jamais la clé elle-même). */
  signChallenge(challenge: string): string {
    return Buffer.concat([cryptoSign("sha256", Buffer.concat([Buffer.from(challenge, "utf8")]), this.key)]).toString("base64");
  }

  /** Vérifie un certificat d'identité présenté par une autre machine. */
  static verifyCert(certPem: string, expectedFingerprint?: string): { id: string; publicKeyPem: string; fingerprint: string } {
    const m = certPem.match(/-----BEGIN MOTHER IDENTITY-----\n([A-Za-z0-9+/=\n]+)\n-----END MOTHER IDENTITY-----/);
    if (!m) throw Object.assign(new Error("Certificat d'identité invalide."), { status: 401 });
    let payload: { manifest: string; signature: string };
    try { payload = JSON.parse(b64decode(m[1])); } catch { throw Object.assign(new Error("Certificat illisible."), { status: 401 }); }
    let manifest: { v: number; id: string; pub: string };
    try { manifest = JSON.parse(payload.manifest); } catch { throw Object.assign(new Error("Manifeste illisible."), { status: 401 }); }
    if (manifest.v !== 1 || !ID_PATTERN.test(manifest.id) || typeof manifest.pub !== "string") {
      throw Object.assign(new Error("Manifeste invalide."), { status: 401 });
    }
    const ok = cryptoVerify("sha256", Buffer.concat([Buffer.from(payload.manifest, "utf8")]), createPublicKey(manifest.pub), Buffer.concat([Buffer.from(payload.signature, "base64")]));
    if (!ok) throw Object.assign(new Error("Signature d'identité invalide."), { status: 401 });
    const fingerprint = createHash("sha256").update(certPem).digest("hex");
    if (expectedFingerprint && expectedFingerprint !== fingerprint) {
      throw Object.assign(new Error("Empreinte ne correspondant pas à l'identité enregistrée."), { status: 401 });
    }
    return { id: manifest.id, publicKeyPem: manifest.pub, fingerprint };
  }
}

import { createPrivateKey, createPublicKey } from "node:crypto";
