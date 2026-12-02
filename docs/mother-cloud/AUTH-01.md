# AUTH-01 — Simplification des accès Mother (correctif proposé, NON activé, 2026-12-02)

Branche `feat/auth-01-simplification` (base `feat/network-10b-activation` @ 9b1f7be).
**Statut : soumis à validation opérateur — aucune activation effectuée.**

## 1. Constat
Trois couches d'auth se superposent sur l'entrée privée Alpha :
1. Tailscale Serve 443 (tailnet-only) — identité = nœud du tailnet ;
2. Caddy `127.0.0.1:8443` : basicauth bcrypt (redondante avec 1 + 3) ;
3. Passerelle privée 3240 : Bearer interne obligatoire (`private-gateway.ts` 401 sinon), injecté uniquement par Caddy — jamais exposé au client.

La couche 2 est supprimable sans accès non authentifié : la couche 3 reste appliquée par la
passerelle elle-même et la couche 1 est renforcée par une ACL restrictive (préreq. §3).

## 2. Correctif ciblé (patch de cette branche)
- `components/super-ia/install/caddy/Caddyfile.mother-private-gateway` : bloc `basicauth` supprimé ; `header_up Authorization "Bearer …"` conservé (interservices, transparent pour l'utilisateur) ; commentaires AUTH-01.
- `components/super-ia/install/systemd-user/mother-caddy-recette.service` : healthcheck `/healthz` attendu en **200** (au lieu de 401) — `/healthz` est une sonde publique interne de la passerelle.
- Aucune autre modification.

## 3. Prérequis AVANT activation (obligatoire)
- **ACL restrictive appliquée** dans la console Tailscale : `tag:alpha:443` joignable uniquement
  depuis les sources autorisées (ex. `tag:cloud` + nœuds admin désignés), et non depuis tout le tailnet.
  Cela suppose `mother-alpha` tagué `tag:alpha` et `mother-cloud` tagué `tag:cloud`
  (les nœuds sont actuellement non tagués — NETWORK-11). Sans cette ACL, tout membre du tailnet
  atteindrait l'entrée privée sans mot de passe.
- Taguer les nœuds, appliquer l'ACL, vérifier `tailscale status` puis tester depuis un nœud NON autorisé (doit être bloqué).

## 4. Ce qui est explicitement conservé
- **Entrée publique DuckDNS** (`mu-th-ur-6001.duckdns.org` → Traefik/Coolify → gateway cloud 8443) :
  basicauth conservée (protection recette). Session persistante sécurisée = **phase ultérieure**, hors patch.
- **Pont cloud** (`Caddyfile.cloud-bridge`) : basicauth utilisateur cloud conservée.
- Bearer interne Caddy→passerelle (3240) : conservé.
- Protections trading (Quant read-only/dry-run) et administration (routes `/api/console/*` → 404) : inchangées.
- Aucune nouvelle couche d'auth ajoutée.

## 5. Vérifications post-activation (check-list)
- Depuis nœud autorisé (tag:cloud) : `curl https://mother-alpha.tail872a97.ts.net/` → 200 sans mot de passe ; SSE chat OK ; `/api/chat/models` 200 ; `/api/console/x` 404.
- Depuis nœud non autorisé : connexion bloquée (ACL).
- Direct `127.0.0.1:3240` sans Bearer → 401 (inchangé).
- Public DuckDNS sans auth → 401 (inchangé).
- `curl http://127.0.0.1:8443/healthz` → 200 (sonde).

## 6. Rollback
- `git revert` du commit AUTH-01 (basicauth restaurée) + redémarrage `mother-caddy-recette` ;
- ou restauration du Caddyfile déployé sur Alpha depuis la sauvegarde recette ;
- retrait de l'ACL/tag si posés. Aucun impact services Beta/Cloud/DuckDNS.

## 7. Suivi pour ChatGPT (code Cloud, non modifié ici)
- `Caddyfile.cloud-bridge` : l'injection `Authorization: Basic {$MOTHER_ALPHA_BASIC}` vers Alpha devient
  inutile après AUTH-01 (Caddy Alpha remplacera toute Authorization par son Bearer interne) — à nettoyer côté Cloud.
