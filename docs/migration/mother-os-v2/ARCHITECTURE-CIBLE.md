# Architecture cible — Mother OS V2
Date : 2026-11-30. Proposition à approuver. Voir [étude](ETUDE-PROFONDE-MIGRATION.md) et [plan](PLAN-MIGRATION.md).

## Vision
Un environnement personnel distribué, pas un nouvel OS. Une interface et une identité communes ; moteurs autonomes ; calcul local ; données persistantes. Obsidian est un client compatible, non obligatoire. L'interface reste utilisable quand les workers sont indisponibles.

## Topologie proposée
```mermaid
flowchart TD
 Browser[Web / PWA] --> Gateway[HTTPS / Auth / Gateway]
 Gateway --> Core[Mother Core modulaire]
 Core --> Data[(Métadonnées + documents)]
 Core --> Jobs[Ordonnanceur / registre]
 Core --> Watch[RSS]
 Gateway --> Sonic[Sonic Studio isolé]
 Gateway --> Quant[Quant UI / API métier]
 Jobs --> Private[Réseau privé]
 Private --> Linux[Worker Linux]
 Private --> Windows[Worker Windows]
 Private --> Pi[Worker ARM]
 Linux --> Ollama[Ollama local]
 Windows --> GPU[Ollama GPU]
 Linux --> Research[Quant recherche isolée]
 Quant --> Engine[Freqtrade privé]
```
Le VPS est un candidat pour gateway, UI, coordination et données non sensibles selon politique ; à défaut coordinateur local et proxy privé. Ne jamais exposer directement 3210, 8765, Ollama, Freqtrade ou Docker. Aucun fallback d'inférence cloud. Si tous les workers sont absents, lecture, notes, RSS et fonctions web autonomes restent utilisables ; chat affiche indisponible ou met en attente selon choix. VPS unique = point de panne assumé ; backup et restauration avant HA.

## Frontières et contrats
| Module | Autorité / API proposée | Invariant |
|---|---|---|
| Gateway | /api/v1/session, routage | authentification avant accès, cookies HttpOnly Secure SameSite, CSRF, quotas, audit ; upstream privé |
| Core chat | /api/v1/chat (SSE), cancel | modèle explicite respecté, pas de repli cloud, ne pas rejouer effets |
| Memory | /api/v1/documents, conversations, memories | version, provenance, ACL ; brouillon Inbox |
| Nodes | /api/v1/nodes, capabilities, health | identité stable, appairage approuvé, heartbeat expiré |
| Jobs | /api/v1/jobs, events, cancel | clé idempotence, bail, deadline, résultat référencé |
| Watch | /api/v1/feeds, articles | collecteur RSS, dédoublonnage, règles modifiables, aucun outil IA automatique |
| Sonic | projet + patterns versionnés | audio côté navigateur, isolation de l'exécution, pas de secret |
| Quant | API métier typée, rapports | lecture seule depuis IA ; CLI locale pour configuration dry-run |
| Projects | missions, worktrees, receipts | sandbox et validation humaine |
| Integrations | Obsidian, n8n, MCP | optionnelles, mêmes politiques |
Tous ces chemins sont des propositions, non des routes déjà implémentées. Conserver les routes historiques par adaptateur jusqu'à parité. Schémas JSON/OpenAPI versionnés ; événements SSE avec identifiant, type, timestamp, jobId ; erreurs stables sans détails sensibles.

## Ordonnancement
Registre : nodeId, OS, CPU/RAM, GPU/VRAM, runtime, capabilities, modèles/digests, lastSeen, state, policy, protocolVersion. États pending/approved/online/busy/draining/degraded/offline/revoked. Appairage explicite, certificats uniques, rotation et révocation ; réseau privé et mTLS restent distincts.
Job : id, type, payloadRef, requiredCapabilities, resourceBudget, priority, deadline, attempt, leaseOwner, leaseExpiresAt, idempotencyKey, resultRef. States queued/leased/running/succeeded/failed/cancelled/unknown. Baux atomiques côté coordinateur et admission locale côté worker ; heartbeat et limite de ressources. Retry uniquement pour tâches sûres et bornées ; effets externes inconnus = réconciliation humaine. Un modèle présent en VRAM est un indice, pas une preuve de capacité libre. Ne pas additionner la VRAM des GPU pour une seule inférence. Mother Link inférence et identités métier séparées ; worker recherche dédié à commandes typées, pas de shell générique.
Auto-configuration : détection, proposition de profil, approbation initiale, application déclarative idempotente, vérification, retour arrière. Pas d'installation de modèle, ouverture firewall, changement de privilège ou action financière implicite. Journaux de chaque changement.

## Données et sauvegardes
Git = code/contrats. Documents = un seul coffre canonique (Drive actuel jusqu'à migration validée) et export Markdown + pièces jointes. Conserver IDs, liens, dates, révisions et conflits. Historique/conversations/mémoire = base centrale privée ; SQLite sur disque local pour début, PostgreSQL sur besoin mesuré. Index RAG reconstructible, versions embedding et hash. RSS = OPML + articles/états/favoris ; préserver 100 sources et règles existantes, objectif éditorial 30 articles/jour et français privilégié sans promettre quota strict. Quant = volumes isolés, rapports reproductibles avec hash/config/image, pas de secrets dans résultats. Sonic = projets et samples avec licence/provenance.
Sauvegarde cohérente hors hôte, chiffrée, contrôle d'intégrité et restauration en bac à sable ; clés séparées. RPO/RTO proposés : 24h/4h pour mémoire et projets, à mesurer ; trading garde sa politique distincte. Jamais de SQLite actif partagé sur Drive/rclone.

## Structure logique progressive
```text
apps/{cockpit,sonic-studio,quant-studio}
services/{mother-core,memory,watch,projects,quant-engine}
agents/mother-link
packages/{contracts,ui,sdk,security}
integrations/{obsidian,n8n,mcp,drive}
infrastructure/{compose,coolify,linux,windows,backup}
docs/migration/mother-os-v2
```
Ne pas déplacer les composants en premier. Extraire les interfaces dans components/ selon AGENTS.md ; créer le cockpit à côté ; renommer/déplacer seulement après tests et ADR. Un processus Node modulaire est préférable au départ. Ne pas créer de service réseau pour chaque dossier.

## Sécurité
Menaces : accès anonyme, vol session, CSRF, SSRF, prompt injection documentaire, exécution code musical, fuite de credentials Quant, nœud compromis, job rejoué, sauvegarde perdue. Contrôles : HTTPS, MFA si disponible, sessions courtes/révocation, RBAC minimal même mono-utilisateur, limites HTTP/SSE, egress filtré, revalidation DNS/redirect, séparation d'origine audio, permissions serveur, mTLS, secrets hors Git, logs expurgés. Maintenir protections indépendantes de Quant et de l'orchestrateur agents. Auditer les licences notamment AGPL Sonic et distribution n8n avant publication. Le VPN n'est pas une autorisation applicative.

## Décisions à approuver
D1 : interface web principale et Obsidian facultatif ; D2 : emplacement coordinateur/données et confidentialité ; D3 : framework cockpit après spike ; D4 : politique jobs et stockage ; D5 : réseau privé ; D6 : maintien local-only et limites trading (conserver). Aucun changement de production par ce document.

## Extension de vision (2026-11-30) — environnement numérique personnel
Mother OS V2 vise à devenir un environnement de travail, connaissance et création : Mother Memory (notes natives, Obsidian remplacé progressivement, bridge conservé pour la transition), Photo Lab, Darkroom, Creative Lab, Asset Store. Voir ROADMAP-MOTHER-V2.md (missions V14–V17) et les études ETUDE-PROFONDE-*.md. Contrats communs : AssetStore/DerivativeJob/ProvenanceRecord/DocumentStore/SearchIndex/CreativeRecipe, déclarés dans le registre V05. Invariants inchangés : local-only, Quant read-only, mTLS Mother Link, auth LAN, originaux jamais en Git, Drive autorité des notes jusqu'à validation.

> **RC1 (2026-11-30)** : livré sur `integration/mother-os-v2` (tag `v2.0.0-rc.1`) — voir [MOTHER-V2-STATUS.md](MOTHER-V2-STATUS.md).

## Addendum 2026-12-01 — Mother Cloud / Coolify (RC3)

Nouvelle brique officielle : **Mother Cloud** — infrastructure privée remplaçant progressivement Google Drive, déployée via **Coolify** sur le VPS IONOS (`components/mother-cloud` + `deploy/coolify`), réseau privé **WireGuard** (hub IONOS), gateway HTTPS séparé (UI / API / admin / calcul). Stockage hybride RC4 : documents légers répliqués sur le VPS, volumineux sur les machines domestiques, une seule autorité d'écriture par espace documentaire. Voir `MOTHER-CLOUD-ARCHITECTURE.md`, `COOLIFY-DEPLOYMENT.md`, `WIREGUARD-NETWORK.md`, `STORAGE-AND-SYNC.md` (branche `feat/mother-private-cloud-study`). Invariants inchangés : aucun port interne exposé, mTLS au-dessus du VPN, inférence 100 % locale, Quant read-only, Drive source officielle jusqu'à validation de la bascule.
