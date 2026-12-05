# Consignes du dépôt unifié

## Addendum P1 — convergence (proposition à qualifier)

Les règles de sécurité P0 et les autorisations opérateur restent prioritaires. La cible est `main` stable et `develop` intégration ; l'ancienne canonique reste conservée jusqu'à validation de son archivage. Les sections historiques ci-dessous décrivent des décisions antérieures et ne doivent pas être utilisées pour créer de nouvelles branches ou déclencher un déploiement. Voir GIT-WORKFLOW.md et RELEASE-POLICY.md. Les missions concurrentes autorisées doivent réserver des périmètres disjoints. Aucun changement de production, de visibilité ou suppression distante dans ce lot.

Ce dépôt privé rassemble les composants du projet, avec autorisation explicite
d’Azoth le 21 novembre 2026. Leur source est dans `components/` ; modifier cette
source, pas les liens `services/`. Lire les consignes du composant concerné.

Préserver les modifications utilisateur. Travailler sur une branche ; publier
sur main uniquement lorsqu’Azoth le demande. Aucun effacement d’un ancien dépôt
ni réécriture d’historique n’est nécessaire pour cette migration.

Ne jamais versionner secrets, `.env` réels, identifiants REST, modèles, bases,
historiques de chat, sauvegardes ou caches. Les notes du coffre Drive restent
hors Git par défaut. Toute demande ultérieure d’archivage de notes doit recevoir
un filtrage spécifique ; Drive reste la source de synchronisation du coffre.
Les brouillons IA ne vont que dans Inbox/, sans écraser les conflits.

Quant Core : lecture seule depuis le bridge, aucune commande financière pendant
les tests, dry-run conservé. Ne jamais démarrer tous les services pour un test.
Commentaires et documentation opérateur en français, contrôles les plus ciblés
possibles, Bash syntax-check et `git diff --check` avant publication.

## Frontières de l'architecture — décision du 28 novembre 2026

Obsidian + SuperIA Bridge est la finalité utilisateur. Mother Link est uniquement le transport et la supervision des moteurs IA locaux. Mother/SuperIA orchestre les capacités ; Sonic Lab, Quant Core et Az-N8N gardent leurs responsabilités et leurs recettes propres. Aucune inférence IA externe, même gratuite, ni fallback cloud dans la cible. Préserver les données historiques et les protections indépendantes lors du retrait des anciens adaptateurs. Ne pas mélanger les chantiers ni déclarer qualifié un module non testé physiquement. Lire docs/mother/CONTRATS-MODULES.md et docs/mother/PLAN-LIVRAISON-2026-11-28.md avant toute intégration transversale.

## Finalité Mother OS V2 (30 novembre 2026)
Environnement numérique personnel de travail, de connaissance, de création et d'ingénierie. Obsidian est remplacé progressivement par Mother Memory (V08) ; le bridge reste disponible pendant la transition et Google Drive n'est la référence des notes que durant cette transition — Mother devient ensuite autonome dans la gestion de ses données. Nouvelles applications : Asset Store (V14), Photo Lab (V15), Darkroom (V16), Creative Lab (V17). Voir docs/migration/mother-os-v2/ROADMAP-MOTHER-V2.md. Originaux numériques jamais en Git. Invariants inchangés : inférence 100 % locale, Quant read-only/dry-run, mTLS Mother Link, auth LAN, Tool Guard.

**RC1 publiée le 30 novembre 2026** : `integration/mother-os-v2` + tag `v2.0.0-rc.1`. 353/353 tests, smokes Chromium OK, coffre SuperIA-Vault monté lecture seule (sha256 vérifiés). Voir docs/migration/mother-os-v2/MOTHER-V2-STATUS.md. Ne pas fusionner main/develop ; ne pas déclarer V2 stable.

**RC2 publiée le 1er décembre 2026** : `integration/mother-os-v2-rc2` + tag `v2.0.0-rc.2`. 363/363 tests. Sonic Studio autonome dans Desktop (route `/sonic`, CSP dédiée `unsafe-eval` scoping, recette Chromium 12/12), Vault Doctor corrigé (cycle backup→clean→restore 12/12), installateur dual mode (systemd + utilisateur sans sudo), distributions re-signées avec Sonic embarqué, staging 3230 mis à jour avec backup/rollback (coffre réel read-only, identité et index préservés). Voir docs/migration/mother-os-v2/rapports/RC2-OBSIDIAN-INDEPENDENCE.md.

## Référentiel NOSTROMO (ajout 2026-12-01, branche docs/nostromo-foundation)

Le dossier `docs/design/nostromo-foundation/` (branche `docs/nostromo-foundation`) est le référentiel de coordination commun : NOSTROMO-MANIFESTO, MOTHER-HIG, PRESENCE-VECTOR-VOICE, missions NOSTROMO-01 (PC fixe) / NOSTROMO-02 (ThinkPad), COORDINATION. Règles actives : identité originale (aucune ressource du film Alien distribuée), design tokens uniques (`tokens.css`), composants vectoriels SVG natifs data-driven, états de présence déterminés par le backend uniquement, voix locale facultative OFF par défaut, aucun faux indicateur, aucune fusion auto main/develop, aucun force-push. Voir aussi `docs/design/` (DESIGN-TOKENS, ACCESSIBILITY, KEYBOARD-SHORTCUTS, USABILITY-TESTS…) et `docs/mother/` (INSTALLED-VERSIONS, LEGACY-DECOMMISSION, rapports).

## Consolidation Git NOSTROMO-04C (2026-12-01)

60 branches distantes inventoriées ; branche commune `integration/nostromo-v2-unified` (base `feat/mother-nostromo-foundation` @ 560ff08 + correctifs Cloud/sécurité non conflictuels, 414/414 tests). Cible : 6–8 branches permanentes (voir `GIT-WORKFLOW.md`). Sauvegarde : bundle vérifié + tags `archive/*`. Aucune branche distante supprimée sans validation opérateur (`BRANCH-CONSOLIDATION-PLAN.md`). Profils de déploiement : `DEPLOYMENT-PROFILES.md`. Règles inchangées : aucun force-push, aucun merge main/develop, aucun secret dans Git.

## NOSTROMO-05A (2026-12-02, integration/nostromo-v2-unified)

Autonomie : Mother démarre et fonctionne sans Internet (recette namespace réseau isolé + navigateur DNS bloqué, zéro requête externe). Identité Mother CORE (SVG originaux dans `apps/mother-desktop/public/icons/`, favicon lié). Séquence de démarrage vectorielle à étapes réelles (BootSequence, sans temporisation décorative, reduced-motion OK). Stockage documentaire local versionné confirmé (`/api/docs/versions`). V19 Memory UX intégré sans dégrader Command Deck. 415/415 tests. Vague 1 de 35 branches proposée pour suppression dans BRANCH-INVENTORY.md — EN ATTENTE validation opérateur, toutes taguées archive/*.

## GOUVERNANCE-01 (2026-12-03, branche canonique integration/nostromo-v2-unified)

Règles impératives pour tous les agents, sans exception :

1. **Aucune nouvelle branche sans autorisation explicite de l'opérateur.** Branche de travail canonique : `integration/nostromo-v2-unified` (base identifiée CONSOLIDATION-01 : c822745).
2. Aucun fork fonctionnel d'un module existant ; réutilisation obligatoire des composants existants.
3. Aucun nouveau framework sans justification et validation opérateur.
4. Aucun rapport dans une branche dédiée : documentation et tests sur la même branche que le code.
5. Vérification Git (`git fetch`, `git status`, SHA courant) avant chaque mission.
6. Aucun écrasement du travail d'un autre agent ; aucun force-push ; aucune suppression de branche sans validation opérateur.
7. Aucun déploiement automatique non autorisé ; productions 3210/3230, Tailscale/ACL, recette isolée 3250 à préserver.
8. Registre partagé des missions/périmètres/commits : section « REGISTRE DES MISSIONS » ci-dessous, tenue à jour à chaque livraison (mission, branche, SHA, résultat, anomalies, blocages).

### REGISTRE DES MISSIONS (canonique)
| Mission | Branche | SHA | Résultat | Anomalies/blocages |
|---|---|---|---|---|
| CONSOLIDATION-01 | docs/consolidation-01 | 0a87107 | cartographie OK | base convergence = c822745 |
| KNOWLEDGE-STUDIO-01 (Beta) | integration/nostromo-v2-unified | (ce commit) | moteur Markdown : frontmatter YAML + blocs Mermaid ajoutés, Reader métadonnées+diagrammes, tests 22/22 OK | LOT 2/4/5 explorateur+éditeur+articles : audit fait, améliorations incrémentales à poursuivre |
| ALPHA FINALISATION-01 | integration/nostromo-v2-unified | (ce commit) | Sonic : persistance projets (Musique/*.md via /api/docs, enregistrer/rouvrir OK, 0 erreur console) ; Watch : flux réel FR (3 articles, langue fr détectée), dédoublonnage (2e refresh skipped=3), lus/favoris OK, note de lecture dans le coffre OK ; tests 22/22 | port non 80/443 refusé par le moteur Watch (SSRF, correct) ; STOP sonic non retesté visuellement |
| KNOWLEDGE-STUDIO-02 (Beta) | integration/nostromo-v2-unified | (ce commit) | Mermaid: vrai rendu SVG sécurisé (graph TD/LR, React sans HTML brut, autres syntaxes = source étiquetée) ; renommage avec préservation des wikilinks/liens relatifs (testé) ; recette Chromium: SVG 3 nœuds, YAML, tableau, wikilink OK, 0 erreur ; tests 24/24 | LOT 2 modes éditeur 3 états : Writer existant + preview, à affiner en V2 |
| GOVERNANCE-01 / CONSOLIDATION-02 | integration/nostromo-v2-unified | 8fbed53+ | LOT 0 (gouvernance) + LOT 1 (recette 3250 isolée de ~/.superia, sauvegardée, baseline 10/10) + LOT 2 partiel : alpha-creative-finalisation @7e79487 intégré (build OK, tests 10/10, recette 3250: desktop/sonic/arcade/healthz/models 200) | auth-02-activation, cloud-canonical-desktop, cloud-coolify-autonomy : BLOQUÉS (touchent components/mother-cloud/, coordination ChatGPT requise) ; LOT 4/5 non exécutés (attente opérateur) |

## Gouvernance Cloud (CLOUD-HARDENING-01, 2026-12-03)

- Une seule application Coolify Mother (ID 8, UUID y114azzk2mof33m88id7qfaj) : jamais de seconde app.
- Une seule branche canonique de convergence : `integration/nostromo-v2-unified` ; une seule version de production identifiée (SHA consigné dans CONSOLIDATION-02.md).
- Aucun déploiement concurrent ; aucun rapport dans une branche dédiée ; aucun développement parallèle d'une fonction existante.
- Réservation obligatoire du périmètre d'intervention (Cloud = IONOS app ID 8 + configs IONOS) ; vérifier `git fetch` + état des branches avant chaque opération.
- Correctifs réseau Cloud : label `traefik.docker.network=coolify` obligatoire sur mother-gateway (test de non-régression dans components/mother-cloud/tests/).
- Secrets : `.env` IONOS en 640 root:9999 ; jamais de secret dans Git, logs ou rapports.
- Sauvegardes : archive chiffrée en intégrité sha256 + copie hors serveur + restauration vérifiée en isolé avant déclaration de fonctionnement.
- **Aucune intelligence artificielle sur IONOS (règle non négociable, 2026-12-03)** : IONOS héberge exclusivement applications Web, API, authentification, documents/Memory, stockage, orchestration, routage, files de tâches et sauvegardes. Interdit sur IONOS : Ollama, modèles de langage, moteurs d'embeddings, de vision, de génération d'images, moteurs audio IA, et tout basculement automatique vers une API IA externe. Toutes les inférences s'exécutent sur les machines personnelles (Alpha, Beta, Gamma). Si aucun moteur local autorisé n'est disponible, afficher clairement l'indisponibilité — jamais de substitution silencieuse. Ollama reste strictement en loopback sur chaque machine.

## RELEASE FREEZE (2026-12-03, directive opérateur)

Objectif : livrer une première version stable utilisable, plus d'extension. Périmètre prioritaire : **Knowledge Studio**, **Sonic Studio**, **Mother Watch**.

Répartition : ALPHA = Sonic Studio, Mother Watch, infrastructure/livraison Cloud, moteurs IA existants. BETA = Knowledge Studio, Mother Memory, lecture/écriture Markdown, recherche documentaire, notes/articles. Périmètres distincts, non chevauchants.

Règles immédiates : aucune nouvelle branche, aucun nouveau module/framework, aucune duplication, réutilisation des contrats/moteurs existants, intégration progressive des corrections qualifiées, Mother Cloud maintenue fonctionnelle, données réelles préservées, anomalies documentées sans nouveau chantier. Gel de fin de mission : tests + vérification réelle + intégration + doc canonique + push, puis libération du périmètre et arrêt — ne pas enchaîner spontanément. Consolidation finale / nettoyage Git / MOTHER V2 STABLE confiés ensuite à un agent unique.

## SINGLE ENGINEER (2026-12-03, directive opérateur)

Développement centralisé sur Pop!_OS fixe (Mother Beta). **Vibe = unique agent de développement actif** ; ChatGPT = direction technique/études/préparation de missions/analyse ; opérateur = validation des orientations et livraisons. Anciennes réservations Alpha/Beta à réconcilier après vérification de l'arrêt des autres agents et sauvegarde de leurs travaux.

Règles : une seule mission active à la fois, déclenchée explicitement ; aucune nouvelle branche sans autorisation ; aucun chantier spontané, aucun nouveau module, aucun développement parallèle, aucun force-push, aucun écrasement de travaux locaux ; réutilisation systématique du code existant ; tests obligatoires avant intégration ; rapport précis en fin de mission puis arrêt. Branche conservée jusqu'à la consolidation finale : `integration/nostromo-v2-unified` (dernier commit connu 6e8a813). Feuille de route (non autorisée d'office) : 1) Knowledge Studio 2) Sonic Studio 3) Mother Watch 4) qualification conjointe 5) gel 6) consolidation Git 7) dette technique 8) documentation 9) Mother Engineering Standard 10) Mother V2 Stable.

## MES 1.0 — Mother Engineering Standard (2026-12-03, appliqué)

Règles consolidées (suppriment les contradictions historiques Alpha/Beta ; SINGLE ENGINEER prime) :
- Un développeur actif (Vibe), une mission active, aucun élargissement spontané de périmètre.
- Aucune branche spontanée ; branche canonique `integration/nostromo-v2-unified` ; cible finale : main (production stable) + develop (intégration qualifiée) + 1 branche de mission max.
- Aucun nouveau module sans autorisation ; réutilisation systématique du code existant.
- Commits atomiques en **Conventional Commits** (`type(scope): sujet`, ex. `fix(gateway): …`, `docs(mother): …`) ; tests obligatoires avant intégration ; diff relu ; documentation proportionnée ; clôture explicite de chaque mission.
- Aucun force-push, aucune suppression de branche/worktree sans autorisation opérateur.

### Definition of Done commune (grille MES)
1. Besoin satisfait. 2. Périmètre respecté. 3. Build réussi. 4. Tests réussis. 5. Fonctionnalité réelle vérifiée. 6. Données préservées. 7. Diff relu. 8. Documentation actualisée. 9. SHA identifiable. 10. Mission clôturée. — Production : + sauvegarde, rollback, validation réelle.

## Livraison progressive (CONTINUOUS DELIVERY, 2026-12-03)

Principe : déployer progressivement chaque outil qualifié et intégré (branche mergée + tests + CI),
sans attendre la finalisation de tous les autres. Ne jamais déployer de branche expérimentale.

### Release Cloud 2026-12-03 — SHA 0f2a65c (develop)
| Outil | Version intégrée | Version déployée (prod IONOS app ID 8) | URL | État réel | Dernière qualification |
|---|---|---|---|---|---|
| Mother Desktop | develop 0f2a65c | core 0f2a65c / gateway 5b370b1 | https://app.example.org/desktop/ | 200, Command Deck OK | Chromium 2026-12-03 |
| Command Arcade | develop 0f2a65c (PR #16/#19) | core 0f2a65c | https://app.example.org/arcade | 200, jeu lancé depuis HTTPS, 0 erreur | harnais 12/12 + Chromium prod |
| Sonic Studio | develop 0f2a65c | core 0f2a65c | /sonic | 200 | build sonic OK |
| Core/Storage | develop 0f2a65c | healthy | /healthz | 200 | docker ps healthy |
| Traefik | label traefik.docker.network=coolify | compose déployé | — | vérifié sur conteneur | CLOUD-RECOVERY-01 |

Sauvegarde pré-release : mother-backup-pre-cd-20261203-133645.tar.gz. Rollback : tags image précédents + compose up -d.
Vérifié : auth 401/200, volumes persistants (non touchés), /desktop/ 200, /arcade 200, jeu lancé en Chromium depuis HTTPS.

## USER ACCEPTANCE & CONTINUOUS DELIVERY (règles permanentes MES, 2026-12-03)

### Livraison progressive
- Chaque avancée fonctionnelle importante doit être accessible à l'opérateur pour validation réelle,
  sans attendre la finalisation de tous les modules.

### Recette utilisateur — deux canaux
- **STABLE** : production qualifiée.
- **RECETTE** : version candidate accessible à l'opérateur, privée, authentifiée, isolée de la
  production, identifiable par son SHA. Réutiliser les infrastructures existantes.
- Aucune écriture expérimentale dans les données de production.

### À chaque livraison, fournir systématiquement
- Nom de l'outil · URL directement accessible · SHA réellement exécuté · fonctionnalités à tester ·
  limites connues · scénarios de recette · procédure de retour arrière.

### Cycle de validation
Développement → tests techniques → intégration → mise à disposition → recette utilisateur →
corrections éventuelles → validation stable. Ne pas maintenir inutilement des branches après
intégration (tag archive/* avant suppression). Beta coordonne les déploiements Cloud.

### Priorités actuelles
- Arcade : production disponible (0f2a65c), recette utilisateur en cours.
- Knowledge/Memory : terminer la bascule documentaire.
- AI Lab : raccorder les moteurs distants (pont FLEET-02, credential de service opérateur).
- Sonic Studio : rendre la prochaine version candidate accessible à l'opérateur.

### Feuille de route différée (documenter sans développer)
- THEME-SYSTEM-01 : thèmes de couleurs globaux.
- FILE-EXPLORER-01 : explorateur distribué.
- APPLICATION-MANAGER : installation sélective par machine.

### Dépôt PUBLIC — règles anti-fuite (tous agents, P0)
- Ce dépôt est public : **aucune IP réelle** (cloud, Tailscale, LAN), **aucun domaine opérationnel**,
  **aucun email personnel**, **aucun nom de machine interne**, **aucune capture d'écran à contenu personnel**,
  **aucune clé/secret** ne doit y être committé. Utiliser les plages TEST-NET (192.0.2/198.51.100/203.0.113)
  et example.com/example.invalid.
- Les rapports d'audit détaillés et documents d'infrastructure restent **locaux** (hors dépôt) ou dans
  l'espace privé Nostromo (Memory Cloud) — cf. docs/mother/PUBLIC-REPO-SECURITY-01.md.
- Avant chaque commit : `git config core.hooksPath .githooks` (une fois) puis le pre-commit bloque
  automatiquement (gitleaks + scripts/security/scan-public-safety.mjs --staged).
- La CI `public-safety` scanne chaque PR (diff) et bloque la fusion en cas de fuite.
- En cas de fuite accidentelle : ne pas réécrire l'historique seul — notifier l'opérateur (visibilité,
  rotation des secrets exposés, git-filter-repo sur copie isolée uniquement avec autorisation).
