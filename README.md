# MU-TH-UR-6001

Dépôt privé unifié du poste Azoth, assemblé le 21 novembre 2026.
L’interface quotidienne est **Obsidian + SuperIA Bridge** : chat Ollama,
notes et mémoire, voix Piper et suivi Quant Core en lecture seule.
Les flux RSS sont gérés par le plugin Obsidian rss-dashboard.

> **Mother OS V2 — RC2 (2026-12-01)** : branche `integration/mother-os-v2-rc2`, tag `v2.0.0-rc.2`.
> Convergence Knowledge Studio + ThinkPad : Sonic Studio **autonome** dans Mother Desktop (route `/sonic`,
> CSP dédiée, recette Chromium 12/12), Vault Doctor corrigé (cycle backup→clean→restore 12/12), installateur
> **dual mode** (systemd sudo + utilisateur sans sudo), distributions re-signées avec Sonic embarqué,
> instance permanente 3230 mise à jour avec sauvegarde/rollback (coffre réel read-only préservé), **363/363 tests**.
> Voir [rapports/RC2-OBSIDIAN-INDEPENDENCE.md](docs/migration/mother-os-v2/rapports/RC2-OBSIDIAN-INDEPENDENCE.md).
>
> **Mother OS V2 — RC1 (2026-11-30)** : branche `integration/mother-os-v2`, tag `v2.0.0-rc.1`.
> Nouvelle interface autonome **Mother Desktop** (http://127.0.0.1:3230/desktop en local ThinkPad)
> avec Mother Memory (coffre SuperIA-Vault monté en lecture seule), Mother Watch (100 flux RSS importés),
> Mother Connect et l'installateur multiplateforme. Obsidian reste l'interface historique pendant la
> transition. Voir [MOTHER-V2-STATUS.md](docs/migration/mother-os-v2/MOTHER-V2-STATUS.md) et
> [CHANGELOG-V2.md](docs/migration/mother-os-v2/CHANGELOG-V2.md).

## Référence Mother

[Documentation de référence Mother / SuperIA Bridge 1.15.0](docs/mother/README.md) : architecture, GPU, mémoire, outils, exploitation et recette.

## Architecture de référence — 28 novembre 2026

Obsidian est la finalité utilisateur. Mother/SuperIA orchestre les capacités ; Mother Link relie exclusivement les moteurs IA locaux. Aucun fournisseur d'inférence externe dans la cible. Sonic Lab, Quant Core et Az-N8N restent indépendants.

- [Étude globale](docs/mother/ETUDE-GLOBALE-2026-11-28.md)
- [Contrats des modules](docs/mother/CONTRATS-MODULES.md)
- [État de qualification](docs/mother/ETAT-QUALIFICATION-2026-11-28.md)
- [Plan de livraison](docs/mother/PLAN-LIVRAISON-2026-11-28.md)

## Organisation

| Chemin | Rôle |
|---|---|
| `components/super-ia/` | Serveur local, mémoire, index, voix et source du plugin Obsidian |
| `components/mother-link/` | Transport IA local mTLS et supervision ; qualifié en laboratoire, migration de production ouverte |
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
Les huit échecs du 21 novembre sont historiques. Le 28 novembre, la comparaison locale constate douze échecs identiques sur develop et Mother Link ; les corrections restent à requalifier. Voir l'état de qualification ci-dessus.
