# SONIC LAB — Feuille de route de référence

Référence fonctionnelle installée rapportée 3ea4b79 ; corpus Native V3 qualifié, voir [gel](SONIC_LAB_GEL_NATIVE_V3.md), 27 novembre 2026. L'ordre est proposé selon dépendances, pas un engagement de dates. Les éléments historiques restent dans SONIC_LAB_ROADMAP.md.

| Lot | Priorité | Travail | Critère de sortie |
|---|---|---|---|
| R0 stabilisation | P0 | SL-A01 barrière faders/snapshot, tests de courses, revue PR #4, recette physique | aucune perte d'édition, 3 partitions restaurées, silence après STOP, CI verte |
| R1 coffre | P0 | SL-A02 inventaire, sauvegarde, doublons, Docs→Markdown en staging | manifest IDs/hashes, aucun écrasement, réouverture vérifiée |
| R2 contrats | P1 | SL-A03/04/08 schéma unique, stack sûr, export/import, récupération | tests aller-retour, CRLF, conflits, limites et erreurs |
| R3 bibliothèque | P1 | SL-A12 qualification corpus 500 annoncé, tags BPM/key/style, provenance, profils | compte réel, statut par fragment, tests signal + écoute |
| R4 audio | P1 | SL-A06/07/09 bus par partition, vrai gain post-FX, isolation des queues, LRU samples, portabilité | mesure gain/pan/filtres/room/delay, aucune relance après STOP, benchmark |
| R5 Mother | P1 | SL-A05 références ciblées, budget par partition, propositions/diff, grammaire versionnée | tests conflits et interdiction commandes, qualité évaluée |
| R6 architecture | P2 | SL-A10/11 scinder bridge/transport, schéma messages, observabilité, licences | tests contrats, audit dépendances, documentation à jour |
| R7 performance | P2 | bench 1k/10k/100k, index FTS5 si nécessaire, cache borné | latence p50/p95, heap, CPU, underruns, aucune régression audio |
| R8 instrument | P2 | MIDI CC, clock, mapping, automation, modulation native, panic | test périphérique autorisé, déconnexion sûre, continuité |
| R9 production | P3 | export WAV/stems, sampler/enregistrement, scènes/arrangement, partage portable | rendu reproductible, métadonnées/licences, export réimportable |

## Objectifs à mesurer (propositions)
Fader master réponse directe ; faders de voix p95 inférieur à 150 ms sur machine de référence si compatible avec scheduling, aucun geste final perdu ; STOP coupe master immédiatement et empêche relance ; session 30 min sans hausse mémoire non bornée ; recherche et rendu paginé sous 100 ms p95 à 10k entrées (hors délai de debounce). Mesurer avant de promettre. Tester 3 partitions denses et effets ; rapporter matériel/OS, version, buffer et méthode. Ne pas utiliser les chiffres de CI comme preuve de latence physique.

## Gouvernance
Un lot par PR, code source Git, tests et docs liés au SHA, recettes de migration non destructrices, notes du coffre privées, aucune installation Windows ni fusion main automatique. Réviser cette roadmap après chaque qualification. 


## Gel du 27 novembre
La couverture audio positive des 500 recettes est acquise. R3 reste ouvert pour qualification logique, écoute, licences et activation. Ne pas démarrer un nouveau lot avant revue du [gel](SONIC_LAB_GEL_NATIVE_V3.md).

## Point de livraison — Native V4, 27 novembre 20 h 30

247484b installé sous Pop!_OS selon opérateur. 500 recettes, 98 tests réussis et CI verte rapportés ; 500 pattern-pass dans consolidation antérieure. R0/R3/R5 restent ouverts pour recette physique, écoute et vérification Mother/Engineer ; R4 pour samples réels et restauration. Gel fonctionnel : aucun nouveau lot avant qualification Linux, Windows ensuite. Voir [journal](SONIC_LAB_JOURNAL_2026-11-27.md) et [gel V4](SONIC_LAB_GEL_NATIVE_V4.md).

## Audit Native V4 et passage à Mother
Voir [audit ciblé](SONIC_LAB_ETUDE_PROFONDE_NATIVE_V4_2026-11-27.md) : AUD-01/AUD-02/TEST-01 en tête des correctifs proposés, SAVE-01 recette physique, SAVE-02 restauration manuelle ; licences LIB-01 avant publication. 500 pattern-pass rapportés dans consolidation V4 ; qualification logique consolidée mais parité transpileur et écoute restent ouvertes. Aucun correctif exécuté. Sonic Lab reste gelé, qualification physique 0/10 confirmée ; priorité de développement transversale désormais [Mother distribuée](../../../docs/mother/ROADMAP-DISTRIBUEE.md), sans clôture fictive du module.
