# Identifiant et mot de passe du bot

L'accès FreqUI utilise le compte REST de Freqtrade (`api_server.username/password`).
Il est distinct du portefeuille API Hyperliquid et du compte administrateur de
la console Quant Core. Référence : [API officielle Freqtrade](https://www.freqtrade.io/en/stable/rest-api/).

## Choisir son accès depuis Pop!_OS

```bash
cd /home/azoth/Projets/worktrees/muthur-recherche
python3 components/freqtrade/scripts/configurer_acces_bot.py
```

Le script demande un identifiant, puis deux fois un mot de passe masqué d'au
moins 8 caractères, sans accents ni emoji pour la compatibilité avec
[HTTPBasic de FastAPI](https://github.com/fastapi/fastapi/blob/master/fastapi/security/http.py).
Aucun mot de passe ne passe dans les arguments de commande,
le chat ou les préférences Obsidian synchronisées. Le fichier `.env` historique
existant est sauvegardé hors Git avant remplacement atomique en 0600.

Dans Quant Trading, ouvrir la connexion native FreqUI :

- **Nom du bot** : un libellé libre, par exemple `Hyperliquid` ;
- **Utilisateur** : l'identifiant choisi dans le terminal ;
- **Mot de passe** : celui choisi dans le terminal ;
- **Adresse API** : l'adresse déjà préremplie du relais FreqUI.

L'interface habituelle du poste est `http://192.168.2.132:8766/`. La connexion
dans FreqUI authentifie l'accès au tableau du bot ; elle ne prouve pas que le
compte Hyperliquid est raccordé et n'active pas le trading réel.

## Ce que le réglage modifie

Les quatre variables du `.env` sont `FREQTRADE_USERNAME`, `FREQTRADE_PASSWORD`,
`FREQTRADE_API_JWT_SECRET` et `FREQTRADE_WS_TOKEN`. Les secrets JWT/WebSocket sont
régénérés : les sessions API précédentes doivent se reconnecter. Le compte
administrateur de Quant Core garde ses réglages distincts.

Le script identifie les fichiers Compose réellement utilisés par le moteur,
ce qui conserve notamment un raccordement Hyperliquid déjà installé. Il épingle
les images actuelles et recrée uniquement le moteur, la console et le rack-agent
qui étaient actifs, avec `--no-deps --no-build`. Aucun service arrêté n'est lancé.
Le mode et l'état du moteur sont conservés. Un moteur réel en cours de trading
ou avec des trades ouverts est refusé pour cette opération de configuration.

La configuration candidate est relue par le client Docker Compose avant toute
modification, avec le profil `trading-engine` activé explicitement. Sans ce profil,
Compose omettait le moteur du résultat et le script échouait après la saisie,
avant de remplacer le fichier actif. Les étapes sont désormais affichées et
l'absence du moteur dans la configuration produit un diagnostic précis.
Les caractères spéciaux du mot de passe sont conservés ; les
[règles d'interpolation Compose](https://docs.docker.com/reference/compose-file/interpolation/)
et la sérialisation des dollars sont prises en compte. Après redémarrage, le
script vérifie les nouvelles valeurs dans le conteneur sans les afficher, puis
effectue une authentification réelle sur l'API du moteur. Cela ne remplace pas
le contrôle final de connexion depuis le navigateur ou Obsidian.

Les sauvegardes se trouvent dans `~/.superia/bot-access/<identifiant>/` et restent
privées. Si le nouveau démarrage n'est pas validé, le script tente de remettre
le `.env` précédent et de recréer les mêmes services. La santé du moteur doit
alors être vérifiée ; un échec de retour est signalé distinctement. Une
modification concurrente du fichier privé n'est pas écrasée.

## Contrôles et état de livraison

Tests : maintien des autres variables, suppression des définitions dupliquées,
refus des modifications concurrentes, lecture réelle de mots de passe spéciaux
par `docker compose config` sans démon Docker, redémarrage simulé des seuls
services actifs, vérification des nouvelles valeurs par stdin et retour arrière
sur échec d'authentification. Le raccordeur Hyperliquid conserve maintenant les
fichiers Compose actifs lors de son propre redéploiement.

Le Docker du poste n'est pas accessible depuis Codex : aucun identifiant réel
n'est changé par les tests. Le choix du mot de passe et l'application du réglage
restent à effectuer avec la commande ci-dessus sur Pop!_OS.
