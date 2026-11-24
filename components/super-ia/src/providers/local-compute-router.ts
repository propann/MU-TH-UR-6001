// Routeur pur : aucune connexion, aucun lancement de processus, aucun fournisseur distant.
export type LocalRole = "mother" | "engineer" | "eye" | "artist" | "memory";
export interface LocalModel {
  id: string;
  digest: string;
  role: LocalRole;
  runtime: "ollama" | "comfyui";
  requiredRamMiB: number;
  requiredVramMiB: number;
  resident: boolean;
  validated: boolean;
}
export interface LocalNode {
  id: string;
  enabled: boolean;
  localVerified: boolean;
  observedAtMs: number;
  availableRamMiB: number;
  availableVramMiB: number;
  activeJobs: number;
  maxJobs: number;
  interactive: boolean;
  models: LocalModel[];
}
export interface LocalRequest {
  role: LocalRole;
  nowMs: number;
  embeddingDigest?: string;
}
export function routeLocalCompute(nodes: readonly LocalNode[], request: LocalRequest) {
  if (!Number.isFinite(request.nowMs)) throw new Error("Horloge invalide.");
  if (request.role === "memory" && !request.embeddingDigest) throw new Error("Empreinte du modèle d'embedding obligatoire.");
  const candidates = nodes.flatMap(node => node.models.map(model => {
    const rejected: string[] = [];
    if (!node.enabled || !node.localVerified) rejected.push("nœud non autorisé");
    const age = request.nowMs - node.observedAtMs;
    if (!Number.isFinite(age) || age < 0 || age > 30000) rejected.push("inventaire périmé");
    if (!model.validated || model.role !== request.role || !model.digest) rejected.push("modèle non qualifié");
    if ((request.role === "artist" ? "comfyui" : "ollama") !== model.runtime) rejected.push("moteur incompatible");
    if (request.role === "memory" && model.digest !== request.embeddingDigest) rejected.push("index incompatible");
    const resources = [node.availableRamMiB,node.availableVramMiB,model.requiredRamMiB,model.requiredVramMiB];
    if (resources.some(x => !Number.isFinite(x) || x < 0)) rejected.push("mesures invalides");
    if (!Number.isInteger(node.activeJobs) || node.activeJobs < 0 || !Number.isInteger(node.maxJobs) || node.maxJobs < 1 || node.activeJobs >= node.maxJobs) rejected.push("nœud occupé");
    // Les estimations représentent le coût additionnel du job (cache inclus).
    const ramReserve = node.interactive ? 4096 : 2048;
    if (node.availableRamMiB < ramReserve + model.requiredRamMiB) rejected.push("RAM insuffisante");
    if (node.availableVramMiB < model.requiredVramMiB) rejected.push("VRAM insuffisante");
    const score = rejected.length ? 0 : 100 + (model.resident ? 30 : 0) - node.activeJobs * 20 - (node.interactive ? 15 : 0);
    return {nodeId:node.id,modelId:model.id,digest:model.digest,runtime:model.runtime,eligible:rejected.length===0,score,rejected};
  })).sort((a,b)=>Number(b.eligible)-Number(a.eligible)||b.score-a.score||a.nodeId.localeCompare(b.nodeId)||a.modelId.localeCompare(b.modelId));
  return {selected:candidates.find(c=>c.eligible)??null,candidates,policy:"local-only" as const};
}
