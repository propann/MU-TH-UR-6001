# Vérification globale avant publication

## Périmètre

Branche `feat/quant-trading-independant` du dépôt privé
`propann/MU-TH-UR-6001`, à partir de `2d3eedb`. Les modifications couvrent la
séparation des plugins Obsidian, FreqUI Azoth, l'installation dans le même coffre,
les diagnostics Windows et les corrections du socle repérées pendant la revue.
Aucune fusion vers main et aucun redémarrage de production pendant cet audit.

## Corrections de la revue

- Les cinq sources TypeScript `src/runtime/` manquantes dans l'import initial
  sont récupérées ; une exception ciblée à `.gitignore` permet de les publier.
- La commande CLI `connection` est de nouveau raccordée à son gestionnaire.
- Les connexions sont désactivées par défaut ; leur migration ne réactive pas
  les choix désactivés par l'utilisateur. Les identifiants de transports
  documentés sont conservés à côté des profils spécialisés.
- Le registre de machines démarre vide et reste vide après retrait de la dernière
  machine ; il n'ajoute plus des hôtes d'exemple non demandés.
- Le test de préparation complète des outils utilise explicitement `--force`
  avec `--dry-run`, pour tester tout le plan indépendamment des outils du poste.
- Les commandes Quant Core ciblent le nom du workspace `quant-core-console`,
  reconnu par npm et par la réécriture des commandes workspace de Bun.
- Les tests de migration recherchent Node dans PATH au lieu d'imposer son
  chemin personnel sur le poste Linux.

## Résultats locaux

| Contrôle | Résultat |
|---|---|
| TypeScript Super IA | Compilation réussie |
| Suite IA `npm test` | 52 fichiers de tests réussis sur 54 ; deux fichiers bloqués sur la sortie des processus enfants |
| Tests connexions, machines, readiness et toolchain corrigés | Réussis, assertions conservées et cas de non-régression ajoutés |
| Bibliothèques Quant Core `bun test console/lib` | 31 tests réussis |
| Adaptation FreqUI sur les sources officielles figées | 3 tests réussis |
| Tests Python de l'infrastructure et diagnostics | 21 tests réussis |
| Tests Python Freqtrade | 25 réussis, 26 erreurs lors de l'ouverture de sockets refusée par le sandbox |
| Validation statique n8n `make validate` | Réussie ; aucun conteneur démarré |
| Scripts Bash | Syntaxe contrôlée |
| JSON et YAML | Fichiers parsés |
| Gitleaks | Aucun secret détecté ; contrôle final de l'index avant publication |

La limitation des processus enfants est reproduite indépendamment du projet :
un `spawnSync(process.execPath, ['-e', "console.log('probe-ok')"])` termine avec
le code 0 mais renvoie une sortie vide dans cet environnement. Elle affecte
`connections-cli.test.mjs` et le premier cas de `process-runner.test.mjs`.
Les assertions n'ont pas été supprimées ou transformées en réussites.

Le lint et le build Next.js ne peuvent pas être exécutés localement : les
dépendances de la console ne sont pas installées et le shell ne dispose pas du
réseau nécessaire pour les récupérer. La commande de lint atteint maintenant
le bon workspace puis signale l'absence de `next`.

Le retour terminal de l'utilisateur confirme déjà la construction de l'image
FreqUI, le contrôle nginx et le relais vers le moteur en dry-run. Il ne remplace
pas les tests de la console Next.js ni le rendu Electron/Windows.

## Vérification GitHub

Le premier passage GitHub confirme la réussite de la suite IA complète ainsi
que des tests, du lint et du build Next.js de Quant Core. Il a révélé une
dépendance non déclarée à `rg` dans le comptage des worktrees de migration :
ce comptage utilise désormais `awk`, disponible dans le socle Linux. Le checkout
du job infrastructure récupère deux commits pour le contrôle d'espaces `HEAD^`.

`.github/workflows/verification.yml` exécute, sur chaque push ou pull request :

1. Installation verrouillée, compilation et suite Super IA sous Node 22.
2. Installation verrouillée Bun, tests des bibliothèques, lint et build Quant Core.
3. Tests Python de l'infrastructure et de Freqtrade, validation statique n8n,
   syntaxe Bash et contrôle d'espaces Git.

Les actions sont épinglées par SHA et le workflow dispose seulement de la lecture
du contenu. Il ne reçoit aucun secret de production, ne déploie aucun service
et ne commande aucun moteur de trading réel. Son résultat est distinct des
vérifications locales ; consulter les Actions après publication.

## Exclusions et retour arrière

Seuls le logiciel, les exemples non secrets et la documentation opérateur sont
publiés. Les données du coffre, réglages privés `data.json`, identifiants REST,
`.env` réels, bases, modèles, sauvegardes et journaux restent hors Git.

Le retour au commit de départ sur une branche de revue ne modifie pas les
services. Un retour arrière de production conserve les volumes et restaure les
trois fichiers de plugin sauvegardés, comme décrit dans le guide de déploiement.
