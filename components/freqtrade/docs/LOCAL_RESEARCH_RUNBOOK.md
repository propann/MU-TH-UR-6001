# Laboratoire Hyperliquid local — Pop!_OS

Nouveau projet Compose indépendant, sans fichier .env de production ni volume de trading. Le lanceur reprend les utilitaires de researchctl. Deux stratégies revues sont autorisées initialement. Aucun sous-programme trade exposé par le CLI. La commande de téléchargement est publique, le backtest est simulé.

Depuis components/freqtrade :
```sh
docker compose -f docker-compose.research.yml build lab
docker compose -f docker-compose.research.yml run --rm lab doctor
docker compose -f docker-compose.research.yml run --rm lab plan --timerange 20261001-20261101 --fee 0.0005
docker compose -f docker-compose.research.yml run --rm lab download --timerange 20261001-20261101 --fee 0.0005
docker compose -f docker-compose.research.yml run --rm lab backtest --timerange 20261001-20261101 --fee 0.0005
docker compose -f docker-compose.research.yml run --rm lab history
```

0.0005 est un exemple de scénario de frais par côté, non le tarif vérifié de l'exchange. La période est un exemple, pas une garantie de disponibilité. Vérifier les bougies de chauffe, mark, funding et couverture effective avant d'interpréter les résultats. Le registre SQLite garde état, dates, hashes des sources/config et métriques du rapport ; les rapports restent dans le volume. Pas encore de fingerprint du dataset ni de contrôle de couverture, pas de qualification OOS ni slippage. Le collecteur public Hyperliquid valide la couverture demandée, ajoute 60 heures de chauffe et fusionne les séries avec les fichiers Feather existants. La fenêtre distante est limitée aux 5000 dernières bougies 15m ; les archives locales peuvent être conservées au-delà. Les bougies futures 1h servent de série auxiliaire selon le comportement observé du moteur. Permissions du volume, CLI de la version embarquée et accès réseau restent à vérifier sur Pop!_OS. Un arrêt brutal peut laisser un état running. Ne pas supprimer le volume pour résoudre un problème de permissions.

Le plugin Obsidian sera un client de cette couche après validation des contrats, et non un deuxième moteur.

## Qualification Pop!_OS du 26 novembre 2026

Image construite, doctor Freqtrade 2026.7 / CCXT 4.5.68 / Python 3.14.6 réussi, plan IchiV1Research et history [] confirmés par sortie terminal. Premier download bloqué par le schéma api_server exigeant username même avec enabled=false. Correction : supprimer le bloc API du seul profil de recherche. Rebuild nécessaire. Téléchargement et écriture SQLite encore à vérifier.

## Qualification suivante — collecteur natif

Les imports manuels 15m, futures 1h et funding 1h ont permis un backtest complet sur BTC du 1 au 22 novembre 2026. Le correctif --backtest-directory a permis l'archivage ZIP et le statut completed. Le nouveau collecteur intégré doit encore être testé dans Docker. La stratégie V1 distante conserve son seuil original 1.002 ; le réglage local expérimental 1.0002 a donné 7 trades et -0.32% sur cette période, sans validation hors échantillon.

Avant git pull, sauvegarder les modifications locales (git diff), notamment le seuil expérimental et le correctif d'export. Ne pas supprimer le volume de recherche.
