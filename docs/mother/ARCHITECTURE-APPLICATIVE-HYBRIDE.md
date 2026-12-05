# Architecture applicative hybride — étude (ARCADE-RELEASE-02, 2026-12-03)

Branche `feat/arcade-release-01`. **Étude + maquette uniquement — aucune implémentation du gestionnaire.**
Aucun second registre ; extension du descripteur existant uniquement.

## LOT 2 — Mécanismes existants réutilisés
- **ModuleRegistry** (`ModuleDescriptor` V05) : id, version, state, capabilities, permissions, dependencies, health.
- **Registre de capacités V06** (`MachineDescriptor`) : ressources, state, load, sélection par capacité.
- **Mother Link** (mTLS 8766/8767) + **Mother Connect** (appairage) : transport inter-machines.
- Installateurs, packaging Desktop, build distributions, config par machine (`machines.json`, profils).

Distinction à maintenir : **configuration souhaitée** (désir de l'opérateur) ≠ **installation réelle**
(artefacts présents) ≠ **disponibilité** (nœud joignable) ≠ **état du service** (health réel).

## LOT 3 — Contrat applicatif proposé (extension de ModuleDescriptor, pas de nouveau registre)
Champ optionnel `deployment` sur `ModuleDescriptor` :
```ts
deployment?: {
  platforms: string[];            // ex. ["linux-x64","win-x64"]
  modes: ("local" | "remote" | "hybrid" | "online-only")[];
  localDeps: string[];            // moteurs locaux requis (ex. ["ollama"])
  networkDeps: string[];          // ex. ["tailscale","mother-link"]
  installSizeMiB: number;
  offlineCapable: boolean;
  dataPath: string;               // emplacement des données (scores, coffre…)
  serviceState?: "running" | "stopped" | "unavailable";  // état réel remonté
  resources: { cpu?: number; ramMiB?: number; gpuVramMiB?: number };
  health: string;                 // sonde (healthcheck existant)
  installProcedure: string;       // install / mise à jour / désinstallation
}
```

## LOT 4 — Cas d'utilisation étudiés
- **Arcade** : install locale complète (dist 2,8 Mo autonome) ; exécution navigateur ; scores en
  localStorage (`tr9_tssr_*`), persistés après redémarrage (vérifié) ; 100 % hors ligne (0 requête externe, cold start OK).
- **Sonic Studio** : iframe sandboxée same-origin `/sonic`, moteur Strudel dans le navigateur, assets
  embarqués (sonic-engine.html autonome) ; traitements lourds déportables vers nœuds GPU via V06.
- **Knowledge Studio** (réservé Beta, non modifié) : coffre Cloud canonique (vault read-only),
  lecture locale hors ligne, écriture hors ligne + conflits à étudier (hors périmètre).
- **AI Lab** : Ollama local par nœud + inférence distante via pont cloud (FLEET-02) ; sélection
  manuelle ou automatique via registre de capacités V06.
- **Photo Lab** : prévisualisation locale, traitements locaux (sharp/libraw) ou déportés GPU (Gamma).
- **File Explorer** : ressources locales + distantes selon permissions (ACL Tailscale + mTLS).

## LOT 5 — Maquette interface gestionnaire (Settings de Mother Desktop)
Tableau par application : machine sélectionnée · mode souhaité (local/distant/hybride) · version
installée · état réel du service · taille · dépendances · disponibilité hors ligne · mise à jour
disponible. Maquette textuelle uniquement — non implémentée.

## Plan d'implémentation progressif
1. Étendre `ModuleDescriptor` avec `deployment` (rétrocompatible, optionnel).
2. Remplir `deployment` pour Arcade + Sonic (déjà qualifiés hors ligne).
3. Connecter l'état réel (health existant) à l'UI Settings.
4. Ajouter la sélection de nœud pour AI Lab via le registre V06 existant.
5. Étendre aux autres applications après validation de chaque lot.
