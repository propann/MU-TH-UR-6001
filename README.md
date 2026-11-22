# MU-TH-UR-6001

Le plugin **Quant Trading** est maintenant installé dans le même coffre Drive.
Son raccordement à Freqtrade via FreqUI officiel et la séparation du panneau IA
sont détaillés dans [TRADING-OBSIDIAN-2026-11-22.md](docs/TRADING-OBSIDIAN-2026-11-22.md).
Le service FreqUI reste à construire et démarrer sur l'hôte Linux ; les descriptions
historiques ci-dessous restent celles du déploiement antérieur.

Dépôt privé unifié du poste Azoth, assemblé le 21 novembre 2026.
L’interface quotidienne est **Obsidian + SuperIA Bridge** : chat Ollama,
notes et mémoire, voix Piper et suivi Quant Core en lecture seule.
Les flux RSS sont gérés par le plugin Obsidian rss-dashboard.

## Organisation

| Chemin | Rôle |
|---|---|
| `components/super-ia/` | Serveur local, mémoire, index, voix et source du plugin Obsidian |
| `components/freqtrade/` | Quant Core, API privée et configuration de déploiement du moteur |
| `components/Az-N8N/` | Automatisation facultative ; aucun nouveau service lancé par cette livraison |
| `obsidian/` | Documentation et réglages de départ sans secrets |
| `config/`, `scripts/`, `docs/` | Infrastructure et exploitation du poste actuel |
| `services/` | Liens relatifs vers les composants, pour les outils Linux |

Les composants sont inclus en source : aucun sous-module à récupérer. Leurs
licences et documentations sont conservées. Les références Git d’origine sont
consignées dans [la provenance](config/provenance-sources.json), avec les
modifications de travail incluses. Les anciens dépôts restent conservés.
Sous Windows, ouvrir directement `components/` si les liens symboliques de
`services/` ne sont pas disponibles.

## Utiliser Obsidian sur une autre machine

Voir [le guide Obsidian](obsidian/README.md) et
[la reprise réseau](docs/REPRISE-RESEAU.md). Le serveur est actuellement sur
`192.168.2.132:8765/ia/`. Il doit être allumé et accessible depuis le client.
La reconnexion est automatique ; le modèle choisi est mémorisé. Un changement
de code du plugin demande son rechargement une fois dans Obsidian.

Le Drive `SuperIA-Vault` reste la source documentaire de synchronisation.
Git versionne le logiciel. Les notes personnelles, bases, historiques privés,
modèles et mots de passe ne sont pas inclus dans cette première publication.
Un dépôt privé ne remplace pas les sauvegardes de ces données.

## Développer sans démarrer le trading

```bash
cd components/super-ia
npm ci
npm run build
node tests/obsidian-bridge.test.mjs
node tests/speech.test.mjs
node tests/trading.test.mjs
```

Pour Quant Core : `bun test console/lib` depuis `components/freqtrade/`.
Ne pas lancer toute la stack pour vérifier une modification de code.
Le moteur reste en dry-run. La vue Obsidian ne publie aucune commande financière.

Les unités systemd et scripts historiques décrivent encore les chemins du
poste Pop OS actuel. Cloner ce dépôt ne déplace aucun service, ne modifie pas
les montages Drive et ne redémarre pas le moteur. Lire
[le déploiement](docs/DEPLOIEMENT.md) avant toute installation sur un autre hôte.

## État de la livraison

Voir [les vérifications et limites](docs/LIVRAISON-2026-11-21.md).
Les tests simulés ne constituent pas une preuve d’écoute ou de rendu Windows.
Les huit échecs préexistants du socle CLI sont conservés et documentés.
