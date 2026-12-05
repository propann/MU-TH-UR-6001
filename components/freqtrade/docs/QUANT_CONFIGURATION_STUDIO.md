# Configuration Studio 2.6

## Qualification du 29 novembre 2026

20 tests JavaScript réussis sur Pop!_OS. Le brouillon reste en mémoire et ne déclenche aucune écriture du moteur. Le plugin installé reste en 2.5.0 jusqu'à qualification du nouveau lot.

Le moteur quantapex-freqtrade-core monte le volume freqtrade_quant_user_data en lecture-écriture. Arguments observés : --config /freqtrade/user_data/config.json puis --config /freqtrade/user_data/private/runtime-secrets.json. Les variables FREQTRADE__ observées concernent API_SERVER uniquement. Le contenu et les surcharges du second fichier restent à vérifier sans afficher les valeurs privées.

Configuration publique observée : Hyperliquid futures isolated, dry_run=true, QuantCoreSqueezeAggressiveV2, 5m, 30 USDC, max_open_trades=1, BTC et ETH, StaticPairList/PrecisionFilter/PriceFilter, initial_state=running.

## Contrat d'application à implémenter

- Autoriser uniquement strategy, timeframe, stake_amount, max_open_trades et exchange.pair_whitelist. Ne jamais modifier dry_run, exchange.name, credentials, API, DB, initial_state ou fichier privé.
- Refuser les surcharges de ces champs par le second fichier, environnement ou arguments ; vérifier le mode effectif et la provenance des paramètres.
- Valider les candidats hors production, avec le même moteur et la stratégie disponible ; contrôler le budget, les limites et la compatibilité des paires et timeframes.
- Ne pas monter le volume complet dans une passerelle exposée. Préférer un processus local dédié, privilèges minimaux, sans socket Docker accessible par HTTP.
- Exiger arrêt confirmé, absence de positions et ordres ouverts, verrou exclusif de maintenance ; vérifier l'absence de changement concurrent via empreinte de la configuration.
- Sauvegarde privée, remplacement atomique, validation de l'état effectif après rechargement, procédure de restauration sans redémarrage automatique incontrôlé. Ne pas promettre une transaction atomique entre fichier et moteur.
- Tester d'abord sur une copie de configuration et un moteur isolé en dry-run. Aucun passage en live.

## Bloquants

Qualification authentifiée du pilotage 2.5 dans Obsidian non confirmée. Surcharges privées non inspectées. Aucun mécanisme d'application ni de rollback automatique livré à ce stade.
