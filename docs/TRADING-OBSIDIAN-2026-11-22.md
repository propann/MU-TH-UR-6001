# Quant Trading dans le coffre quotidien

## Validation hôte et migration terminée

Correction des préférences après le retour utilisateur : `data.json` était
absent du dossier Quant Trading sur Drive malgré la confirmation locale du
script hôte. Le fichier a été créé avec l'adresse `http://192.168.2.132:8766/`
et vérifié par relecture depuis Drive ; un seul fichier de ce nom est présent.
La copie préparée reste hors Git dans
`/home/azoth/.superia/obsidian-installations/quant-trading-configuration-20261122/`.
Après synchronisation, désactiver puis réactiver Quant Trading pour relire ce
réglage : le bouton Actualiser redessine la vue sans relire les préférences.

Le retour de l'hôte du 22 novembre confirme le dry-run, la construction de
FreqUI, le démarrage de `freqtrade-freqtrade-ui-1`, le contrôle `nginx -t`, le ping
du moteur par le relais et le refus des routes non publiées. L'installateur a
enregistré l'adresse et l'activation de Quant Trading dans le coffre quotidien.

Le dernier refus concernait uniquement l'empreinte du manifeste SuperIA Bridge
**1.12.0**. Ce manifeste a été inspecté, puis son empreinte exacte ajoutée à
l'installateur ; aucune acceptation générique des modifications n'a été ajoutée.
Deux tests de migration vérifient l'ancienne version, sa sauvegarde, la
conservation des préférences et le refus d'une personnalisation inconnue.
La migration d'une copie exacte des trois fichiers installés a aussi réussi.

SuperIA Bridge **1.14.0** est ensuite installé dans le même dossier Drive,
par mise à jour des trois fichiers et vérification complète par relecture.
Les préférences `data.json` n'ont pas été modifiées. La sauvegarde précédente
est dans `/home/azoth/.superia/obsidian-bridge-backups/drive-separation-e6ce18c0bf524c93972b9c94f9144fc7/`.

Il reste à laisser Drive synchroniser, recharger les plugins dans Obsidian,
ouvrir Quant Trading et vérifier la connexion native, les graphiques et le
rendu sur Windows. Aucun nouveau build Docker n'est nécessaire pour ce refus
de manifeste. Les sections ci-dessous conservent les étapes de préparation.

## Installation effectuée

Le 22 novembre 2026, à la demande d'Azoth, le même coffre Drive
**SuperIA-Vault** est conservé. Aucun coffre de test supplémentaire n'est créé.
Le plugin **Quant Trading 1.0.0** a été ajouté dans
`.obsidian/plugins/quant-trading/`, avec ses trois fichiers vérifiés par relecture
depuis Drive. Son identifiant est ajouté à `community-plugins.json`, avec
conservation des trois plugins déjà activés. Le plugin IA actif n'est pas
remplacé à cette étape ; son manifeste lu sur le montage indique **1.12.0**.

La liste précédente est sauvegardée hors Git dans
`/home/azoth/.superia/obsidian-installations/quant-trading-e5c43c273ab0451bb33cf1ebd64ac73e/`.
Le montage local a dépassé le délai pendant la tentative d'installation ;
l'envoi a donc été effectué avec le connecteur Drive, dans le dossier confirmé
par l'identifiant du montage. Aucune note, clé ou préférence IA n'est modifiée.
La synchronisation et le rechargement effectif dans Obsidian restent à vérifier
sur chaque machine.

## Raccordement restant sur l'hôte Linux

```bash
bash /home/azoth/Projets/worktrees/muthur-trading/scripts/raccorder-frequi-v2.sh
```

Ce script :

1. Confirme l'accès Docker, le projet Compose du moteur déjà présent et son
   mode dry-run via une lecture authentifiée interne ; aucun secret n'est imprimé.
2. Détermine l'IPv4 LAN dans la table de routage locale et confirme qu'elle
   appartient au serveur avant de publier 8766 sur cette seule adresse.
   Il ne lit pas Drive pendant cette détection. L'adresse peut être précisée
   par `AZOTH_TRADING_BIND_ADDRESS` sur un hôte avec plusieurs réseaux.
3. Construit et démarre uniquement `freqtrade-ui` sur le réseau Docker du
   moteur, sans redémarrer Freqtrade, Quant Core, Ollama ou le serveur IA.
4. Vérifie la configuration nginx, la santé FreqUI, le ping du moteur à travers
   le relais et le refus des routes non publiées.
5. Enregistre l'adresse du service validé dans Quant Trading, avec sauvegarde
   et refus des fichiers installés inconnus ou modifiés pendant l'opération.
6. Met à jour les trois fichiers de SuperIA Bridge vers 1.14.0, après sauvegarde
   et contrôle des empreintes, pour retirer son ancien panneau trading.

Les variantes de chemin hôte peuvent être fournies par `AZOTH_TRADING_VAULT`,
`AZOTH_TRADING_ENGINE` et `AZOTH_TRADING_ENV_FILE`. Le coffre par défaut reste
celui utilisé aujourd'hui ; le fichier privé est celui du déploiement existant,
hors du contexte de build. Ne pas lancer le script avec sudo.

L'environnement de préparation refuse le socket Docker. Le script y s'arrête
avant toute modification de service, avec un message explicite. Le build Vue,
nginx réel, l'authentification et les graphiques contre le moteur ne sont donc
pas encore validés. Le plugin est installé mais son adresse reste à renseigner
par le script après la réussite des contrôles. Le bot n'est pas déclaré raccordé.

## Source et essais

La branche `feat/quant-trading-independant` du monorepo contient le plugin,
l'adaptation FreqUI officielle et les scripts d'installation/raccordement.
Le code métier demeure dans `components/`, sans copie supplémentaire sous
`packages/`. Il n'est pas fusionné vers main.

La version v2 remplace l'attente silencieuse sur les préférences Drive par une
détection d'adresse locale et six étapes affichées. Les lectures et opérations
de configuration finales ont des délais explicites. Si l'enregistrement Drive
échoue après démarrage du service, l'adresse FreqUI disponible est affichée et
l'ancien panneau IA est conservé. Le fichier v1 reste intact pour ne pas
modifier un script que l'utilisateur aurait déjà lancé.

La compilation a également révélé que l'import initial avait exclu par erreur
les cinq sources TypeScript `components/super-ia/src/runtime/`. Elles ont été
récupérées depuis le dépôt d'origine, et une exception ciblée dans `.gitignore`
les distingue désormais des données runtime, qui restent exclues. La compilation
TypeScript réussit après cette correction.

Les contrôles ciblés comprennent 40 tests du plugin IA, 5 du plugin trading,
3 d'adaptation FreqUI/filtrage du relais et 6 d'installation. Les tests
d'installation vérifient notamment la conservation des notes et préférences,
l'idempotence, les conflits et les modifications concurrentes. Le shell est
vérifié avec `bash -n`, et le TypeScript du composant IA est compilé.

## Utilisation et limites

Après synchronisation Drive et rechargement d'Obsidian, la commande
**Quant Trading : Ouvrir Trading · FreqUI** ouvre un onglet autonome. Les
identifiants REST du moteur se saisissent dans FreqUI, pas dans les réglages
synchronisés du plugin. L'interface et le relais sont en consultation seule ;
le port moteur 8080 reste privé. Le thème Azoth et les principaux libellés
français sont présents ; la traduction n'est pas exhaustive.

La nouvelle interface n'appelle ni le chat ni Ollama. Les anciens outils et
routes serveur de lecture trading existent encore dans le service IA actuel :
leur retrait côté serveur reste distinct du remplacement des panneaux et n'est
pas prétendu déployé par ce script. Les notes ne pilotent aucun ordre.

## Retour arrière

Désactiver Quant Trading dans Obsidian et restaurer les fichiers IA sauvegardés
si ceux-ci ont été mis à jour. Arrêter uniquement le service `freqtrade-ui` avec
le projet Compose existant. Ne pas utiliser `down -v` et ne supprimer aucun
volume, historique ou fichier de notes.
