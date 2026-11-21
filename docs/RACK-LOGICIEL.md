# Rack logiciel de MU-TH-UR (Mother)

> Inventaire et conception : ce registre n’est pas chargé comme moteur de routage.
> L’exploitation actuelle est décrite dans [ARCHITECTURE.md](ARCHITECTURE.md).

## L’idée

MU-TH-UR — Mother — est le rack qui relie les logiciels du poste. Chaque
logiciel devient un **module**. Le module se branche au rack par un **adaptateur**
(API, CLI, protocole MCP ou accès local). L’adaptateur fournit une ou plusieurs
**capacités** que le chat, la CLI et les automatismes peuvent demander selon
leur profil et leurs permissions.

Dans cette conception, le modèle ne choisit pas les logiciels ni leurs droits. Il demande une
capacité comme `obsidian.notes.search` ; Mother vérifie la portée, choisit
l’adaptateur raccordé, exécute l’action et retourne un résultat normalisé.

```text
Chat / CLI / automatisme / futur client MCP
                    │ demande une capacité
                    ▼
          Rack Mother : registre + permissions
                    │ choisit une route
                    ▼
             Adaptateur du module
                    │
         Obsidian / Git / Veille / Quant
```

Le rack rassemble les prises et les permissions. Il ne remplace ni les
applications, ni leurs dépôts sources, ni leurs interfaces natives.

## Inventaire audité

| Module | Capacités observées | Ressource et portée | État |
|---|---|---|---|
| Ollama | conversation locale, liste de modèles | modèles locaux | actif |
| Mistral API | conversation et liste des modèles accessibles | modèle choisi explicitement ; contexte Obsidian exclu côté serveur | actif sur choix explicite |
| Workspace du chat | lister, lire et écrire des fichiers | dépôt courant Super IA ; chemins sensibles et cachés filtrés | outils déclarés ; écritures limitées par les permissions du service |
| Obsidian | recherche, récupération d’extraits cités, création de brouillons | coffre Google Drive monté ; écriture IA limitée à `Inbox/` | actif via adaptateur natif |
| Git et Super IA | inspecter dépôts, tâches, worktrees et exécutions contrôlées | dépôts enregistrés et worktrees dédiés | actif via CLI et plan de contrôle |
| rss-dashboard | collecte et lecture RSS dans Obsidian | flux gérés par le plugin | interface active ; hors outils du chat |
| Veille Azoth | ancien collecteur et cockpit | archives locales | retiré des dépendances actives |
| Quant Core / Freqtrade | consulter l’état du moteur simulé | session `dry-run` | lecture directe de l’API privée ; aucune capacité d’ordre exposée aux modèles |
| Az-N8N | workflows d’automatisation | instance arrêtée | archivé, désactivé |
| MCP | types `mcp-stdio` et `mcp-http` au catalogue | aucune découverte ni aucun appel MCP exécuté | métadonnées seulement |

Les outils hôtes détectés par `src/tools/catalog.ts` (Git, `rg`, `jq`, SQLite,
Gitleaks, Bubblewrap, Docker, Restic, etc.) forment une autre famille : ce sont
des dépendances d’exploitation. Leur présence dans le PATH ne les rend pas
automatiquement disponibles au modèle. Les fournisseurs IA et les connexions
décrivent, eux, les moteurs et les transports. Le rack les reliera par leurs
capacités sans les confondre.

Le registre initial est décrit dans [`../config/rack.yaml`](../config/rack.yaml).
Il constitue l’inventaire central de Mother ; il n’est pas encore chargé comme
configuration d’exécution par les applications.

## Contrat d’une capacité

Chaque capacité possède :

- un identifiant stable, indépendant du nom du logiciel et de l’IA choisie ;
- un schéma d’entrée et de sortie validé ;
- un module, un adaptateur et une portée de ressource ;
- une permission (`read`, `write`, `network-read`, `financial-action`, etc.) ;
- un état réel : disponible, optionnel, désactivé ou à construire ;
- une durée maximale et un reçu expurgé pour les actions importantes.

Exemple de route :

```yaml
capability: obsidian.notes.search
module: obsidian-vault
adapter: rclone-mount-and-superia-native-api
resource: vault-markdown
permission: read
```

Plusieurs logiciels peuvent fournir une capacité compatible. Mother choisit une
seule route pour une ressource donnée et rend le choix visible. `workspace.files.read`
et `obsidian.notes.read` restent deux capacités distinctes : elles ne portent
pas sur la même ressource ni les mêmes règles.

## Règles de raccordement

1. Tous les modèles Ollama locaux reçoivent le même catalogue de capacités du
   chat. Le profil de rack et la ressource déterminent les permissions, pas le
   nom du modèle.
2. Aucun secret ni accès de trading n’est exposé aux modèles.
3. Le contexte documentaire local ne part pas vers Mistral ; le serveur impose
   cette règle même si une requête la contourne dans l’interface.
4. Les notes existantes ne sont pas remplacées par l’IA. Les brouillons sont
   créés exclusivement dans `Inbox/` et citent leurs sources.
5. Un module désactivé ou en cours d’étude ne s’active pas parce qu’un modèle
   le mentionne.
6. Les écritures, commandes, accès réseau et actions financières auront des
   niveaux de confirmation distincts dans la politique du rack.

## Écarts constatés pendant l’audit

- Les outils du chat résident encore directement dans `src/web/server.ts` ;
  ils ne passent pas par le registre canonique.
- Les routes Obsidian sont natives et séparées des outils workspace.
- `providerCatalog`, `connectionCatalog` et `localToolCatalog` cataloguent des
  choses différentes, mais n’ont pas encore de clés de capacités communes.
- Des descriptions machine indiquaient que le modèle Abliterated n’avait pas
  d’outils. Les diagnostics prouvent que les deux modèles Ollama appellent
  actuellement `list_files` ; la politique documentée est donc alignée sur la
  règle demandée : mêmes capacités locales pour les deux.
- MCP n’est pas opérationnel. Créer un serveur MCP seul ne le raccordera pas au
  chat Mother ; il faut un client MCP dans l’hôte Super IA.
- La synchronisation Obsidian actuelle passe par un montage rclone vers Drive.
  Le réseau local n’est pas encore le transport de synchronisation du coffre.

## Construction par étapes

### Étape 1 — socle canonique

- garder un identifiant canonique par capacité et distinguer modules,
  adaptateurs, ressources, routes et permissions ;
- enregistrer les définitions dans Mother et valider le schéma au démarrage ;
- extraire d’abord les outils du chat dans des adaptateurs testables ;
- faire utiliser le même registre à l’interface web et à la CLI ;
- afficher l’état d’un module sans activer ni lancer son logiciel.

### Étape 2 — premier rack opérationnel

- raccorder `workspace.files.list/read/write` avec les limites de chemins
  actuelles et un contrôle explicite pour les écritures ;
- raccorder `obsidian.notes.search` et `obsidian.context.retrieve` au coffre local ;
- raccorder `obsidian.drafts.create` à `Inbox/` uniquement ;
- journaliser module, capacité, ressource, résultat et accord sans contenu
  privé ni secret.

### Étape 3 — composition

- relier Git, Veille et le statut Quant par adaptateurs dédiés ;
- ajouter la traduction d’articles comme workflow explicite avec source, langue
  cible et brouillon produit ;
- créer les profils de rack (recherche, édition, maintenance) sans mélanger
  leurs ressources ;
- prototyper le serveur Obsidian MCP `stdio`, puis le client MCP Mother ;
- comparer MCP aux adaptateurs natifs avant de garder les deux routes.

L’ordre est volontaire : le registre et les permissions précèdent les plugins.
L’outil MCP et l’adaptateur natif réutiliseront la même capacité plutôt que de
créer une seconde logique de sécurité.

## Synchronisation entre machines

Google Drive est actuellement la source officielle et rclone monte le coffre
sur Linux. Syncthing peut utiliser le Wi-Fi existant entre pairs présents sur
le même LAN, mais ne doit pas être ajouté en écriture à côté de Drive sur le
même dossier. Il faut d’abord arrêter un choix d’autorité, inventorier les
chemins Obsidian de chaque machine, créer une copie de test et configurer le
versionnement avant d’activer un pair.

Voir aussi [`IA-OBSIDIAN.md`](IA-OBSIDIAN.md),
[`RESEAU-LOCAL.md`](RESEAU-LOCAL.md) et
[`../config/services.yaml`](../config/services.yaml).
