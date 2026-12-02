# AUTH-01 — Accès transparent Mother depuis le tailnet (2026-12-02, feat/auth-01-simplification)

**Statut : PROPOSITION soumise à validation. Aucune ACL modifiée, aucun déploiement, aucun code Cloud (ChatGPT) touché.**
Base : `feat/network-10b-activation` @ 9b1f7be. NETWORK-11 terminé @ e232396 (`mother-cloud` 100.95.193.27 Running).

## 1. Examen des règles ACL/grants existants
- Aucun token API Tailscale disponible côté agent → **inspection opérateur** requise :
  console admin (login.tailscale.com/admin) → *Access controls* (et *Grants* si disponibles),
  ou API `GET https://api.tailscale.com/api/v2/tailnet/-/acl` avec un token.
- Constats effectifs mesurés (NETWORK-11, depuis `mother-cloud` vers Alpha 100.67.97.17) :
  **443 ouvert**, **22 ouvert**, 3220/3230/3240/8443/11434/8000 **bloqués** → les règles actuelles
  laissent déjà passer 443 et 22 à tout membre ; la restriction viendra de la politique §2.

## 2. Politique restrictive proposée (préservant le SSH nécessaire)
`docs/mother-cloud/rapports/tailscale-acl-auth01.proposal.json` (HuJSON) :
- `tag:cloud` + `mother-beta` → `tag:alpha:443` (entrée HTTPS privée Mother) ;
- `mother-beta` → `tag:alpha:22` et `mother-cloud:22` (SSH admin nécessaire, préservé) ;
- tout le reste refusé (défaut deny). Aucun Funnel. Aucun accès Ollama/Quant/console.
- Prérequis de taguage : `mother-alpha` → `tag:alpha`, `mother-cloud` → `tag:cloud`.

## 3. Entrée HTTPS privée sur identité Tailscale vérifiée
Tailscale Serve 443 (tailnet-only) → Caddy `127.0.0.1:8443` Alpha → passerelle 3240 (Bearer interne).
L'identité du demandeur = nœud Tailscale authentifié ; l'autorisation = ACL §2.

## 4. Suppression de la Basic Auth — UNIQUEMENT sur cette entrée, APRÈS qualification
Patch déjà sur cette branche : `Caddyfile.mother-private-gateway` (bloc `basicauth` supprimé,
`header_up Authorization "Bearer …"` conservé) + healthcheck unité `mother-caddy-recette.service` 401→200.
**Ordre impératif** : (a) taguer, (b) appliquer ACL §2, (c) qualifier l'isolation par le test de refus §6,
(d) seulement alors déployer le Caddyfile modifié. La passerelle 3240 garde son Bearer (401 sans jeton, inchangé).

## 5. Authentification publique DuckDNS — CONSERVÉE
`mu-th-ur-6001.duckdns.org` → Traefik/Coolify → gateway cloud 8443 : basicauth **inchangée**
(session persistante sécurisée = phase ultérieure, hors périmètre). Pont cloud `Caddyfile.cloud-bridge`
inchangé (code Cloud = ChatGPT).

## 6. Test de refus depuis une machine non autorisée (à exécuter après ACL, avant déploiement)
Depuis un nœud du tailnet NON listé dans §2 (ex. `omarchy` 100.87.191.72, ou tout nœud de test) :
- `tailscale ping mother-alpha` → doit échouer ;
- `curl -k https://mother-alpha.tail872a97.ts.net/` → doit échouer (timeout/refus, PAS de 401/200) ;
- `nc 100.67.97.17 443` → refusé ; `ssh root@100.67.97.17` → refusé.
Depuis `mother-cloud` (autorisé) : 443 → 401/200 attendu (auth retirée = 200), 22 selon §2.
**Critère de qualification de l'isolation : 100 % des tentatives non autorisées bloquées.**

## 7. Protections conservées
Quant/trading (read-only, dry-run), routes admin `/api/console/*` → 404, Bearer interne 3240,
auth publique DuckDNS, aucun port interne exposé. Aucune nouvelle couche d'auth ajoutée.

## 8. Rollback
1. `git revert` du commit AUTH-01 (basicauth restaurée sur l'entrée privée) + restart `mother-caddy-recette` ;
2. console admin : retirer l'ACL §2 et les tags (ou restaurer l'ACL précédente) ;
3. vérifier : entrée privée → 401 sans mot de passe ; nœuds non autorisés → à nouveau bloqués/non selon ancienne politique.
Aucun impact Beta/Cloud/DuckDNS/services existants.
