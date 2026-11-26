# Hyperliquid — migration Quant Core

Décision du 26 novembre 2026 : Hyperliquid est l'unique cible de déploiement future. Binance et ses anciens résultats sont conservés comme références historiques, sans migration automatique des positions, des secrets ou de SQLite. La configuration active et les services existants restent inchangés durant la qualification.

## Suivi

- [x] Cible unique décidée.
- [x] Profil de recherche Hyperliquid futures isolées / USDC, dry-run, IchiV1Research, API et Telegram désactivés.
- [x] Service de recherche distinct avec volume dédié, aucun secret exchange injecté, pas de socket Docker ni port publié.
- [x] Strategy Studio initial : CI 45900254572 réussie sur b752ef1.
- [ ] Construire l'image, qualifier les commandes et les permissions du volume sur la machine cible.
- [ ] Vérifier l'accès autorisé au service, le format des paires et la disponibilité effective de l'historique OHLCV, mark et funding ; ne pas substituer silencieusement les données Binance.
- [ ] Reproduire les performances de référence et mesurer frais, funding, slippage, exposition, drawdown et activité.
- [ ] Ajouter orchestration de jobs isolés avec limites, verrou, version des sources/config, résultats et UI.
- [ ] Adapter le coffre Hyperliquid sans réutiliser les secrets Binance.
- [ ] Qualifier le moteur en dry-run séparé et vérifier le retour arrière.
- [ ] Retirer les anciens profils d'exécution uniquement après vérification opérateur de l'absence de positions et d'ordres ouverts, sauvegarde et décision explicite.

## Vérification initiale (à exécuter sur l'hôte)

Depuis components/freqtrade, avec le .env existant présent, sans démarrer le moteur :

```sh
docker compose --env-file .env -f docker-compose.coolify.yml --profile hyperliquid-research build hyperliquid-lab
docker compose --env-file .env -f docker-compose.coolify.yml --profile hyperliquid-research run --rm --no-deps hyperliquid-lab --version
docker compose --env-file .env -f docker-compose.coolify.yml --profile hyperliquid-research run --rm --no-deps hyperliquid-lab list-strategies --strategy-path /opt/quant/strategies
```

La configuration est embarquée à /opt/quant/config_examples/quantcore.hyperliquid.research.json. Le service utilise le binaire Freqtrade directement : ne pas lancer trade dans le rack de recherche. Les sources Python embarquées ne sont pas modifiées. L'isolation du volume ne constitue pas un bac à sable pour du Python arbitraire ; n'exécuter que des sources revues. Le volume neuf peut nécessiter une initialisation de permissions. La stratégie IchiV1Research est long-only ; le marché futures ne justifie pas d'activer automatiquement short ou levier. Aucun résultat de performance nouveau ni validation exchange revendiqués.

## Cible locale du 26 novembre

La qualification se fait sur Pop!_OS. Voir [QL roadmap](QUANT_LOCAL_ROADMAP.md). Le plugin Obsidian indépendant et MCP optionnel sont des objectifs, pas des livrables déjà installés. Ne pas modifier le moteur existant lors des tests.
