import type { ModuleDescriptor, ModuleRegistry } from "./types.js";

/**
 * Déclaration des modules existants du monolithe Super IA, sans modifier leurs
 * implémentations. Sert de base au registre (V05) et à l'inventaire /api/modules.
 * Aucun secret : les sondes de santé restent superficielles.
 */
export function registerCoreModules(registry: ModuleRegistry): void {
  const modules: ModuleDescriptor[] = [
    {
      id: "chat",
      version: "0.20.0",
      state: "active",
      capabilities: [
        { id: "chat-complete", description: "Chat complétion/streaming SSE vers modèles locaux", permissions: ["chat"] },
        { id: "chat-models", description: "Catalogue des modèles locaux", permissions: ["chat"] },
      ],
      dependencies: ["model-router", "tool-guard", "memory"],
      permissions: ["chat"],
      health: () => ({ ok: true, detail: "routes /api/chat actives" }),
    },
    {
      id: "memory",
      version: "0.20.0",
      state: "active",
      capabilities: [
        { id: "memory-read", description: "Lecture des mémoires validées", permissions: ["memory-read"] },
        { id: "memory-propose", description: "Propositions soumises à validation humaine", permissions: ["memory-propose"] },
      ],
      dependencies: ["knowledge-store"],
      permissions: ["memory-read", "memory-propose"],
    },
    {
      id: "knowledge-store",
      version: "0.20.0",
      state: "active",
      capabilities: [
        { id: "vault-read", description: "Recherche plein texte dans le coffre (Markdown)", permissions: ["vault-read"] },
        { id: "vault-draft", description: "Brouillons Inbox, création exclusive", permissions: ["vault-draft"] },
      ],
      dependencies: [],
      permissions: ["vault-read", "vault-draft"],
    },
    {
      id: "speech",
      version: "0.20.0",
      state: "active",
      capabilities: [{ id: "speech-synth", description: "Synthèse vocale locale (Piper)", permissions: ["speech"] }],
      dependencies: [],
      permissions: ["speech"],
    },
    {
      id: "trading",
      version: "0.20.0",
      state: "active",
      capabilities: [{ id: "trading-read", description: "Suivi Quant Core en lecture seule (dry-run)", permissions: ["trading-read"] }],
      dependencies: ["quant-core"],
      permissions: ["trading-read"],
    },
    {
      id: "quant-core",
      version: "0.20.0",
      state: "active",
      capabilities: [{ id: "quant-read", description: "Rapports recherche Quant, aucun ordre", permissions: ["quant-read"] }],
      dependencies: [],
      permissions: ["quant-read"],
      health: () => ({ ok: true, detail: "lecture seule, MOTHER_QUANT_ENABLED requis" }),
    },
    {
      id: "mother-link",
      version: "0.20.0",
      state: "active",
      capabilities: [
        { id: "link-inspect", description: "Inventaire/inférence distante via mTLS (LAN)", permissions: ["link-inspect"] },
        { id: "job-queue", description: "File de tâches locale persistante bornée + worker simulé (V06)", permissions: ["link-inspect"] },
      ],
      dependencies: [],
      permissions: ["link-inspect"],
    },
    {
      id: "tool-guard",
      version: "0.20.0",
      state: "active",
      capabilities: [{ id: "tool-select", description: "Sélection par intention + refus serveur effectif", permissions: ["chat"] }],
      dependencies: ["chat"],
      permissions: ["chat"],
    },
    {
      id: "model-router",
      version: "0.20.0",
      state: "active",
      capabilities: [{ id: "model-select", description: "Routage local (Ollama) vs Mother Link selon disponibilité", permissions: ["chat"] }],
      dependencies: ["mother-link"],
      permissions: ["chat"],
    },
    {
      id: "diagnostics",
      version: "0.20.0",
      state: "active",
      capabilities: [{ id: "metrics", description: "Métriques et nœuds (/api/ai/*)", permissions: ["diagnostics"] }],
      dependencies: ["model-router"],
      permissions: ["diagnostics"],
    },
    {
      id: "modules",
      version: "0.20.0",
      state: "active",
      capabilities: [{ id: "modules-inventory", description: "Inventaire modules/capacités (/api/modules)", permissions: ["modules-inventory"] }],
      dependencies: [],
      permissions: ["modules-inventory"],
    },
  ];
  for (const module of modules) registry.register(module);
}
