# Quant Core — feuille de route local-first
Référence : [ADR écosystème local](../../../docs/ADR-2026-11-26-ECOSYSTEME-LOCAL.md).
Priorité : bot et atelier Hyperliquid sur Pop!_OS ; plugin Obsidian indépendant. Le VPS n'est pas une dépendance.

| Lot | Livrable | Critère de sortie |
|---|---|---|
| QL01 | Qualification du lab existant | Image, permissions, historique OHLCV/funding/mark, aucune clé |
| QL02 | Backtests reproductibles | IchiV1Research et baseline, coûts explicités, période, hash, couverture, OOS |
| QL03 | Registre SQLite et visualisation | résultats réels, courbes, DD, frais, export Markdown volontaire |
| QL04 | Plugin Obsidian autonome | API locale authentifiée, santé et données, éditeur/export, installation/rollback |
| QL05 | Jobs de recherche | sélection bornée, verrou, quota, annulation, stratégie revue, aucun partage du volume de production |
| QL06 | Mother et MCP | réutiliser services IA existants, outils market.snapshot, strategy.list, strategy.read, experiment.list/read (noms proposés), pas d'ordre |
| QL07 | FreqAI et robustesse | validation hors échantillon, absence de fuite temporelle, comparaison Ichi |
| QL08 | Dry-run indépendant | contrôle des risques, tests de reprise, validation opérateur avant toute migration |

Les noms d'outils ne déclarent pas des outils existants. Le MCP expose une façade sur les mêmes services que l'API native. En première phase aucune mutation ; création de proposition ou job dans une phase distincte, permissions et approbation définies. Pas d'exécution de code Python arbitraire provenant d'un modèle. Aucun changement de production dans cette feuille de route.

## Existant confirmé dans Git
- Strategy Studio, lecture/édition/export local, CI verte b752ef1.
- Configuration et volume de recherche Hyperliquid, CI verte 8fd7599.
- Collecteur public et diagnostic descriptif Mother Quant, CI verte 1b7071b.
- Vue Trading Obsidian existante via Mother en lecture seule ; à préserver avant extraction.
- Prototype serveur MCP Mother en stdio ; pas de preuve de client intégré opérationnel.
- Aucune validation physique du nouveau lab ou backtest Hyperliquid revendiquée.

Le bot est le prochain chantier, pas une refonte générale de Mother ou Sonic Lab.
