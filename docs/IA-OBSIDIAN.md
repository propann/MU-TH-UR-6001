# IA, mémoire et Obsidian

## Interface et exploitation

Obsidian est l'interface principale. SuperIA Bridge fournit chat, mémoire,
historique, sources cliquables, brouillons Inbox, voix et suivi du bot. Les RSS
sont gérés par `rss-dashboard` dans Obsidian. L'ancien service RSS et son système
d'entrée sont retirés par la [migration Obsidian](OBSIDIAN.md).

L'entrée LAN conserve le port 8765 et le préfixe `/ia/`. Super IA garde son API
complète sur localhost:3210 ; seule la surface nécessaire au bridge est publiée
sur le LAN. Il n'existe plus de page de connexion ni de jeton d'entrée.

## Modèles et confidentialité

Ollama sur localhost:11434 fournit la liste réelle des modèles. Le modèle
d'embeddings est exclu du sélecteur de conversation. Les modèles installés sur
Windows ne sont pas découverts automatiquement. Il faut d'abord inventorier leur
moteur et définir le raccordement ; aucun poids ne doit être synchronisé par Drive.

La recherche dans les notes, la mémoire et l'historique restent locaux. Le
fournisseur Mistral, lorsqu'il est choisi explicitement depuis la configuration
privée, utilise sa clé de fournisseur ; cette clé n'a aucun rapport avec l'ancien
code d'entrée. Le contexte documentaire et la mémoire locale sont exclus des
requêtes Mistral, y compris si un client tente de les activer.

Référence de stabilité : [incident IA du 12 novembre](INCIDENT-IA-2026-11-12.md).

## Coffre documentaire et mémoire

Drive `SuperIA-Vault` reste la source officielle. `azoth-vault.service` utilise le
script du composant Super IA `scripts/connecter-coffre-drive.sh`. Il maintient :

- `/home/azoth/GoogleDrive/SuperIA-Vault`, coffre éditable par l'utilisateur ;
- `/home/azoth/GoogleDrive/SuperIA-Inbox`, montage séparé du dossier Inbox pour
  limiter les écritures IA aux nouveaux brouillons.

Ce sont des montages rclone avec cache VFS. Ils ne constituent pas une copie
complète hors ligne. Les conflits Drive sont conservés pour revue. Ne jamais
supprimer le contenu d'un point de montage pour le démonter.

La base privée `~/.superia/knowledge/knowledge.sqlite` contient l'index, les
souvenirs et l'historique. Les propositions de mémoire attendent validation humaine.
Les brouillons vont uniquement dans Inbox et citent les notes sources ; une source
absente n'est jamais créée lors d'un clic. Les révisions et verrous protègent les
conversations contre les écrasements entre clients. La sauvegarde du composant
inclut une copie cohérente de SQLite.

## Voix

Piper est installé avec la voix française SIWIS ; le son est produit sur le
serveur et lu sur le client. La lecture automatique est optionnelle et le bouton
Silence interrompt la lecture. Aucune réinstallation n'est nécessaire pour la
migration. Voir le [guide technique du composant](../../../serveur-local/worktrees/super-ia-obsidian-memory/docs/MEMOIRE_OBSIDIAN.md).

## Contrôles

```bash
bash /home/azoth/Projets/Azoth-Ultime/scripts/verifier-connexion-obsidian.sh
mountpoint /home/azoth/GoogleDrive/SuperIA-Vault
mountpoint /home/azoth/GoogleDrive/SuperIA-Inbox
```

La vérification en préparation ne remplace pas le test du chat, de la voix et du
suivi du bot depuis les postes réels. Le [guide de migration](OBSIDIAN.md) décrit
l'activation et le retour arrière.
