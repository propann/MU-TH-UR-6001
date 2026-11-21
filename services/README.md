# Registre des composants

Ce dossier reçoit localement des liens vers les clones conservés sous
`~/serveur-local/sources/`. Ces liens sont reconstruits par
`scripts/rattacher-sources.sh` et ne sont jamais publiés.

| Lien local | Dépôt officiel | Référence validée le 12/11/2026 |
|---|---|---|
| `services/super-ia` | `propann/super-ia` | `e33bd4b` |
| `services/freqtrade` | `propann/freqtrade` | `6140771` |
| `services/Az-N8N` | `propann/Az-N8N` | référence archivée |

Chaque changement fonctionnel se prépare et se teste dans le dépôt du composant.
Le service Super IA lance le worktree `super-ia-obsidian-memory` sur
`feat/obsidian-memory`, pas le lien vers le clone de récupération. Les derniers
correctifs sont locaux, avec des fichiers modifiés et non suivis ; les commits
du tableau sont des repères historiques, pas une livraison complète actuelle.
Azoth-Ultime centralise l'architecture, les versions validées, les scripts
d'exploitation et les captures relues, sans dupliquer les sources.


Le service RSS historique est retiré. Son dépôt indépendant est conservé pour
reprise des anciennes données et modifications, hors dépendances actives. Le
montage Drive appartient désormais au composant Super IA.

## État Git relu le 21 novembre 2026

| Composant exécuté | Branche | HEAD observé | Livraison |
|---|---|---|---|
| Super IA, worktree dédié | feat/obsidian-memory | 67e72c6 | corrections locales non toutes commitées |
| Quant Core, clone freqtrade | rebuild/engine-optional | a3b21c3 | changements locaux conservés |

Ces repères ne remplacent ni la revue du diff ni les références historiques du
registre. Les unités systemd indiquent les chemins réellement exécutés.
