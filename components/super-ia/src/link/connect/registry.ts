/**
 * V06B — Registre persistant des machines appairées + invitations temporaires.
 * Miroir du registre d'enrollment explicite de Mother Link Go : le réseau ne peut
 * jamais modifier le registre directement, seules les routes d'appairage approuvées
 * par l'opérateur y écrivent.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { randomBytes } from "node:crypto";

export interface MachineRecord {
  id: string;
  fingerprint: string;
  certPem: string;
  approved: boolean;
  revoked: boolean;
  agentVersion: string;
  capabilities: Record<string, unknown>;
  lastHeartbeat: string | null;
  registeredAt: string;
  approvedAt: string | null;
  revokedAt: string | null;
  labels: string[];
}

export interface Invitation {
  token: string;
  createdAt: string;
  expiresAt: string;
  used: boolean;
  usedBy: string | null;
  label: string;
}

interface RegistryFile {
  machines: MachineRecord[];
  invitations: Invitation[];
}

export class ConnectRegistry {
  private machines = new Map<string, MachineRecord>();
  private invitations = new Map<string, Invitation>();
  private constructor(private file: string) {}

  static async open(controlHome: string): Promise<ConnectRegistry> {
    await mkdir(join(controlHome, "connect"), { recursive: true, mode: 0o700 });
    const file = join(controlHome, "connect", "machines.json");
    const registry = new ConnectRegistry(file);
    try {
      const data = JSON.parse(await readFile(file, "utf8")) as RegistryFile;
      for (const m of data.machines ?? []) registry.machines.set(m.id, m);
      for (const i of data.invitations ?? []) registry.invitations.set(i.token, i);
    } catch { /* première fois */ }
    // Purge des invitations expirées au chargement.
    const now = Date.now();
    for (const [token, inv] of registry.invitations) {
      if (new Date(inv.expiresAt).getTime() < now) registry.invitations.delete(token);
    }
    await registry.persist();
    return registry;
  }

  private async persist(): Promise<void> {
    const data: RegistryFile = { machines: [...this.machines.values()], invitations: [...this.invitations.values()] };
    await writeFile(this.file, JSON.stringify(data, null, 2), { encoding: "utf8", mode: 0o600 });
  }

  /** Invitation temporaire à usage unique (défaut : 10 minutes). Jamais de clé privée. */
  createInvitation(label: string, ttlMs = 10 * 60_000): Invitation {
    const now = Date.now();
    const invitation: Invitation = {
      token: Buffer.concat([randomBytes(24)]).toString("base64url"),
      createdAt: new Date(now).toISOString(),
      expiresAt: new Date(now + ttlMs).toISOString(),
      used: false, usedBy: null, label: label.slice(0, 80),
    };
    this.invitations.set(invitation.token, invitation);
    void this.persist();
    return invitation;
  }

  /** Consomme une invitation : usage unique + TTL. Retourne null si invalide/expirée/utilisée. */
  consumeInvitation(token: string): Invitation | null {
    const inv = this.invitations.get(token);
    if (!inv || inv.used || new Date(inv.expiresAt).getTime() < Date.now()) return null;
    inv.used = true;
    void this.persist();
    return inv;
  }

  listInvitations(): Invitation[] {
    return [...this.invitations.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 50);
  }

  /** Enregistre une machine après appairage réussi (empreinte vérifiée). */
  async enroll(record: Omit<MachineRecord, "registeredAt" | "approvedAt" | "revokedAt" | "lastHeartbeat">, approved: boolean): Promise<MachineRecord> {
    const existing = this.machines.get(record.id);
    const now = new Date().toISOString();
    const machine: MachineRecord = {
      ...record,
      approved,
      registeredAt: existing?.registeredAt ?? now,
      approvedAt: approved ? (existing?.approvedAt ?? now) : existing?.approvedAt ?? null,
      revokedAt: existing?.revokedAt ?? null,
      lastHeartbeat: existing?.lastHeartbeat ?? null,
    };
    this.machines.set(record.id, machine);
    await this.persist();
    return machine;
  }

  get(id: string): MachineRecord | undefined { return this.machines.get(id); }

  async approve(id: string): Promise<MachineRecord | null> {
    const machine = this.machines.get(id);
    if (!machine) return null;
    machine.approved = true;
    machine.revoked = false; // approbation explicite = levée de révocation
    machine.revokedAt = null;
    machine.approvedAt = new Date().toISOString();
    await this.persist();
    return machine;
  }

  async revoke(id: string): Promise<MachineRecord | null> {
    const machine = this.machines.get(id);
    if (!machine) return null;
    machine.revoked = true;
    machine.revokedAt = new Date().toISOString();
    machine.approved = false;
    await this.persist();
    return machine;
  }

  async heartbeat(id: string, fingerprint: string, agentVersion: string, capabilities: Record<string, unknown>): Promise<MachineRecord | null> {
    const machine = this.machines.get(id);
    if (!machine || machine.revoked || !machine.approved) return null;
    if (machine.fingerprint !== fingerprint) return null; // identité inconnue ou changée
    machine.lastHeartbeat = new Date().toISOString();
    machine.agentVersion = agentVersion.slice(0, 40);
    machine.capabilities = capabilities;
    await this.persist();
    return machine;
  }

  list(): MachineRecord[] {
    return [...this.machines.values()].sort((a, b) => a.id.localeCompare(b.id));
  }
}
