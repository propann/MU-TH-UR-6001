# BASELINE-01 — État des lieux (2026-12-03, doc canonique, mission documentaire seule)

## 1. État Git réel
- HEAD local = distant `integration/nostromo-v2-unified` @ec7deff (poussé). 89 branches distantes, 48 déjà fusionnées dans la canonique (classe A).
- Working tree : 22 entrées non commitées — 5 fichiers suivis modifiés (BootSequence.tsx, styles.css, 3 scripts install pop-os : **travail utilisateur à préserver**) + 17 non suivis (16 icônes/favicon + mother-capabilities.manifest.json : **assets générés/identité**). Aucun secret détecté. Traitement proposé : conserver tel quel, commiter les icônes avec la prochaine livraison desktop ; ne rien reset/clean/stash.

## 2. Worktrees
- Principal `MU-TH-UR-6001-vibe` (canonique, dirty=22) ; `drestore` (feat/alpha-creative-finalisation @7e79487, propre, **intégré dans canonique**) ; `n06a-convergence` (feat/network-11-ionos @b004d18, propre). Aucun supprimé.

## 3. Classification branches (cherry/patch-id)
- **A** : 48 fusionnées. **B** : aucune équivalence stricte détectée (cherry: 0 '-' sur les 4 testées).
- **C (code utile absent)** : auth-02-activation (23), cloud-coolify-autonomy (35), network-11-ionos (23), network-10b/10a (23/22).
- **D/E (obsolète/risquée)** : `feat/sonic-lab-finition` (81 commits mais **49 948 suppressions** — branche ancienne, merge destructeur ; classe E, ne JAMAIS merger ; seuls ses 4 fichiers sonic-repl sont éventuellement à cherry-pick).

## 4. Sonic Studio — écart réel
- Canonique intègre déjà : moteur Strudel V4 réel, base `/sonic/`, CSP corrigée, persistance projets (Musique/*.md), PLAY/STOP/tempo/mixer OK, 0 erreur console.
- **Absents du canonique** : uniquement les 4 petites retouches de sonic-repl de sonic-lab-finition (build-embedded, index.html, test navigateur, vite.config) — à évaluer au cas par cas, aucune fonctionnalité majeure manquante.

## 5. Environnements
| Env | Version/SHA | Statut |
|---|---|---|
| Production locale 3230 | SHA **inconnu** (install `~/.local/share/mother-pop-os`, pas un dépôt Git) | healthz 200, PID 4714 |
| Recette 3250 | canonique @ec7deff | healthz 200, SUPERIA_HOME isolé |
| IONOS | dernier SHA connu 922c1f2, non vérifiable (pas d'accès shell) | inchangé |
| Dépôt dev | canonique @ec7deff | propre sauf travaux utilisateur |

## 6. Matrice des 3 outils (code intégré / tests / recette / prod)
- **Knowledge Studio** : intégré (KS-01/02), tests 24/24, recette Chromium OK (Mermaid SVG, YAML, liens préservés) ; prod 3230 = ancienne version (pré-KS).
- **Sonic Studio** : intégré, recette OK (PLAY/STOP, persistance) ; prod ancienne.
- **Mother Watch** : intégré, recette OK (flux FR réel, dédoublonnage, états, note de lecture) ; prod ancienne.
- **Bloquants** : SHA de production non identifiable (à relever), IONOS inaccessible (clé admin requise), 3 branches cloud en attente coordination ChatGPT.

## 7. Gouvernance
AGENTS.md à jour (RELEASE FREEZE, SINGLE ENGINEER, registre). MES 1.0 à intégrer dans les docs canoniques existantes (pas de nouvelle arborescence). Rapports obsolètes : docs/migration/mother-os-v2/rapports historiques = instantanés.

## Recommandations
1. Relever le SHA déployé en 3230 (ajouter un endpoint /api/version ou lire les métadonnées d'installation).
2. Classer sonic-lab-finition en E (archive), ne pas merger.
3. Intégrer C (auth-02, network-10b/10a/11) après revue, cloud-coolify-autonomy avec ChatGPT.
4. Conserver les 22 entrées locales jusqu'à livraison desktop dédiée.
