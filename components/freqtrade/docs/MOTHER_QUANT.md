# Mother Quant Intelligence — noyau 1

Collecte publique Hyperliquid via POST /info avec type metaAndAssetCtxs exclusivement. Aucun wallet, signature, ordre ou clé. Cache 60 s, verrou de collecte, temporisation après erreur, taille de réponse bornée. Pas de fallback simulé. Le diagnostic descriptif utilise la variation 24h des cinq actifs BTC ETH SOL LINK AVAX, la largeur de marché et sa médiane. Funding horaire courant, volume notionnel, OI en actif et base mark/oracle sont distincts. Donnée manquante = null. Une couverture incomplète interdit de classifier le régime. Ce module n'est pas un modèle ML ni un signal de trading.

Accès : Strategy Studio > Hyperliquid > Observer le marché ; export JSON pour analyse Mother. API console authentifiée GET /api/market vers rack-agent GET /market. CLI indépendante : python3 scripts/mother_quant.py. Le serveur ne reçoit pas de paramètres de marché arbitraires. Pas de polling permanent ajouté.

- [x] Collecte publique et diagnostic déterministe codés.
- [x] Console et export JSON codés.
- [x] Tests sur fixtures ajoutés (aucune donnée simulée en production).
- [ ] CI et qualification du réseau réel sur VPS.
- [ ] Historique OHLCV, carnet, volatilité, mémoire persistante et contrôles de fraîcheur renforcés.
- [ ] Raccordement effectif au dialogue Mother, outils de recherche et simulations.
- [ ] Validation hors échantillon de modèles FreqAI Hyperliquid.

Aucune décision d'exécution n'est déléguée à ce noyau. Les tests ne prouvent pas la disponibilité de l'exchange ni une performance financière.
