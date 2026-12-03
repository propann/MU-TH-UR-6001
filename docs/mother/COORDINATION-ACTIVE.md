# MOTHER — Coordination active
Date : 2026-12-02. Instantané de coordination, à actualiser à chaque livraison. Ne constitue pas une qualification ni une autorisation de déploiement.

## Lecture de reprise
1. AGENTS.md et consignes du composant.
2. GIT-WORKFLOW.md.
3. Ce document pour les missions actives et leurs preuves.
4. docs/migration/mother-os-v2/ARCHITECTURE-CIBLE.md et ROADMAP-MOTHER-V2.md.
5. Rapports de mission, puis état Git réel (git fetch, git status, git log).

Les documents historiques RC1/RC2 sont des instantanés, non l'état actuel. En cas de divergence, vérifier le code, la référence Git, les mesures physiques et les décisions approuvées. Mother Memory est la cible ; Obsidian demeure un adaptateur de transition.

## Territoires et missions
| Responsable | Mission | Périmètre | Dernière preuve connue |
|---|---|---|---|
| Alpha / Vibe | NETWORK-07A | Gateway, Caddy, recette et réseau physique | NETWORK-06B : Caddy local qualifié, chat simulé HTTP 500 ; NETWORK-07C @20c7b55 puis activation opérateur : Serve 443 actif, HTTP 401 local et HTTPS depuis Alpha |
| Beta / Vibe | ARCADE-01 | components/command-arcade/ uniquement | Archive TR9 17/11 référencée par fiche, 616 commandes annoncées ; sources non encore inspectées par ChatGPT |
| ChatGPT | Client, contrat API, revue, documentation | apps/mother-desktop/ et docs centrales ; coordonner avant toute modification backend | feat/mother-desktop-remote @74c303f |
| Windows / Gamma | Réservé entraînement | Aucun changement ni sollicitation | hors périmètre |
| IONOS | Préservation | Aucun changement | hors périmètre |

DISTRIBUTED-01 est différée au profit d'ARCADE-01. Préserver toute branche ou modification déjà produite, sans écrasement.

## Références réseau
- Base commune : integration/nostromo-v2-unified (vérifier HEAD courant).
- feat/mother-private-gateway @604615a : corrections sécurité et proxy.
- test/network-06-convergence @2d64864 : intégration des branches @604615a et @ff5bf74, 21/21 tests annoncés.
- test/network-06b-private-chat : rapport NETWORK-06B-PRIVATE-CHAT.md ; recette Caddy 10/11, chat HTTP 500 non résolu.
- feat/mother-desktop-remote @74c303f : interface distante minimale ; compilation spécifique à confirmer.
- NETWORK-07B : Tailscale direct et MagicDNS validés. NETWORK-07C @20c7b55 : Caddy Host MagicDNS validé, Serve initialement bloqué par autorisation tailnet. Le 02/12/2026 vers 14:50, l'opérateur a exécuté sudo tailscale serve --bg --https=443 --set-path=/ http://127.0.0.1:8443 ; status tailnet only, HTTP 401 sur Caddy local et HTTPS Desktop depuis Alpha, sans contournement TLS. Authentification et chargement Desktop via HTTPS depuis Beta restent à qualifier. Rollback ciblé : sudo tailscale serve --https=443 off.
- Alpha : Mother 3210/3230 et Ollama 11434 en loopback ; ports 3220/3240/8443 candidats recette, à vérifier. Wi-Fi : erreurs de balises et d'authentification persistantes après désactivation veille.
- Beta : client ThinkPad. Aucun accès hors domicile qualifié.
- Aucun Funnel, aucune publication directe Ollama, Docker, Quant. Authentification applicative indépendante du VPN.

## Décision DNS — 2026-12-02
L'opérateur confirme que mu-th-ur-6001.duckdns.org reste l'adresse officielle de Mother. MagicDNS/Tailscale reste le transport privé et l'accès de diagnostic. Architecture cible à qualifier : DuckDNS → IONOS/Coolify (HTTPS et contrôle d'accès) → Tailscale → passerelle privée Alpha. Ne pas pointer directement DuckDNS vers une IP Tailscale ni exposer Ollama/Core/console. Aucun changement IONOS ou DNS avant revue, autorisation opérateur, recette isolée et rollback. Conserver l'ancienne instance jusqu'à bascule validée. Mission NETWORK-09 : étude de la liaison VPS/Alpha, authentification, ACL, TLS, Host/Origin, SSE, panne Alpha et rollback ; aucune activation implicite.

## Mother Cloud — mémoire autonome (orientation opérateur, 2026-12-02)
Mother Cloud doit devenir la mémoire centrale indépendante de Google Drive, disponible même quand Alpha est arrêté. Conserver DuckDNS comme adresse officielle. Cible : routes mémoire et documents servies par Cloud indépendamment du proxy IA vers Alpha ; aucune exposition directe des bases. Réutiliser après inventaire les services existants : PostgreSQL (métadonnées et mémoire structurée), stockage objet MinIO ou équivalent (fichiers), Qdrant (index dérivé reconstructible), Git (code et documentation technique, sans secrets). Redis/n8n/LiteLLM uniquement selon besoins réels. Ne pas présumer que ces services sont actuellement sains ou installés.
- MEMORY-CLOUD-01 : audit en lecture seule des services IONOS, API Memory/Vault existantes, schémas, volumes, capacités et sauvegardes ; architecture et plan de migration sans modification production.
- MEMORY-CLOUD-02 : API et stockage persistants isolés, export formats ouverts, contrôle d'accès par utilisateur/projet, historique, provenance, recherche textuelle autonome sans Alpha ; indexation sémantique différée si moteur absent.
- MEMORY-CLOUD-03 : import Drive/Obsidian par copie autorisée, manifestes et SHA-256, dédoublonnage, reprise et vérification des fichiers et exports natifs ; aucun effacement des originaux.
- MEMORY-CLOUD-04 : synchronisation clients, conflits explicites, chiffrement et sauvegardes indépendantes hors VPS, test de restauration et fonctionnement Alpha arrêté ; bascule uniquement après validation opérateur.
Ces missions constituent une orientation et un backlog proposé, non un déploiement autorisé. NETWORK-09B conserve la priorité opérationnelle ; aucun changement IONOS, aucune migration de données ou extension des permissions sans accord explicite. Mother Memory reste la cible, éviter un second système mémoire concurrent.

## Arcade
Extraire seulement la section Arcade, conserver les commandes pertinentes, thèmes Debian/Kali/NOSTROMO indépendants des packs pédagogiques. Réutiliser Strudel (intégration sonic-repl) via adaptateur isolé ; transcrire seulement les compositions autorisées, sinon créer des patterns originaux. Jeu simulé sans exécution de shell. Distribution autonome web/HTML, puis intégration Mother et Coolify après recette. Ne pas versionner archives privées ni ressources sans droits.

## Décision opérateur — priorités et ROOT TERMINAL (2026-12-02)
Priorité immédiate : terminer la connexion Alpha/IONOS et le déploiement Coolify, puis consolider les branches Git, puis qualifier et nettoyer les outils existants un par un (Engineering Console en premier). Pas de nouveau chantier de jeu avant ces jalons ; terminer/documenter les travaux Arcade déjà engagés sans élargir leur périmètre.
- ROOT TERMINAL : idée validée pour le backlog Arcade, formation cybersécurité interactive attaque/défense dans un terminal entièrement simulé. Réseau fictif, machines et journaux synthétiques, états déterministes, exercices de détection, durcissement, réponse à incident et remédiation. Les actions offensives sont des actions de jeu sur des objets fictifs, jamais des commandes exécutées sur un système réel. Aucun shell, accès réseau, identifiant réel, cible externe ou connexion au terminal Engineering. Débriefing pédagogique et progression TSSR. Mission différée, pas de développement maintenant.
- Consolidation Git : inventaire actualisé, branches actives protégées (dont Cloud, réseau et Arcade), comparaison ancestry et PR, sauvegarde vérifiée et liste de suppression soumise à accord explicite. Ne pas supprimer de branche avant validation.
- Derniers rapports opérateur : NETWORK-10A @3ae454a (auth distincte, chat réel, unités préparées), NETWORK-10B activation à qualifier ; ARCADE-02 @ec9ee6a (Strudel intégré, fidélité des transcriptions non démontrée), ARCADE-03 engagé ; branche ChatGPT feat/cloud-coolify-autonomy créée, adaptations applicatives non encore livrées.
 
## Décision opérateur — Quant centralisé sur IONOS (2026-12-02)
Cible : un seul moteur d'exécution de trading actif sur IONOS, pilotable depuis les clients Mother Alpha/Beta/Gamma via une API privée authentifiée et Tailscale. Pas de bots d'exécution concurrents sur les postes ; les machines locales restent utilisables pour la recherche, les backtests et la préparation de stratégies, sans identifiants d'exécution réels. Réutiliser Quant Core/Freqtrade et les interfaces existantes ; ne pas créer un second moteur.
- IONOS est désormais enrôlé mother-cloud (100.95.193.27), transport HTTPS vers Alpha confirmé par HTTP 401 ; qualification Docker, ACL et chat authentifié encore à terminer.
- Autorité unique sur les positions, ordres, état et configuration de la stratégie active. Contrôle humain authentifié, permissions lecture distinctes des actions, journal d'audit, protection contre commandes répétées et exécutions concurrentes. Aucune commande d'ordre via le chat IA, aucun endpoint de contrôle public DuckDNS.
- Mesurer la latence et la disponibilité réelles IONOS → Hyperliquid avant de conclure à un gain de réactivité. Préserver les données de recherche et les volumes Quant existants ; ne pas confondre instance de recherche et exécution.
- Migration future : inventaire des bots/configurations et positions, sauvegarde cohérente, tests dry-run sans capital réel, vérification rapprochement ordres/positions, arrêt contrôlé de l'ancien moteur avant activation du nouveau, validation opérateur et rollback sans double exécution. Secrets d'exchange uniquement sur le serveur autorisé, hors Git ; permissions minimales.
- Décision d'architecture uniquement : aucun transfert de clés, ordre, arrêt de bot, déploiement ou migration réelle autorisé par cette note. Priorités inchangées : connexion/Coolify, consolidation Git, qualification des outils, puis Quant.

## Ordre de qualification
Network → Engineering Console et socle de nettoyage → AI Lab/LiteLLM → Memory → Watch → Sonic → Arcade → Asset Store → Photo Lab → Darkroom → Creative Lab → Quant → recette générale et release.
Cet ordre n'interdit pas la préparation isolée d'Arcade. Aucun atelier déclaré stable sans preuve actuelle.

## Backlog approuvé — Engineering Console et nettoyage (2026-12-02)
| Mission | Objectif | Critères de sortie |
|---|---|---|
| CONSOLE-01 | Audit ConsoleManager SSH, CLI, registre V06 et routes existantes | Inventaire et modèle de permissions ; aucun second ordonnanceur |
| CONSOLE-02 | Terminal opérateur local, diagnostics, test runner et Git Control en lecture | PTY/ANSI/resize si nécessaire, arrêt, délais, sorties bornées, tests et rapports ; shell libre interdit via passerelle et aux IA |
| CLEAN-01 | Cartographie du code mort, doublons, dépendances, scripts et routes historiques | Preuves par références, imports dynamiques, points d'entrée et tests ; liste de suppressions proposée, pas de suppression aveugle |
| CLEAN-02 | Nettoyage incrémental par composant | Baseline avant/après, tests, build, diff minimal, documentation et rollback ; préserver adaptateurs actifs et données |
| DOC-GIT-01 | Harmoniser documentation et branches après qualification | Références SHA, état réel, guide opérateur, inventaire Git, revue avant fusion ou suppression |

Statut : à faire après NETWORK-07/08 ; Beta poursuit Arcade sans changement de périmètre. Console : réutiliser components/super-ia/src/web/console.ts et les contrats existants ; shell opérateur strictement local avec authentification indépendante, pas de sudo implicite, pas de secrets dans les journaux. Tests automatisés via catalogue de tâches typées autorisées, sans commande arbitraire, avec annulation, isolation et limites. Terminal Arcade toujours simulé et séparé. Le nettoyage accompagne ensuite chaque atelier, sans réécriture globale ni changement de production. Les décisions de suppression sont soumises à revue opérateur.

## Définition de terminé
- Branche dédiée, base SHA, fichiers et contrat d'interface annoncés.
- Code et tests ciblés, build propre, git diff --check, secrets exclus.
- Rapport : SHA, commandes exécutées, preuves, échecs, limites, installation et rollback.
- README du composant et documents canoniques mis à jour si contrat ou état évolue.
- Distinguer prévu, codé, compilé, testé en simulation, testé physiquement, intégré, déployé.
- Revue indépendante et accord opérateur avant fusion officielle, activation ou suppression de branches.

## Git et sécurité
Conserver GIT-WORKFLOW.md : branches temporaires courtes, pas de force push, pas de merge main/develop sans accord. Les 37 branches candidates précédemment archivées ne sont pas autorisées à la suppression par ce document. Refaire inventaire/ancestry/PR avant toute suppression. Aucun secret ou coffre privé dans Git. Vibe externe : contexte minimal explicitement autorisé, pas de données privées ni de secrets, permissions limitées ; l'opérateur conserve le contrôle des publications et actions système. Les autorisations ponctuelles de mission ne deviennent pas des permissions permanentes.

## Prochaine passation
1. NETWORK-07A/07C : chaîne locale et publication privée effectuées ; conserver ACL restrictives, vérifier accès autorisés, ne pas activer Funnel.
2. Recette Beta navigateur : authentification, Desktop/assets, modèles et refus des routes admin via HTTPS. Résoudre HTTP 500 et qualifier un chat réel borné.
3. Tester réseau extérieur, reconnexion, redémarrage et persistance des services de recette.
4. Recevoir rapport Arcade : provenance des sources, catalogue, audio et tests.
5. Consolider les branches qualifiées et mettre à jour les documents canoniques avant prochaine release.

## Décision opérateur — Domaine unique et priorité déploiement (2026-12-03)
Le domaine officiel https://mu-th-ur-6001.duckdns.org/desktop/ doit devenir le point d'entrée utilisateur de la version commune NOSTROMO, sans attendre la finalisation de tous les ateliers. IONOS/Coolify héberge le Desktop et la passerelle ; les API restent same-origin et les services distants sont raccordés par routes explicites authentifiées via Tailscale. MagicDNS et ports locaux 3220/3250 restent réservés aux recettes et diagnostics. Ne pas rediriger le DNS public vers une machine domestique.
Base de convergence : integration/mother-functional-v2, après BETA-01B et qualification. Intégrer les correctifs Cloud en préservant les restrictions de routes ; ne pas publier aveuglément le Core complet. Afficher les ateliers non raccordés comme indisponibles, sans simuler leurs résultats. Conserver l'authentification publique existante. AUTH-02 suspendu ; aucune nouvelle modification ACL implicite. Vérifier l'état réel des ACL avant toute extension d'accès.
Priorité Cloud : recette isolée sur 18443, sauvegarde cohérente de l'ancienne instance et restauration vérifiée, test navigateur et API, plan de bascule réversible sur le domaine existant. Ne pas modifier le DNS si son enregistrement pointe déjà correctement vers IONOS. Ne pas basculer la production avant validation de la recette et accord opérateur sur la bascule. Les autres agents poursuivent leurs missions isolées ; le déploiement ne doit pas attendre BETA-10. Aucun secret dans Git.
