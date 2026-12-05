/**
 * RESOURCE CENTER 01 — Service flotte (NOVPN) côté Mother Core.
 *
 * - Machines réelles : registre Mother Connect (état en ligne réel par heartbeat) + cette machine.
 * - Ressources réelles : os/CPU/RAM/disque local, modèles Ollama locaux, capacités remontées
 *   par heartbeat (gpu, vramMiB, ramMiB, threads, os…). Aucune donnée fictive.
 * - Tâches : proxy mTLS vers le coordinateur NOVPN (admin API). Le jeton admin reste côté
 *   serveur (lu depuis le fichier 0600 à chaque appel) et n'est JAMAIS renvoyé au client.
 * - Permissions : une cible (target) doit être une machine approuvée et non révoquée.
 * - Journal persistant local des tâches émises par ce poste (traçabilité réelle).
 */
import { createHash, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { mkdir, readFile, writeFile, rename, statfs } from "node:fs/promises";
import { cpus, totalmem, freemem, platform, arch, hostname, networkInterfaces } from "node:os";
import { ensureMachineStore } from "../../machines/store.js";
import { join } from "node:path";
import https from "node:https";
import type { ConnectService } from "../connect/service.js";

export const FLEET_TASK_TYPES = ["ping", "ai.chat", "ollama.chat", "file.transfer"] as const;
export type FleetTaskType = (typeof FLEET_TASK_TYPES)[number];

const FILE_NAME_RE = /^[A-Za-z0-9._-]{1,128}$/;
const MAX_TRANSFER_BYTES = 64 << 20;

export interface FleetTaskRequest {
  type: FleetTaskType;
  target?: string;
  payload: Record<string, unknown>;
}

export interface FleetTaskView {
  id: string;
  type: string;
  target: string;
  status: "queued" | "running" | "done" | "error" | "cancelled";
  createdAt: string;
  done: boolean;
  cancelled: boolean;
  error?: string;
  result?: string; // données textuelles uniquement (jamais de contenu de fichier)
}

export interface FleetMachineView {
  id: string;
  self: boolean;
  online: boolean;
  approved: boolean;
  revoked: boolean;
  /** États distincts réels : authentifiée (certificat vérifié à l'enrôlement), approuvée, disponible pour le calcul. */
  authenticated: boolean;
  computeReady: boolean;
  ip?: string;
  os?: string;
  labels: string[];
  agentVersion: string;
  fingerprint?: string;
  lastHeartbeat: string | null;
  /** Source de présence réelle : heartbeat Mother Connect ou dernière vue NOVPN (distincts). */
  presenceSource: "self" | "connect-heartbeat" | "novpn-lastseen" | "none";
  capabilities: Record<string, unknown>;
  resources: Record<string, unknown>;
  novpn?: { nodeId: string; connected: boolean; lastSeen: string | null };
}

export interface FleetOverview {
  self: { id: string; fingerprint: string };
  machines: FleetMachineView[];
  localResources: Record<string, unknown>;
  localModels: string[];
  coordinator: { reachable: boolean; url: string };
  generatedAt: string;
}

interface JournalEntry {
  id: string;
  type: string;
  target: string;
  status: string;
  createdAt: string;
  error?: string;
}

export interface FleetOptions {
  coordinatorUrl?: string;
  caPath?: string;
  certPath?: string;
  keyPath?: string;
  adminTokenPath?: string;
  /** Injection de test : remplace le client coordinateur. */
  coordinatorClient?: CoordinatorClient;
}

/** Client mTLS vers l'API admin du coordinateur NOVPN. Le jeton admin ne sort jamais de cette classe. */
export class CoordinatorClient {
  constructor(
    readonly baseUrl: string,
    private readonly agent: https.Agent,
    private readonly adminTokenPath: string,
  ) {}

  private async call<T>(method: string, path: string, body?: unknown): Promise<T> {
    const token = (await readFile(this.adminTokenPath, "utf8")).trim();
    return new Promise<T>((resolve, reject) => {
      const data = body === undefined ? undefined : JSON.stringify(body);
      const req = https.request(
        this.baseUrl + path,
        {
          method,
          agent: this.agent,
          headers: {
            ...(data ? { "content-type": "application/json", "content-length": Buffer.byteLength(data) } : {}),
            authorization: `Bearer ${token}`,
          },
          timeout: 15_000,
        },
        (res) => {
          const chunks: Buffer[] = [];
          res.on("data", (c) => chunks.push(c));
          res.on("end", () => {
            const raw = Buffer.concat(chunks).toString("utf8");
            let parsed: any = {};
            try { parsed = raw ? JSON.parse(raw) : {}; } catch { parsed = { error: raw.slice(0, 200) }; }
            if (res.statusCode && res.statusCode >= 400) {
              const err = new Error(parsed.error || `HTTP ${res.statusCode}`) as Error & { status?: number };
              err.status = res.statusCode;
              reject(err);
            } else resolve(parsed as T);
          });
        },
      );
      req.on("error", reject);
      req.on("timeout", () => req.destroy(new Error("délai dépassé")));
      if (data) req.write(data);
      req.end();
    });
  }

  health(): Promise<{ ok: boolean }> {
    return this.call("GET", "/healthz");
  }
  listTasks(): Promise<{ tasks: Array<{ task: { id: string; type: string; target?: string }; done: boolean; cancelled: boolean; queued: boolean; error?: string; chunks?: { data: string; final: boolean; error?: string }[] }> }> {
    return this.call("GET", "/v1/admin/tasks");
  }
  enqueue(task: { id: string; type: string; target?: string; nonce: string; deadline: number; payload: unknown }): Promise<{ ok: boolean; message?: string }> {
    return this.call("POST", "/v1/admin/enqueue", task);
  }
  cancel(id: string): Promise<{ ok: boolean }> {
    return this.call("POST", "/v1/admin/cancel", { id });
  }
  result(id: string): Promise<{ id: string; done: boolean; chunks: { data: string; final: boolean; error?: string }[] | null }> {
    return this.call("GET", `/v1/admin/task?id=${encodeURIComponent(id)}`);
  }
  nodes(): Promise<{ nodes: { nodeId: string; capabilities: string[]; revoked: boolean; lastSeen: string }[] }> {
    return this.call("GET", "/v1/admin/nodes");
  }
}

export class FleetService {
  private journalPath: string;
  private journal: JournalEntry[] = [];
  readonly coordinator: CoordinatorClient;
  readonly coordinatorUrl: string;

  constructor(
    private readonly connect: ConnectService,
    private readonly controlHome: string,
    opts: FleetOptions = {},
  ) {
    // Aucun adressage privé en dur dans le source : coordinateur fourni par env (voir gate privé) ou loopback.
    this.coordinatorUrl = opts.coordinatorUrl ?? process.env.MOTHER_FLEET_COORD_URL ?? "https://127.0.0.1:18444";
    const caPath = opts.caPath ?? process.env.MOTHER_FLEET_CA ?? join(process.env.HOME ?? "", ".config/mother-cloud/ca.crt");
    const certPath = opts.certPath ?? process.env.MOTHER_FLEET_CERT ?? join(process.env.HOME ?? "", ".config/mother-cloud/alpha.crt");
    const keyPath = opts.keyPath ?? process.env.MOTHER_FLEET_KEY ?? join(process.env.HOME ?? "", ".config/mother-cloud/alpha.key");
    const adminTokenPath = opts.adminTokenPath ?? process.env.MOTHER_FLEET_ADMIN_TOKEN_PATH ?? join(process.env.HOME ?? "", ".config/mother-cloud/admin.token");
    this.journalPath = join(controlHome, "fleet", "journal.json");
    this.coordinator =
      opts.coordinatorClient ??
      new CoordinatorClient(
        this.coordinatorUrl,
        new https.Agent({
          ca: safeRead(caPath),
          cert: safeRead(certPath),
          key: safeRead(keyPath),
          rejectUnauthorized: true, // jamais de désactivation TLS
          keepAlive: false,
        }),
        adminTokenPath,
      );
  }

  async init(): Promise<void> {
    await mkdir(join(this.controlHome, "fleet"), { recursive: true, mode: 0o700 });
    try {
      const data = JSON.parse(await readFile(this.journalPath, "utf8")) as JournalEntry[];
      this.journal = Array.isArray(data) ? data : [];
    } catch { this.journal = []; }
  }

  private async persistJournal(): Promise<void> {
    const tmp = this.journalPath + ".tmp";
    await writeFile(tmp, JSON.stringify(this.journal.slice(-500), null, 2), { encoding: "utf8", mode: 0o600 });
    await rename(tmp, this.journalPath);
  }

  /** Machine locale (ALPHA) avec ressources réelles. */
  async localResources(): Promise<Record<string, unknown>> {
    const cpuList = cpus();
    let disk: Record<string, unknown> = { error: "statfs indisponible" };
    try {
      const st = await statfs(this.controlHome);
      disk = { path: this.controlHome, totalBytes: st.bavail * st.bsize + (st.blocks - st.bavail) * st.bsize, freeBytes: st.bavail * st.bsize };
    } catch { /* statfs non supporté */ }
    let models: string[] = [];
    try {
      const res = await fetch("http://127.0.0.1:11434/api/tags", { signal: AbortSignal.timeout(3000) });
      if (res.ok) {
        const payload = (await res.json()) as { models?: { name?: string }[] };
        models = (payload.models ?? []).map((m) => String(m.name ?? "")).filter(Boolean);
      }
    } catch { models = []; }
    return {
      hostname: hostname(),
      platform: platform(),
      arch: arch(),
      cpuModel: cpuList[0]?.model ?? "inconnu",
      cpuCores: cpuList.length,
      ramTotalBytes: totalmem(),
      ramFreeBytes: freemem(),
      disk,
      aiModelsLocal: models,
      ollamaReachable: models.length >= 0,
    };
  }

  /** IP locale réelle (première IPv4 non interne). */
  private localIp(): string | undefined {
    for (const list of Object.values(networkInterfaces())) {
      for (const it of list ?? []) {
        if (it.family === "IPv4" && !it.internal) return it.address;
      }
    }
    return undefined;
  }

  /** Nœuds NOVPN réels (état coordinateur). */
  private async novpnNodes(): Promise<Map<string, { connected: boolean; lastSeen: string | null }>> {
    const map = new Map<string, { connected: boolean; lastSeen: string | null }>();
    try {
      const { nodes } = await this.coordinator.nodes();
      const now = Date.now();
      for (const n of nodes ?? []) {
        const seen = n.lastSeen ? new Date(n.lastSeen).getTime() : 0;
        map.set(n.nodeId, { connected: !n.revoked && now - seen < 90_000, lastSeen: n.lastSeen ?? null });
      }
    } catch { /* coordinateur indisponible : aucun nœud déclaré connecté */ }
    return map;
  }

  /** Vue réelle des machines : registre Connect + machine locale + inventaire machines.json + nœuds NOVPN. */
  async machines(): Promise<FleetMachineView[]> {
    const novpn = await this.novpnNodes();
    let inventory: { id: string; label: string; host: string; platform: string }[] = [];
    try {
      const { store } = await ensureMachineStore(this.controlHome);
      inventory = store.machines.map((m) => ({ id: m.id, label: m.label, host: m.host, platform: m.platform }));
    } catch { inventory = []; }
    const self: FleetMachineView = {
      id: this.connect.identity.id,
      self: true,
      online: true,
      approved: true,
      revoked: false,
      authenticated: true,
      computeReady: novpn.get("alpha")?.connected === true,
      ip: this.localIp(),
      os: `${platform()} ${arch()}`,
      labels: ["self"],
      agentVersion: "mother-core",
      fingerprint: this.connect.identity.fingerprint,
      lastHeartbeat: new Date().toISOString(),
      presenceSource: "self",
      capabilities: { ping: true, "ai.chat": true, "file.transfer": true },
      resources: await this.localResources(),
      novpn: novpn.get("alpha") ? { nodeId: "alpha", ...novpn.get("alpha")! } : undefined,
    };
    const remote = this.connect.listMachines().map((m): FleetMachineView => {
      const labels = m.labels ?? [];
      // inventaire réel : correspondance par libellé (ex. 'gamma-node-002' -> 'gamma'), jamais devinée
      const inv = inventory.find((x) => labels.some((l) => l.toLowerCase().includes(x.id)) || m.id === x.id);
      const novpnEntry = [...novpn.entries()].find(([nodeId]) => labels.some((l) => l.includes(nodeId)));
      const novpnConnected = novpnEntry?.[1].connected === true;
      // Présence automatique : heartbeat Connect frais OU dernière vue NOVPN fraîche (sources distinctes).
      const online = m.online || novpnConnected;
      const presenceSource = m.online ? "connect-heartbeat" : novpnConnected ? "novpn-lastseen" : "none";
      const approved = m.approved;
      const revoked = m.revoked;
      return {
        id: m.id,
        self: false,
        online,
        approved,
        revoked,
        authenticated: true, // tout enrôlement passe par vérification de certificat (empreinte)
        computeReady: online && approved && !revoked && novpnConnected,
        ip: inv?.host,
        os: String(m.capabilities?.os ?? inv?.platform ?? ""),
        labels,
        agentVersion: m.agentVersion,
        fingerprint: m.fingerprint,
        lastHeartbeat: m.lastHeartbeat,
        presenceSource,
        capabilities: m.capabilities ?? {},
        resources: m.capabilities ?? {}, // gpu/vramMiB/ramMiB/threads/os remontés par heartbeat réel
        novpn: novpnEntry ? { nodeId: novpnEntry[0], ...novpnEntry[1] } : undefined,
      };
    });
    return [self, ...remote];
  }

  async overview(): Promise<FleetOverview> {
    let reachable = false;
    try { reachable = (await this.coordinator.health()).ok === true; } catch { reachable = false; }
    const machines = await this.machines();
    return {
      self: { id: this.connect.identity.id, fingerprint: this.connect.identity.fingerprint },
      machines,
      localResources: machines[0]?.resources ?? {},
      localModels: (machines[0]?.resources as Record<string, unknown>)?.aiModelsLocal as string[] ?? [],
      coordinator: { reachable, url: this.coordinatorUrl },
      generatedAt: new Date().toISOString(),
    };
  }

  /** Cible valide : machine approuvée et non révoquée. Accepte l'id Connect OU le nodeId NOVPN
   *  (la cible envoyée au coordinateur est toujours le nodeId NOVPN). */
  private async resolveTarget(target: string | undefined): Promise<string> {
    if (!target) return "";
    const machines = await this.machines();
    const m = machines.find((x) => x.id === target || x.novpn?.nodeId === target);
    if (!m) throw Object.assign(new Error("Machine inconnue."), { status: 404 });
    if (m.revoked) throw Object.assign(new Error("Machine révoquée : cible interdite."), { status: 403 });
    if (!m.approved) throw Object.assign(new Error("Machine non approuvée : cible interdite."), { status: 403 });
    return m.novpn?.nodeId ?? m.id;
  }

  async enqueueTask(req: FleetTaskRequest): Promise<FleetTaskView> {
    if (!FLEET_TASK_TYPES.includes(req.type)) throw Object.assign(new Error("Type de tâche non autorisé."), { status: 400 });
    const target = await this.resolveTarget(req.target);
    // file.transfer : validation stricte, contenu jamais journalisé ni réémis
    if (req.type === "file.transfer") {
      const p = req.payload as Record<string, unknown>;
      const name = String(p.name ?? "");
      const content = String(p.content ?? "");
      if (!FILE_NAME_RE.test(name)) throw Object.assign(new Error("Nom de fichier invalide."), { status: 400 });
      if (content.length === 0) throw Object.assign(new Error("Contenu absent."), { status: 400 });
      const size = Buffer.byteLength(content, "base64") * 3 / 4 | 0;
      if (Buffer.byteLength(content) > MAX_TRANSFER_BYTES * 4 / 3) throw Object.assign(new Error("Fichier trop volumineux (>64 Mo)."), { status: 413 });
      const buf = Buffer.from(content, "base64");
      p.name = name;
      p.sha256 = createHash("sha256").update(buf as never).digest("hex");
      p.size = (buf as { byteLength: number }).byteLength;
      p.encoding = "base64";
    }
    const id = `fleet-${Date.now()}-${randomUUID().slice(0, 8)}`;
    const nonce = randomUUID() + randomUUID();
    await this.coordinator.enqueue({
      id,
      type: req.type,
      target,
      nonce,
      deadline: Date.now() + 10 * 60_000,
      payload: req.payload,
    });
    const entry: JournalEntry = { id, type: req.type, target, status: "queued", createdAt: new Date().toISOString() };
    this.journal.push(entry);
    void this.persistJournal();
    return { id, type: req.type, target, status: "queued", createdAt: entry.createdAt, done: false, cancelled: false };
  }

  async listTasks(): Promise<FleetTaskView[]> {
    let remote: Awaited<ReturnType<CoordinatorClient["listTasks"]>>["tasks"] = [];
    try { remote = (await this.coordinator.listTasks()).tasks ?? []; } catch { remote = []; }
    return remote
      .map((t): FleetTaskView => ({
        id: t.task.id,
        type: t.task.type,
        target: t.task.target ?? "",
        status: t.cancelled ? "cancelled" : t.done ? (t.error ? "error" : "done") : t.queued ? "queued" : "running",
        createdAt: "",
        done: t.done,
        cancelled: t.cancelled,
        error: t.error,
        result: t.chunks?.map((c) => c.data).join(""),
      }))
      .sort((a, b) => (b.id > a.id ? 1 : -1))
      .slice(0, 100);
  }

  async taskStatus(id: string): Promise<FleetTaskView> {
    const r = await this.coordinator.result(id);
    const chunks = r.chunks ?? [];
    const error = chunks.find((c) => c.final && c.error)?.error;
    return {
      id,
      type: "",
      target: "",
      status: error ? "error" : r.done ? "done" : "running",
      createdAt: "",
      done: r.done,
      cancelled: false,
      error,
      result: chunks.map((c) => c.data).join(""),
    };
  }

  async cancelTask(id: string): Promise<void> {
    await this.coordinator.cancel(id);
    const entry = this.journal.find((j) => j.id === id);
    if (entry) { entry.status = "cancelled"; void this.persistJournal(); }
  }
}

function safeRead(path: string): Buffer | undefined {
  try {
    // lecture synchrone acceptable au démarrage (petits fichiers PEM)
    return readFileSync(path);
  } catch {
    return undefined;
  }
}
