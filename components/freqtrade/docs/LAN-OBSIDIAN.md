# QuantCore — réseau local partagé
Le coffre Obsidian synchronise le plugin et son adresse FreqUI, pas les processus Docker.
Sur le serveur Pop!_OS, conserver les services existants sur loopback. Le profil LAN ajoute uniquement un relais Nginx sur l'adresse IPv4 choisie (192.168.2.132 dans l'installation actuelle).
Le relais accepte le réseau 192.168.2.0/24 uniquement. Adapter le CIDR si le réseau réel est différent. Ne pas configurer de redirection de ports sur le routeur.
La recherche distante autorise uniquement les routes GET listées, notamment calculs d'indicateurs et Composer. Ni jeton de session, ni POST de simulation. Le lancement Backtest/Hyperopt reste disponible sur le serveur via http://127.0.0.1:8787/. FreqUI reste authentifié et en consultation ; HTTP non chiffré, réservé au réseau de confiance.
Les deux services existants (dashboard et freqtrade-ui) doivent fonctionner avant le relais. Le conteneur freqtrade-ui doit avoir son alias Docker sur freqtrade_default.
Dans Obsidian, définir une seule fois http://192.168.2.132:8766/ dans les réglages Quant Trading. Le plugin dérive automatiquement http://192.168.2.132:8787/. Ne pas mettre de secret dans le coffre synchronisé.
