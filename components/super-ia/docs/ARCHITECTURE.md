# Architecture de Super IA

## Déploiement Obsidian actuel

```text
Obsidian / SuperIA Bridge → :8765/ia/api/ → processus Super IA
                                           ├── Ollama privé
                                           ├── index SQLite, mémoire, historique
                                           ├── Piper et brouillons Inbox
                                           └── Quant Core privé, lecture seule
Obsidian / rss-dashboard → RSS
```

Le même processus garde son API complète sur 127.0.0.1:3210. La surface LAN
filtre les routes ; aucune identification d’entrée n’y est demandée. Le coffre
Drive est la source documentaire, les modèles restent locaux. Les archives
techniques de Copilot sont exclues de la recherche automatique. Les clés de
fournisseurs restent dans leur coffre privé et n’ouvrent pas le panneau.

## Socle d’orchestration conservé

Le schéma suivant décrit le socle CLI et ses fonctions facultatives, pas des
services supplémentaires à lancer pour utiliser Obsidian.

```text
CLI superia
   │
   ├── console Matrix
   ├── registre des fournisseurs
   ├── diagnostic des outils installés
   ├── scanner du dépôt Git
   ├── gestionnaire de missions persistantes
   ├── gestionnaire de worktrees
   ├── configuration et politique de coût
   ├── futur constructeur de contexte
   ├── futur expurgateur de secrets
   └── futurs adaptateurs
          ├── CLI officielles
          ├── agents open source
          ├── modèles locaux
          ├── navigateur assisté
          └── API plafonnée
```

## Flux local actuel

```text
superia scan
   ↓
RepositoryScan
   ↓
superia task create
   ↓
.superia/tasks/TASK-XXXX.json
   ↓
superia worktree TASK-XXXX
   ↓
branche agent/task-xxxx-* dans un worktree séparé
```

La console `superia matrix` agrège ce flux et affiche l'état réel du dépôt, des missions, des fournisseurs et de la politique économique.

La cible d’unification des outils est documentée dans
[`ARCHITECTURE_RACK_LOGICIEL.md`](ARCHITECTURE_RACK_LOGICIEL.md) : capacités
canoniques, modules raccordables et permissions communes.

## Contrat futur d'un adaptateur

Un adaptateur devra déclarer : transport, méthode d'authentification, capacités, coût, limites, mode non interactif, permissions nécessaires et format de résultat.

Le cœur ne doit jamais contenir une logique spécifique à un fournisseur. Il choisit une capacité, puis l'adaptateur traduit la mission.

## Modes

- `read-only` : inspection et planification ;
- `worktree` : écriture confinée, tests et commit local ;
- `web-assisted` : paquet de contexte expurgé, envoi validé par l'utilisateur et import de réponse ;
- `api-budgeted` : appel automatisé avec plafond, journal et arrêt immédiat au dépassement.
