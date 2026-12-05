import type { AiConnection } from "./types.js";

// These are local role presets, not independent engines or guarantees of availability.
// Actual inference is selected and authorized by the Mother chat node pool.
const roles = [
  ["ollama-local", "Mother — assistant local", "Assistant généraliste", "qwen3:8b"],
  ["engineer-local", "Engineer — développement", "Ingénierie logicielle", "engineer-qwen2.5-coder-7b-q4km:latest"],
  ["eye-local", "Eye — vision", "Analyse visuelle", "eye-qwen2.5-vl-7b-q4km:latest"],
] as const;

export function defaultConnections(now = new Date().toISOString()): AiConnection[] {
  return roles.map(([id,label,role,model]) => ({
    id, label, role, model, kind:"local-endpoint", providerId:"ollama",
    enabled:id==="ollama-local", authMode:"none", args:[], requiredEnv:[],
    baseUrl:"http://127.0.0.1:11434",
    notes:"Rôle local ; modèle soumis au catalogue vérifié de Mother.",
    createdAt:now, updatedAt:now
  }));
}
export const connectionCatalog = defaultConnections();
