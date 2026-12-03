# NETWORK-11 — Exécution réelle (2026-12-02, feat/network-11-ionos, Vibe Cloud)

Rapport d'exécution depuis IONOS `web-01` (87.106.53.52) après enrôlement Tailscale.
Aucun secret versionné. Aucun mot de passe logué.

## 1. Accès et enrôlement (rappel exécuté)
- SSH non interactif `root@87.106.53.52` (clé `id_ionos_mother`, BatchMode) : **OK** (`web-01`, Debian 12, root).
- Tailscale 1.104.7 déjà présent, `tailscaled` actif — aucune réinstallation.
- Enrôlement par AuthURL approuvée par l'opérateur : état **Running**, nœud **`mother-cloud`**, IP **100.95.193.27**, DNS `mother-cloud.tail872a97.ts.net`. **Tags : aucun** (enrôlement interactif, compte 000.enzo.000@).
- `tailscale set --accept-dns=true` appliqué : MagicDNS résout `mother-alpha.tail872a97.ts.net` → 100.67.97.17.

## 2. Liaison HTTPS IONOS → Alpha (qualifiée)
Depuis `web-01` :
- `tailscale ping -c 5 mother-alpha` : 5/5, ~42 ms via DERP (150.228.15.86:18980).
- `GET https://mother-alpha.tail872a97.ts.net/` → **401** en 0,21 s (TLS OK, auth requise, Caddy).
- `GET /healthz` → **401** (basicauth Caddy sur toutes les routes côté Serve).
Depuis conteneur isolé (`docker run --rm --network bridge curlimages/curl:8.10.1`, nom temporaire `net11-probe`, supprimé) :
- `GET /` avec `--resolve …:443:100.67.97.17` → **401** en 0,16 s. Le DNS MagicDNS n'est pas résolu dans le conteneur (DNS Docker standard) : utiliser `--resolve`, `extra_hosts`, le DNS Tailscale 100.100.100.100 ou le réseau host.

## 3. ACL effectives (constatées depuis mother-cloud vers 100.67.97.17)
- **443 : OUVERT** (Serve Alpha) — seule route applicative utile.
- 3220 / 3230 / 3240 / 8443 / 11434 : **bloqués** (core, gateway, caddy interne, Ollama injoignables).
- 22 : **ouvert** (sshd Alpha écoute sur l'IP Tailscale) — à couvrir par l'ACL proposée (tag:cloud → tag:alpha:443 uniquement) si l'opérateur le décide.
- La proposition `tailscale-acl-network11.proposal.json` (tag:cloud → tag:alpha:443) **n'est pas appliquée** : le nœud est non tagué. Le trafic actuel passe par les règles existantes du tailnet. Durcissement optionnel : taguer `mother-cloud` (tag:cloud) et `mother-alpha` (tag:alpha) puis appliquer la proposition.

## 4. Chat SSE
- Transport SSE qualifié : TLS + 401 depuis hôte IONOS et conteneur isolé.
- **Test authentifié (200 + flux SSE qwen3.5:0.8b) non exécuté** : le mot de passe basic auth Alpha (user `mother`) n'a pas été fourni à l'agent — **action opérateur** (procédure identique à NETWORK-10B, qui a validé 200 + 7 événements SSE + done depuis Beta).

## 5. Préparation recette Coolify
Voir `docs/mother-cloud/NETWORK-11-COOLIFY-RECETTE.md`. Aucune application Coolify existante modifiée, aucun volume touché, DuckDNS inchangé, production Alpha inchangée.

## 6. Rollback
- `tailscale down` / retrait du nœud `mother-cloud` dans la console admin ; aucune ACL/tag appliqué donc rien à retirer côté ACL. Aucun impact Alpha/Beta/Coolify/DuckDNS.

## 7. Clôture — qualification transport (2026-12-02, sans credentials Alpha)
1. **HTTPS depuis conteneur Docker isolé** (`docker run --rm --network bridge curlimages/curl:8.10.1`, `--resolve mother-alpha.tail872a97.ts.net:443:100.67.97.17`) : **HTTP/2 401**, `server: Caddy`, `www-authenticate: Basic realm="restricted"` — conforme (auth requise). Conteneur supprimé après test.
2. **DNS** : MagicDNS actif (`--accept-dns=true`, suffix `tail872a97.ts.net`) — `mother-alpha.tail872a97.ts.net` → 100.67.97.17, `mother-cloud.tail872a97.ts.net` → 100.95.193.27. DNS public inchangé : `mu-th-ur-6001.duckdns.org` → 87.106.53.52 (DuckDNS non modifié).
3. **Permissions Tailscale effectives** (depuis mother-cloud vers 100.67.97.17) : 443 **ouvert**, 22 ouvert (à couvrir par l'ACL 443-only si décidée), 3220/3230/3240/8443/11434/8000 **bloqués**. Ping 3/3 ~49 ms (DERP).
4. **Config réseau requise pour Mother Gateway (Coolify)** : le conteneur gateway doit résoudre `mother-alpha.tail872a97.ts.net` — DNS Docker standard insuffisant → **`dns: [100.100.100.100]`** (MagicDNS Tailscale) ou `extra_hosts` vers 100.67.97.17 ; sortie via interface Tailscale du nœud (prouvée depuis conteneur bridge). TLS upstream avec SNI conservé, `flush_interval -1` pour le SSE. Secret `MOTHER_ALPHA_BASIC` en runtime only.
5. **Port 18443 sur web-01 : LIBRE** (recette possible ; le 8443 hôte est déjà bindé en 127.0.0.1 par le gateway existant).
6. **Sauvegardes volumes Mother préparées** : volumes `y114azzk2mof33m88id7qfaj_mother-state` (152K), `_mother-vault` (8K), `_wg-config` — script `scripts/backup-mother-volumes.sh` préparé sur web-01 (restic absent, `RESTIC_REPOSITORY` à fournir par l'opérateur ; `RESTIC_PASSWORD` côté coffre local). Exécution non lancée (pas de repo configuré).
7. Test authentifié (200 + SSE) : **action opérateur**, hors périmètre agent.

## 8. Paramètres transmis à ChatGPT pour finaliser le Cloud
- Nœud : `mother-cloud` 100.95.193.27, MagicDNS `mother-cloud.tail872a97.ts.net`, tailnet `tail872a97.ts.net`.
- Cible : `https://mother-alpha.tail872a97.ts.net` (443, tailnet-only, Basic user `mother`).
- Depuis conteneur : DNS via 100.100.100.100 ou extra_hosts 100.67.97.17 ; transport déjà qualifié (401).
- Ports web-01 : 18443 libre ; 8443 déjà utilisé en loopback par le gateway existant.
- Aucun secret transmis ; `MOTHER_ALPHA_BASIC` reste runtime côté Coolify.
