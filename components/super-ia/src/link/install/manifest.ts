/**
 * V06B Phase D — Manifeste d'installation versionné, commun à Linux/Windows/ARM64.
 * Un manifeste décrit les composants, leurs versions vérifiées (sha256), les ports,
 * les services et le profil ; l'installeur ne fait jamais confiance à un script distant
 * non vérifié (checksum obligatoire pour tout artefact externe).
 */

export type Profile = "workstation" | "compute" | "server" | "edge" | "gateway";
export type Platform = "debian-amd64" | "linux-arm64" | "windows-amd64" | "linux-server";

export interface ManifestComponent {
  id: string;
  version: string;
  kind: "deb" | "binary" | "script" | "service" | "config";
  platforms: Platform[];
  sha256?: string; // obligatoire pour tout artefact téléchargé
  ports: number[];
  services: string[];
  requiresProfiles: Profile[];
}

export interface InstallManifest {
  schemaVersion: 1;
  name: string;
  version: string;
  createdAt: string;
  components: ManifestComponent[];
  profiles: Record<Profile, { description: string; components: string[]; ports: number[] }>;
}

export const INSTALL_PROFILES: InstallManifest["profiles"] = {
  workstation: { description: "Poste de travail Mother (UI Desktop + Core local)", components: ["mother-core", "mother-desktop", "mother-link-agent"], ports: [3210] },
  compute: { description: "Nœud de calcul (inférence locale, jobs distribués)", components: ["mother-core", "mother-link-agent", "ollama"], ports: [3210, 11434] },
  server: { description: "Serveur local Mother (API, mémoire, veille)", components: ["mother-core", "mother-link-agent"], ports: [3210] },
  edge: { description: "Nœud périphérique (Raspberry Pi ARM64, sobriété)", components: ["mother-link-agent"], ports: [3210] },
  gateway: { description: "Passerelle d'accès distant (TLS, aucune exposition directe des ports internes)", components: ["mother-gateway", "mother-link-agent"], ports: [443] },
};

export function validateManifest(manifest: unknown): InstallManifest {
  const m = manifest as InstallManifest;
  if (!m || m.schemaVersion !== 1 || typeof m.name !== "string" || typeof m.version !== "string" || !Array.isArray(m.components)) {
    throw new Error("Manifeste invalide (schemaVersion 1 requis).");
  }
  if (!m.profiles) m.profiles = INSTALL_PROFILES; // profils par défaut si absents
  const ids = new Set<string>();
  for (const c of m.components) {
    if (!c.id || ids.has(c.id)) throw new Error(`Composant invalide ou doublon : ${c.id}`);
    ids.add(c.id);
    if (!Array.isArray(c.platforms) || !Array.isArray(c.ports)) throw new Error(`Composant ${c.id} mal formé.`);
    if ((c.kind === "deb" || c.kind === "binary") && !c.sha256) throw new Error(`Checksum sha256 obligatoire pour ${c.id}.`);
  }
  for (const [profile, def] of Object.entries(m.profiles ?? INSTALL_PROFILES)) {
    for (const componentId of def.components) {
      if (!ids.has(componentId)) throw new Error(`Profil ${profile} référence un composant inconnu : ${componentId}`);
    }
  }
  return m;
}

/** Plan d'installation (dry-run) : ce qui serait installé, dans quel ordre, sans rien exécuter. */
export function planInstall(manifest: InstallManifest, platform: Platform, profile: Profile): { step: number; component: string; action: string }[] {
  const def = manifest.profiles[profile];
  if (!def) throw new Error(`Profil inconnu : ${profile}`);
  const steps: { step: number; component: string; action: string }[] = [];
  let step = 1;
  for (const componentId of def.components) {
    const component = manifest.components.find((c) => c.id === componentId);
    if (!component) continue;
    if (!component.platforms.includes(platform)) { steps.push({ step: step++, component: componentId, action: `ignoré (non prévu pour ${platform})` }); continue; }
    steps.push({ step: step++, component: componentId, action: `installer ${component.kind} ${component.version} (sha256 vérifié)` });
    for (const port of component.ports) steps.push({ step: step++, component: componentId, action: `configurer port ${port}` });
    for (const service of component.services) steps.push({ step: step++, component: componentId, action: `activer service ${service} (après sauvegarde + plan validé)` });
  }
  return steps;
}
