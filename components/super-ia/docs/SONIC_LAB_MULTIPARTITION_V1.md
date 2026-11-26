# Architecture multipartition — Sonic Lab V1

Référence c6d0768. Ce document remplace le contrat expérimental ; l'historique reste dans Git et les rapports d'audit.

## Vue d'ensemble

```mermaid
flowchart LR
  U[Utilisateur Obsidian] --> B[SuperIA Bridge]
  B <-->|messages corrélés| I[iframe Sonic Lab]
  B <-->|API locale music-chat| M[Mother / Ollama]
  B <-->|Markdown| V[Coffre Strudel]
  I --> P[Projet 3 partitions]
  P --> C[Compilation stack + orbits]
  C --> S[Strudel REPL / tempo global]
  S --> A[Web Audio / master / analyse]
```

Moteur Strudel Core/Mini/Tonal/Webaudio/Transpiler 1.0.1, REPL 1.0.2, Vite 6.4.6. Iframe sandbox allow-scripts, origine opaque, pas de same-origin. CSP connect-src none. CodeMirror garde les trois éditeurs montés ; le changement d'onglet ne modifie pas la révision musicale. Le moteur reste la source de vérité.

## Schéma

```json
{
  "format": "sonic-project-v1",
  "bpm": 120,
  "active": "02",
  "scores": [
    {"id":"01","name":"Motif A","code":"note(\"c2 g2\").s(\"triangle\").gain(.12)","fx":{"lpf":800}},
    {"id":"02","name":"Motif B","code":"note(\"g4 c5\").s(\"sine\").gain(.07)","fx":{"room":0.2}},
    {"id":"03","name":"Partition 03","code":"","fx":{}}
  ]
}
```

IDs stables 01/02/03 ; exactement trois scores, noms libres non vides ≤48 caractères. BPM 20–300. Code ≤4000 caractères par partition, ≤10000 au total. Profil natif validé avant compilation ; anciens projets sans fx normalisés à un rack vide. active désigne l'édition, non l'audition. La révision est une représentation JSON canonique du format, BPM et scores (FX compris), sans active.

## Compilation

compileProject valide le projet entier, omet les voix vides/mutées/non-solo, enveloppe chaque expression dans stack(...).orbit(1/2/3), puis applique les overrides du rack. Le résultat exportable commence par setcps(BPM/240); suivi du stack commun. Au playback, main.js retire ce préambule canonique et transmet BPM/240 à setCps du REPL ou de son scheduler. Un cycle correspond à quatre temps. Si aucune voix n'est audible, un pattern explicitement silencieux remplace l'ancien playback.

| FX | Bornes |
|---|---|
| gain | 0–1 |
| pan | 0–1 |
| lpf | 50–12000 Hz |
| hpf | 20–8000 Hz |
| room | 0–1 |
| delay | 0–0,9 |

Une clé absente ou null signifie aucun override. Les gains et effets du rack sont des contrôles de pattern, pas des faders post-orbit. Ils peuvent remplacer le contrôle correspondant dans le code. Les orbits séparent les destinations logiques de réverbération et delay ; une isolation physique ou une mesure exhaustive des queues n'est pas certifiée. Le master agit sur la sortie commune.

## Transactions et protocole

Le bridge filtre source iframe et origine null ; le moteur filtre source parent, canal sonic-v2 et identifiant numérique. Requêtes corrélées, une à la fois, délai 5 s. Pas d'exécution de code de note dans Node ou dans le contexte privilégié du plugin.

| Message | Contrat |
|---|---|
| snapshot | purpose compose/save/export/import ; retourne code, project, revision |
| project-change | expected revision + changes partitionId/code ; validation atomique |
| project-load | expected revision + project + code compilé concordant ; STOP puis restauration |
| append / replace | expected code compilé + partitionId active ; adaptation fragment |
| project-gain | partitionId + gain numérique ou null |
| master-gain | gain numérique 0–1 |
| mix-state / master-state | synchronisation d'affichage |

Les changements de Mother sont rejetés en cas de révision divergente, de cible invalide ou de code hors profil. L'onglet actif ne provoque pas de conflit de révision globale ; append/replace vérifie également la cible active. UNDO PROJET est un historique de transactions, distinct de l'historique CodeMirror. Le transport n'est pas déclenché par la restauration.

## Modules

| Fichier | Responsabilité |
|---|---|
| src/project.js | Schéma, validation, empreinte, compilation, transactions |
| src/project-ui.js | Onglets, racks, BPM, audition, historique |
| src/main.js | REPL, transport, messages, catalogue |
| src/compat.js | Adaptation $:, assemblage, grammaire Mother |
| src/track-editor.js / text-tools.js | Analyse ciblée, widgets et édition |
| src/meter.js / events-view.js | Signal réel, spectre et événements |
| src/library.js | Catalogue embarqué |
| ../obsidian/superia-bridge/main.js | UI hôte, Mother, coffre, import/export |
| scripts/installer-sonic-lab.mjs (racine super-ia) | Installation contrôlée |

## Persistance et identité

Le projet ne contient pas song_id : l'identité est celle de la note Markdown sauvegardée. Chaque sauvegarde crée une nouvelle identité, pas une lignée de versions stable. La note contient le projet canonique et le code compilé ; le moteur vérifie leur concordance au chargement. Les entrées individuelles sont dérivées, avec la même note parent, sans copie physique. Les notes anciennes restent lisibles. Master et audition temporaires sont exclus du format.

## Limites et évolution

Le profil natif n'est pas l'intégralité de Strudel ; pas de JavaScript général. Le contexte Mother est limité à 8000 caractères, exemples compris : un projet valide peut être trop long pour Mother. La grammaire et le ciblage lexical ne prouvent pas la qualité musicale. Aucun audio/stems, MIDI, banque externe ou orchestration multi-moteur dans V1. Pour toute évolution, préserver la compatibilité du format, les contrôles humains, l'absence de réseau du moteur et les tests audio réels.
