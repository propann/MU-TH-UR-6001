# Réseau local Azoth

La [fiche de reprise multi-machine](REPRISE-RESEAU.md) rassemble les adresses,
les ports et les validations connues. Sa passation partagée se trouve dans
`Inbox/` du coffre Obsidian officiel, avec l’audit et le plan d’évolution.

## État actuel

Le serveur utilise uniquement le Wi-Fi à l'adresse observée `192.168.2.132`. Le
switch n'est pas encore raccordé et l'interface Ethernet `enp6s0` reste
débranchée. Aucune configuration réseau active ne doit être modifiée avant le
branchement physique.

## Cible

Le switch Ethernet deviendra le réseau principal entre le serveur Pop!_OS, le
poste Windows 11 et les autres machines. Le dossier Drive `SuperIA-Vault` reste
la source documentaire officielle et est rendu disponible hors connexion sur
chaque machine autorisée.

Le serveur possède un contrôleur Realtek RTL8111/8168 piloté par `r8169`, donc
un lien Ethernet Gigabit. Le Wi-Fi Intel AX210 sera conservé pendant les essais.

## Branchement futur

1. Relier la box ou le routeur au switch.
2. Relier le serveur et Windows 11 au switch en Cat 5e ou mieux.
3. Garder le Wi-Fi actif et laisser DHCP attribuer l'adresse Ethernet.
4. Relever cette adresse puis créer une réservation DHCP dans le routeur.
5. Tester depuis Windows avec `ping ADRESSE_DU_SERVEUR` et vérifier `/healthz`, puis le panneau Obsidian.
6. Ne désactiver le Wi-Fi qu'après validation complète, si cela reste souhaité.

Un switch seul relie les machines, mais ne distribue généralement pas les
adresses IP. Il faut donc aussi le relier au routeur, sauf réseau isolé configuré
manuellement.

Seule l’entrée Obsidian du processus Super IA sur 8765 est publiée sur le LAN. Ollama, Freqtrade, les
bases et MQTT resteront sur localhost ou le réseau Docker interne.

## Obsidian

- source officielle actuelle : dossier Google Drive `SuperIA-Vault` ;
- Linux : montage rclone éditable avec cache VFS ; ce n'est pas un miroir
  complet hors ligne ;
- Windows : `/healthz` et le catalogue de quatre modèles ont été confirmés ;
  le chemin du coffre Windows et le rendu complet restent à inventorier ;
- le Wi-Fi existant peut relier les machines sur le même réseau local. Le switch
  Ethernet n'est pas encore raccordé selon le dernier état vérifié ;
- une synchronisation directe LAN (par exemple Syncthing) est faisable, mais ne
  doit pas tourner en parallèle de Google Drive en écriture sur le même coffre.
  Il faut d'abord choisir une seule source de vérité, inventorier les chemins
  des machines, tester une copie et activer la conservation des versions ;
- conflits : conserver les deux versions et demander une validation ;
- Git : code et configuration seulement, jamais les secrets ni le vault privé.

## Vérification réelle du 21 novembre à 13:05 UTC

Le rapport exécuté par l’utilisateur confirme 192.168.2.132 sur wlp7s0,
la route par 192.168.2.1 et les réponses HTTP 200 en local et sur cette IP.
Le port 8765 écoute sur 0.0.0.0 ; 3210, 11434 et 3000 restent sur 127.0.0.1.

Attention : `getent ahostsv4 pop-os.local` retourne **172.17.0.1**, l’adresse
du pont Docker. Ce résultat ne valide pas un nom utilisable depuis Windows.
Conserver l’IP 192.168.2.132 dans les préférences partagées, puis revoir la
publication/résolution du nom et la tester depuis un vrai client. Aucun fichier
réseau système n’a été modifié. L’état effectif UFW reste à lire avec les droits
requis ; son fichier de configuration indique ENABLED=no sans prouver à lui seul
l’absence de toute règle réseau.

## Accès stable par nom avec Starlink

Le nom prévu est `pop-os.local`. Avahi est installé et activé au démarrage sur
le serveur. Le Wi-Fi conserve son adresse DHCP ; aucun réglage du routeur Starlink
n'est modifié. La résolution du nom doit être vérifiée sur chaque appareil.

Après la [migration vers l'entrée Obsidian native](OBSIDIAN.md), lancer :

```bash
bash /home/azoth/Projets/Azoth-Ultime/scripts/activer-nom-local.sh
```

Depuis l'autre ordinateur sur le même réseau, ouvrir
`http://pop-os.local:8765/ia/`. Si la page d'information répond, enregistrer cette
adresse dans **Paramètres d'Obsidian → SuperIA Bridge → Adresse du serveur Super IA**.
Le panneau actualise les modèles dès l’enregistrement. Les réglages se synchronisent par Drive ; vérifier
tous les clients avant d'y enregistrer le nom. L'adresse actuelle
`http://192.168.2.132:8765/ia/` reste un secours tant que cette IP appartient au
serveur. Ne pas figer cette IP dans un fichier hosts.

Le script vérifie que le nom correspond à une adresse d'une interface physique
connue et que le service renvoie `mode: obsidian`. Il peut activer Avahi déjà
installé ; il ne reconfigure ni les IP, ni le pare-feu, ni Starlink. Un Wi-Fi invité,
un VPN ou un réseau isolé peut empêcher la résolution mDNS. Le contrôle serveur
ne prouve pas la résolution depuis Windows.

Références : [Avahi](https://avahi.org/),
[réglages Starlink](https://starlink.com/bg/support/article/f9a1d602-9204-e70c-a780-f2619d99f9c7).
