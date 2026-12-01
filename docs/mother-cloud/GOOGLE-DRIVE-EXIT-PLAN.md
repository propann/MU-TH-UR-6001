# GOOGLE DRIVE — plan de sortie (sans perte ni interruption)

Date : 2026-12-01. Branche `integration/mother-cloud-rc2` (convergence session 6). **Aucune donnée déplacée à ce jour.** Le coffre reste monté read-only ; les originaux Drive ne sont jamais modifiés.

## Principes

1. Drive reste **autorité en lecture seule** jusqu'à la bascule validée (jamais de double écriture).
2. Aucune suppression de quoi que ce soit côté Drive avant la fin du plan.
3. Vérification d'intégrité par hash à chaque étape.

## Étapes

| # | Étape | Critère de sortie |
|---|---|---|
| 1 | Inventaire de référence figé : 843 objets Drive, 428 notes md, ~33,9 Mio, manifest sha256+mtime (déjà fait côté ThinkPad : index 706 fichiers après rescan) | manifest signé |
| 2 | Copie complète vers la cible (VPS volume ou machine domestique) en **lecture seule depuis Drive** | hash identiques 100% |
| 3 | Mise en service de la cible en lecture seule (Mother Memory pointe dessus) | affichage complet OK (notes, images, PDF, wikilinks, backlinks, tags, frontmatter) |
| 4 | Période de double lecture (Drive + cible) : comparaison quotidienne des manifests | 0 divergence sur 7 jours |
| 5 | Bascule d'écriture : Obsidian écrit sur la cible ; Drive passe en miroir read-only | 7 jours sans incident |
| 6 | Retrait de Drive : désactivation de la synchro, conservation du montage local en archive | décision opérateur explicite |
| 7 | Copies locales hors ligne vérifiées sur chaque poste (ThinkPad : OK) | chaque poste autonome |

## Rollback

À tout moment avant l'étape 6 : repointer Obsidian/Mother sur le montage Drive (toujours intact), aucune donnée perdue car Drive n'a jamais été modifié en écriture.

## Complément session 6 (2026-12-01)

- Nouvelle autorité d'écriture cible : **Mother Storage sur IONOS** (voir STORAGE-SYNC.md) —
  le coffre documentaire (md/dessins/petits documents) doit rester accessible machines
  domestiques éteintes ; RAW/gros médias restent en domestique.
- L'étape 2 « copie vers la cible » désigne désormais le volume `mother-vault` (VPS),
  avec écriture versionnée + verrouillage optimiste côté API (Phase 2).
- Aucune migration réelle effectuée : tests synthétiques uniquement.
