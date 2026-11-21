# Reprise depuis une autre machine du réseau

État de référence : 21 novembre 2026. Les notes partagées de passation, audit et
plan se trouvent dans `Inbox/` du coffre officiel SuperIA-Vault, sur Drive.
Ce guide technique reste dans le dépôt d’infrastructure.

## Serveur et clients

| Rôle | Machine / adresse | État connu |
|---|---|---|
| Serveur IA, mémoire et voix | Linux Pop!_OS, dernière IP observée 192.168.2.132 | unités configurées ; chargement effectif des dernières corrections à confirmer |
| Client Obsidian Linux | coffre monté sous /home/azoth/GoogleDrive/SuperIA-Vault | SuperIA Bridge 1.11.2 et rss-dashboard déclarés actifs |
| Client Windows | coffre officiel sur Drive G: ; chemin complet à inventorier | santé HTTP et catalogue de quatre modèles déjà confirmés par l’utilisateur |
| Autres clients du LAN | même serveur Linux et même coffre Drive | aucune validation individuelle enregistrée |

L’adresse enregistrée du bridge est **http://192.168.2.132:8765/ia/**.
`pop-os.local` est le nom envisagé, à valider sur chaque client avant de changer
le réglage partagé. L’adresse IP reste une observation DHCP ; aucune réservation
ou IP fixe n’est attestée. Le port 3333 appartient aux anciennes procédures.

## Ce que les clients doivent utiliser

- Ouvrir le coffre officiel synchronisé, attendre la synchronisation et charger
  SuperIA Bridge 1.11.2. Le dossier .obsidian et les fichiers du plugin doivent
  être disponibles sur le client ; Copilot n’est pas requis.
- Dans Réglages → Serveur du panneau, conserver l’adresse ci-dessus. Elle est
  mémorisée ; la reprise réseau s’effectue automatiquement.
- Depuis un navigateur client, vérifier les deux adresses :
  `http://192.168.2.132:8765/healthz` et
  `http://192.168.2.132:8765/ia/api/chat/models`.
- Le premier contrôle doit indiquer ok: true et mode: obsidian ; le second
  doit fournir la liste des modèles. Il ne mesure pas leur qualité de réponse.
- Essayer ensuite un message, une source de note, le clic droit Copier/Coller,
  la voix, le volume, l’historique et une coupure/reprise du réseau.

`/ia/` ouvert seul dans un navigateur affiche une information de service.
La conversation s’utilise dans Obsidian. Aucun identifiant ni mot de passe
n’est demandé pour cette entrée locale.

## Ports et synchronisation

| Port sur Linux | Rôle | Client distant |
|---|---|---|
| 8765 | entrée limitée SuperIA Bridge, préfixe /ia/ | adresse à utiliser sur le LAN |
| 3210 | API privée et diagnostic Super IA | rester sur la boucle locale Linux |
| 11434 | Ollama | rester sur la boucle locale Linux |
| 3000 | Quant Core / API de suivi | rester sur la boucle locale Linux |

Sur Windows, 127.0.0.1 désigne Windows, pas le serveur Linux. Drive transporte
les notes, le plugin et ses préférences ; il ne transporte ni modèles, ni
serveur, ni index, ni base d’historique. Les clients retrouvent la mémoire et
l’historique par l’API centrale Linux. Une conversation modifiée simultanément
sur deux clients peut demander une reprise de sa révision depuis Historique.

Le serveur doit rester allumé et accessible pour l’IA. Hors de ce réseau,
Drive peut synchroniser les notes sans rendre le serveur local accessible.
Aucun accès distant par Internet n’est mis en place par cette configuration.

## État à transmettre lors d’une reprise

Le bridge passe ses 33 tests ; le périmètre Obsidian serveur/voix/index compte
69 réussites. Le dépôt complet compte 165 réussites sur 173 tests. Les quatre
modèles de chat sont présents ; leurs performances restent à mesurer. Piper
produit réellement du WAV, mais l’écoute sur chaque client reste à valider.

L’audit RSS constate 81 succès, 17 délais dépassés et deux flux valides vides
sur 100 sources. L’index lu garde 49 extraits Copilot ; le chargement du correctif
et son nettoyage ne sont pas encore prouvés sur le serveur. La sauvegarde
indépendante et le mode réel du moteur de bot doivent être vérifiés sur le poste.
Les sources récentes comportent des changements Git locaux non encore livrés :
un ancien commit seul ne reconstruit pas tout cet état.

Le prochain opérateur Linux doit charger le serveur compilé puis effectuer les
diagnostics indiqués dans le [plan](PLAN-EVOLUTION-OBSIDIAN.md). Aucun changement
Starlink, ouverture de ports privés ou lancement d’un second serveur Windows
n’est requis pour tester le client actuel.

[Audit complet](AUDIT-OBSIDIAN-2026-11-21.md) ·
[Plan d’évolution](PLAN-EVOLUTION-OBSIDIAN.md) ·
[Réseau détaillé](RESEAU-LOCAL.md).

## Mise à jour reçue du poste réel

Le rapport hôte de 13:05 UTC confirme Super IA actif, les accès LAN/localhost,
zéro extrait Copilot, Piper disponible et le moteur de bot en dry-run. Les ports
privés restent sur localhost. Le nom pop-os.local renvoie une adresse Docker
locale ; l’adresse à conserver sur les clients reste 192.168.2.132. Voir les
nouvelles preuves dans DEPLOIEMENT.md. Les anciennes notes Drive restent datées ;
la réponse de passation à Codex Windows porte ces résultats plus récents.
