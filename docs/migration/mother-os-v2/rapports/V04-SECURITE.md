# V04 — Audit de sécurité approfondi (statique, lecture seule)

Date : 2026-11-30. Base RC5 `6cda37e…`. Aucun secret lu, aucun test réseau.

## Findings

| Gravité | Finding | Preuve | Correction proposée | Test de validation |
|---|---|---|---|---|
| P0 | Entrée racine exposée `0.0.0.0:3000`, `noAuth:true` | `components/super-ia/server.ts:4-18` ; autorisé par `src/web/server.ts:565-567` | Supprimer cette entrée, n'écouter que `127.0.0.1:3210` | `ss -ltn` ; `tests/web.test.mjs` |
| P0 | Entrée LAN Obsidian 8765 sans authentification (19 routes dont chat, vault/draft, conversations/delete) | `src/web/server.ts:1371`, `obsidian-entry.ts:4-23`, `config/services.yaml` (`entry_authentication: none`) | Auth gateway (Bearer/session), autorisation route par route, rate-limit (cf. commit `3337e9c` de feat/obsidian-mcp, non intégré) | requêtes anonymes → 401/403 ; `obsidian-entry.test.mjs` |
| P1 | CSRF partiel (POST+Origin seulement), pas de validation Host | `src/web/server.ts:595-600` ; SSE GET non couvert | Validation Host+Origin systématique, cookies SameSite | requête cross-origin/Host forgé → 403 |
| P1 | SSRF : redirects non revalidés + TOCTOU DNS | `server.ts:130-175` (validation initiale) puis `:197-199` `redirect:"follow"` | `redirect:"manual"` + revalidation de chaque saut | fixture 302 vers 127.0.0.1 → refus (bac à sable) |
| P1 | Consoles shell distantes sur HTTP (`/api/console/:id/open|input|stream|close`) | `server.ts:1213-1239` | Restreindre à loopback + auth + journal | appel anonyme → 401 |
| P1 | CSP cockpit permissif (`unsafe-inline`/`unsafe-eval`) | `server.ts:84` | CSP avec nonces | en-têtes servis ; injection inline bloquée |
| P2 | Sonic : évaluation JS volontaire mais isolée (iframe `sandbox="allow-scripts"`, CSP `connect-src 'none'`, origine `null` vérifiée) | `sonic-repl/index.html:1`, `main.js:183-194`, `superia-bridge/main.js:1140,1199,1333` | Conserver l'isolation | test origine non `null` rejetée |
| P2 | Injection de prompt : défenses présentes (prompt système anti-injection, `sourcePaths` exclut credentials/secrets), risque résiduel sur contenus web/notes | `server.ts:888`, `knowledge-store.ts:23-26` | Séparation explicite des sources non fiables | fixture page web piégée → refus |

## Protections solides vérifiées (à conserver)
Quant read-only (`quant-tools.ts` gate `MOTHER_QUANT_ENABLED`, GET 127.0.0.1:8787, enums/patterns, plafonds ; `trading.ts` impose boucle locale + contrat `readOnly && dryRun` ; `main.go:99` refuse `/v1/quant/` sans identité dédiée) ; Mother Link mTLS TLS1.3 + digest épinglé (`mother-link.ts:7-53`) ; limites de corps 128 Ko, `no-store`, `nosniff`.

## Risque Internet (V12)
P0/P1 directement exploitables depuis Internet : blocage avant toute ouverture.
