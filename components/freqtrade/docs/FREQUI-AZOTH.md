# FreqUI Azoth dans Obsidian

## Périmètre préparé

Cette version utilise réellement le code officiel de FreqUI, au commit
`ba9f272efe8cf42ed8bff33d382a2c26d015af2c`. Ses graphiques, tables,
authentification et lectures Freqtrade sont conservés. Le Dockerfile récupère
ce commit puis applique les adaptations de `ui/frequi-azoth/`.

Les principaux menus, la connexion, les titres du tableau de bord et de la vue
trading, les colonnes des opérations et les commandes de journaux sont traduits.
Il s'agit d'une première couverture française, pas d'une traduction exhaustive :
les pages avancées, certaines explications et les messages du moteur restent
à traduire. Aucun remplacement n'est appliqué aux données affichées.
Le fond sombre, les en-têtes cyan/vert et les chiffres tabulaires reprennent Azoth.

Le plugin Obsidian `quant-trading` affiche FreqUI dans un onglet indépendant.
Il n'a besoin ni de SuperIA Bridge, ni d'Ollama, ni de l'API IA 8765.
Le moteur Freqtrade continue de tourner dans son conteneur existant.

## Accès et consultation

```text
Obsidian / Quant Trading → FreqUI + relais nginx :8766 → freqtrade-engine:8080
Obsidian / SuperIA Bridge → service IA :8765 → Ollama
```

Le nouveau relais garde l'authentification native Freqtrade. Il ne contient
aucun secret ; aucun identifiant n'est injecté dans le JavaScript ou le plugin.
L'adresse API du formulaire est fixée à l'origine de FreqUI et la CSP limite
les connexions à cette origine. La session native reste dans le stockage
web local du poste ; les préférences synchronisées du plugin ne contiennent
que l'adresse de FreqUI.

Le relais autorise une liste explicite de GET de consultation et les POST
d'authentification et de lecture des chandeliers. Il refuse les actions moteur,
les ordres et les suppressions, même si on les appelle hors de l'interface.
Les contrôles d'ordres sont remplacés par « Consultation uniquement ».
Les lancements de backtests et les téléchargements de données restent refusés.
Les notifications websocket sont désactivées ; l'actualisation REST native reste
utilisée. Le relais ne modifie pas la configuration dry-run du moteur et ne
constitue pas une vérification de son mode actuel : contrôler celui-ci avant
mise en service et dans FreqUI après connexion.

Par défaut, 8766 est lié à **127.0.0.1**. Le port privé 8080 reste non publié.
Pour Windows, publier explicitement 8766 sur l'adresse LAN actuelle du serveur,
avec `FREQUI_BIND_ADDRESS`, et vérifier le pare-feu. Cette publication donne
accès à la page FreqUI et aux lectures authentifiées du moteur, sans publier
les actions de trading. Ne pas ouvrir ce port sur Internet.

## Construction et mise en service sur l'hôte

Le Compose additionnel s'utilise avec le **même nom de projet Docker** que le
moteur déjà actif. Depuis un worktree, omettre ce nom créerait un autre réseau.
Les commandes suivantes utilisent le fichier privé existant sans en afficher
le contenu ; elles ne redémarrent ni le moteur ni la console.

```bash
set -euo pipefail
task_project="$(docker inspect -f '{{ index .Config.Labels "com.docker.compose.project" }}' quantapex-freqtrade-core)"
test -n "$task_project"
ui_source=/home/azoth/serveur-local/worktrees/freqtrade-frequi-azoth
docker compose --env-file /home/azoth/serveur-local/sources/freqtrade/.env \
  -p "$task_project" -f "$ui_source/docker-compose.coolify.yml" \
  -f "$ui_source/docker-compose.frequi.yml" --profile trading-ui build freqtrade-ui
docker compose --env-file /home/azoth/serveur-local/sources/freqtrade/.env \
  -p "$task_project" -f "$ui_source/docker-compose.coolify.yml" \
  -f "$ui_source/docker-compose.frequi.yml" --profile trading-ui \
  up -d --no-deps freqtrade-ui
curl --noproxy '*' --fail --max-time 5 http://127.0.0.1:8766/healthz
```

Pour le LAN, préfixer **la commande `up`** avec
`FREQUI_BIND_ADDRESS=ADRESSE_LAN_ACTUELLE` ; vérifier d'abord que cette adresse
appartient au serveur. L'adresse 192.168.2.132 reste une dernière observation,
pas une réservation DHCP prouvée. Aucun mot de passe ne doit figurer dans l'URL.
Sur Windows, tester ensuite `http://ADRESSE_LAN_ACTUELLE:8766/healthz`, puis
ouvrir FreqUI et utiliser les identifiants REST du moteur, distincts du compte
de la console Quant Core. Vérifier connexion, mode dry-run, graphiques,
positions, historique et journaux avant d'installer la nouvelle version du
panneau IA. L'accès intégré dans Obsidian reste à vérifier dans Electron.

## Tests et limites de livraison

```bash
# FREQUI_TEST_SOURCE doit pointer vers un clone propre du commit figé.
FREQUI_TEST_SOURCE=/chemin/clone/frequi node tests/frequi-azoth.test.mjs
```

Trois tests réussissent avec les sources officielles récupérées : transformation
des sources, conservation des graphiques/API, refus des conflits et filtrage
des méthodes/routes. Le YAML est lisible par PyYAML. Les tests de filtrage lisent
la configuration ; ils ne remplacent pas un essai HTTP contre nginx.

L'environnement de préparation refuse le socket Docker et le réseau du shell.
L'image n'a donc pas été construite, nginx n'a pas été lancé et aucun rendu
Windows n'est attesté. Le build Vue, la syntaxe nginx réelle, la compatibilité
avec la version du moteur installée et la couverture REST restent à vérifier
sur l'hôte. Aucun service existant n'a été remplacé.

## Retour arrière

Arrêter uniquement `freqtrade-ui` avec le même projet et les mêmes fichiers
Compose (`stop freqtrade-ui`), puis désactiver Quant Trading dans Obsidian.
Restaurer les trois fichiers sauvegardés de SuperIA Bridge si sa version a été
remplacée. Ne pas utiliser `down -v` ; ne pas supprimer de volume ou de données.

## Références

- [FreqUI officiel](https://github.com/freqtrade/frequi)
- [Interface intégrée Freqtrade](https://www.freqtrade.io/en/stable/freq-ui/)
- [API Freqtrade](https://www.freqtrade.io/en/stable/rest-api/)

FreqUI reste sous sa licence GPL-3.0. L'image conserve son fichier de licence.
Les sources exactes et adaptations sont identifiées pour permettre la revue.
