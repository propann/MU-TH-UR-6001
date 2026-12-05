# Quant Terminal RC1 — priorité produit

Décision opérateur du 29 novembre 2026 : terminer le moteur et le terminal Obsidian avant les études de stratégies. Le laboratoire reste disponible, sans nouvelle campagne d'optimisation.

## Lot autonome (candidat 2.4)
La vue Trading utilise FreqUI /api/v1 avec authentification native, session en mémoire, lecture seule et actualisation réglable. Le manifeste reste en 2.3.1 jusqu'à qualification. Aucun changement de Mother, Sonic, RSS, nginx, moteur ou base active. Les statistiques globales peuvent mélanger des historiques Binance et Hyperliquid ; le terminal identifie l'exchange et la devise par transaction.

Les identifiants REST ne transitent pas en HTTP LAN : le terminal utilise le loopback 127.0.0.1:8766 si l'adresse synchronisée est HTTP distante. Sur un autre poste, utiliser un tunnel SSH de confiance vers le serveur, ou une adresse HTTPS correctement sécurisée. Ne pas publier l'API sur Internet. Aucun secret dans le coffre ou Git.

## Qualification sur Pop!_OS
Depuis le worktree research/quant-lab-v2 :
- git pull --ff-only
- node --check components/super-ia/integrations/obsidian/quant-trading/main.js
- node --test components/super-ia/tests/quant-trading.test.mjs

Après succès, sauvegarder les trois fichiers du plugin, fermer Obsidian et copier main.js, manifest.json, styles.css du worktree vers le dossier quant-trading du coffre. Ne pas toucher data.json. Réouvrir Obsidian, sélectionner Trading, se connecter avec les identifiants REST (pas la clé exchange). Vérifier solde, mode, positions, historique, chandeliers, journaux, reconnexion, changement de vue et modules de recherche. Restaurer les trois fichiers sauvegardés si nécessaire.

## Suite
1. Qualification du terminal autonome.
2. Contrôle opérateur distinct, authentifié, limité à la simulation lors des essais.
3. Configuration validée, sélection de stratégies, limites et persistance.
4. Qualification exchange authentifiée et testnet si compatible ; environnement live et base séparés, activation explicite uniquement.
5. Laboratoire et statistiques.

Tests écrits mais non exécutés dans la session de préparation distante. Aucun ordre réel envoyé. Aucun déploiement effectué.
