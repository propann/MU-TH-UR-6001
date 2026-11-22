# Plugin Quant Trading indépendant

Mise à jour monorepo du 22 novembre : le plugin est installé et son activation
est enregistrée dans le même coffre Drive quotidien. Le service FreqUI reste
à démarrer sur l’hôte ; voir [la procédure](../../../docs/TRADING-OBSIDIAN-2026-11-22.md).
Les paragraphes de préparation ci-dessous précèdent cette installation.

## Séparation préparée

`integrations/obsidian/quant-trading/` contient le nouveau plugin autonome :
`main.js`, `styles.css` et `manifest.json`. Son icône et sa commande ouvrent
un onglet **Trading · FreqUI**. Ses préférences enregistrent uniquement une
adresse racine HTTP(S), sans identifiants. Aucun appel à l'IA n'est effectué.

SuperIA Bridge **1.14.0** retire le bouton, la vue et les styles trading.
Le chat, la mémoire et la voix restent dans le plugin IA. Les API serveur de
lecture trading existantes sont conservées pour compatibilité ; le nouveau
plugin ne les utilise pas et ne dépend pas du processus Super IA.

Le service séparé FreqUI Azoth et sa procédure hôte se trouvent dans
`/home/azoth/serveur-local/worktrees/freqtrade-frequi-azoth/docs/FREQUI-AZOTH.md`.
Il utilise l'interface officielle, les premiers libellés français et le thème
Azoth. Le nouveau plugin ne reconstitue pas les graphiques ou tableaux.

## Installation après validation de FreqUI

1. Construire le service FreqUI Azoth et vérifier son accès depuis le client,
   son authentification et le mode dry-run du moteur.
2. Sauvegarder hors Git les trois fichiers installés de SuperIA Bridge et
   toute version existante de Quant Trading. Conserver les éventuels conflits
   Drive pour revue.
3. Copier le dossier `quant-trading` dans `.obsidian/plugins/` du coffre officiel
   et laisser Drive terminer la synchronisation. Activer **Quant Trading** dans
   les plugins communautaires d'Obsidian.
4. Dans Réglages → Quant Trading, enregistrer l'adresse réellement accessible
   du service FreqUI. Aucune adresse n'est renseignée automatiquement : sur
   Windows, `127.0.0.1` désignerait Windows.
5. Vérifier l'onglet Trading avec SuperIA Bridge désactivé : connexion, positions,
   graphiques, historique et journaux doivent rester utilisables.
6. Mettre à jour SuperIA Bridge avec ses trois fichiers 1.14.0, puis réactiver le
   plugin IA. Fermer l'ancien onglet trading s'il est encore présent dans la
   disposition sauvegardée. Le nouveau type de vue est `quant-trading-view`.

Ne pas remplacer `data.json` ni `community-plugins.json` : les préférences et
le choix d'activation restent conservés. Le script existant
`scripts/installer-panneau-obsidian.mjs` reconnaît les empreintes de la version
IA précédente pour refuser les fichiers installés inconnus ; il n'installe ni
n'active automatiquement le nouveau plugin trading.

## Validation et état

- `npm run build --silent` : compilation TypeScript réussie.
- `node tests/obsidian-bridge.test.mjs` : 40 tests réussis, dont retrait du trading.
- `node tests/quant-trading.test.mjs` : 5 tests réussis, dont fonctionnement sans
  IA, ouverture FreqUI, absence de secrets dans les réglages et sauvegarde échouée.
- Parse JavaScript des deux plugins et `git diff --check` réussis.

Ces modifications sont préparées dans la branche `feat/obsidian-trading-plugin`.
Le nouveau plugin est installé dans le coffre ; la version IA 1.14.0 reste
à installer après validation du service FreqUI, qui n’est pas encore déployé. Le rendu Electron/Windows, la session native en iframe et les connexions
réelles restent à valider. Restaurer les trois anciens fichiers du plugin IA et
désactiver Quant Trading suffit pour retrouver l'ancien panneau ; ne pas toucher
au moteur, à ses données ou aux notes du coffre.
