# FOUNDATION-BASELINE — Mother OS V2 (2026-11-30)

Branche d'intégration : `integration/mother-v2-foundation` (`f9afaf4`). Base RC5 `6cda37e…` + commits documentaires `0fdfffc`.

## Chaîne de missions fondatrices (toutes qualifiées, rapports dans `rapports/`)

| Mission | Branche | Contenu | Qualification |
|---|---|---|---|
| FIX-01/01B | `fix/v2-foundation-ci` (publiée) | CI, portabilité, labels RC5, régression Quant | 267/267 |
| FIX-02 | idem | entrée racine loopback-only, options allowRemote/noAuth supprimées | 272/272 |
| FIX-03 | `fix/v2-authentication` | Bearer LAN 8765 (`lan-auth.ts`), rotation/révocation, appairage loopback | 276/276 |
| FIX-04 | `fix/v2-network-security` | SSRF redirects, Host/Origin, CSP durcie, consoles loopback, SSE révocation | 286/286 |
| FIX-05 | `fix/v2-security-consolidation` | TOCTOU DNS (lookup épinglé), jetons anti-symlink, sandbox isolé, config fail-loud | 294/294 |
| FIX-06 | `fix/v2-tool-guard` | sélection d'outils par intention + refus serveur effectif | 300/300 |
| FIX-07 | `fix/v2-sonic-convergence` | Sonic Native V4 complet, bridge V4 + protections conservées | 310/310, Sonic 66/66, audio navigateur 22 PASS |
| FIX-08 | `integration/mother-v2-foundation` | cause racine Chromium prouvée (file:// sous $HOME non caché), qualification globale | tous PASS sauf trivy (Docker absent) |

## Contrats actifs à préserver

- HTTP/SSE : 3210 loopback (privé), 8765 LAN préfixe `/ia/` + Bearer ; liste blanche 19 routes Obsidian.
- Sécurité : SSRF (redirects re-validés, DNS épinglé), Host allowlist, Origin sur méthodes à effet, CSP durcie, CORP same-origin, jetons 0600 anti-symlink, SSE révoquées en ≤5 s.
- Tool Guard : sélection par intention + refus serveur (`availableTools`) ; `write_file` jamais exposé au chat.
- Quant : read-only, dry-run, `MOTHER_QUANT_ENABLED`, boucle locale uniquement.
- Mother Link : mTLS TLS1.3, identités/digest épinglés. Inférence 100 % locale, aucun fournisseur distant.
- Sonic : iframe `sandbox="allow-scripts"`, CSP `connect-src 'none'`, origine `null` vérifiée.

## État global

Suite Super IA : **310/310**. Sonic : 66/66 + 22 PASS navigateur. Quant : 120 Python + 31 console. Migration : 2/2. Go : race/vet/cross OK. `git diff --check` OK. CI rouge historique (runs 46300345542/…) toujours inexpliquée (logs 404).
