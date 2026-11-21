# Évolution Quant Core dans Obsidian — contrat de lecture seule

Proposition du 21 novembre 2026, à relire avant implémentation. Le moteur réel
relevé sur le poste répond RUNNING avec dry_run=true ; ce document ne modifie
ni ses ordres, ni sa configuration, ni ses conteneurs.

## Existant

Le frontend Quant Core est dans `freqtrade/console/`, Next.js 15.5.24,
React 18.3.1 et Pages Router. La page principale est `pages/index.tsx`, les
routes dans `pages/api/` et le client Freqtrade dans `lib/freqtrade-client.ts`.
La page interroge l’état toutes les 15 s, les logs toutes les 30 s et le rack
toutes les 60 s ; aucun WebSocket n’est utilisé par cette vue.

Le bridge utilise une fenêtre Trading et deux routes de lecture : état et
journaux. L’API Quant Core en boucle locale agrège déjà positions, soldes et
profits global/journalier depuis Freqtrade. Le bridge n’affiche pas encore
l’ensemble de ces champs. L’historique, l’équité et les chandeliers nécessitent
des contrats supplémentaires vérifiés sur la version du moteur.

Les ports privés 3000, 3210 et 11434 sont liés à localhost, seul 8765 publie
les routes limitées du bridge. Le moteur reste sur le réseau Docker interne.
Les 28 tests Bun des bibliothèques Quant Core réussissent avec données et
adaptateurs simulés ; ils ne constituent pas une validation graphique du client.

## Architecture retenue pour une première livraison

```text
Vue Trading native dans Obsidian, via l’entrée existante
  → Super IA :8765, liste fixe de GET et schémas contrôlés
    → Quant Core 127.0.0.1:3000/quant
      → Freqtrade interne :8080
```

Réutiliser l’accès Trading existant et une navigation interne compacte.
Aucun bouton opérationnel de démarrage, arrêt, reload ou ordre n’est ajouté.
Le serveur refuse les écritures, y compris si le client est modifié.

| Groupe | Contenu de la première livraison | Contrat à vérifier |
|---|---|---|
| Vue d’ensemble | santé, fraîcheur, mode, profits global/journalier | champs existants, disponibilité par champ |
| Positions et exposition | positions ouvertes, soldes, exposition | DTO filtrés ; pas de secrets ni de configuration brute |
| Historique et ordres | opérations passées, exécutions, filtres et pagination | GET moteur disponibles sur la version installée |
| Graphiques | équité, chandeliers de paire, repères entrées/sorties | sources historiques attestées ; pas de données de démonstration |
| Stratégie | paramètres publics, paires, protections, verrous et liste noire | consultation uniquement, aucun endpoint de modification |
| Journaux | filtres locaux et actualisation bornée | expurgation, taille et nombre de lignes limités |
| Recherche | résultats de backtests existants et comparaison | fichiers/DTO bornés, aucun lancement de calcul dans ce lot |

Le badge dry-run reste visible, avec état inconnu si le moteur ne confirme pas
son mode. Chaque donnée doit distinguer valeur réelle, absente, périmée ou
partielle. Un champ manquant ne devient pas un zéro de présentation.

## Frontières d’API

- Réutiliser les routes de lecture existantes avant d’en ajouter.
- Toute route future se déclare dans l’allowlist LAN de Super IA avec méthode,
  schéma, paramètres autorisés, limites et tests ; pas de proxy URL arbitraire.
- Les secrets REST internes restent entre serveurs et ne transitent pas vers
  Obsidian, Drive ou les journaux. Ils sont distincts de l’accès sans code au bridge.
- Les anciennes routes d’administration de la console Quant Core ne sont pas
  relayées par le bridge ; les outils IA n’obtiennent aucune action financière.
- Les données de trading restent des données privées d’affichage, pas des
  documents automatiquement enregistrés dans le coffre ou committés dans Git.

## Ressources et retrait futur du frontend serveur

La première livraison conserve l’API Next.js existante. Arrêter son processus
arrêterait aussi ses routes, même si la vue a été déplacée dans Obsidian.
L’étape suivante peut étudier le remplacement de cette API par un adaptateur
plus léger au même emplacement privé. Ce serait un remplacement testé,
pas un service ajouté en parallèle ni une publication du port moteur.

Le profil Compose `trading-engine` est facultatif sur une installation neuve.
Les conteneurs actuellement actifs ne prouvent pas l’automatisme de ce profil
au prochain déploiement. Le démarrage reste une décision explicite et distincte
d’une modification d’affichage ; ne pas lancer ou arrêter le moteur pour tester
une page, un DTO ou la documentation.

## Validation et retour arrière

Valider successivement schémas de lecture, données absentes, refus des méthodes
POST/PUT/DELETE, limites, secrets exclus, mode dégradé puis rendu Linux/Windows.
Les tests utilisent des transports simulés et ne créent aucun ordre.

Conserver les versions du bridge et les images connues. En cas d’échec, retirer
la nouvelle vue/les routes de lecture et revenir au suivi existant ; ne supprimer
ni volumes, ni fichiers utilisateur, ni état du moteur. La publication des
changements et toute fonction opérateur ultérieure demandent une revue humaine.

[Architecture actuelle](ARCHITECTURE.md) · [Plan général](PLAN-EVOLUTION-OBSIDIAN.md).
