# Sonic Lab — contrat de composition V1

Un morceau est l'unité de sauvegarde et de composition. Une partition est l'unité d'édition et correspond à une voix, un orbit et un rack FX, sans rôle imposé. Trois emplacements permanents, une à trois partitions non vides, un BPM commun. Une partition vide ne compte pas.

## Bibliothèque
Une note canonique dans Strudel/morceaux contient le code compilé et le bloc sonic-project-v1 complet. Chaque sauvegarde crée une identité song_id distincte (version indépendante), et partition_count dérivé des codes non vides. Les notes anciennes restent lisibles. Le sélecteur indique le nombre de partitions et BPM et propose aussi les partitions individuelles sous le titre du morceau, sans fichiers dupliqués. Ces entrées virtuelles pointent vers la note mère. Charger le morceau restaure codes, noms, BPM et racks ; insérer une partition individuelle copie son code uniquement dans la partition active. Master et audition temporaire ne sont pas persistés.

## Mother
Mother voit le projet entier, rédige uniquement les codes des partitions explicitement ciblées, discute en français, et ne pilote jamais le studio. Les créations multi-partitions demandées ensemble forment un seul lot atomique changes, avec motifs complémentaires, cohérence rythmique et harmonique au BPM commun. Aucun rôle obligatoire. Pas de modification des autres partitions, tempo, noms, gains de canal, racks, routage, transport ou sauvegarde. Les effets musicaux autorisés dans le code restent permis. Format JSON strict message et changes (partitionId/code). Discussion : changes vide. Pas de duplication du code dans le chat. Expressions natives note/n/s/sound/stack/chord, synthés et alias locaux configurés, pas de setcps/orbit, labels historiques, JavaScript général ou réseau. En cas d'ambiguïté demander confirmation. L'humain valide la lecture et la sauvegarde.

## Qualification
Vérifier projets à 1, 2 et 3 partitions, réouverture complète, récupération individuelle et retour au morceau parent via le titre commun. Tester export/import, Reset, refus de conflits et lots Mother. Ne pas fusionner main avant CI et recette Obsidian. Samples distants interdits ; alias locaux qualifiés sur le poste de référence. Corpus 500 en staging privé.


Profil actif et limites : [gel Native V4](../components/super-ia/docs/SONIC_LAB_GEL_NATIVE_V4.md). Le mode historique compose retourne du code brut à relire ; music-chat historique retourne message/code, code null pour discussion. Le projet retourne message/changes.
