# Plan d’évolution — Obsidian et services réduits

Point de départ : [audit du 21 novembre 2026](AUDIT-OBSIDIAN-2026-11-21.md).
L’objectif reste une interface Obsidian simple, un seul serveur Super IA, RSS dans
son plugin et Quant Core en lecture seule. Le plan n’ajoute ni collecteur RSS,
ni base séparée, ni cockpit, ni boutons Copier/Coller, ni dépendance Copilot.

## Priorité 0 — vérifier et sécuriser l’existant

| Lot | Travail | Critère de sortie |
|---|---|---|
| Serveur réellement chargé | redémarrer uniquement Super IA, vérifier santé, catalogue et nettoyage Copilot | zéro extrait Copilot dans l’index et APIs accessibles depuis Linux puis Windows |
| Sauvegarde indépendante | créer la copie locale vérifiée avec le script existant ; sauvegarder séparément mémoire/historique privés | manifeste valide et restauration de test vers un dossier distinct |
| Essai utilisateur | message court, sélection/clic droit, collage multiligne, volume, lecture, historique, retour réseau | un parcours réel réussi sur chaque machine, sans reconnexion manuelle |
| Bot conservé | lire santé, mode, conteneurs ; clarifier l’intention du profil trading-engine au démarrage | état moteur et dry-run confirmés ; API privée seule accessible au bridge |

Commandes préparées pour le poste :

```bash
systemctl --user restart superia-web.service
bash /home/azoth/Projets/Azoth-Ultime/scripts/verifier-connexion-obsidian.sh
bash /home/azoth/Projets/Azoth-Ultime/scripts/verifier-reponses-ia.sh
```

Pour créer la copie indépendante initiale :

```bash
bash /home/azoth/Projets/Azoth-Ultime/scripts/sauvegarder-coffre-local.sh
```

Le script refuse d’écraser une copie existante. Le montage Drive ne sert pas de
preuve de sauvegarde. La restauration s’effectue sur une cible de test et ne
remplace pas les données de travail. Les contrôles de réponse emploient des
questions synthétiques et n’ajoutent pas d’échange à l’historique sauvegardé.

## Priorité 1 — rendre la livraison fiable

### IA et index

Comparer les quatre modèles déjà présents avec le même petit jeu de tâches :
réponse française courte, calcul simple, synthèse d’une note avec sa citation,
puis proposition de brouillon Inbox. Relever exactitude, erreurs d’outils, durée
à froid et à chaud, placement CPU/GPU et mémoire. Charger un grand modèle à la
fois. Conserver les choix utilisateur jusqu’à disposer de ces résultats.

Le script actuel compare déjà la référence et le modèle sélectionné pour des
questions synthétiques ; les essais documentaires constituent un second volet.
Choisir ensuite le modèle conversationnel et les usages éventuels du petit
modèle selon les mesures. Aucun nouveau téléchargement n’est nécessaire pour
cette comparaison. La vitesse cible sera fixée après mesure, pas promise.

Après purge, terminer progressivement les embeddings et vérifier une dizaine
de recherches avec notes attendues. Le résultat doit citer une source réelle,
retrouver l’information et refuser d’inventer un service. Garder SQLite et la
recherche hybride existante. Distinguer document technique, ancien dialogue et
note de référence sans transformer les premiers en consignes système.

### RSS

1. Rejouer les 17 délais dépassés depuis le plugin sur le poste, en distinguant
   redirection HTML, refus réseau, proxy, URL ancienne et vrai délai serveur.
2. Valider les nouvelles adresses sur les sites éditeurs ; remplacer une URL
   seulement après un import concluant. Conserver les identifiants et états
   utilisateur, et préparer un retour arrière avant toute écriture.
3. Qualifier les deux flux valides sans publication : un flux vide n’est pas une
   panne. Ne pas inventer d’articles ni activer un proxy supplémentaire.
4. Pour les publications rares, décider d’une conservation plus longue que
   30 jours et d’un minimum d’entrées après examen du volume. Garder un plafond
   plus court pour les flux très bavards ; protéger ce que l’utilisateur veut
   garder plutôt que masquer une perte derrière un filtre.
5. Définir quelques critères de pertinence, les tester sur une copie et compter
   les articles retenus/rejetés avant d’activer les règles de mots-clés.
6. Tester deux Obsidian ouverts ensemble : lecture, favoris, sauvegarde et
   synchronisation. Toute divergence conserve les versions et attend une revue.

Critère : les 100 sources sont classées en succès, vide attendu ou incident
expliqué ; aucun délai répété sans diagnostic. Le comptage reste dans les vues
existantes. Le plugin collecte quand Obsidian fonctionne ; une collecte permanente
sur serveur n’est pas réintroduite par ce plan.

### Tests et livraison Git

Corriger les huit échecs du socle en commençant par le contrat réel du catalogue,
l’isolation du PATH et des valeurs initiales, puis les sorties CLI/processus.
Conserver les tests des permissions, de l’arrêt des processus et de l’absence
de secrets. Le verdict final doit être reproductible dans un environnement
propre et sur le poste, avec les limites explicitement rapportées.

Préparer ensuite des commits séparés pour le serveur, le plugin et
l’infrastructure/documentation. Revoir les fichiers non suivis nécessaires ;
ne pas embarquer coffre, index, journaux, modèles ou sauvegardes. Mettre à jour
les références de livraison après validation, sans confondre ancien commit et
worktree local. La fusion reste soumise à validation humaine.

## Priorité 2 — relier utilement la veille à l’IA

Préférer d’abord le parcours existant : enregistrer un article utile en Markdown,
le retrouver dans les notes et produire une synthèse sourcée dans Inbox.

Si la lecture directe du cache RSS est nécessaire, ajouter un adaptateur en
lecture seule au serveur existant : schéma du plugin vérifié, tailles et durées
bornées, doublons détectés, source/date conservées, contenu traité comme une
référence. L’adaptateur ne modifie ni flux ni états lus/favoris et ne devient
pas un second collecteur. Une synthèse doit citer les URLs et chemins consultés
et rester un brouillon Inbox. Elle ne pilote jamais le trading.

Améliorer enfin le suivi de progression de l’index et les erreurs utiles dans
les réglages existants. Maintenir les trois catégories et les opérations souris
usuelles ; mesurer le besoin avant d’ajouter un contrôle permanent.

## Ordre d’exécution retenu

**Copie vérifiée et serveur chargé → essais réels Linux/Windows et bot → RSS et
qualité IA → suite complète fiable et livraison Git → synthèses de veille.**

Chaque lot se termine par ses preuves et son retour arrière. Un service déclaré,
un modèle téléchargé ou un test simulé ne suffit pas à annoncer un fonctionnement
réel de bout en bout.

## Contrat de l’interface Trading

La proposition [Quant Core en lecture seule](QUANT-OBSIDIAN-LECTURE-SEULE.md)
détaille l’inventaire, les vues, les limites d’API et le retrait éventuel du
frontend serveur. Il s’agit d’un plan, pas d’une interface déjà portée.
