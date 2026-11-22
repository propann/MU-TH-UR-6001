# Obsidian

**Quant Trading 1.0.0** est ajouté dans le même coffre quotidien ; son activation
est enregistrée sur Drive. Voir la [mise en service FreqUI](../docs/TRADING-OBSIDIAN-2026-11-22.md)
pour terminer le raccordement au moteur existant. Aucun nouveau coffre n'est requis.

La source complète du plugin maison est dans
[SuperIA Bridge](../components/super-ia/integrations/obsidian/superia-bridge/).
Elle comprend `main.js`, `styles.css` et `manifest.json` ; il ne faut pas npm
pour charger ces trois fichiers dans Obsidian bureau.

## Poste existant

Le coffre quotidien reste celui de Drive :
`G:\Mon Drive\SuperIA-Vault` sous Windows,
`/home/azoth/GoogleDrive/SuperIA-Vault` sous Pop OS.
Le panneau est dans `.obsidian/plugins/superia-bridge/`.
Les trois fichiers du plugin sont livrés dans ce dossier via le Drive ; le
code Git et le coffre actif ont des rôles distincts. Après une mise à jour,
recharger une fois SuperIA Bridge dans les plugins communautaires.

Ne pas copier un dossier `.obsidian` entier sur un poste déjà configuré : cela
écraserait préférences, plugins et disposition propres à cet appareil.
L’installateur sécurisé du composant Super IA conserve les versions précédentes
et refuse les modifications non reconnues.

## Nouveau coffre de test

1. Créer un coffre de test dans Obsidian bureau.
2. Copier uniquement les trois fichiers du plugin dans
   `<coffre>/.obsidian/plugins/superia-bridge/`.
3. Activer SuperIA Bridge dans les plugins communautaires.
4. Dans ses réglages, vérifier `http://192.168.2.132:8765/ia/`.

Le serveur est commun aux machines du réseau : Ollama, modèles, index et Piper
restent sur le serveur. Le son sort sur le poste client. Les préférences vocales
sont persistées ; la sortie audio spécifique au poste reste locale.
La lecture automatique reste désactivée jusqu’à activation volontaire.

rss-dashboard reste un plugin tiers installé dans Obsidian ; ce dépôt ne
réintroduit pas un collecteur RSS serveur. Les caches RSS, espaces de travail,
réglages secrets des plugins et notes personnelles ne sont pas importés ici.
