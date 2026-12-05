# MIGRATION-V2-NEXT-STEPS — après la fondation (2026-11-30)

## Ordre proposé

1. **V05 Mother Core** (en cours, `feat/mother-v2-core`) : monolithe modulaire — registre de modules/capacités, extraction incrémentale des routes, endpoint d'inventaire authentifié pour le futur cockpit. Arrêt après la première extraction fonctionnelle.
2. **V06 Mother Link & jobs** : registre persistant, baux, file durable (mTLS conservé).
3. **V07 Cockpit web autonome** : réutilise `lan-auth.ts` + endpoint `/api/modules` ; prototype sur données fictives, auth avant données réelles.
4. **V08 Mémoire** : abstraction stockage/embeddings (SQLite d'abord), import/export à blanc.
5. **V09 Veille RSS** : collecteur indépendant, OPML, hors réseau en test.
6. **V10 Sonic Studio autonome** : servir `dist/sonic-engine.html` sans Obsidian.
7. **V11 Quant** : séparer moteur/UI/API lecture ; jobs isolés.
8. **V12 Internet** : gateway HTTPS, TLS obligatoire (Bearer HTTP clair = LAN uniquement), trivy à rejouer, checklist d'ouverture.

## Règles permanentes

- Jamais de secrets en Git/journaux ; Drive = autorité notes ; Inbox création-exclusive.
- Pas de fusion automatique, pas de déploiement sans revue opérateur, pas de démarrage du moteur de trading.
- Préserver mTLS, Quant read-only/dry-run, local-only, Tool Guard, auth LAN.
- Chaque lot : SHA, commandes, résultats, limites. Un test simulé n'est pas une recette physique.
