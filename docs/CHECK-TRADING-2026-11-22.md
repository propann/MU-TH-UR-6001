# Contrôle du bot et des stratégies — 22 novembre 2026

## Conclusion et périmètre

Inventaire statique du dépôt et lecture des huit fiches Trading de Drive.
42 fichiers Python contiennent 42 classes directement dérivées de `IStrategy`.
Deux profils rack existent : `baseline` et `ichi-v1`. Une présence dans ces
dossiers ne prouve ni le chargement dans le conteneur, ni la rentabilité.

La connexion à FreqUI est confirmée par l'opérateur. L'exchange, le mode
simulation/réel, l'état et la stratégie du moteur restent à relever : aucun
rapport local de raccordement n'a été trouvé et la session de contrôle ne peut
pas joindre le socket Docker. Aucun ordre ni changement du moteur pendant ce
contrôle.

## Écarts constatés

| Sujet | Constat | Suite nécessaire |
|---|---|---|
| Inventaire Drive | Certaines fiches comptent encore 25 fichiers ; le dépôt en contient 42 | Actualiser le catalogue après comparaison avec le conteneur |
| Nouveaux prototypes | `QuantCoreBaselinePerps`, `QuantCoreSqueezeBreakout`, `QuantCoreRangeMaker` sont dans une fiche, absents de `strategies/` ; leurs trois extraits passent l'analyse syntaxique AST | Revue et essais isolés avant installation |
| Stops des trois prototypes | `stoploss: market` avec `stoploss_on_exchange: true` | Incompatible avec le support actuel **Freqtrade / Hyperliquid futures**, limité au stop-limit sur exchange ; tester aussi le risque de non-exécution d'une limite |
| Nom « RangeMaker » | Ordres limites GTC, sans garantie Post Only | Ne pas supposer des frais maker ; vérifier le support effectif ALO/Post Only avant d'en dépendre |
| Absence de biais | Pas de preuve dynamique fournie pour ces trois prototypes | `lookahead-analysis` et `recursive-analysis` sur des données adaptées ; la syntaxe ou l'absence de `.iloc[-1]` ne suffisent pas |
| Critères de promotion | Les fiches proposent PF > 1,3, DD < 15 %, 30–50 trades ; les deux profils déclarent PF minimal 1,05, DD maximal 20 %, 20 trades | Réconcilier explicitement les critères avant une promotion ; aucun seuil modifié ici |
| Sources externes | Quatre dépôts suggérés vérifiés par métadonnées ; `Nicolas-Formenton/delta-hedge` est archivé | Références de recherche uniquement ; métadonnées ≠ audit du code ou des performances |
| Exécution des anciens audits | Un script historique suppose un chemin Windows/WSL | Utiliser les outils de recherche du dépôt sur Pop!_OS ; ne pas lancer ce script tel quel |
| Index des notes | Les huit fichiers Drive sont des Google Docs natifs malgré leur suffixe `.md` | Vérifier leur export en véritables notes Markdown avant de supposer que l'index local de MOTHER les lit |

Les types d'ordres disponibles dans l'interface native Hyperliquid sont plus
larges que ceux pris en charge par son adaptateur Freqtrade. Vérifier également
la version réellement déployée avant de corriger la configuration.

## Résultats historiques : ce qu'ils démontrent

Les chiffres ci-dessous proviennent du [catalogue versionné](../components/freqtrade/strategy_library/CATALOG.md),
pas d'un nouveau backtest. Ils concernent les anciens essais Binance spot ou
le laboratoire FreqAI, **pas une validation Hyperliquid futures**. Les archives
brutes correspondantes n'ont pas été retrouvées dans les deux répertoires
`strategy_library/audit_results` inspectés ; les volumes Docker et anciens
supports n'ont pas pu être inspectés dans cette session.

| Candidat | Résultat rapporté | Décision de ce contrôle |
|---|---|---|
| QuantCoreBaseline | −14,2 % ; référence de développement légère | Conserver comme témoin technique, pas comme preuve de rentabilité |
| QuantCoreBounceResearch | +6,74 %, 13 trades, PF 7,21 ; hors échantillon −0,39 % | Échantillon insuffisant, pas de promotion |
| IchiV1Research | −0,13 %, DD 7,79 % ; coût indicateur élevé dans le benchmark cité | Recherche et mesure de ressources ; pas de promotion |
| RSIBollingerStrategy | −1,76 %, 37 trades, PF 0,62 | Révision expérimentale seulement |
| MatrixBugScalper | −98,66 %, 5 903 trades, PF 0,51 | Paramétrage rejeté |
| FreqaiCpuStrategy | −0,15 %, 137 trades | La chaîne d'entraînement fonctionne ; le modèle n'est pas qualifié |
| TWAP / Almgren-Chriss | Deux classes déclarent explicitement `can_short = True` | Outils d'exécution avec signaux d'exemple ; pas une preuve d'avantage prédictif |

Les trois nouveaux prototypes 1h/15m long-short sont des hypothèses à étudier,
pas trois stratégies supplémentaires déjà installées. `QuantCoreMeanReversion`
et `QuantCoreBreakout`, cités dans les fiches, ne sont pas davantage des classes
présentes dans le dossier actif. Les pourcentages et « consensus Reddit » sans
liens vers des discussions ou études précises restent des affirmations à sourcer.

## Données et ordre de validation

La réserve locale contrôlée précédemment contient BTC/ETH/SOL en **1d**, de 2021
à novembre 2026. Cela ne remplace pas les bougies 5m, 15m, 1h et informatives
4h nécessaires aux candidats. Aucun backtest multiannuel à ces granularités
n'est présenté comme réalisé. Les données Binance constituent un terrain de
recherche distinct ; elles ne reproduisent pas les frais, le funding et les
conditions de liquidité Hyperliquid.

1. Relever le moteur réel avec le diagnostic ci-dessous ; distinguer solde
   simulé, compte réel, positions et autorisation du portefeuille API.
2. Reconstituer les jeux OHLCV requis et leurs contrôles qualité ; documenter
   séparément données d'exécution, mark et funding selon le test futures.
3. Réviser les prototypes en laboratoire : ordres compatibles, frais réellement
   applicables, warmup, stops, protections et limites de ressources.
4. Exécuter chargement, backtest, lookahead, récursivité, hors échantillon et
   benchmark. Conserver les rapports et empreintes hors Git.
5. Observer en dry-run avant toute décision d'activation. Le contrôle actuel
   n'active aucune stratégie et ne fixe ni levier ni budget réel.

## Diagnostic du moteur en lecture seule

Depuis le terminal hôte ayant accès à Docker :

```bash
python3 /home/azoth/Projets/worktrees/muthur-recherche/components/freqtrade/scripts/verifier_bot.py
```

Le script utilise l'authentification déjà présente dans le conteneur, puis lit
`show_config`, `status` et, si disponible, `balance`. Il analyse les stratégies
par AST sans les importer. Aucun ordre, redémarrage ou changement de
configuration. Le résumé affiche exchange, mode, état, stratégie et compteurs ;
le rapport filtré est écrit en `0600` dans `~/.superia/audits/`.
Un solde lu en dry-run est explicitement marqué **SIMULÉ**. Ce diagnostic ne
teste pas la signature d'un ordre ni l'autorisation de trading du wallet API.

Pour refaire l'inventaire du dépôt, depuis `components/freqtrade/` :

```bash
python3 scripts/research/inventory_strategies.py strategies --output /tmp/strategies-inventaire.json
```

Attention au chemin : `scripts/research/inventory_all_sources.py`, et non
`scripts/inventory_all_sources.py` mentionné dans une fiche.

## Références

- [Inventaire détaillé des 42 classes](INVENTAIRE-STRATEGIES-2026-11-22.md).
- [Accueil Trading Drive](https://docs.google.com/document/d/1ksq5IT6KoeegFkyyPDS3NP72cphaTY95ujuGQlzGZdA/edit).
- [Prototypes proposés dans Drive](https://docs.google.com/document/d/1c49lquRFCIpIkhIHHha_FjsRiMovVVjVyOM9sbykxWU/edit).
- [Pipeline proposé dans Drive](https://docs.google.com/document/d/14tiCeTZz1OHn1WqqewoDbEyht_iNytIiWHuerZBzkDQ/edit).
- [Freqtrade : Hyperliquid](https://www.freqtrade.io/en/stable/exchanges/#hyperliquid).
- [Adaptateur Freqtrade stable](https://github.com/freqtrade/freqtrade/blob/stable/freqtrade/exchange/hyperliquid.py).
- [Freqtrade : lookahead-analysis](https://www.freqtrade.io/en/stable/lookahead-analysis/).
- [Hyperliquid : types d'ordres](https://hyperliquid.gitbook.io/hyperliquid-docs/trading/order-types).
- [Référence externe archivée](https://github.com/Nicolas-Formenton/delta-hedge).

Les originaux du coffre ne sont pas modifiés. Ce document résume le contrôle
technique ; les notes sources, secrets et rapports locaux restent hors Git.

## Validation et retour arrière

Analyse AST des 42 fichiers et des trois extraits proposés ; tests unitaires
du filtrage du diagnostic et de sa syntaxe embarquée. Le diagnostic n'a pas
pu être exécuté sur le moteur depuis cette session (socket Docker inaccessible).
Les deux tests du diagnostic passent. La suite Python complète compte 77 tests :
51 réussissent et 26 échouent sur `PermissionError: Operation not permitted`
à l'ouverture de sockets dans cet environnement restreint. Ces 26 cas restent
à vérifier en CI. Le contrôle Gitleaks des trois fichiers ajoutés et
`git diff --check` passent.

L'ajout du diagnostic et de ce rapport ne modifie aucun service ni aucune
exposition réseau. Retour arrière : retirer ces ajouts ; aucun déploiement
ou restauration du moteur n'est nécessaire.
