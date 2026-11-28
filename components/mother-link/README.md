# Mother Link — agent réseau local (prototype L0)

Ne pas installer en production à ce stade. Le transport existant reste actif. La branche est autonome et ne modifie aucun fichier du serveur Mother.

## Compilation
Depuis ce dossier, avec Go 1.23 ou ultérieur :
- Linux : go build -o mother-link .
- Windows : go build -o mother-link.exe .
- Tests : go test -race ./... ; go vet ./...

Le workflow Mother Link compile Linux amd64, Linux arm64 et Windows amd64. La compilation Windows ne vaut pas preuve de démarrage en tant que service Windows.

## Configuration privée (exemple fictif, ne pas versionner)
```json
{
  "Listen": "192.168.2.128:8766",
  "Cert": "/chemin/prive/node.crt",
  "Key": "/chemin/prive/node.key",
  "ClientCA": "/chemin/prive/coordinator-client-ca.crt",
  "Models": {
    "qwen3:8b": "500a1f067a9f782620b40bee6f7b0c89e17ae61f686b92c24933e4ca4b2b8b41"
  }
}
```
Le certificat serveur doit correspondre au nom DNS ou IP utilisée par le coordinateur (SAN) ; le certificat client doit être délivré par la CA client dédiée au coordinateur, et avoir l'usage clientAuth. Le coordinateur vérifie le certificat serveur, jamais de désactivation TLS. Le port 8766 est une proposition, non ouvert par ce prototype. Réservation DHCP ou DNS local stable nécessaire ; firewall limité au coordinateur. Sur Windows utiliser des chemins absolus JSON correctement échappés.

Le binaire accepte uniquement -config suivi du chemin local. L'agent ne démarre pas Ollama lui-même ; l'endpoint de santé vérifie réellement son API locale.

## Limites avant recette
- Tests actuels : transport simulé, refus des routes et modèles, filtrage de l'inventaire, lease d'inférence. Ajouter handshake TLS réel, annulation et streaming de bout en bout, bornes de paramètres d'inférence et de réponses, journalisation et rotation des certificats.
- Lancement en premier plan uniquement à L0. Service Windows natif, service systemd, gestion du démarrage indépendant d'Ollama, installateur et désinstallation restent L1.
- Registre multi-nœuds et intégration au pool Mother restent L2/L3. Aucun changement de port dans le service actuel.
- Un agent autorisé peut utiliser les modèles autorisés, pas les fichiers du poste. La sécurité repose aussi sur l'administration locale d'Ollama et du système. Ne pas partager les clés.
- Le catalogue digest vérifie l'inventaire avant l'appel ; ne pas modifier simultanément le catalogue de modèles Ollama pendant les inférences.
