# FIX-04 — Sécurité réseau (frontières HTTP, web, flux)

Date : 2026-11-30. Branche `fix/v2-network-security` (depuis `3665f8f`). Mode BUILD contrôlé. Tests en répertoires temporaires et transports simulés uniquement — **jamais de ~/.superia réel, aucune infrastructure privée contactée**. Aucun déploiement, port, pare-feu, fusion. `b008a0e` étudié sans réintégration intégrale.

## Phase 1 — Vérification FIX-03 (correctifs appliqués)

| Vérification | Résultat | Correction |
|---|---|---|
| Révocation des SSE ouvertes | Anomalie confirmée : un flux SSE restait ouvert après révocation | `obsidian-entry.ts` : re-vérification du jeton toutes les 5 s sur les flux `POST /api/chat` streamés, fermeture du flux en cas de révocation (test : flux coupé < 9 s) |
| Permissions du fichier de jeton | 0600 à la création, mais pas resserré si le fichier existait avec un mode ouvert | `lan-auth.ts` : `loadOrCreateLanToken` fait `chmod 0600` sur un fichier existant (test : 0644 → 0600) |
| Route `/api/obsidian/token` | Loopback uniquement côté serveur privé ; **injoignable depuis le LAN 8765** (ni `/ia/api/obsidian/token` ni `/api/obsidian/token` → 404) | test ajouté |
| Bearer du client Obsidian | Pouvait partir vers n'importe quelle adresse configurée comme endpoint | `superia-bridge/main.js` : en-tête `Authorization` joint **uniquement** si l'hôte est loopback, `.local/.lan/.internal` ou une IP privée LAN (test statique de garde) |
| Répertoires de test | Tous les tests FIX-03/FIX-04 utilisent `mkdtemp` | conforme |

## Phase 2 — Durcissements (depuis `b008a0e`, adaptés)

| Protection | Implémentation | Test |
|---|---|---|
| SSRF + redirections | `webFetch` : `redirect:"manual"`, chaque saut re-validé par `assertPublicHttpUrl` (protocole, identifiants, ports 80/443, hôte interne, IP privée, résolution DNS), max 5 sauts | 302 vers `127.0.0.1`/`192.168.1.10` → refus **avant tout appel** ; chaîne infinie → « Trop de redirections » |
| DNS TOCTOU | Validation par `lookup` à chaque saut ; la connexion intervient juste après. **Risque résiduel** documenté (pas de pinning d'IP sans dispatcher undici dédié — recommandation V12) | — |
| Host / Origin | Allowlist Host (loopback, `.local`, IP locales de la machine) → 421 sinon ; Origin vérifié sur **toute méthode à effet** (POST/PUT/DELETE/PATCH), pas seulement POST | `evil.example:3210` → 421 ; DELETE/PUT cross-origin → 403 |
| Limites | BODY_LIMIT 128 Ko, timeouts web 15 s, fetch ≤ 2 Mo, redirects ≤ 5 (préexistants, conservés) | — |
| Consoles admin | `/api/console/*` : garde explicite `isLoopbackHost(host)` (défense en profondeur, le serveur est déjà loopback-only depuis FIX-02) | scan + test |
| Journaux | Aucun jeton journalisé (scan `console.log` de `lan-auth`/`obsidian-entry`) ; `web_fetch` ne logue que des URL déjà validées sans identifiants | test statique |
| CSP | `default-src 'self' data:` (wildcard `https:` retiré), `script-src 'self' 'unsafe-inline'` (**`unsafe-eval` retiré** — Sonic Lab reste dans son iframe `sandbox="allow-scripts"` avec sa propre CSP), `object-src 'none'`, `base-uri 'none'`, `form-action 'none'`, `frame-ancestors 'self'`, CORP `same-origin` | en-têtes servis vérifiés |

**Préservé** : recherche web légitime (`web_fetch`/`web_search` fonctionnels sur URL publiques), Mother Link mTLS, protections Quant read-only/dry-run, inférence exclusivement locale, contrats HTTP/SSE, ports 3210/8765.

## Phase 3 — Qualification

| Commande | Résultat |
|---|---|
| `node --test tests/network-security.test.mjs` | **10/10 OK** |
| `node --test tests/*.test.mjs` (suite complète) | **286/286 OK** |
| `python3 -m unittest tests.test_obsidian_migration` | 2/2 OK |
| `go test ./...` (mother-link) | OK |
| `npm run build`, `node --check` plugin | OK |
| `git diff --check` | OK |

## Conséquences pour la future gateway HTTPS (V12)

- Le Bearer en HTTP clair reste **LAN de confiance uniquement** ; la gateway devra terminer TLS (ou túnel WireGuard) avant toute exposition Internet.
- L'allowlist Host devra être étendue au nom de domaine public + au port 443 ; Origin/CSRF déjà en place.
- Le pinning DNS (dispatcher undici) lèvera le TOCTOU résiduel côté SSRF.
- La CSP durcie est compatible avec le futur cockpit autonome (le module `lan-auth.ts` est réutilisable tel quel).

## Risques résiduels

- TOCTOU DNS entre validation et connexion (mitigé par re-validation par saut, non éliminé).
- Racine `/healthz` publique sur 8765 (sonde sans données).
- SSE : fenêtre de re-vérification de 5 s avant coupure du flux.

## Critères de fermeture

- [x] Phase 1 vérifiée et corrigée (SSE, permissions, appairage, Bearer du client).
- [x] Phase 2 implémentée et testée positif/négatif ; suite 286/286 ; migration 2/2 ; `diff --check` OK.
- [x] Commits distincts code/doc sur `fix/v2-network-security` ; aucun push (réservé opérateur).
