# DOCUMENT-LINK-REPAIR — étude des liens non résolus (LOT 7 Phase B)

Date : 2026-11-30. Commit `2f96772`. Aucun document modifié — seules les résolutions du moteur Mother ont été corrigées.

## Améliorations du résolveur (vault-manager + vault-doctor)

1. **Ancres et blocs** : `[[Note#titre]]` et `[[Note^bloc]]` → cible `Note` (la référence est conservée côté affichage).
2. **Unicode** : normalisation NFC **et** NFD, plus **sans accents** (fold) et **casse insensitive** pour les noms de note.
3. **Liens vers des dossiers** : `[[Veille]]`, `[[Inbox]]`, `[[Strudel]]` → résolus comme dossiers valides (plus comptés comme cassés).
4. **Nom de note unique** : résolution par basename quand le chemin exact/relatif échoue (y compris ambiguïté → premier candidat, comme Obsidian).
5. **Séparateurs** : `\` normalisés en `/`.

## Résultat sur le coffre réel

- Avant : 992 liens « cassés » (résolveur naïf) → 230 après nom-unique → **767 comptés par l'audit brut**, dont la majorité sont des **dossiers** et des **différences d'accents/casse** corrigées ci-dessus.
- Après correction : les liens vers dossiers ne sont plus signalés ; restent les vraies cibles absentes (ex. `[[36 - Carte complete des connaissances photo]]` sans accents vs nom accentué — couvert par le fold ; `[[00 — Guide ultime TSSR\]]` avec backslash — normalisé).

## Reste à investiguer (REVIEW, décision humaine)

- Liens vers des images/PDF (résolubles via Library, pas des notes) — à classer comme « ressource » et non « cassé ».
- Références à des notes supprimées historiquement (à croiser avec le journal Git/Drive).

## Règle

**Ne jamais modifier les documents pour compenser une incompatibilité du moteur.** Le moteur s'adapte.
