# ThinkPad E14 Gen 6 — Pop!_OS

Inventaire du 29 novembre 2026. Poste client et IA locale autonome.

- ThinkPad E14 Gen 6, Ryzen 5 7535U, 6 cœurs / 12 threads, 14,4 Gio de RAM utilisables.
- Pop!_OS 24.04 LTS ; adresse LAN constatée : 192.168.2.59 (susceptible de changer).
- SSD NVMe : SMART PASSED, aucune erreur média ou intégrité, 35 °C lors du contrôle.
- Batterie : 46,89 Wh pour 47 Wh à l’origine (~99,8 %), mesure déclarée par le contrôleur.
- Disque rempli à 97 % (~18 Gio disponibles après installations) : prévoir un tri avant de multiplier les modèles.

## Obsidian et Drive

- [Coffre officiel SuperIA-Vault sur Drive](https://drive.google.com/drive/folders/1qOd-SetSWtOGONX7CujzBCBhB9U72Ygf).
- Coffre local : `/home/azoth/GoogleDrive/SuperIA-Vault` ; montage rclone actif.
- Obsidian Flatpak 1.15.1 : coffre enregistré et ouvert.
- SuperIA Bridge 1.16.0 déjà présent et activé, conservé sans écraser les réglages synchronisés.
- Serveur commun : `http://192.168.2.132:8765/ia/` ; santé OK et catalogue de 15 modèles accessibles depuis ce ThinkPad.
- Raccourcis du menu : « SuperIA — coffre Obsidian » et « SuperIA — Google Drive ».
- Une erreur de quota Drive a été observée au début ; aucune erreur récente au contrôle suivant.
- Connexion HTTP vérifiée ; rendu du panneau, voix et conversation complète dans l’interface à confirmer visuellement.

## IA locale

Ollama 0.16.1 écoute uniquement sur `127.0.0.1:11434` et utilise le CPU.
Gemma 2 9B testé : 100 tokens générés en 31,22 s (~3,2 tokens/s), chargement 7,71 s.
Qwen 2.5 3B installé (1,9 Go) et testé : 100 tokens en 9,13 s (~10,95 tokens/s), chargement 2,10 s. Benchmark court, exécuté pendant des mises à jour ; ne mesure pas la qualité générale.
Pour discuter hors ligne : `ollama run qwen2.5:3b`, ou raccourci « SuperIA — IA locale ThinkPad ».
Source du modèle : https://ollama.com/library/qwen2.5:3b
Les modèles 14B déjà présents n’ont pas été testés ; ils occupent environ 9 Go chacun.
L’accélération du GPU intégré n’est pas validée. Le serveur commun reste une option distincte de l’Ollama local.

## Maintenance

56 paquets APT mis à jour avec succès, dont COSMIC, NetworkManager, Brave et VS Code.
Snap : mises à jour Chromium, core24, cups et gnome-46-2404 terminées.
Flatpak signale des composants en fin de support, dont le wrapper Photopea ; aucune désinstallation effectuée.
Audit dpkg sans anomalie et aucun service système en échec après installation.
La migration restante du noyau/NVIDIA et de pop-upgrade nécessite des remplacements de paquets ; décision utilisateur en attente. Aucun redémarrage déclenché.

## Projet

[Dépôt MU-TH-UR-6001](https://github.com/propann/MU-TH-UR-6001), cloné dans `/home/azoth/MU-TH-UR-6001`.
Branche locale `feat/thinkpad-pop-os-20261129`, base `c1abba0`. Aucune publication sur main.
