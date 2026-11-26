# Super IA

**Serveur local du panneau SuperIA Bridge dans Obsidian, avec chat Ollama, notes,
mémoire, voix et suivi du bot en lecture seule.**

Le poste Linux exécute un seul processus Super IA : API privée sur 3210 et
entrée LAN limitée sur 8765. Obsidian fournit l’interface principale et son
plugin rss-dashboard gère les flux RSS. Le bridge ne dépend pas de Copilot,
de ses skills, ni de l’ancien service Veille.

Voir [le guide du bridge](docs/MEMOIRE_OBSIDIAN.md) et
[l’API web](docs/WEB.md). La branche active est `feat/obsidian-memory`, dans
le worktree `super-ia-obsidian-memory`. Les corrections récentes comprennent
encore des modifications et fichiers non suivis : HEAD seul ne reproduit pas
la livraison locale. Aucune fusion ni publication Git n’est faite automatiquement.

Le socle d’orchestration d’agents v0.20 et le profil Raspberry Pi restent
optionnels. Ils ne sont pas requis pour utiliser le panneau. Le Pi n’impose
aucun modèle local ; sur le poste actuel, Ollama fournit les modèles Linux.

## Socle d’orchestration conservé — v0.20.0

La branche de développement couvre :

- SQLite WAL, migrations, projets, missions, runs, événements et leases ;
- DAG de missions avec cycles refusés et blocages automatiques ;
- branches et worktrees Git ;
- contexte ciblé et manifestes SHA-256 ;
- runner avec logs, heartbeat, timeout et arrêt des descendants ;
- Codex et Mistral Vibe dans un pipeline contrôlé ;
- Gitleaks, Bubblewrap, masquage privé et garde des modifications ;
- reviewer indépendant, retries bornés et détection de boucle ;
- receipts vérifiables ;
- Connection Matrix pour CLI, APIs, cloud, MCP, ACP, A2A, SSH et web assisté ;
- politique anti-SSRF et sondes réseau explicites ;
- rapport global `readiness` hors ligne ;
- routeur explicable par capacités, disponibilité, coût, préférences et mesures locales bornées ;
- registre privé de benchmarks sans prompt, code, réponse ou secret ;
- API privée d’exploitation et entrée Obsidian sans code d’entrée ;
- notifications locales privées, expurgées et dédupliquées ;
- arrêt d’urgence global bloquant les runs réels et arrêtant les groupes gérés récents ;
- sauvegardes locales cohérentes incluant safety, notifications et benchmarks ;
- restauration atomique vers une nouvelle cible ;
- drill de reprise hors ligne comparant aussi les benchmarks ;
- préflight Pi/HDD/SSH strictement en lecture seule ;
- plans Restic non destructifs ;
- daemon et service systemd utilisateur pour le Pi ;
- CI durcie et Dependabot.

Le détail vérifié est dans [docs/STATUS.md](docs/STATUS.md).

## Installation de développement

```bash
git clone https://github.com/propann/super-ia.git
cd super-ia
git switch feat/obsidian-memory
npm install
npm test
npm link
```

Node.js **22.5 ou supérieur** est requis.

## Profil facultatif Raspberry Pi 5

Ordre matériel retenu :

```text
SD → installation ou migration vers HDD/SSD → vérification du boot → SSH → Super IA
```

Le guide détaillé est dans [docs/PI_BOOTSTRAP.md](docs/PI_BOOTSTRAP.md).

Après le boot HDD/SSD et l’accès SSH :

```bash
sh install/pi/preflight.sh
bash install/tools/prepare-machine.sh --phase plan --profile standard
sudo bash install/tools/prepare-machine.sh --phase system --profile standard
bash install/tools/prepare-machine.sh --phase user --profile standard
bash install/tools/prepare-machine.sh --phase superia
bash install/tools/prepare-machine.sh --phase verify --profile standard
```

Le préflight ne modifie rien et ne contacte aucun serveur. Il indique notamment si `/` est encore sur SD ou déjà sur USB/HDD/SSD/NVMe.

Profils :

```text
core      Codex, Mistral Vibe, Repomix, Gitleaks, Bubblewrap, Restic et socle
standard  + Gemini, Qwen, OpenCode, Aider, mini-SWE-agent, GitHub CLI, tmux
full      + Claude Code, pre-commit et Ruff
```

Aucun profil n’installe Ollama, llama.cpp, LocalAI ou des poids de modèle.

## Vérifier la machine

```bash
superia doctor
superia security sandbox-check
superia safety status
superia readiness
```

`readiness` distingue :

- **contrôle local prêt** : état, Git, DAG et registre cohérents ;
- **agents réels prêts** : Gitleaks, Bubblewrap récent, agent installé, politiques sûres et arrêt d’urgence libre.

La commande ne contacte aucun serveur et ne lit aucune valeur de secret.

## Routeur et benchmarks locaux

```bash
superia route --mode plan --budget zero
superia route --mode build --budget low
superia route --mode review --budget any --json

superia benchmark record codex-cli \
  --mode plan --success \
  --duration-ms 42000 \
  --cost-eur 0 \
  --quality 85
superia benchmark summary
```

Le routeur :

- ne lance aucun agent ;
- n’effectue aucun appel réseau ;
- ne dépense rien ;
- examine les commandes réellement présentes ;
- refuse les adaptateurs non prêts ou sans capacités suffisantes ;
- respecte la politique API, le budget et les préférences du projet ;
- sépare la recommandation du verdict `readiness` autorisant ou non un lancement réel ;
- explique chaque sélection et exclusion ;
- utilise les mesures locales uniquement à partir de trois échantillons comparables ;
- borne leur influence entre -40 et +45 points ;
- ne permet jamais à une mesure de contourner sécurité, budget, capacités ou arrêt d’urgence.

Le registre se trouve dans `SUPERIA_HOME/providers/benchmarks.json` en `0600`. Il contient seulement fournisseur, mode, réussite, durée, coût, note optionnelle et horodatage. Aucun champ libre ne permet d’y stocker un prompt, du code, une réponse ou un secret.

La méthode complète est dans [docs/BENCHMARKS.md](docs/BENCHMARKS.md).

## Arrêt d’urgence

```bash
superia safety status
superia safety engage --category security
superia safety release
```

Quand il est engagé :

- Codex, Vibe, pipelines et runs manuels réels sont refusés ;
- diagnostics, sauvegardes, consultation et dry-runs restent disponibles ;
- les runs gérés avec PID sûr et heartbeat récent reçoivent `SIGTERM`, puis `SIGKILL` après une seconde s’ils résistent ;
- l’action est auditée sans prompt, payload ou secret ;
- le web affiche l’état mais ne peut pas le modifier.

L’état privé se trouve dans `SUPERIA_HOME/safety/emergency-stop.json` en `0600`. Un fichier invalide est conservé et bloque les exécutions réelles.

## Interface web locale

```bash
superia web
```

Adresse :

```text
http://127.0.0.1:3210
```

L’interface montre projets, missions, runs, notifications, arrêt d’urgence, événements et readiness. Elle est limitée à la boucle locale. L’entrée Obsidian facultative publie uniquement ses routes utiles sur le LAN, sans système de connexion. Voir [WEB.md](docs/WEB.md).

## Notifications locales

```bash
superia notify status
superia notify run
superia notify list --limit 50
```

Le daemon produit des reçus locaux pour les fins et interruptions de runs ainsi que les missions bloquées. Les messages ne reprennent ni prompts, ni notes, ni payloads, ni métadonnées, ni diagnostics. Chaque reçu est dédupliqué par SHA-256 et stocké en `0600`.

Aucun canal réseau n’est activé.

## Missions et pipeline

```bash
superia init
superia task create "Modifier le module d'authentification"
superia task update TASK-0001 \
  --priority high \
  --allow-path "src/auth/**" \
  --allow-path "tests/auth/**" \
  --accept "tests réussis"

superia worktree TASK-0001

superia pipeline run TASK-0001 \
  --builder codex \
  --reviewer vibe \
  --max-attempts 3 \
  --max-price 0.25 \
  --max-total-price 0.75
```

Flux :

```text
builder
  → Gitleaks
  → Bubblewrap
  → contrôle du diff
  → validations locales
  → reviewer différent
  → receipt SHA-256
  → approbation humaine
```

Aucune fusion Git n’est automatique.

## Connexions

```bash
superia connection init
superia connection dashboard
superia connection doctor
superia connection policy
```

Les connexions sont désactivées par défaut. Le registre privé ne contient que les noms des variables attendues.

Une sonde réseau doit être demandée explicitement :

```bash
superia connection probe <ID> --network --timeout-ms 5000
```

L'arène persistante des IA et consoles est documentée dans [docs/ARENA.md](docs/ARENA.md). Les groupes sont enregistrés sur le disque dans `SUPERIA_HOME/arena.json`, jamais dans la page web.

Elle utilise `HEAD`, n’envoie aucune authentification et ne suit aucune redirection.

## Sauvegardes et reprise

```bash
superia backup create
superia backup list
superia backup verify ~/.superia/backups/backup-YYYYMMDDHHMMSS
superia backup restore ~/.superia/backups/backup-YYYYMMDDHHMMSS \
  --target "$HOME/superia-restored-check"
superia backup drill
```

La restauration :

- exige une cible absente ;
- vérifie manifeste, tailles et SHA-256 ;
- contrôle l’intégrité SQLite ;
- valide chaque ligne JSONL ;
- valide le registre de benchmarks lorsqu’il existe ;
- écrit dans un dossier temporaire puis effectue un renommage atomique ;
- produit un reçu privé ;
- ne remplace jamais automatiquement le contrôle actif.

Le drill crée et restaure une copie isolée, compare projets, missions, runs, événements, journal et nombre de benchmarks, puis supprime la copie sauf avec `--keep`.

La procédure complète est dans [docs/RECOVERY.md](docs/RECOVERY.md).

Restic reste opt-in :

```bash
superia restic init
superia restic status
superia restic backup
superia restic backup --execute --network
```

La rétention est seulement prévisualisée avec `forget --dry-run`. Aucun `--prune` automatique n’est généré.

## Contrôle global

```bash
superia control status --json
superia project list
superia task board
superia run list
superia events --limit 100
superia safety status
superia notify list
superia benchmark summary
superia route --mode plan --budget zero
superia backup drill
superia daemon --once
superia matrix
superia web
```

## Ce qui exige encore le Pi ou les comptes

- installation ARM64 réelle du profil Standard ;
- preuve que la racine boote sur le HDD/SSD cible ;
- autotest Bubblewrap sur le noyau du Pi ;
- validation du service après déconnexion ;
- test réel de l’arrêt d’urgence sous systemd ;
- validation web/mobile et notifications après redémarrage ;
- choix du coffre de secrets ;
- restauration v0.20 sur le stockage réel ;
- dépôt Restic et restauration hors machine ;
- authentification interactive des CLI ;
- tests bornés des fournisseurs activés ;
- handshakes MCP, ACP, A2A et worker SSH ;
- coupure brutale et reprise ;
- pipeline réel Codex/Vibe avec receipts ;
- au moins trois mesures réelles comparables par fournisseur et par mode ;
- import automatique des mesures depuis les receipts.

## Sonic Lab V1

Studio musical local intégré à Obsidian : trois partitions synchronisées, racks FX, bibliothèque de morceaux liés et copilote Mother. [Documentation complète](docs/SONIC_LAB.md) · [Guide utilisateur](docs/SONIC_LAB_GUIDE_UTILISATEUR.md) · [Qualification](../../docs/SONIC_LAB_V1_QUALIFICATION.md). Pour ce module, develop est la branche d'intégration et main la branche stable ; les indications de worktree historiques ci-dessus concernent le socle Super IA.

## Documentation

- [Mémoire locale et Obsidian : usage, activation et retour arrière](docs/MEMOIRE_OBSIDIAN.md)

- [État vérifié](docs/STATUS.md)
- [Mise en route SD → HDD/SSD → SSH](docs/PI_BOOTSTRAP.md)
- [Installation Pi](docs/PI_INSTALL.md)
- [Sauvegarde et restauration](docs/RECOVERY.md)
- [Benchmarks et routeur mesuré](docs/BENCHMARKS.md)
- [Arrêt d’urgence](docs/SAFETY.md)
- [Interface web locale](docs/WEB.md)
- [Notifications locales](docs/NOTIFICATIONS.md)
- [Feuille de route](docs/ROADMAP.md)
- [Suivi des tâches](docs/TASK_TRACKER.md)
- [Registre projet](docs/ROADMAP_TRACKER.json)
- [Connexions](docs/CONNECTIONS.md)
- [Arène persistante](docs/ARENA.md)
- [Stockage PC → Pi](docs/STORAGE.md)
- [Pipeline](docs/PIPELINE.md)
- [Sandbox](docs/SANDBOX.md)
- [Receipts](docs/RECEIPTS.md)
- [Sécurité](docs/SECURITY.md)

## Licence

MIT.
