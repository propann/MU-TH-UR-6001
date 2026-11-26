# Strategy Studio — lot 1

- [x] Inventaire AST des sources embarquées, sans import Python.
- [x] Consultation authentifiée, sélection et édition locale, export sans écrasement serveur.
- [x] Référence IchiV1Research identifiée.
- [x] CI racine validée sur b752ef1 ([45900254572](https://github.com/propann/MU-TH-UR-6001/actions/runs/45900254572)).
- [ ] Tests de parcours navigateur et déploiement réel.
- [ ] Registre de résultats, comparaison, tests isolés et versionnement persistant.
- [ ] Hyperliquid : données, funding, frais, historique, dry-run indépendant.

La console interroge le rack-agent existant via GET uniquement. Celui-ci lit les sources de son image, pas le dossier de stratégies actif du volume. Aucun endpoint d'exécution ou d'écriture. Le brouillon reste en mémoire navigateur et peut être exporté ; quitter le studio le perd. Aucun accès aux clés ni changement de marché. Ne pas importer automatiquement le brouillon dans le moteur. Les résultats d'audit historiques ne sont pas une preuve de rentabilité.

## Cible de migration

Voir [Hyperliquid — migration](HYPERLIQUID_MIGRATION.md). Binance reste une référence historique uniquement ; aucun basculement automatique du moteur actif.
