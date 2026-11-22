# MOTHER / MAMAN — terminal Obsidian

## Référence et identité

La cible est l'ordinateur du Nostromo dans **Alien (1979)** : **MU/TH/UR 6000**,
appelé **Mother**. Le reportage de production publié dans American Cinematographer
en août 1979 confirme cette désignation et décrit les postes spécialisés de la
passerelle : [Behind the Scenes of Alien](https://theasc.com/article/behind-the-scenes-of-alien/).
Le [panneau original documenté par Propstore](https://propstore.com/product/alien-1979/large-screen-matched-mu-th-ur-6000-panel/)
sert de référence matérielle ; le [photogramme reproduit par MUBI](https://mubi.com/en/notebook/posts/a-proper-alien-resurrection)
montre le terminal vert. Ces références sont distinguées des simulations de fans.

Le nom affiché de notre assistante est **MOTHER / MAMAN**. « Azoth » désigne
l'utilisateur. Le serveur indiquait auparavant au modèle qu'il était « l'assistant
personnel Azoth » : cette formulation ambiguë est remplacée par une identité
explicite. Le nom du plugin devient `MOTHER · MU-TH-UR 6000`, version 1.16.0 ;
l'identifiant `superia-bridge`, les chemins et les préférences sont conservés.
L'hommage visuel n'ajoute pas les objectifs fictifs de l'ordinateur du film.

## Brief appliqué

- Deux lignes compactes : repère W/Y, modèle actif, pastille, état du coffre,
  muet et horloge ; puis titre, état de liaison et quatre actions.
- Réglages, Historique, Trading et Nouveau conservent des noms accessibles et
  infobulles. Sous 600 pixels de largeur du panneau, seules leurs icônes restent
  visibles. Trading appelle uniquement l'ouverture du plugin indépendant
  `quant-trading`, sans nouveau connecteur HTTP financier dans le panneau IA.
- Barre vocale de 40 pixels : Écouter/Stop, onde, état et volume. L'onde Piper
  suit les échantillons WAV au temps réel de lecture. La voix système indique
  son mode ; aucun faux signal audio ni écoute micro n'est ajouté.
- Conversation dans l'espace restant, messages monospace, saisie de deux lignes
  avec Inbox et Envoyer. Scanlines très discrètes limitées à l'en-tête et pulsation
  lente de la pastille ; les préférences de réduction des animations désactivent
  cette dernière. Les messages restent nets et sélectionnables.

Le badge du coffre ne prétend pas que le montage est disponible avant vérification.
Une recherche réussie affiche ACTIF ; le repli EIO affiche INDISPONIBLE ; une
conversation sans notes affiche DÉSACTIVÉ. Une vérification en cours est indiquée.

## Signatures des modèles

| Famille | Couleur |
|---|---|
| Qwen | `#39ff9e` |
| DeepSeek | `#00e5ff` |
| Llama | `#c084fc` |
| Mistral | `#ff7b54` |
| Gemma | `#ffd166` |

`getModelColor` reconnaît les familles sans distinction de casse et produit
une couleur HSL déterministe pour les autres noms. Les surcharges facultatives
`modelColors` des préférences sont limitées aux hexadécimaux `#RRGGBB`.
Les membres d'une même famille partagent sa couleur par défaut ; une surcharge
par nom exact permet de distinguer deux tailles ou variantes.

Le modèle est conservé avec chaque nouvelle réponse dans l'historique JSON
SQLite, sans migration destructive. Les anciennes conversations utilisent
leur modèle enregistré en tête comme repli. Changer de modèle ne recolore pas
les anciennes réponses. La voix reprend la couleur de la réponse lue.

## Installation et validation

La version consultée directement sur Drive était encore 1.14.0, tandis que la
sortie Pop!_OS fournie par l'utilisateur confirmait l'installation locale 1.15.0.
Aucun remplacement distant concurrent des fichiers du plugin n'a été effectué.
La migration locale reconnaît les empreintes 1.15.0 et préserve `data.json`.

Depuis le terminal Pop!_OS :

```bash
bash /home/azoth/Projets/worktrees/muthur-recherche/scripts/appliquer-correctif-ia.sh
```

Ce script compile, redémarre le seul serveur IA, sauvegarde/actualise les trois
fichiers du plugin dans le coffre existant et demande au modèle son identité.
Il faut ensuite laisser Drive synchroniser et recharger le plugin dans Obsidian.
La reconstruction Docker de FreqUI n'est pas nécessaire pour cette refonte.

Compilation TypeScript et tests ciblés : identité transmise au modèle, persistance
du modèle dans les réponses, migration et conservation des préférences, signatures
et surcharges invalides, couleur figée des messages, horloge après réponse,
muet, ouverture du plugin Trading sans appels financiers, PCM et arrêt vocal.
Le rendu doit encore être vérifié dans Obsidian à différentes largeurs. Un aperçu
HTML de démonstration a été produit localement ; Firefox headless échoue dans
l'environnement de travail, donc aucune capture réelle n'est présentée comme validée.
