// LOT 3 — États de disponibilité réels.
// Sépare : configurée / autorisée / appairée / joignable / authentifiée / disponible /
// occupée / dégradée / hors ligne / en attente réseau / révoquée.
// Règles : jamais de sonde à chaque rendu d'interface (cache TTL), backoff + jitter
// pour les machines indisponibles, lastSeen/expiresAt explicites, une machine hors
// ligne reste enregistrée, la disponibilité réseau est distincte de celle du moteur IA.

import type { RemoteMachine } from "./types.js";

export type AvailabilityState =
  | "configured" | "authorized" | "paired" | "reachable" | "authenticated"
  | "available" | "busy" | "degraded" | "offline" | "waiting-network" | "revoked";

export type EngineState = "online" | "busy" | "degraded" | "offline" | "unknown";

export interface MachineAvailability {
  id: string;
  state: AvailabilityState;
  networkReachable: boolean;   // la machine répond au niveau transport
  engineState: EngineState;    // le moteur IA local est distinct du réseau
  lastSeen: string;            // ISO — dernière observation réelle (succès ou échec)
  expiresAt: string;           // ISO — expiration de cet état en cache
  detail: string;
}

export interface ProbeOutcome {
  state: AvailabilityState;
  networkReachable: boolean;
  engineState: EngineState;
  detail: string;
}

export type Prober = (machine: RemoteMachine) => Promise<ProbeOutcome>;

interface CacheEntry {
  availability: MachineAvailability;
  inFlight?: Promise<void>;
  failures: number;
  nextAllowedAt: number;
}

export class AvailabilityTracker {
  private cache = new Map<string, CacheEntry>();

  constructor(
    private ttlMs = 30_000,
    private baseBackoffMs = 2_000,
    private maxBackoffMs = 5 * 60_000,
    private jitterMs = 500,
  ) {}

  /** Instantané sans sonde : retourne le cache s'il existe, sinon un état "configured" non sondé. */
  snapshot(machine: RemoteMachine): MachineAvailability {
    const entry = this.cache.get(machine.id);
    if (entry) return entry.availability;
    const now = new Date().toISOString();
    return {
      id: machine.id,
      state: machine.enabled ? "configured" : "offline",
      networkReachable: false,
      engineState: "unknown",
      lastSeen: "",
      expiresAt: now,
      detail: "non encore sondée",
    };
  }

  snapshots(machines: readonly RemoteMachine[]): MachineAvailability[] {
    return machines.map((m) => this.snapshot(m));
  }

  /** Déclenche une sonde en arrière-plan si le cache est expiré ; retourne l'état courant immédiatement. */
  refresh(machine: RemoteMachine, prober: Prober): MachineAvailability {
    const now = Date.now();
    const entry = this.cache.get(machine.id);
    if (entry) {
      if (new Date(entry.availability.expiresAt).getTime() > now) return entry.availability;
      if (entry.inFlight) return entry.availability; // sonde déjà en cours : pas de doublon
      if (now < entry.nextAllowedAt) return entry.availability; // backoff : on attend
    }
    const current = entry?.availability ?? this.snapshot(machine);
    const failures = entry?.failures ?? 0;
    const record: CacheEntry = entry ?? { availability: current, failures: 0, nextAllowedAt: 0 };
    const backoff = Math.min(this.baseBackoffMs * 2 ** failures, this.maxBackoffMs);
    const jitter = Math.floor(Math.random() * this.jitterMs);
    record.nextAllowedAt = now + backoff + jitter;
    record.inFlight = (async () => {
      try {
        const outcome = await prober(machine);
        const seen = new Date().toISOString();
        record.availability = {
          id: machine.id,
          state: outcome.state,
          networkReachable: outcome.networkReachable,
          engineState: outcome.engineState,
          lastSeen: seen,
          expiresAt: new Date(now + this.ttlMs).toISOString(),
          detail: outcome.detail,
        };
        record.failures = 0;
      } catch (error) {
        const seen = new Date().toISOString();
        record.availability = {
          id: machine.id,
          state: "offline",
          networkReachable: false,
          engineState: "offline",
          lastSeen: seen,
          expiresAt: new Date(now + Math.min(this.ttlMs, backoff)).toISOString(),
          detail: error instanceof Error ? error.message : String(error),
        };
        record.failures += 1;
      } finally {
        record.inFlight = undefined;
      }
    })();
    this.cache.set(machine.id, record);
    return record.availability;
  }

  /** Cache générique avec déduplication des appels en cours : une seule exécution par TTL. */
  async remember<T>(key: string, ttlMs: number, fn: () => Promise<T>): Promise<T> {
    const now = Date.now();
    const hit = this.generic.get(key);
    if (hit?.inFlight) return hit.inFlight as Promise<T>; // dédup : sonde déjà en cours
    if (hit && hit.expiresAt > now) return hit.value as T;
    const inFlight = fn();
    this.generic.set(key, { value: undefined as T, expiresAt: now + ttlMs, inFlight });
    try {
      const value = await inFlight;
      this.generic.set(key, { value, expiresAt: now + ttlMs });
      return value;
    } catch (error) {
      this.generic.delete(key);
      throw error;
    }
  }

  /** Sonde attendue si le cache est expiré (une seule sonde par TTL), sinon retourne le cache. */
  async getOrProbe(machine: RemoteMachine, prober: Prober): Promise<MachineAvailability> {
    const entry = this.cache.get(machine.id);
    if (entry && new Date(entry.availability.expiresAt).getTime() > Date.now()) return entry.availability;
    if (entry?.inFlight) { await entry.inFlight; return this.cache.get(machine.id)!.availability; }
    this.refresh(machine, prober);
    const inFlight = this.cache.get(machine.id)?.inFlight;
    if (inFlight) await inFlight;
    return this.cache.get(machine.id)!.availability;
  }

  private generic = new Map<string, { value: unknown; expiresAt: number; inFlight?: Promise<unknown> }>();

  /** Marque une machine comme révoquée (révocation explicite, persistante tant que présente). */
  revoke(id: string): void {
    const entry = this.cache.get(id);
    const now = new Date().toISOString();
    const base = entry?.availability ?? this.snapshot({ id } as RemoteMachine);
    this.cache.set(id, {
      availability: { ...base, id, state: "revoked", networkReachable: false, engineState: "offline", lastSeen: now, expiresAt: new Date(Date.now() + 24 * 3600_000).toISOString(), detail: "révoquée par l'administrateur" },
      failures: 0,
      nextAllowedAt: Number.POSITIVE_INFINITY, // plus aucune sonde automatique
    });
  }
}
