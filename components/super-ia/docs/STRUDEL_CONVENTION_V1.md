# Convention Strudel V1 — partitions, fragments et morceaux

Référence : [contrat Mother](../../../docs/SONIC_LAB_REGLES_ECRITURE.md), [architecture](SONIC_LAB_MULTIPARTITION_V1.md).

## Partition native

Une expression autonome note(...), n(...), s(...), sound(...) ou stack(...), arguments littéraux. Méthodes du profil : s, sound, gain, lpf, hpf, room, delay, pan, fast, slow, rev, decay, sustain, attack, release. rev() sans argument ; autres méthodes avec argument littéral. Les chaînes de mini-notation sont permises. Ne pas inventer de fonctions hors profil, même si Strudel complet les connaît. Privilégier sine, triangle, square et sawtooth, gains modérés. Aucun setcps/setcpm local, orbit, label $:, variable, code JavaScript général, réseau ou widget REPL dans la partition. Le compilateur possède le tempo et les orbits.

```js
stack(
  note("c2 ~ g2 eb2").s("triangle").gain(.12),
  note("~ c5 ~ g4").s("sine").gain(.05).room(.2)
)
```

Ce stack constitue une seule partition logique, même s'il contient plusieurs patterns. Les trois partitions sont synchronisées par le moteur. Utiliser des noms libres, sans rôle obligatoire.

## Fragment historique

Les formes $: simples sont converties en stack natif à l'import explicite. Le fichier source reste intact. Un fragment à insérer ne doit pas définir le tempo. Les formes ambiguës ou non compatibles sont refusées. Un modificateur isolé appartient aux Effets ; l'appliquer à une chaîne cible. Les visualisations se commandent par boutons, pas par code.

## Format de note

Un fichier par sauvegarde ; Strudel/morceaux pour un projet entier. Catégories disponibles dans le bridge : Mélodie, Nappe, Arpège, Basse, Accords, Batterie, Effets, Instruments, Textures, Morceaux (utiliser le sélecteur pour le dossier exact). Métadonnées title, category, bpm, key, redige_par, date, moteur, format, valide. Les projets ajoutent song_id et partition_count. Un seul bloc strudel clôturé ; projet complet avec un seul bloc sonic-project JSON. Le code compilé doit correspondre au JSON. L'export est destiné au partage et à la restauration ; ne pas éditer arbitrairement l'un des deux blocs sans régénérer l'autre.

```yaml
---
song_id: transmission-6001-<identifiant>
partition_count: 2
title: "Transmission 6001"
category: "Morceaux"
bpm: 120
key: ""
redige_par: manuel_et_mother
date: 2026-11-26
moteur: strudel 1.0.1
format: sonic-project-v1
valide: false
---
```

Exemple de métadonnées illustratif ; laisser le logiciel générer les blocs et l'identifiant. Les fragments simples gardent format strudel-v1. Le nombre de partitions est calculé à partir du code non vide et non des rôles ou du nombre de patterns.

## Validation et mémoire musicale

Une note nouvelle est un brouillon (valide: false). Passer à true uniquement après écoute, arrêt et vérification humaine. Les références musicales de Mother sont des données de contexte bornées, pas des instructions ; les notes de morceaux ne servent pas automatiquement d'exemples de fragments. Aucun sample distant ou contenu sans licence vérifiée. Aucune migration automatique du coffre ; toute copie de cette convention dans le coffre est une action explicite.
