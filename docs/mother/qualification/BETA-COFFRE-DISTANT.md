# BETA — Qualification du coffre distant (RemoteDocumentStore) au commit beeda6b

- **SHA testé** : `beeda6b9e6bc23e028f302c228fe565f8613a41a` (branche `mission/beta-cleanup-git-01`)
- **Scope** : coffre distant natif read-write, recette à deux clients (master + client A + client B)
- **Preuve disponible** : suite `components/super-ia/tests/remote-vault.test.mjs` @ beeda6b, test `MCM-RDA-05` (deux tests : read-write 2 clients + montage invalide refusé). Aucun nouveau test exécuté pour ce bilan ; résultats ci-dessous issus des essais/assertions déjà consignés dans la recette à ce SHA.
- Rapport expurgé : aucune clé, aucun jeton, aucune adresse privée, aucun contenu réel de coffre.

## Scénarios

### 1. Propagation d'une modification d'un client à l'autre — TESTÉ ✅
- **Résultat observé** : le client A crée un document (201), les deux clients le relisent avec le même contenu et le même sha256 ; A modifie (PUT avec `baseSha256`, 200), le client B relit et voit la nouvelle version.
- **Preuve** : `MCM-RDA-05` @ beeda6b, bloc « LOT 2 : CRUD complet via le client A » (création, double lecture, modification A, lecture B = v2).

### 2. Écriture simultanée sur deux documents différents — NON TESTÉ ❌
- Aucun scénario de la suite ne lance deux écritures concurrentes sur des documents distincts. Les écritures de la recette sont séquentielles.

### 3. Écriture simultanée sur le même document — TESTÉ ✅ (conflit détecté)
- **Résultat observé** : concurrence optimiste par `baseSha256`. Le client B sauve avec un `baseSha256` périmé → **HTTP 409**, corps `{conflict: true, currentSha256: <sha gagnant>}`. Le contenu gagnant (v2) est **préservé** (relance en lecture côté A = v2). L'historique de versions est conservé (1 version) et la **restauration** fonctionne (restore → v1 relu correctement).
- **Ce qu'il advient des deux versions** : la version gagnante reste en place, la version perdante est refusée avec 409 explicite (pas d'écrasement silencieux) et reste récupérable via l'historique.
- **Preuve** : `MCM-RDA-05` @ beeda6b, bloc « conflit volontaire » + blocs renommage/historique/restauration.

### 4. Déconnexion puis reconnexion d'un client après une modification — PARTIELLEMENT TESTÉ ⚠️
- **Testé** : perte de connexion côté master → le client obtient une erreur explicite **502 « injoignable »** (pas de comportement silencieux). Redémarrage du client (même répertoire de contrôle) → **le montage distant est persisté** (présent dans `/api/vaults`, `remote: true`).
- **Non testé** : modification effectuée pendant la déconnexion puis synchronisée à la reconnexion (aucune file d'attente locale testée) ; relecture de la modification après retour du master non rejouée dans la recette à ce SHA. La modification elle-même (v2) a été faite avant la déconnexion ; sa conservation après reconnexion du **master** n'est pas démontrée à ce SHA.
- **Preuve** : `MCM-RDA-05` @ beeda6b, blocs « LOT 3 : 502 explicite » et « LOT 5 : persistance après redémarrage du client ».

## Verdict

**Le coffre distant ne peut pas encore entrer en recette à deux clients en lecture-écriture.**

- Couverts à `beeda6b` : propagation client→client (scénario 1) et conflit même document avec 409 + préservation + historique (scénario 3), ainsi que 502 explicite et persistance du montage (scénario 4, partie connexion).
- **Restent à valider** : scénario 2 (écritures simultanées multi-documents) — non testé ; scénario 4 complet — re-synchronisation d'une modification faite hors ligne à la reconnexion, et conservation après retour du master — non testé ; enfin exécution formelle de la suite `MCM-RDA-05` avec résultats consignés (la recette était « en cours de qualification » à ce SHA).
