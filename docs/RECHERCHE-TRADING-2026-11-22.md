# Hyperliquid, historiques et stratégies — 22 novembre 2026

## État réel

Le moteur existant a été confirmé en dry-run par le raccordement effectué sur
Pop!_OS. Cette branche ne change ni son marché, ni ses clés, ni son service.
La création du compte Hyperliquid est en cours : aucune authentification de ce
compte ni signature d'ordre n'a été testée.

Trois historiques **Binance USD-M**, obtenus par l'API publique via le connecteur
Binance, sont réellement enregistrés hors Git :
`/home/azoth/serveur-local/donnees/backtests/binance-usdm/reference-1d/`.
BTCUSDT, ETHUSDT et SOLUSDT disposent chacun de 2 151 bougies journalières fermées,
du 1er janvier 2021 au 21 novembre 2026 inclus : 6 453 bougies au total.
Chaque fichier possède un manifeste avec provenance, bornes et SHA256.
Les séries ont été contrôlées : continuité quotidienne, unicité des dates,
bornes OHLC, valeurs finies et volumes non négatifs.

Ces données journalières permettent d'étudier les régimes. Elles ne suffisent
pas aux stratégies 15 minutes. Elles ne sont jamais renommées Hyperliquid.

## Préparer la liaison privée

[La documentation Freqtrade Hyperliquid](https://www.freqtrade.io/en/stable/exchanges/#hyperliquid)
utilise `exchange.walletAddress` pour l'adresse du compte principal et
`exchange.privateKey` pour la clé du portefeuille API dédié. L'exemple dry-run
du dépôt emploie désormais ces champs. Ne pas fournir la clé du compte principal.

Depuis la racine de cette branche, lorsque le portefeuille API sera créé :

```bash
python3 components/freqtrade/scripts/preparer_hyperliquid.py
```

La saisie de la clé est masquée. Le résultat est écrit exclusivement dans
`~/.superia/trading/hyperliquid.private.json`, en mode 0600, avec `dry_run: true`.
Un fichier existant est refusé. Ce script ne valide pas les droits du portefeuille,
ne contacte pas l'exchange et ne modifie pas le moteur.

Ce fichier est un **override exchange**, pas un remplacement des identifiants REST,
Telegram et autres réglages du moteur. Pour un futur moteur de validation,
charger l'exemple Hyperliquid puis la configuration privée en dernier avec
`--config`. Le moteur actuel utilise son volume persistant et
`user_data/private/runtime-secrets.json` ; le script d'amorçage ne remplace jamais
ce fichier existant. Ne pas coller cette clé dans le formulaire générique key/secret
de la console et ne pas remplacer son fichier privé sans conserver les autres champs.
Le raccordement du compte au volume réel reste à effectuer après vérification des
droits et du dry-run, séparément de cette collecte publique.

## Constituer les données fines

L'[API candleSnapshot Hyperliquid](https://hyperliquid.gitbook.io/hyperliquid-docs/for-developers/api/info-endpoint#candle-snapshot)
ne conserve que les 5 000 dernières bougies par intervalle. Cela ne fournit pas
plusieurs années en 15 minutes. Les [archives officielles Hyperliquid](https://hyperliquid.gitbook.io/hyperliquid-docs/historical-data)
décrivent notamment des instantanés de carnet et des contextes d'actifs, avec
des lacunes possibles et un stockage S3 à frais de transfert. Aucun téléchargement
payant n'est lancé ici.

Deux collectes séparées sont prêtes, sans compte ni secret :

```bash
# Natifs récents : environ 52 jours maximum en 15 minutes ; contexte de marché daté.
python3 components/freqtrade/scripts/collecter_hyperliquid.py

# Archives longues : janvier 2021 à octobre 2026 inclus, BTC/ETH/SOL, 15 minutes.
python3 components/freqtrade/scripts/collecter_backtests.py --end 2026-10 --download
```

Sans `--download`, la seconde commande affiche le plan. Le cache mensuel permet
la reprise ; les archives déjà présentes sont revérifiées. SHA256 est comparé
au fichier `.CHECKSUM` publié par Binance, puis les bougies sont validées. Un mois
incomplet, un trou ou un doublon interrompt la collecte, sans compléter artificiellement
la série. Les fichiers finaux sont normalisés au format JSON OHLCV Freqtrade.
Source et schéma : [Binance public data](https://github.com/binance/binance-public-data).

La collecte native est bloquée ici par la résolution DNS du terminal d'exécution ;
ces deux commandes restent à lancer depuis Pop!_OS. Seule la collecte quotidienne
via le connecteur est acquise à cette date.

Ces collecteurs ne téléchargent que les OHLCV et, côté Hyperliquid, une photographie
des contextes. Pour un backtest futures exploitable, ajouter les données de
funding/mark nécessaires avec les outils Freqtrade et vérifier leur couverture.
Intégrer frais, financement, spread, glissement et liquidations. Un résultat Binance
USDT ne prouve pas un résultat Hyperliquid USDC.

## Point sur les stratégies

L'[inventaire statique](INVENTAIRE-STRATEGIES-2026-11-22.md) recense 42 classes
directement dérivées de `IStrategy`. Deux profils seulement sont enregistrés dans
`quant_rack/profiles` : `baseline` et `ichi-v1`. « Profil enregistré » ne signifie
pas « stratégie rentable » ni « actuellement exécutée ». Aucun nouveau résultat
de backtest ou classement de performance n'est produit par cette branche.

| Famille | État observé dans le code | Étape utile |
|---|---|---|
| QuantCoreBaseline | EMA50/200, RSI, ADX, ATR, volume ; 15m ; long seulement ; protections explicites | Référence simple, premier benchmark chronologique |
| IchiV1Research | Ichimoku, Heikin-Ashi, EMA, filtres ; 15m ; long seulement | Comparaison avec la baseline, analyse des décalages Ichimoku et des biais |
| TrendRetracementATR, TrendRider, Supertrend | Autres hypothèses de tendance/repli | Évaluer ensuite, avec les mêmes périodes et coûts |
| RSIBollinger, QuantCoreBounceResearch | Retour à la moyenne / rebond | Vérifier séparément les marchés en tendance et latéraux |
| MatrixBugScalper et variantes 1m/5m | Horizon court, plus sensible aux coûts | Attendre des données fines et une mesure crédible du spread |
| TWAP, AlmgrenChriss | Découpage d'exécution avec signaux d'exemple RSI | Étudier l'exécution séparément de la qualité des signaux |
| FreqaiCpuStrategy | Dépend d'un apprentissage et d'un environnement dédiés | Après la référence sans ML ; séparation stricte apprentissage/test |
| Anciens exemples et bibliothèques | Interfaces déclarées et dépendances hétérogènes | Contrôle de chargement avant tout benchmark |

Les deux profils prioritaires déclarent `can_short=False`. Le docstring de la
baseline la présente comme référence spot : son usage futures Hyperliquid reste
à valider explicitement, même si les signaux long sont réutilisables.

Les protections et seuils rack (20 trades minimum, profit factor 1,05,
drawdown maximal 20 %) sont des critères configurés, pas des résultats acquis.
Le stoploss de la baseline est de 8 % ; avec un stake « unlimited », le risque
doit être chiffré au niveau du compte avant toute expérience en argent réel.

## Protocole de comparaison

1. Définir l'univers à chaque date avec historique disponible, liquidité, spread
   et volatilité mesurée uniquement sur le passé. Une crypto qui bouge beaucoup
   peut aussi être illiquide et coûter cher à exécuter. BTC/ETH/SOL constituent
   un point de départ de données, pas un classement des meilleures opportunités.
2. Contrôler chargement, lookahead et stabilité récursive avec le `researchctl`
   existant. Les variantes anciennes restent en bibliothèque, sans suppression.
3. Réserver chronologiquement 2021–2023 à la mise au point, 2024–2025 à la
   validation et 2026 au test final ; si une période est déjà utilisée pour régler
   la stratégie, elle perd son statut de test final et doit être remplacée par
   une période encore inconnue. Employer aussi des fenêtres glissantes.
4. Comparer les profils avec coûts identiques et protections activées : PnL net,
   drawdown, nombre de trades, profit factor, exposition, durée et concentration
   par paire. Tester une hausse des frais et du glissement ; publier aussi les
   échecs et le nombre de variantes essayées.
5. Valider sur données natives récentes et dry-run Hyperliquid. Les résultats
   proxy et natifs restent dans des rapports séparés. Aucun basculement live
   automatique et aucune promesse de rentabilité.

Les données, résultats et configurations privées restent hors Git. Aucun ordre
réel n'a été envoyé pendant ce travail.
