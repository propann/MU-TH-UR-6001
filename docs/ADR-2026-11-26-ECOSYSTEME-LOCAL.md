# ADR — Écosystème local MU-TH-UR-6001
Date : 2026-11-26. Statut : décision d'architecture cible, non déclaration de déploiement.

## Trois logiciels, trois plugins
Mother / Super IA (dont AI Studio), Sonic Lab et Quant Core sont trois produits autonomes. Obsidian est leur cockpit commun ; chaque plugin a son manifeste, son cycle de vie, sa configuration, ses tests et son installation indépendante. Les intégrations existantes restent en place jusqu'à qualification du remplacement. Aucun déplacement de fichiers ni changement de service dans cet ADR.

Pop!_OS est le nœud principal : orchestration Mother, IA locale, mémoire, RAG, services, données, laboratoire audio et trading. Windows est un accélérateur additionnel d'inférence, pas un deuxième serveur applicatif. Mother reste fonctionnelle lorsque Windows est absent ; le routage, la découverte et les budgets sont à qualifier. Les poids des modèles, SQLite, secrets et données de marché restent hors Git et hors synchronisation documentaire. Obsidian reçoit les rapports et interfaces, pas les secrets.

## Interopérabilité
API métier native comme contrat canonique, MCP comme adaptateur optionnel. Ne pas dupliquer une fonction existante pour la rendre MCP. Réutiliser le catalogue, les politiques et le routage de Mother. Le serveur stdio mother-mcp.mjs existe (system_info, rag_search) ; la disponibilité d'un client MCP opérationnel dans le chat reste à vérifier. Le serveur seul ne constitue pas un client. Préférer stdio local et liste de capacités explicites ; ne pas publier un port MCP sur le LAN par défaut.

## Quant Core
Hyperliquid uniquement comme cible future ; données Binance historiques conservées séparément. Freqtrade et FreqAI sur Pop!_OS. Mother optionnelle pour analyse et propositions ; Freqtrade continue sans elle. Le laboratoire, le moteur et le plugin indépendant ne partagent pas de clés privées avec les modèles. MCP lecture seule en première phase ; propositions de recherche structurées dans une phase ultérieure, jobs bornés et isolés. Pas d'outil d'ordre financier, de retrait, de shell arbitraire ou de modification du moteur réel. Les droits opérateur et le dry-run restent distincts.
Le plugin Quant doit joindre son API locale directement sans dépendre de Super IA, après qualification d'une authentification dédiée et des limites réseau. L'ancien panneau de lecture seule reste disponible durant la transition.

## Critères d'acceptation
- [ ] Inventaire des contrats et services effectivement disponibles sur Pop!_OS.
- [ ] Plugin Quant indépendant, installation/rollback, fonctionnement sans Mother ni Windows.
- [ ] Backtests Hyperliquid isolés, rapports reproductibles, mémoire SQLite locale.
- [ ] Contrat de capacités MCP Quant lecture seule, test avec client compatible.
- [ ] Raccordement optionnel au client Mother sans duplication de logique IA.
- [ ] Windows indisponible : fonctionnement local maintenu.
- [ ] Aucune régression Sonic Lab, aucun changement de moteur actif.
