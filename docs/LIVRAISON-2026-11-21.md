# Livraison initiale — 21 novembre 2026

Dépôt privé demandé : `propann/MU-TH-UR-6001`, branche principale `main`.
Les sources actuelles, y compris leurs modifications de travail, sont incluses.
Les anciens dépôts et les services en cours restent conservés.
Le nouvel assemblage normalise les espaces de fin de ligne et fins de fichier.

## Changements fonctionnels

SuperIA Bridge 1.12 : reconnexion partagée au chargement, reprises avec délai
progressif, modèle autorisé mémorisé, repli explicite si absent, première question
en attente puis envoyée une seule fois. Interruption d’un POST déjà émis :
aucun rejeu silencieux. L’authentification d’entrée obsolète a été retirée.

SuperIA Bridge 1.13 : vue Trading native, sept onglets, GET filtrés et mode
simulé confirmé pour les données détaillées. Voix Piper inventoriées, débit,
volume, activation, autolecture mémorisée, test, pause/reprise, sortie audio si
supportée, silence immédiat côté client. Les réglages restent dans leur menu.

## Vérifications

| Contrôle | Résultat |
|---|---|
| Compilation TypeScript Super IA | Réussie |
| Bridge / speech / trading | 40 / 6 / 3 tests réussis |
| Suite complète Super IA | 174 réussis, 8 échecs préexistants, 182 tests |
| Quant Core bibliothèques | 31 réussis, 0 échec |
| TypeScript du nouveau DTO Quant Core | Réussi, contrôle ciblé sans build Next complet |
| Bash / YAML de l’assemblage | Valides |
| Vrai worker Piper SIWIS | WAV mono 22 050 Hz, 1,74 s |
| Gitleaks assemblage | Aucun secret détecté au premier scan ; scan final avant publication |

Les huit échecs : connections (3), connections-cli (1), machines (1),
process-runner (1), readiness (1), toolchain-install (1). Ils existaient sur
le socle avant cette livraison et ne sont pas masqués par des assertions
assouplies. Les journaux détaillés restent dans l’audit privé de l’hôte.

## Limites et activation

Le sandbox n’a pas accès au bus systemd, au démon Docker ni aux sockets de
l’hôte. Le service avait été confirmé actif par le relevé terminal d’Azoth
à 13:05 UTC le 21 novembre ; cela ne prouve pas le chargement du nouveau code.
Ne pas confondre publication Git et déploiement des processus en cours.

La v1.12 du bridge est déjà publiée dans Drive ; le serveur existant suffit
pour sa reconnexion automatique. La v1.13 et les nouveaux endpoints demandent
la mise à jour de l’API privée Quant Core puis du service Super IA. Tester
ensuite le rendu et l’écoute depuis Obsidian Linux et Windows. Ne pas arrêter
le serveur Next actuel : il fournit encore l’API Quant Core.

Les résultats de backtests et chandeliers sont des lectures optionnelles des
endpoints du moteur ; si indisponibles, le panneau le dit. Aucun backtest lancé,
aucun ordre ni changement de stratégie. L’équité historique reste indisponible
sans source attestée. Les essais ne valident pas un rendement financier.

## Données et retour arrière

Aucun `.env` réel, jeton, identifiant REST, base, modèle, journal, historique de
chat, sauvegarde ou cache RSS dans cette publication. Les sources du plugin
Obsidian sont incluses, le coffre Drive et ses notes personnelles restent hors
Git à ce stade. La demande éventuelle d’archiver les notes est distincte du
rôle de Git pour le logiciel.

Le nouveau dépôt ne remplace pas les chemins des services du poste. La reprise
vers un nouveau chemin doit adapter les unités explicitement. Les trois fichiers
du plugin précédent sont sauvegardés hors Git. Restaurer code/image connus sans
supprimer le coffre, volumes ou données du moteur ; ne pas effacer les anciens
dépôts pour faire marche arrière.
