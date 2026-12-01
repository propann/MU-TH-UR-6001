# Programme de missions Vibe — Mother OS V2
Date : 2026-11-30. Ordre de travail proposé, hors production. Vibe externe est un atelier distinct : ne jamais retirer le verrou local-only de Mother. L'utilisateur doit autoriser l'envoi du code privé sélectionné à Mistral ; aucun secret, coffre, données privées ou historique de conversation. Utiliser un clone de travail isolé, sans montage des données de production, sans accès Docker privilégié et sans credentials Git en écriture pour l'agent. L'opérateur garde commit/push et validation. PAYG désactivé ; vérifier consommation et version CLI avant chaque campagne. Pas d'objectif de dépenser tout le quota.

## Contexte obligatoire
Lire AGENTS.md, les consignes composants concernés, docs/migration/mother-os-v2/{ETUDE-PROFONDE-MIGRATION,ARCHITECTURE-CIBLE,PLAN-MIGRATION,PASSATION-2026-11-30}.md, docs/mother/CONTRATS-MODULES.md et PLAN-LIVRAISON-2026-11-28.md. La cible web est une proposition de migration, non une autorisation de changer la production. Base RC5 6cda37e47bd8e772585f82f9036ea7871b8bcff5 ; conserver tous les garde-fous Quant.
Chaque rapport : objectif, SHA, sources fichier:ligne, commandes réellement exécutées, résultat, incertitudes, recommandations, critères de fermeture. Distinguer observation, hypothèse, proposition. Pas de secrets dans rapports. Ne pas inventer tests. Toute correction de code nécessite mission BUILD ultérieure approuvée. Aucun merge, push, sudo, service, changement réseau, ordre financier, lecture hors clone. Ne pas lancer scripts d'installation ou conteneurs sur l'hôte de production. Mode PLAN et permissions lecture seule au début ; si besoin d'écrire un rapport, autoriser uniquement docs/migration/mother-os-v2/rapports/ après contrôle du diff. Les tests exécutables sont réservés au bac à sable sans secrets après inspection des scripts et dépendances.

## Tableau de bord
| ID | Mission | Dépendances | Mode initial | Livrable |
|---|---|---|---|---|
| V01 | CI et qualification | aucune | PLAN | V01-CI.md |
| V02 | Cartographie code | aucune | PLAN | V02-CARTOGRAPHIE.md |
| V03 | Convergence Git | aucune | PLAN | V03-CONVERGENCE.md |
| V04 | Sécurité API | aucune | PLAN | V04-SECURITE.md |
| V05 | Mother Core modulaire | V01-04 validées | PLAN puis BUILD | V05-CORE.md + PR ciblée |
| V06 | Mother Link et jobs | V05 contrats | PLAN puis BUILD | V06-LINK.md + PR |
| V07 | Cockpit web | V04-05 | PLAN puis BUILD | V07-COCKPIT.md + prototype |
| V08 | Mémoire | V05 | PLAN puis BUILD | V08-MEMORY.md + import à blanc |
| V09 | Veille | V08 contrats | PLAN puis BUILD | V09-WATCH.md + collecteur |
| V10 | Sonic | V03, V07 | PLAN puis BUILD | V10-SONIC.md + recette |
| V11 | Quant | V04-05 | PLAN puis BUILD | V11-QUANT.md + recette |
| V12 | Internet | V04-11 qualifiées | PLAN | V12-DEPLOIEMENT.md |
| V13 | Engineering Studio | V01, V04, V05 | PLAN | V13-ENGINEERING.md |
| V14 | Asset Store | V05 | PLAN puis BUILD | originaux immuables, provenance, sauvegardes chiffrées |
| V15 | Mother Photo Lab | V05, V14 | PLAN puis BUILD | recette RAW/EXIF/planches non destructif |
| V16 | Mother Darkroom | V15 | PLAN puis BUILD | inversion négatifs, Pen demi-format, procédés alternatifs |
| V17 | Creative Lab | V14-V16, V10 | PLAN puis BUILD | recettes créatives reproductibles (photo×Strudel×visuels) |

## Ordres de mission
### V01 — CI / baseline
Lire workflows racine et imbriqués, manifests et tests. Construire matrice commandes, environnement, prérequis, dépendances, couverture, risques. Les runs 46300345542, 46300310726, 46298785382 échouent et leurs logs étaient 404 lors de l'audit : ne pas inventer la cause. Identifier les tests à rejouer, problèmes statiques prouvés et corrections candidates minimales. Distinguer CI infrastructure, compilation, tests et recette physique. Sortie : plan de reproduction exact sans accès production, liste de blocages, aucune correction de code dans ce premier passage.

### V02 — Cartographie
Inventorier composants, points d'entrée, imports entre domaines, routes et clients, dépendances système, chemins fixes, données persistantes, scripts et tests. Construire graphe Mermaid des flux réels ; classifier réutiliser/extraire/adapter/archiver avec preuve. Repérer duplications et modules orphelins sans les supprimer. Sortie : inventaire sourcé et frontières proposées, pas de déplacement.

### V03 — Convergence
Comparer RC5, develop, main, Sonic finition, Tool Guard, Quant V2 et RC4 ; utiliser refs locales déjà récupérées par opérateur. Vérifier ancestry, patch équivalent, fichiers communs, commit propre main, risque de perte de corpus et protections. Produire ordre de cherry-pick ou intégration par sous-ensemble, conflits attendus et tests associés ; aucun merge/cherry-pick dans ce passage. Sortie : matrice commits et décisions motivées.

### V04 — Sécurité
Cartographier routes HTTP/SSE, authentification, autorisation, origine, écoute réseau, entrées/sorties sensibles, limites, erreurs, CSRF, SSRF, injection de contexte, exécution audio et isolation Quant. Revoir mTLS, identité/digest, projection des réponses Quant et frontières outils. Pas de test réseau actif ni lecture de secrets. Sortie : findings P0/P1/P2 avec preuve, scénario de test fictif et remédiation. Aucune exposition publique.

### V05 — Core
Proposer extraction incrémentale de server.ts et page.ts. Contrats chat, mémoire, outils, système, projet et adaptateurs ; conserver HTTP/SSE historique. Première PR limitée à extraction d'un domaine pur avec tests de non-régression. Sortie : contrat versionné et test comparatif, pas de réécriture globale.

### V06 — Link
Registre persistant, identité stable, TTL, baux, file durable, drain, annulation et budgets. Conserver mTLS, digest, local-only ; pas de shell générique. Simuler trois nœuds, saturation, disparition, reprise, redémarrage, double livraison. Sortie : tests simulés puis recette physique distincte Windows/Linux/ARM.

### V07 — Cockpit
Comparer réemploi UI actuelle et frameworks ; prototype responsive sur données fictives, chat SSE/STOP, historique, navigation, état nœuds. Auth avant données réelles ; aucun cache de secrets. Sortie : build et tests UI, compatibilité bridge, pas de mise en ligne.

### V08 — Memory
Abstraire stockage et embeddings, préserver Markdown, IDs, revisions, liens, pièces jointes et Inbox. Import/export à blanc sur fixture, checksum, conflits, restauration. SQLite local au départ ; PostgreSQL justifié par mesures. Drive reste autorité jusqu'à validation. Sortie : tests de parité sans notes réelles.

### V09 — Watch
Collecteur RSS minimal indépendant, OPML, dédoublonnage, règles, favoris, filtrage français, budgets éditoriaux modifiables. Protéger les URLs, limiter taille/temps ; pas d'IA obligatoire. Sortie : fixture RSS hors réseau et test de migration des états ; préserver sources de réserve.

### V10 — Sonic
Réutiliser Native V4, Strudel, corpus, samples et licences. Isoler code musical du contexte privé, conserver transport/STOP, import/export, édition et audio navigateur. Sortie : tests build, sécurité, audio simulé et recette physique distincte.

### V11 — Quant
Séparer moteur, UI, API lecture et recherche. Préserver dry-run, maintenance CLI, confirmation, hash, transaction et secrets ; aucun changement moteur actif. Jobs recherche isolés, rapports reproductibles et quotas. Sortie : tests fixtures, refus de routes interdites, aucune opération financière.

### V12 — Internet
Évaluer coordinateur VPS/local, réseau privé, gateway HTTPS, authentification, sauvegardes chiffrées, rollback, observabilité. Fournir config exemple sans secrets ; ne rien déployer. Sortie : checklist d'ouverture et test d'accès externe à réaliser après accord.

### V13 — Engineering
Auditer vibe-adapter/executor et Codex, contrats CLI/ACP, versions, budgets, profils PLAN/BUILD/REVIEW, JSONL, sandbox et change guard. Ne pas lever blocage local-only. Proposer atelier séparé, contexte explicitement autorisé, permissions minimales, journal et review indépendante. Comparer agents sur même fixture et critères, pas sur volume de tokens. Sortie : ADR et benchmark reproductible ; aucun appel automatisé avant validation de la facturation et des permissions.

## Premier ordre à transmettre
Exécuter V01 puis V02 en lecture seule. Retourner les rapports en français dans la conversation, avec preuves. Arrêter après ces deux missions et attendre validation ; ne pas corriger le code ni déployer. V03/V04 seront lancées dans sessions séparées. L'opérateur pourra copier les rapports dans Git après revue.
## Addendum 2026-12-01 — correspondance RC / missions historiques

| RC | Missions historiques |
|---|---|
| RC2 (publiée) | V07-V10, V08, V08B, V09, Knowledge Studio LOT 0-9, convergence ThinkPad |
| RC3 (en cours) | LOT CLOUD-00…06, V06B, V18, LOT 4 Gateway, V12 étude |
| RC4 | V14, CLOUD-04, CLOUD-05, Live Memory |
| RC5 | V06 (jobs distribués) |
| RC6 | V15, V16, V17 |
| RC7 | V13, V11 |
| V2.0 | V01 + qualification générale |
