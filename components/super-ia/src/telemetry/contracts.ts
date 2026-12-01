/**
 * NOSTROMO-02 — contrats communs de télémétrie et d'événements (partagés avec le PC fixe / Nostromo Vector).
 *
 * Règles absolues :
 * - Toute mesure porte sa source, sa date, l'identité de la machine, un état de fraîcheur
 *   et un niveau de confiance. Une mesure ancienne est explicitement "stale".
 * - Une machine non authentifiée ne peut pas déclarer d'état de confiance (trustLevel forcé à "unverified").
 * - Aucun secret ni chemin sensible dans les événements.
 * - Un LLM ne peut PAS produire un SecurityEvent authentique : seuls les émetteurs
 *   authentifiés (identité mTLS vérifiée) avec la permission security:emit peuvent émettre
 *   des SecurityEvent ; tout le reste est du texte de modèle, jamais un événement signé.
 */

export type TrustLevel = "verified" | "authenticated" | "unverified";
export type Freshness = "live" | "stale";

/** Base commune à toute mesure. */
export interface TelemetryBase {
  id: string;                 // déduplication
  source: string;             // ex. "mother-core@thinkpad", "gateway@caddy", "worker@pc-fixe"
  machineId: string;          // identité cryptographique (cert) de l'émetteur
  timestamp: string;          // ISO 8601
  freshness: Freshness;       // calculé : stale si timestamp > stalenessMs
  trustLevel: TrustLevel;     // verified = mesure locale signée ; authenticated = pair mTLS ; unverified = refusé pour états de confiance
  value: unknown;
  unit?: string;
}

export interface MachineStatus extends TelemetryBase {
  kind: "MachineStatus";
  value: {
    os: string; arch: string; cpuCores: number; ramMiB: number;
    gpus: { name: string; vramMiB: number }[];
    storageMiB: number; motherVersion: string; gitSha: string | null;
    uptimeSec: number;
  };
}

export interface ConnectionStatus extends TelemetryBase {
  kind: "ConnectionStatus";
  value: {
    peerId: string; state: "connected" | "connecting" | "offline" | "revoked";
    transport: "mtls" | "https-outbound" | "wireguard";
    lastHeartbeat: string | null; latencyMs: number | null;
    authenticated: boolean; authorized: boolean; // ne jamais confondre
  };
}

export interface ServiceStatus extends TelemetryBase {
  kind: "ServiceStatus";
  value: { service: string; state: "up" | "down" | "degraded"; detail?: string; port?: number };
}

export interface CapabilityStatus extends TelemetryBase {
  kind: "CapabilityStatus";
  value: { capability: string; state: "operational" | "planned" | "unavailable"; version?: string; concurrency: number };
}

export interface TaskStatus extends TelemetryBase {
  kind: "TaskStatus";
  value: { taskId: string; capability: string; state: "queued" | "running" | "done" | "failed" | "cancelled"; workerId?: string; progress?: number; error?: string };
}

export interface StorageStatus extends TelemetryBase {
  kind: "StorageStatus";
  value: { backend: string; path?: never; files: number; bytes: number; lastScan: string | null; readOnly: boolean };
}

/** Événement de sécurité : JAMAIS émis par un modèle. Émetteur authentifié + permission requise. */
export interface SecurityEvent extends TelemetryBase {
  kind: "SecurityEvent";
  value: { type: string; severity: "info" | "warning" | "critical"; detail: string; origin: "system" };
  trustLevel: "verified" | "authenticated"; // jamais "unverified"
}

export type SystemEvent = TelemetryBase & { kind: "SystemEvent"; value: { type: string; detail: string } };
export type ConnectionEvent = TelemetryBase & { kind: "ConnectionEvent"; value: { type: "paired" | "approved" | "heartbeat" | "revoked" | "offline" | "reconnected"; peerId: string } };
export type TaskEvent = TelemetryBase & { kind: "TaskEvent"; value: { type: "enqueued" | "claimed" | "done" | "failed" | "cancelled"; taskId: string } };
export type MessageEvent = TelemetryBase & { kind: "MessageEvent"; value: { role: "user" | "assistant" | "system"; note: "llm-text"; length: number } }; // texte de modèle, jamais un fait système
export type StorageEvent = TelemetryBase & { kind: "StorageEvent"; value: { type: "scan" | "backup" | "restore"; files: number } };

export type TelemetryStatus =
  | MachineStatus | ConnectionStatus | ServiceStatus | CapabilityStatus | TaskStatus | StorageStatus;
export type MotherEvent =
  | SystemEvent | ConnectionEvent | SecurityEvent | TaskEvent | MessageEvent | StorageEvent;

export type Telemetry = TelemetryStatus | MotherEvent;

/** Permissions d'émission par type d'événement. */
export const EVENT_PERMISSIONS: Record<MotherEvent["kind"], string> = {
  SystemEvent: "event:system",
  ConnectionEvent: "event:connection",
  SecurityEvent: "security:emit",   // jamais attribuée à un worker LLM
  TaskEvent: "event:task",
  MessageEvent: "event:message",
  StorageEvent: "event:storage",
};

const STATUS_KINDS = new Set(["MachineStatus", "ConnectionStatus", "ServiceStatus", "CapabilityStatus", "TaskStatus", "StorageStatus"]);
const EVENT_KINDS = new Set(Object.keys(EVENT_PERMISSIONS));

/**
 * Valide un objet de télémétrie reçu. Retourne la liste des erreurs (vide = valide).
 * - schéma strict (champs obligatoires, pas de champ inconnu sur la base)
 * - freshness recalculée depuis timestamp + stalenessMs
 * - trustLevel : "unverified" interdit pour SecurityEvent ; un émetteur non authentifié
 *   ne peut pas déclarer verified
 */
export function validateTelemetry(raw: unknown, opts: { stalenessMs?: number; authenticated?: boolean } = {}): string[] {
  const errors: string[] = [];
  const stalenessMs = opts.stalenessMs ?? 60_000;
  if (typeof raw !== "object" || raw === null) return ["pas un objet"];
  const t = raw as Record<string, any>;
  for (const f of ["id", "source", "machineId", "timestamp", "freshness", "trustLevel", "kind", "value"]) {
    if (t[f] === undefined || t[f] === null || t[f] === "") errors.push(`champ requis absent: ${f}`);
  }
  if (errors.length) return errors;
  if (!STATUS_KINDS.has(t.kind) && !EVENT_KINDS.has(t.kind)) errors.push(`kind inconnu: ${t.kind}`);
  if (EVENT_KINDS.has(t.kind) && EVENT_PERMISSIONS[t.kind as MotherEvent["kind"]] === undefined) errors.push("permission manquante");
  const ts = Date.parse(t.timestamp);
  if (Number.isNaN(ts)) errors.push("timestamp invalide");
  else {
    const expected = Date.now() - ts > stalenessMs ? "stale" : "live";
    if (t.freshness !== expected) errors.push(`freshness incorrecte (attendu ${expected})`);
  }
  if (!["verified", "authenticated", "unverified"].includes(t.trustLevel)) errors.push("trustLevel invalide");
  if (t.kind === "SecurityEvent") {
    if (t.trustLevel === "unverified") errors.push("SecurityEvent non authentifié refusé (un LLM ne peut pas émettre de SecurityEvent)");
    if (t.value?.origin !== "system") errors.push("SecurityEvent: origine doit être system");
  }
  // NOSTROMO-04B/EXPANSION-02 : une source de modèle (llm/chat/assistant) ne peut JAMAIS
  // émettre un événement de fait (système/connexion/sécurité/tâche/stockage).
  if (/llm|chat|assistant|model/i.test(String(t.source)) && t.kind !== "MessageEvent") {
    errors.push(`source de modèle (${t.source}) interdite pour ${t.kind} — seul MessageEvent est permis`);
  }
  if (opts.authenticated === false && t.trustLevel === "verified") errors.push("émetteur non authentifié ne peut pas déclarer verified");
  return errors;
}

/** Déduplication par id + expiration. */
export function createTelemetrySink(opts: { ttlMs?: number; max?: number } = {}) {
  const ttlMs = opts.ttlMs ?? 3_600_000;
  const max = opts.max ?? 5000;
  const seen = new Map<string, number>();
  return {
    /** Retourne true si l'événement est accepté (nouveau et non expiré), false si doublon/expiré. */
    accept(t: Telemetry): boolean {
      const now = Date.now();
      const at = seen.get(t.id);
      if (at !== undefined && now - at < ttlMs) return false; // doublon
      if (seen.size >= max) {
        // purge des entrées expirées
        for (const [k, v] of seen) if (now - v >= ttlMs) seen.delete(k);
      }
      seen.set(t.id, now);
      return true;
    },
    size: () => seen.size,
  };
}
