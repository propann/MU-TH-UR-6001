# Qualification du corpus Drive

État actuel : Native V3, 500/500 résultats audio positifs (480 rapides, 20 profonds), 56/56 tests locaux. Voir [gel](../../../../docs/SONIC_LAB_GEL_NATIVE_V3.md). Les mesures ci-dessous sont historiques, non représentatives de l'état actuel.


Depuis sonic-repl : `node scripts/qualify-drive.mjs > /tmp/sonic-drive-qualification.json`. Analyse statique uniquement : grammaire du moteur, empreinte lexicale, doublons internes et catalogue, noms de sons non qualifiés. Les quatre oscillateurs de base sont la seule liste de sons considérés connus par ce filtre conservateur. Un statut audio-review n'est pas une validation sonore. Aucun code importé n'est évalué, aucun fichier du coffre modifié. Les licences restent à confirmer avant intégration.

Inventaire : 500 lignes, 468 codes textuels distincts ; 32 répétitions exactes conservées. La déduplication lexicale peut produire davantage de rapprochements.

## Résultat initial — b841154
500 recettes ; 290 audio-review, 116 sound-review, 94 syntax-review. 115 utilisent shape. Calcul effectué avec le validateur syntaxique du SHA indiqué et inspection lexicale des instruments ; aucune exécution des recettes. Rapport initial joint, à régénérer après modification du profil. CI 46008889914 : lpq seul produit un signal, shape seul sur sawtooth/gain .15 donne un signal presque nul. Ne pas promouvoir les recettes shape avant diagnostic ; ni supprimer l'effet ni réduire le seuil pour masquer le défaut. Les tests navigateur ne sont pas globalement verts.
