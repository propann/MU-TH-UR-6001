# Vérifier les IA depuis Windows

Le client Obsidian Windows contacte Super IA sur Linux ; les modèles restent
sur Linux. Drive synchronise les notes et le plugin, pas la connexion réseau.
Les éventuels moteurs IA installés directement sur Windows restent à inventorier.

## Contrôle immédiat dans PowerShell

```powershell
Test-NetConnection 192.168.2.132 -Port 8765
curl.exe --noproxy "*" --connect-timeout 5 --max-time 10 http://192.168.2.132:8765/healthz
curl.exe --noproxy "*" --connect-timeout 5 --max-time 10 http://192.168.2.132:8765/ia/api/chat/models
```

Résultats attendus : `TcpTestSucceeded : True`, `ok: true` avec
`mode: obsidian`, puis une liste de modèles. Ces contrôles ne prouvent pas
qu'un modèle produit une réponse.

L'IP est la dernière adresse connue, pas une réservation DHCP attestée.
Si elle change, relever l'adresse actuelle sur le serveur. Le nom
`pop-os.local` reste à valider depuis Windows ; voir le [réseau](RESEAU-LOCAL.md).

## Vérifier une réponse complète

Copier le fichier [diagnostiquer-client-ia.py](../scripts/diagnostiquer-client-ia.py)
sur Windows. Avec Python 3 disponible, depuis son dossier :

```powershell
py -3 .\diagnostiquer-client-ia.py --generer
```

Si la commande `py` n'existe pas mais que Python 3 est installé, utiliser
`python` à sa place. Aucune bibliothèque supplémentaire n'est nécessaire.
Pour une autre adresse ou un autre modèle du catalogue :

```powershell
py -3 .\diagnostiquer-client-ia.py --serveur http://ADRESSE_SERVEUR:8765/ia/ --modele qwen3:8b --generer
```

Le diagnostic vérifie résolution, TCP, santé, catalogue puis réception d'un
flux terminé avec le résultat `42`. Il utilise Ollama et un calcul synthétique,
désactive le contexte documentaire et la mémoire, sans identifiant de conversation.
Il ne change aucun réglage. Sans `--generer`, il effectue seulement les contrôles
de connexion et du catalogue. Une génération peut charger le modèle en mémoire ;
le délai réseau autorisé est de 190 secondes.

## Interpréter un échec

| Étape | Vérification suivante |
|---|---|
| Résolution du nom | Tester l'IP actuelle ; vérifier mDNS avant d'utiliser `.local` |
| Connexion TCP | Serveur allumé, même LAN, Wi-Fi invité, VPN, pare-feu et écoute sur 8765 |
| Santé | L'adresse doit pointer sur l'entrée native Obsidian, port 8765 |
| Catalogue | Vérifier Ollama sur Linux et ses modèles installés |
| Génération | Vérifier les journaux Super IA/Ollama, la mémoire GPU et le modèle sélectionné |

Sur le serveur Linux, les contrôles existants sont
`bash scripts/verifier-connexion-obsidian.sh` et
`bash scripts/verifier-reponses-ia.sh` depuis la racine Azoth-Ultime.
Un environnement qui refuse le bus systemd ou les sockets réseau ne prouve pas
que les services de l'hôte sont arrêtés.

## Validation dans Obsidian

Dans SuperIA Bridge, enregistrer `http://192.168.2.132:8765/ia/` si cette IP
appartient toujours au serveur. Sur Windows, `127.0.0.1` désigne Windows.

1. Envoyer un message et attendre la réponse complète.
2. Vérifier historique, recherche d'une note connue et ouverture de sa source.
3. Déclencher la voix et vérifier le son et le bouton Silence.
4. Couper puis rétablir le réseau et vérifier la reconnexion du panneau.

Seul 8765 est l'entrée LAN prévue. Les ports privés 3210, 11434 et 3000 restent
sur Linux. La validation finale exige ces essais sur le poste Windows réel.
