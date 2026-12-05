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
type AppMode = "LOCAL" | "CLOUD" | "HYBRIDE";

deployment?: {
  platforms: string[];                       // ex. ["linux-x64", "win-x64"]
  modes: { mode: AppMode; support: "required" | "supported" }[];  // OFFLINE est une capacité, pas un mode
  offlineCapable: boolean;                   // fonctionne sans aucune requête externe
  localDeps: string[];                       // ex. ["ollama"] pour AI Lab
  networkDeps: string[];                     // ex. ["tailscale", "mother-link"]
  install: { package: string; entry: string; sizeMiB: number };  // issu de build-local-all
  dataPath: string;                          // var/lib/mother/... (jamais écrasé)
  serviceState?: "running" | "stopped" | "unavailable";
  rollback: string;                          // ex. "restore mother-pop-os.bak-<ts>"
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

**Harmonisation** : l'ancien plan P1–P6 est remplacé par le plan **APP-01 → APP-07** (section
DESIGN 01 ci-dessous), qui le couvre intégralement :

| Ancien | Repris par |
|---|---|
| P1 (contrat `deployment`) | APP-01 + APP-02 |
| P2 (vue Applications locale) | APP-03 |
| P3 (inventaire multi-machines) | APP-05 |
| P4 (install/update/rollback local) | APP-04 |
| P5 (modes CLOUD/HYBRIDE) | APP-06 |
| P6 (badge OFFLINE) | APP-06 |
| — (config souhaitée par machine) | APP-07 |

Règles : aucune IA sur IONOS ; Quant reste sur 8766, Mother Link sur 8767 ; pas de synchro
bidirectionnelle incontrôlée des données ; rollback systématique avant toute mise à jour.

---

# DESIGN 01 — Application Manager (complète l'étude ci-dessus, même architecture)

Références lues : `ARCHITECTURE-APPLICATIVE-HYBRIDE.md`, `RELEASE-ENGINEERING-01.md`,
`src/core/modules/types.ts` + `registry.ts` (ModuleDescriptor V05 / ModuleInventoryEntry),
registre des machines V06 (`src/link/capabilities.ts` : MachineDescriptor, MachineState
`online|busy|degraded|offline`, JobCapability, CapabilityQuery). Aucune seconde architecture :
le gestionnaire est une **vue orchestrée** sur ces registres existants.

## 2.1 Catalogue applicatif

Source unique : le `ModuleRegistry` local (`/api/modules`), étendu du champ `deployment`.
Le catalogue = descripteurs des apps packagées par la chaîne qualifiée
(`build-local-all.mjs` → `stage-pop-os.sh` → manifeste `build-local-manifest.json`) :
Core, Desktop, Sonic Studio, Command Arcade.

**Trois états distincts, jamais confondus** :
- **planifié** : `state: "planned"` dans le registre (déclaré, non livré) ;
- **disponible** : paquet produit et vérifié dans le catalogue (peut être installé) ;
- **réellement installé** : `deployment.entry` présent sur disque + `INSTALLED.json` à jour
  (lu, jamais déduit du catalogue).

**Paquet global actuel vs installation applicative indépendante** : le paquet actuel
(`mother-pop-os-stage.tar.gz`) est un **paquet OS global** — il embarque Core + Desktop + Sonic +
Arcade atomiquement, sauvegarde/restaure toute l'application (`mother-pop-os.bak-<ts>`).
L'installation applicative indépendante (cible APP-04+) packagera **chaque app séparément**
(paquet + manifeste SHA256 par app, backup et rollback par app), tout en restant compatible
du paquet global pendant la transition.

## 2.2 Versions

- **Disponible** : version du paquet/catalogue (release) — champ `version` du descripteur + manifeste de build.
- **Réellement installée** : `etc/INSTALLED.json` + `dist/build-info.json` (sha) lus sur disque,
  jamais supposée depuis le catalogue. Écart affiché comme « mise à jour disponible ».

## 2.3 Configuration souhaitée par machine

Table `machines.json` (existant) étendue d'un bloc `apps` par machine :
`{ appId: { mode: "LOCAL"|"CLOUD"|"HYBRIDE", enabled: bool, pinnedVersion?: string } }`.
La configuration souhaitée est un **désir** ; elle ne produit aucun effet tant qu'elle n'est
pas appliquée par une opération d'installation/mise à jour explicite.

## 2.4 État réel des services

Croisement de trois sources, jamais confondues :
- `health()` du module (sonde locale) → `sain` / `degraded` ;
- heartbeat + `MachineState` V06 via Mother Link → machine `online|offline` ;
- `serviceState` remonté par le paquet installé.

**Distinction d'affichage obligatoire** : `SAIN` (health.ok && service running),
`INDISPONIBLE` (health.ok === false ou machine offline), `NON VÉRIFIÉ` (pas de sonde exécutée,
pas de heartbeat reçu — jamais affiché comme sain).

## 2.5 Modes

- **LOCAL** : app servie par la machine elle-même (défaut Alpha/Beta/Gamma).
- **CLOUD** : app servie par IONOS (web/API/auth/documents uniquement — **aucune IA sur IONOS**).
- **HYBRIDE** : UI locale + calcul distant (ex. traitements GPU déportés sur Gamma via V06).
- **OFFLINE** : capacité, pas un mode réseau — `offlineCapable: true` si l'app fonctionne sans
  aucune requête externe (Arcade et Sonic Studio déjà qualifiées 100 % hors ligne).

## 2.6 Dépendances et ressources

`dependencies` (modules) + `deployment.localDeps` (moteurs ex. ollama) + `networkDeps`
(tailscale, mother-link) + ressources (`cpu`, `ramMiB`, `gpuVramMiB`) comparées au
`MachineDescriptor` de la machine cible avant toute installation.

## 2.7 Installation, mise à jour, rollback

Rejoue la chaîne qualifiée PR #40 sur la machine cible : build vérifié → stage → install avec
vérification pré/post des 4 entrées → backup `mother-pop-os.bak-<ts>` → **rollback** = restaurer
le backup le plus récent (testé en recette).

**Encadrement des opérations distantes** (Mother Link mTLS 8767, jamais de shell arbitraire) :
- paquets transférés avec **manifeste SHA256 vérifié à réception** (rejet si écart, comme en local) ;
- **liste blanche d'opérations autorisées** : `install`, `update`, `activate`, `deactivate`,
  `rollback`, `status` — exécutées uniquement si la machine appelante possède la permission
  `app-manage` et la route dédiée Mother Link ; aucune commande libre, aucun accès au coffre,
  aucune inférence IA sur IONOS ;
- chaque opération distante est **auditée** (qui, quelle app, quel paquet, quel SHA, résultat).

## 2.8 Permissions de gestion

Réutilise le champ `permissions` du descripteur + ACL existantes : `modules-inventory` (voir),
`link-inspect` (état distant), nouvelle permission `app-manage` (installer/mettre à jour/
activer/rollback) — à ajouter au type `Permission` le moment venu. Un nœud distant n'exécute
que les opérations pour lesquelles la machine appelante est autorisée.

## 2.9 Application pilote : Command Arcade

Arcade est le pilote : paquet autonome (dist ~2,8 Mo, 12 musiques embarquées), 100 % OFFLINE,
données en localStorage (`tr9_tssr_*`), served sur `/arcade`. Premier lot APP-04 ciblera Arcade.

## Plan APP-01 → APP-07

| Lot | Contenu | Sortie |
|---|---|---|
| APP-01 | Étendre `ModuleDescriptor` avec `deployment` (optionnel, rétrocompatible) + permission `app-manage` | contrat typé, tests registre 444/444 toujours verts |
| APP-02 | Remplir `deployment` pour Core, Desktop, Sonic, **Arcade (pilote)** | descripteurs complets, health réels |
| APP-03 | Vue catalogue dans Settings Desktop : apps, version disponible vs installée, état SAIN/INDISPONIBLE/NON VÉRIFIÉ | recette 3250, états comparés au réel |
| APP-04 | Opérations Arcade pilotes : activer/désactiver, install/update/rollback local via chaîne PR #40 | recette isolée, rollback prouvé |
| APP-05 | Inventaire multi-machines (Alpha/Beta/Gamma) via Mother Link 8767 + registre V06 | matrice machine × app × état réel |
| APP-06 | Modes CLOUD/HYBRIDE pour apps web qualifiées (hors IA sur IONOS) + badge OFFLINE | recette cloud, test déconnexion |
| APP-07 | Config souhaitée par machine (`machines.json` + bloc apps) appliquée explicitement, audit des changements | doc + recette |

Contraintes : pas d'implémentation dans cette mission, production inchangée, aucune branche
supplémentaire, consolidation Windows Gamma non reprise.
