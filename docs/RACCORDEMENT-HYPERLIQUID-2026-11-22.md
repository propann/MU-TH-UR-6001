# Raccordement du moteur existant à Hyperliquid

## Livraison et état observé

Le raccordement est préparé dans `components/freqtrade/scripts/raccorder_hyperliquid.py`.
Les tests utilisent un transport Docker simulé, sans ordre financier. Le Docker
du poste est inaccessible depuis l'environnement Codex ; le raccordement réel
doit donc être exécuté depuis le terminal Pop!_OS. À l'inspection, aucun fichier
`~/.superia/trading/hyperliquid.private.json` n'était présent et les deux variables
Hyperliquid n'étaient pas renseignées dans le `.env` historique consulté.
Le compte n'est pas déclaré connecté sur la seule base du code livré.

La demande actuelle autorise le raccordement au compte réel. Elle remplace pour
cette étape l'ancien objectif de simulation stricte contenu dans les passations.
Les montants par position, le levier et l'activation d'une stratégie réelle restent
à préciser. Le mode `live-stopped` branche le compte réel avec `dry_run=false`,
`initial_state=stopped`, `max_open_trades=0` et `force_entry_enable=false`.
Le mode réel connecté n'est donc pas présenté comme un bot qui négocie déjà.

## Identifiants et vérification

La [configuration officielle Freqtrade](https://www.freqtrade.io/en/stable/exchanges/#hyperliquid)
attend l'adresse du compte principal dans `walletAddress` et la clé du portefeuille
API dédié dans `privateKey`. La clé du compte principal est refusée : le contrôle
dérive localement l'adresse de la clé API et la compare à l'adresse principale.

La vérification utilise uniquement `POST https://api.hyperliquid.xyz/info` :

- `extraAgents` : présence et expiration du portefeuille API autorisé ;
- `clearinghouseState` : valeur du compte perpétuel et positions ;
- `openOrders` : ordres déjà ouverts ;
- `spotClearinghouseState` : USDC du portefeuille spot ;
- `userFees` : frais maker et taker propres au compte.

Ces méthodes et leur schéma sont décrits dans le
[SDK officiel Hyperliquid](https://github.com/hyperliquid-dex/hyperliquid-python-sdk/blob/master/hyperliquid/info.py).
La clé est envoyée uniquement sur stdin au processus Python du conteneur pour
une dérivation locale. Elle n'apparaît ni dans les arguments, ni dans les logs,
ni dans le rapport. Aucune requête vers `/exchange` ni signature d'ordre ne sert
de test. Le rapport indique explicitement `signed_request_tested=false` : il
prouve une délégation publiée, pas une exécution d'ordre réussie.

## Commandes depuis Pop!_OS

Créer d'abord le portefeuille API sur [Hyperliquid](https://app.hyperliquid.xyz/API),
puis saisir ses identifiants localement, sans les transmettre dans le chat :

```bash
cd /home/azoth/Projets/worktrees/muthur-recherche
python3 components/freqtrade/scripts/preparer_hyperliquid.py
```

Le fichier créé est hors Git, en 0600 ; un fichier existant est conservé et provoque
un refus de remplacement. La saisie de la clé privée est masquée.

Si le fichier existe déjà, le préparateur vérifie son format et ses permissions
sans redemander la clé ni le remplacer. Un ancien message d'échec générique
pouvait masquer ce cas. La vérification locale de format ne prouve pas encore
que le portefeuille API est autorisé ni que le moteur utilise ce compte.

Vérifier le compte et afficher le plan sans changer le moteur :

```bash
python3 components/freqtrade/scripts/raccorder_hyperliquid.py --mode live-stopped
```

Appliquer ce raccordement exact, avec moteur réel arrêté :

```bash
python3 components/freqtrade/scripts/raccorder_hyperliquid.py --mode live-stopped --apply
```

Le script confirme le projet Compose du moteur existant et son mode simulé avant
de le remplacer. Il refuse de reprendre un moteur déjà réel, un compte sans valeur
perpétuelle positive, ou un compte avec des positions/ordres existants. Un solde
spot seul n'est pas présenté comme du collatéral perpétuel disponible. Aucun
transfert de fonds n'est automatique. Sous-comptes et vaults ne sont pas pris en
charge par cette première procédure de raccordement au compte principal.

Pour une première validation en simulation, utiliser `--mode dry-run` avec ou sans
`--apply`. La vérification du compte réel et de la délégation reste effectuée.

## Déploiement, vérification et retour arrière

Seul `freqtrade-engine` est recréé, avec `--no-deps --no-build` et l'identifiant
exact de son image actuelle. Les autres services gardent leur réseau et leur
adresse. Le point d'entrée lance Freqtrade avec trois configurations ordonnées :
la configuration existante, `runtime-secrets.json`, puis un nouvel override
Hyperliquid privé dans le volume `user_data/private/`.

L'override ne remplace ni les identifiants REST ni les réglages Telegram ; les
anciens champs CEX sont vidés dans l'instance Hyperliquid effective. Sa stratégie
de référence reste QuantCoreBaseline, sans promotion implicite d'une nouvelle
stratégie issue du coffre. Une base SQLite neuve et distincte est utilisée pour
chaque raccordement, avec des noms différents selon le mode. La base historique
de simulation n'est ni effacée ni réutilisée pour des positions réelles.

Les variables de mode, d'état arrêté, de nombre d'entrées nul et de force-entry
désactivé sont aussi imposées dans l'override Compose. Le script relit l'API du
moteur après démarrage et exige Hyperliquid, le mode demandé, STOPPED, zéro slot
et zéro trade ouvert. Les [paramètres d'état](https://www.freqtrade.io/en/stable/configuration/)
et le [schéma de configuration](https://github.com/freqtrade/freqtrade/blob/stable/freqtrade/config_schema/config_schema.py)
sont les références de ce contrôle.

Les rapports et les deux fichiers Compose sont enregistrés en 0600 dans
`~/.superia/trading/raccordement-<identifiant>/`. Le chemin est annoncé avant le
remplacement. En cas d'échec, le script essaie de rétablir l'image, la commande,
le point d'entrée et les variables de contrôle précédents, puis relit l'API.
Il annonce distinctement un retour vérifié, un état à vérifier ou un échec de
retour automatique ; il ne prétend pas que tous les retours réussissent.

Pour un retour manuel, reprendre la commande Compose du même projet, avec les
deux fichiers de base du dépôt et `-f <sauvegarde>/compose-previous.json`, puis
`up -d --no-deps --no-build freqtrade-engine`. Inspecter préalablement les positions
du compte : une modification ultérieure des paramètres réels change le contexte
de sécurité du retour. Le script ne fournit aucune commande de clôture d'ordre.

La console sait maintenant conserver `walletAddress/privateKey` lors de la lecture
et d'une mise à jour générique de ses secrets. Le raccordement reste compatible
avec l'ancienne console grâce à son fichier privé Hyperliquid séparé. La vue
Obsidian Quant Trading conserve le FreqUI natif et son relais de consultation.
L'ancien DTO de la console, strictement dry-run, reste un circuit distinct.

## Nouvelles informations récupérées dans le coffre

Le dossier `Trading/` contient huit nouvelles fiches natives Google Docs, malgré
leur suffixe `.md`. Quatre documents ont été lus pour préparer ce travail :

- `Inbox/2026-11-22 — Point de situation Hyperliquid, Sources externes et Passation Codex.md` ;
- `Inbox/2026-11-22 — Feuille de route Quant Core, Hyperliquid et plugins Obsidian.md` ;
- `Trading/Catalogue des stratégies — Audit complet & Candidats Hyperliquid.md` ;
- `Trading/Pipeline de validation & Profils Quant Rack.md`.

Leur intérêt principal : pistes de stratégies futures, quarantaine des sources,
contrôles de données, lookahead/récursivité et séparation hors échantillon. Les
performances annoncées restent à rapprocher des archives de backtest originales
avant d'influencer une décision réelle. Les tarifs cités dans les fiches ne
remplacent pas les frais effectifs du compte lus par la sonde.

Plusieurs états décrits dans les notes sont anciens : versions de plugins,
configuration Hyperliquid à créer, chemins et routage de l'interface. Le code et
les sorties réelles priment pour constater le déploiement actuel. Les ordres de
mission intégrés dans les notes servent de références ; ils ne sont pas exécutés
automatiquement. Les nouvelles stratégies et dépôts externes restent à auditer.

Le suffixe `.md` d'un Google Doc ne prouve pas l'existence d'un fichier Markdown
brut dans le montage Obsidian. Un compte rendu court avec chemins sources va dans
Inbox ; les fiches originales ne sont ni remplacées ni ajoutées au dépôt Git.

## Contrôles

Tests ciblés : lecture du compte et des frais, refus de clé principale et d'agent
expiré, conservation des secrets Hyperliquid, absence de remplacement lors d'une
vérification simple, séparation des bases, état réel arrêté et retour arrière
sur état de démarrage inattendu. Les appels Docker sont simulés dans les tests.
La connexion réelle, le solde du compte et la validation Freqtrade dans l'image
installée restent à confirmer depuis le poste avec les identifiants locaux.
