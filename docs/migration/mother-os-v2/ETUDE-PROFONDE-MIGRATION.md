# Étude profonde — migration technologique Mother OS V2
Date : 2026-11-30. Statut : proposition d'architecture, audit statique ciblé ; aucune bascule autorisée.
Documents associés : [architecture](ARCHITECTURE-CIBLE.md), [plan](PLAN-MIGRATION.md).

## 1. Mandat et décisions à réexaminer
Construire un environnement personnel multimachine accessible sur Internet, à partir des composants existants, sans rendre Obsidian obligatoire. L'ADR du 26/11 et AGENTS.md (28/11) font d'Obsidian la finalité utilisateur : cette étude propose de remplacer cette décision après approbation explicite. Les règles local-only pour l'inférence, protections Quant, notes hors Git et validation humaine restent inchangées. Aucun secret, donnée privée, installation ou changement de service dans ce lot.

## 2. État Git vérifié
Base de documentation : RC5 6cda37e47bd8e772585f82f9036ea7871b8bcff5 ; candidat de convergence, PAS une release qualifiée.
Comparaisons API GitHub avec develop 22eb2d44846c149d9593933afa59d2d02593cafe :
| Branche | ahead | behind | fichiers rapportés |
|---|---:|---:|---:|
| main | 1 | 215 | 0 |
| research/quant-lab-v2 | 243 | 0 | 95 |
| feat/mother-link-services-rc5 | 251 | 0 | 97 |
| integration/obsidian-local-rc4 | 199 | 0 | 76 |
| feat/sonic-lab-finition | 81 | 0 | 110 |
| feat/mother-tool-guard | 7 | 0 | 6 |
| feat/rag-local-fts5 | 0 | 243 | 0 |
RC5 est 8 commits devant Quant V2 et 0 derrière (4 fichiers rapportés). Sonic et Tool Guard divergent de RC5 au merge-base develop. Ne pas fusionner toutes les branches : vérifier les patches équivalents, conflits et tests ; la branche RAG est ancêtre de develop selon la comparaison, vérifier que les fonctionnalités n'ont pas été retirées. Les compteurs de fichiers sont ceux de l'API, pas un inventaire exhaustif des modifications historiques. Vérifier également le commit propre à main et les changements locaux non publiés.

## 3. Audit statique ciblé et preuves
Les liens ci-dessous pointent sur le SHA RC5. Les constats portent sur les fichiers lus, pas sur une exécution réelle.
| ID | Gravité | Preuve / constat | Remédiation / test de fermeture |
|---|---|---|---|
| A01 | P0 avant Internet | [obsidian-entry.ts](https://github.com/propann/MU-TH-UR-6001/blob/6cda37e47bd8e772585f82f9036ea7871b8bcff5/components/super-ia/src/web/obsidian-entry.ts) filtre les routes mais ne contrôle pas l'identité ; autorise notamment POST conversations/delete, memory, draft, chat. server.ts écoute sur toutes les interfaces pour cette entrée. | Authentification au gateway, autorisation route par route, CSRF, limites, tests anonyme et contournement direct. |
| A02 | P1 | server.ts (~1391 lignes, 87521 octets dans l'arbre) importe 33 lignes de dépendances initiales : HTTP, fichiers, RAG, contrôle, voix, trading, outils, pool. page.ts ~96367 octets. | Extraire par domaine sans modifier le contrat ; tests HTTP/SSE et annulation avant/après. Pas de réécriture globale. |
| A03 | P1 | chat-node-pool.ts lignes 4-15, 27-59 : ports 11434/11435 historiques, Set de baux en mémoire, sélection Link avant legacy, pas de file durable dans cette classe. | Registre stable, états expirables, baux atomiques, file durable, drain, capacité vérifiée ; panne et concurrence. |
| A04 | P1 | mother-link.ts lignes 7-53 : catalogue JSON opérateur, identité et TLS 1.3, certificats absolus, digest et capacité completion. Bonne frontière, mais configuration statique et Agent HTTPS par requête. | Garder les validations ; onboarding explicite, rotation/révocation, registre persistant ; mesurer avant optimisation transport. |
| A05 | P1 | knowledge-store.ts lignes 23-26 et 46-50 : embedding localhost 11434, SQLite journal DELETE, chunks/vectors, memories et conversations avec revision. server.ts lignes 50-51 et 587-588 : chemins vault/Inbox dépendants de l'hôte. | Interface Storage/EmbeddingProvider, export/import vérifié, concurrence et révision, sauvegarde cohérente ; pas de SQLite sur montage Drive partagé. |
| A06 | P0 | quant_config_apply.py lignes 20-45, 71-112 : contrôle hash, dry-run, validation candidate/image, maintenance_gate, confirmation, journal pending et read-back. Aucun reload ni start. | Préserver en CLI locale opérateur ; tests négatifs sur image, hash, positions/état, crash et journal. Ne pas offrir à l'IA. |
| A07 | P0 | mother-link/quant_service.go lignes 31-68 : identité métier dédiée, routes fixes, POST login seul, proxy localhost 8766, réponse JSON brute pour autres routes. | Maintenir séparation d'identités ; vérifier projection/redaction de show_config et autres réponses avant accès web ; tokens jamais dans logs/modèle. Pas de proxy générique. |
| A08 | P1 | docker-compose.operator.yml : loopback 8790, réseau trading externe, read_only, cap_drop ALL, quotas. | Garder isolation ; tests réseau et absence de socket Docker dans web/IA. |
| A09 | P2 | sonic-repl/package.json : Vite, CodeMirror, Strudel, AGPL-3.0-or-later. Branche Sonic divergente avec corpus propre. | Conserver moteur et corpus, isoler l'exécution de code musical du contexte privé (origine/iframe et CSP adaptées), contrôler licences, audio navigateur et STOP. |
| A10 | P1 | .github/workflows/mother-ai-lab.yml : Node 22, npm ci, build, tests ciblés puis suite complète. Exécutions récentes en échec. | Diagnostiquer CI, consigner baseline et résultats ; aucune qualification sur compilation seule. |
| A11 | P2 | chat-policy.ts : sélection lexicale d'outils parmi catalogue déjà éligible. | Maintenir autorisation serveur indépendante des heuristiques ; tester injection et appels hors scope. |
| A12 | P1 | Contrats existants docs/mother/CONTRATS-MODULES.md : Mother Link inférence uniquement, RC5 ajoute une identité métier Quant séparée. | ADR explicite de frontière : transport privé et workers typés distincts ; pas d'agent réseau à shell arbitraire. |

## 4. CI et limites
[Mother Link RC5](https://github.com/propann/MU-TH-UR-6001/actions/runs/46300345542) échec, jobs coordinator, windows-desktop, qualification, package-windows et package-linux en échec. [Mother AI Lab](https://github.com/propann/MU-TH-UR-6001/actions/runs/46300310726) échec sur 84f33635. [Quant V2 / Mother AI Lab](https://github.com/propann/MU-TH-UR-6001/actions/runs/46298785382) échec sur a893c538. Logs de quatre jobs demandés : 404 BlobNotFound ; cause inconnue. Aucun test exécuté dans cette session, aucun audit exhaustif des dépendances ni test d'intrusion. Les données de production, la disponibilité du VPS, les versions installées, les modifications locales et les recettes physiques sont à vérifier.

## 5. Cartographie et stratégie de réemploi
| Brique | Réutiliser | Transformer | Ne pas faire |
|---|---|---|---|
| Super IA | politiques, agents, missions, Git, SSE, voix, tests | services métier derrière API | nouveau moteur IA |
| Mother Link | Go, mTLS, inventaire, services natifs | registre, télémétrie, admission | shell distant générique |
| Mémoire | Markdown, FTS5/index, révisions et historiques | stockage portable, fournisseur embedding | duplication des coffres |
| Sonic | Strudel, moteur audio, patterns, UI | application autonome, contrat projet | réécrire synthèse |
| Quant | Freqtrade, recherche, staging, console | jobs recherche et lecture métier | contrôle financier depuis chat |
| Veille | OPML, règles, favoris | collecteur central sans IA obligatoire | aspirer tout le web |
| n8n | compose, PostgreSQL, backups | intégration optionnelle | dépendance de démarrage |
| Obsidian | éditeur et bridge existant | client facultatif | suppression avant parité |

## 6. Choix technologiques
Interface web responsive/PWA : réemploi des pages et consoles avant choix définitif de Vue/Nuxt ou React. Node TypeScript existant pour noyau modulaire ; Go pour agents, Python pour quant, Vite pour Sonic. SQLite central sur disque local pour première étape ; PostgreSQL seulement si concurrence, réplication ou besoins multi-processus mesurés. Qdrant facultatif. Docker Compose/Coolify pour services serveur ; systemd/SCM natifs pour workers. WireGuard/Tailscale candidats à évaluer, aucun port Ollama exposé. Pas de Kubernetes ni microservices systématiques. Git versionne code et contrats, pas données privées. Les décisions de stockage et placement VPS restent soumises à validation confidentialité et restauration.

## 7. Conclusion
Priorité : sécuriser et stabiliser avant convergence ; migrer l'interface par façade, conserver les applications indépendantes. Les étapes sont définies dans PLAN-MIGRATION.md. Références historiques : docs/ADR-2026-11-26-ECOSYSTEME-LOCAL.md, docs/mother/CONTRATS-MODULES.md, docs/mother/PLAN-LIVRAISON-2026-11-28.md, docs/mother/ADR-MOTHER-LINK.md, docs/mother/VEILLE-RSS-ROADMAP.md. Ces décisions restent applicables à la production tant qu'un nouvel ADR n'est pas approuvé.
