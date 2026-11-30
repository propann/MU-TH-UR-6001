# FIX-03 — Authentification de l'entrée LAN (port 8765)

Date : 2026-11-30. Branche `fix/v2-authentication` (depuis `4059e63`). Mode BUILD contrôlé. Jetons fictifs/tests isolés uniquement ; aucun secret réel ; aucun déploiement ; aucun service actif modifié. La branche `fix/v2-foundation-ci` a été publiée sur origin (4 commits) avant cette mission, à la demande de l'opérateur.

## Phase 1 — Récupération depuis `3337e9c` (feat/obsidian-mcp, non cherry-pické)

Protections identifiées et **réutilisées/adaptées** (le commit touche aussi les anciens agents : non repris) :
- Bearer exigé sur toutes les routes `/ia/api/*` de l'entrée LAN → repris, renforcé (refus par défaut même sans jeton configuré).
- Jeton persisté en `0600` dans le control home, créé au premier démarrage → repris, fichier renommé `lan-token`, écriture atomique (tmp + rename).
- Route d'appairage `GET /api/obsidian/token` en loopback uniquement → reprise.
- Client Obsidian : champ « Token d'accès » + en-tête `Authorization` → repris, rétrocompatible (données historiques `loadData` préservées, `token` optionnel, défaut `''`).
- Comparaison de jeton : **ajoutée** (`timingSafeEqual`, longueurs contrôlées) — absente du commit historique qui utilisait `===`.
- Gestion du cycle de vie : **ajoutée** — génération/rotation/révocation (`superia web token show|rotate|revoke`), révocation effective à la prochaine requête (jeton relu à chaque appel).

## Phase 2 — Développement

| Fichier | Modification |
|---|---|
| `src/web/lan-auth.ts` (nouveau) | Module d'auth indépendant d'Obsidian, réutilisable par le futur cockpit : `generateLanToken`, `load/save/loadOrCreate/rotate/revokeLanToken`, `tokenEquals` (timingSafeEqual), `extractBearerToken` (format strict `Bearer` + 64 hex), `isLanRequestAuthorized` (relit le jeton à chaque requête). Aucun jeton journalisé. |
| `src/web/obsidian-entry.ts` | `createObsidianEntry(handler, controlHome?)` ; racines publiques (`/healthz`, `/`, `/ia`, `/ia/`) inchangées ; **toute route `/ia/*` exige un Bearer valide sinon 401** (`WWW-Authenticate: Bearer`) ; liste blanche des 19 routes conservée (404 après auth) ; SSE protégées pareil. |
| `src/web/server.ts` | Création du jeton au démarrage si port Obsidian ouvert ; entrée LAN câblée avec `controlHome` ; route d'appairage `GET /api/obsidian/token` **loopback uniquement**. |
| `src/web/cli.ts` | `superia web token show\|rotate\|revoke`. |
| `integrations/obsidian/superia-bridge/main.js` | Réglage « Token d'accès (port LAN 8765) », en-tête `Authorization: Bearer` ajouté à toutes les requêtes quand le jeton est renseigné ; `loadData` rétrocompatible. |
| `tests/obsidian-entry.test.mjs` | Adapté : Bearer requis (401 sans/mauvais jeton), 404 admin même avec jeton, appairage loopback, contournements. |
| `tests/lan-auth.test.mjs` (nouveau) | Voir Phase 3. |

Non modifiés : ports 3210/8765, contrats HTTP/SSE, protections Quant (read-only/dry-run) et local-only, bridge hors auth.

## Phase 3 — Tests (jetons fictifs, serveurs isolés, `memoryHttp`)

`tests/lan-auth.test.mjs` (3 tests) + `obsidian-entry.test.mjs` (4 tests) couvrent : absence de jeton → 401 ; jeton invalide → 401 ; jeton valide → 200 sur routes autorisées ; routes administratives (`/ia/api/console/*`, `/ia/api/credentials/set`) → 404 même avec jeton valide ; révocation effective puis rotation (ancien jeton 401, nouveau 200) ; compatibilité SSE (`POST /ia/api/chat?stream=1` non 401) ; contournements (`/ia//…`, `/ia/./…`, `%2f`, `..%2f`, `//ia/…`) → 400/401/404 ; persistance 0600 du jeton ; aucun `console.log` de jeton dans les sources ; protections Quant/local-only intactes (scan). Le jeton de test créé dans `~/.superia` a été révoqué/supprimé après vérification CLI.

| Commande | Résultat |
|---|---|
| `npm run build` | OK |
| `node --test tests/lan-auth.test.mjs tests/obsidian-entry.test.mjs` | 8/8 OK |
| `node --test tests/*.test.mjs` (suite complète) | **276/276 OK** |
| `python3 -m unittest tests.test_obsidian_migration` | 2/2 OK |
| `node dist/index.js web token show` / `revoke` | OK (jeton 64 hex, fichier 0600) |
| `node --check` plugin superia-bridge | OK |
| `git diff --check` | OK |

## Décisions et exigences

- **Bearer en HTTP clair = LAN de confiance uniquement** : insuffisant pour Internet. Toute exposition externe exigera TLS (ou réseau privé/WireGuard) + ce module — documenté pour V12.
- Refus par défaut : sans jeton configuré, l'entrée LAN répond 401 partout (sauf racines de santé).
- Le futur cockpit web réutilisera `lan-auth.ts` tel quel, sans dépendance à Obsidian.

## Procédure de migration et retour arrière

1. Déploiement : au premier démarrage avec port 8765, le jeton est créé (`~/.superia/lan-token`, 0600, hors Git).
2. Appairage : sur le poste serveur, `superia web token show` (ou `GET http://127.0.0.1:3210/api/obsidian/token`) → saisir dans Obsidian (réglages « Token d'accès »). Usage 100 % local sur 127.0.0.1:3210 inchangé.
3. Rotation : `superia web token rotate` → reconfigurer le client. Révocation : `superia web token revoke` → 401 immédiat.
4. **Retour arrière** : supprimer le passage de `controlHome` à `createObsidianEntry` (ou `git revert` du commit code) → comportement FIX-02 (liste blanche sans auth). Aucun secret n'est nécessaire pour revenir en arrière.

## Risques résiduels

- 8765 reste en HTTP clair sur le LAN : acceptable en réseau de confiance, **pas pour Internet** (TLS requis, V12).
- Le jeton transite dans les en-têtes : visible sur le LAN sans TLS ; rotation recommandée après toute suspicion.
- Racine `/healthz` publique sur 8765 (sonde de santé uniquement, aucune donnée).

## Critères de fermeture

- [x] Module auth indépendant, entrée 8765 protégée, refus par défaut, liste blanche conservée.
- [x] Rotation/révocation CLI, comparaison temps constant, aucun jeton en dépôt/journal.
- [x] Client Obsidian adapté rétrocompatiblement ; tests Phase 3 verts ; suite 276/276 ; migration 2/2 ; `diff --check` OK.
- [x] Commits distincts code/doc sur `fix/v2-authentication` ; **aucun push** (réservé à l'opérateur).
