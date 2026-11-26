# Guide utilisateur — Sonic Lab V1

## 1. Démarrer

Ouvrir Sonic Lab dans SuperIA Bridge. Le moteur embarqué fonctionne indépendamment du modèle Ollama. Choisir le modèle local dans les réglages si Mother est indisponible. Le master démarre à 65 % ; commencer à faible volume.

| Zone | Usage |
|---|---|
| Barre globale | Titre, sauvegarde, reset |
| Transport | PLAY / UPDATE / STOP, diagnostic audio |
| Onglets PISTE 1/2/3 | Afficher un seul éditeur sans effacer les autres |
| BPM | Tempo du morceau, 20–300 |
| FX | Overlay du rack de la partition active, fermer par × ou Échap |
| Catalogue inférieur | Sons, boucles, rythmes, effets, transformations et visuels |
| Mother | Un chat, rédaction ciblée ou discussion |
| Mixeur côté Mother | Trois gains de partition et master |

PLAY lance, UPDATE applique le code et les réglages ; STOP arrête et coupe le signal du moteur. Les gains de partition sont appliqués à UPDATE, le master agit directement. Une modification inline peut actualiser le pattern en lecture ; UPDATE reste le geste explicite de référence. Une édition après STOP ne relance pas le son. UNDO PROJET annule une transaction si la révision correspond ; Ctrl+Z dans l'éditeur concerne le texte.

## 2. Premier morceau

Choisir BPM 120. Remplacer le code initial de P1 par :

```js
note("c2 ~ eb2 g2").s("triangle").gain(.12).lpf(800)
```

Dans P2 :

```js
note("~ [g4,c5] ~ [eb4,g4]").s("sine").gain(.07).room(.2)
```

Laisser P3 vide ou ajouter :

```js
note("c1*4").s("sine").decay(.09).sustain(0).gain(.12)
```

Appuyer sur UPDATE pour entendre l'ensemble. Les onglets ne sélectionnent que l'éditeur, pas la voix audible. MUTE/SOLO puis UPDATE permettent une audition temporaire. Désactiver SOLO et MUTE pour retrouver le mix. Les exemples sont des compositions originales simples dans le profil natif ; ne pas recopier le tempo dans chaque partition.

## 3. Composer avec Mother

Exemples de demandes :

- « Explique la différence entre room et delay sans modifier le code. »
- « Compose ensemble les partitions 01 et 02, motifs complémentaires au tempo actuel. Laisse 03 intacte. »
- « Ajoute un motif à la partition 02 sans supprimer les notes existantes. »
- « Retravaille la partition 01, conserve les deux autres. »

Le chat explique ; les changements de code vont aux éditeurs. Mother reçoit le projet entier mais ne doit modifier que les cibles autorisées. Elle ne modifie pas le BPM, les noms, racks, gains, audition ou transport. Relire le code puis UPDATE. En cas de conflit, renouveler la demande avec le projet actuel. Pour une annulation de lot, UNDO PROJET si la révision n'a pas changé.

## 4. Bibliothèque

Le catalogue embarqué propose des fragments d'origine locale. Une boucle multicouche peut occuper une seule partition via stack(). Un effet est ajouté à une chaîne choisie dans le code actif ; un doublon est refusé. Les vues Grille, Piano roll, Oscilloscope et Spectre s'activent via leurs boutons, sans injecter de widgets dans le code. Les cinq entrées nécessitant une banque de samples sont désactivées.

La bibliothèque du coffre lit les catégories Strudel. Sélectionner une entrée puis Insérer ou Remplacer. Un fragment historique simple est adapté au profil natif. Un morceau complet se recharge par Remplacer et confirmation ; il ne s'insère pas en bloc dans une partition.


### Naviguer dans Azothwave (V1.1)

Ouvrir SAMPLES dans la barre du studio. Le mode Dossiers montre la sélection Essential de la banque locale. Cliquer sur un sous-dossier pour afficher ses fichiers ; cliquer sur un segment du chemin pour remonter. Les filtres famille et recherche restent disponibles. Le bouton Dossiers/Tous les sons alterne navigation et liste globale. Cliquer sur le nom d'un WAV ou ▶ pour l'écouter ; le surlignage indique la sélection. Cliquer sur + pour l'insérer dans la partition active, puis UPDATE pour jouer le morceau. Fermer par × ou Échap pour arrêter la préécoute. Les flèches permettent de parcourir les pages de 40 sons. Le chemin sous le nom est relatif à la banque. Si aucun résultat, vider la recherche, choisir ALL et revenir à la racine. Cette vue ne contient que les entrées actives du catalogue, pas tous les fichiers du disque. Voir [Azothwave](SONIC_LAB_AZOTHWAVE.md).

## 5. Sauvegarder et retrouver

Donner un titre et enregistrer le morceau. Le fichier est créé sous Strudel/morceaux/, sans écraser une sauvegarde précédente. Une composition à deux voix apparaît comme « titre · 2/3 partitions · BPM ». Les partitions non vides apparaissent aussi comme entrées individuelles avec le titre commun. Les entrées virtuelles ne créent pas de fichiers supplémentaires.

- Sélectionner le morceau complet pour restaurer les trois emplacements, les noms, BPM et racks.
- Sélectionner une partition individuelle pour copier son code uniquement dans la partition active ; ses FX et BPM d'origine ne sont pas copiés.
- Enregistrer un fragment copie uniquement le code actif dans la catégorie choisie.
- Export copie le Markdown avec code compilé et bloc projet ; importer ce texte restaure le projet complet après confirmation. Un code seul importe un fragment compatible dans la partition active.
- Reset capture le projet avant reconstruction si le moteur répond ; il restaure le dernier snapshot disponible. Ne pas traiter Reset comme une sauvegarde sur disque.

Une sauvegarde vide ou une erreur de validation doit être traitée selon le message du moteur. Le master et MUTE/SOLO ne sont pas sauvegardés. Les notes nouvelles sont marquées valide: false ; la validation musicale reste humaine.

## 6. Routine de travail

Composer → UPDATE → écouter → régler les FX → STOP → nommer → sauvegarder → recharger pour vérifier. Pour partager un projet, privilégier l'export complet plutôt que le seul code compilé. Pour dépanner : [guide dédié](SONIC_LAB_DEPANNAGE.md).
