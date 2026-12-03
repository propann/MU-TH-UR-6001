# Application Manager — étude technique et plan progressif (2026-12-03)

Étude uniquement — **aucune implémentation**. Aucun nouveau framework, aucune modification de production.
S'appuie sur l'étude existante `ARCHITECTURE-APPLICATIVE-HYBRIDE.md` (ARCADE-RELEASE-02) et la chaîne
de packaging fiabilisée par RELEASE-ENGINEERING-01 (PR #40).

## 1. Mécanismes existants réutilisés (inventaire)

| Besoin | Composant existant | Fichier |
|---|---|---|
| Registre des applications/modules | `ModuleRegistry` V05 (`ModuleDescriptor` : id, version, state, capabilities, permissions, dependencies, health) | `components/super-ia/src/core/modules/registry.ts`, `types.ts`, `planned-modules.ts` |
| Inventaire exposé | `/api/modules` (state + health réels) | `src/web/server.ts` |
| Registre des machines | `MachineDescriptor` V06 (arch, GPU, modèles, capabilities, load, state, permissions) | `src/link/capabilities.ts` |
| Transport inter-machines | Mother Link mTLS (8767 ; 8766 réservé Quant) + Mother Connect (appairage, heartbeats) | `components/mother-link/registry.go`, `src/link/` |
| Packaging reproductible | `build-local-all.mjs` + `stage-pop-os.sh` + `install-pop-os-user.sh` (4 modules vérifiés, backup `bak-*`, rollback documenté) | `components/super-ia/scripts/`, `install/pop-os/` |
| Manifeste de build | `dist/build-info.json` (sha, version, canal) + `etc/VERSION.json` + `etc/INSTALLED.json` | install |

Distinction maintenue (héritée de l'étude hybride) : **configuration souhaitée** ≠ **installation
réelle** ≠ **disponibilité du nœud** ≠ **état réel du service**.

## 2. Contrat proposé (extension rétrocompatible, pas de nouveau registre)

Extension optionnelle de `ModuleDescriptor` (champ `deployment`, déjà proposé dans l'étude hybride) :

```ts
deployment?: {
  platforms: string[];                       // linux-x64, win-x64…
  modes: ("LOCAL" | "CLOUD" | "HYBRIDE" | "OFFLINE")["required" | "supported"][];
  localDeps: string[];                       // ex. ["ollama"] pour AI Lab
  networkDeps: string[];                     // tailscale, mother-link
  install: { package: string; entry: string; sizeMiB: number };  // issu de build-local-all
  dataPath: string;                          // var/lib/mother/... (jamais écrasé)
  serviceState?: "running" | "stopped" | "unavailable";
  rollback: string;                          // "restore mother-pop-os.bak-<ts>"
}
```

État par machine : croisement de `ModuleRegistry.inventory()` (local) et du registre V06 +
heartbeats Mother Link (distant). Une app est « installée » sur une machine si son `deployment.entry`
existe sur disque (vérification identique à install-pop-os-user.sh) ; « active » si health.ok.

## 3. Les 7 opérations par machine

1. **Voir les applications** : `/api/modules` local + inventaire distant via Mother Link pour chaque machine joignable.
2. **Version installée** : `etc/INSTALLED.json` + `dist/build-info.json` (sha) côté local ; champ `version` du descripteur.
3. **Installer / mettre à jour** : rejouer la chaîne RELEASE-ENGINEERING-01 sur la machine cible (stage tarball signé/manifesté), via Mother Link pour les machines distantes ; backup automatique avant mise à jour.
4. **Local vs distant** : mode LOCAL = service sur la machine locale ; CLOUD = servi par IONOS (hors IA) ; HYBRIDE = UI locale + calcul distant (ex. Sonic lourd sur Gamma) ; OFFLINE = fonctionne sans réseau (Arcade, Sonic autonome qualifiées 100 % hors ligne).
5. **Activer / désactiver** : `state` du ModuleRegistry (`active`/`disabled`) + arrêt/relance du service local ; jamais de suppression de données.
6. **État réel** : `health()` du module + heartbeat machine + `serviceState` — jamais un état supposé.
7. **Rollback** : restaurer le `mother-pop-os.bak-<ts>` le plus récent (procédure testée en recette) ; côté distant, même mécanisme via le paquet de la version précédente.

## 4. Plan d'implémentation progressif

| Phase | Contenu | Dépendances | Validation |
|---|---|---|---|
| P1 | Étendre `ModuleDescriptor.deployment` (optionnel) + remplir Arcade, Sonic, Desktop, Core | aucune | tests registre existants (444/444) |
| P2 | Vue « Applications » dans Settings Desktop : liste locale + état réel health | P1 | recette 3250, comparaison état affiché/réel |
| P3 | Inventaire multi-machines via Mother Link 8767 + registre V06 (Alpha, Beta, Gamma) | P1, machines appairées | matrice machine × app × état réel |
| P4 | Install/update/rollback local automatisé via la chaîne packaging (boutons grisés hors LOCAL) | P2, PR #40 | recette isolée, rollback testé |
| P5 | Modes CLOUD/HYBRIDE pour les apps qualifiées (hors IA sur IONOS) | P3, déploiement IONOS | recette cloud |
| P6 | OFFLINE : badge par app selon `offlineCapable`, test déconnexion | P2 | test sans réseau |

Règles : aucune IA sur IONOS ; Quant reste sur 8766, Mother Link sur 8767 ; pas de synchro
bidirectionnelle incontrôlée des données ; rollback systématique avant toute mise à jour.
