# Politique de filtrage RSS — Mother Watch (V09)

Héritée de la feuille de route historique (`docs/mother/VEILLE-RSS-ROADMAP.md`, plugin RSS Dashboard 2.7.1) et rendue **modifiable** via `POST /api/watch/settings`. Budgets indicatifs, pas des quotas garantis.

## Paramètres par défaut

| Réglage | Valeur | Effet |
|---|---|---|
| `dailyCap` | 30 | plafond d'articles ingérés par jour (objectif de lecture) |
| `refreshMinutes` | 120 | actualisation planifiée (sécurité peut être plus fréquente via priorité) |
| `preferFrench` | true | sources francophones favorisées (objectif indicatif ~70 %) |
| `maxArticleBytes` | 200 000 | taille max d'un article stocké |
| `summaryEnabled` | **false** | résumés IA locaux sur demande explicite uniquement |
| `excludeKeywords` | reddit, sponsored, promo, crypto, rumeur | exclusion par titre |

## Budgets éditoriaux par catégorie (par jour)

linux-devops 6 · ia-locale-code 5 · securite-reseau 4 · electronique 4 · audio 3 · photo 2 · quant 2 · radio-drones-jeux 2 · sciences 2.

## Règles

- Priorité aux sources françaises, publications originales et mises à jour officielles.
- Réduire marketing, promotions, rumeurs, doublons, spéculation.
- Les alertes critiques (sécurité) ne sont pas limitées par le budget éditorial : elles passent via la priorité de flux.
- Déduplication stricte (guid + hash) ; rétention gérée par les états (archivé) plutôt que par suppression.
- Aucun article n'est envoyé à un fournisseur IA distant ; les résumés locaux restent optionnels et manuels.
- Les abonnements de réserve ne sont jamais supprimés sans export OPML (`GET /api/watch/opml/export`).
