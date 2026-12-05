# AUTH-02 — Activation des accès transparents (2026-12-02, feat/auth-02-activation)

Base : `feat/auth-01-simplification` @ 585c256. Politique AUTH-01 validée sur le principe.
**Rien n'est appliqué par l'agent** : les étapes console Tailscale sont des actions opérateur guidées ici.

## 1. Accompagnement console Tailscale Access Controls
Opérateur : login.tailscale.com/admin → *Access controls* (vérifier aussi *Grants* si présent).
Vérifier le tailnet `tail872a97.ts.net`, nœuds : mother-alpha (100.67.97.17), mother-beta (100.72.170.51),
mother-cloud (100.95.193.27), omarchy (100.87.191.72, offline).

## 2. Sauvegarde de la politique actuelle (AVANT toute modification)
- Console : *Access controls* → copier le JSON (HuJSON) complet dans un fichier daté hors Git (coffre).
- Ou API (token admin) :
  `curl -H "Authorization: Bearer $TS_API_TOKEN" https://api.tailscale.com/api/v2/tailnet/-/acl > acl-backup-$(date +%F).json`
- Ne jamais versionner le token ni la sauvegarde dans Git.

## 3. Politique corrigée (proposition)
`rapports/tailscale-acl-auth02.proposal.json` :
- `tag:cloud` → `tag:alpha:443` (Cloud→Alpha HTTPS) ;
- `mother-beta` → `tag:alpha:443` (Beta→Alpha HTTPS) ;
- `tag:alpha` + `mother-beta` → `tag:cloud:443` (Alpha/Beta→Cloud HTTPS ; l'auth applicative du gateway cloud reste active) ;
- `mother-beta` → `tag:alpha:22`, `tag:cloud:22` (SSH admin autorisés, préservés).
- Prérequis de taguage : `mother-alpha` → `tag:alpha`, `mother-cloud` → `tag:cloud`.

## 4. Retrait des autorisations trop larges — conséquences examinées
- Constat effectif actuel (NETWORK-11) : 443 et 22 ouverts vers Alpha depuis tout membre du tailnet.
- Conséquence du retrait : les nœuds non listés (ex. `omarchy`, futurs nœuds) perdent 443/22 vers Alpha — conforme à l'objectif (accès transparents réservés aux machines autorisées). Aucun service applicatif impacté (Core/Ollama/terminal/trading déjà bloqués et le restent).
- Ne JAMAIS exposer directement : Core 3220/3230, gateway 3240, Caddy 8443, Ollama 11434, SSH non admin, commandes de trading.

## 5. Validation avant application
- Relecture de la proposition par l'opérateur + comparaison avec la sauvegarde (étape 2) ;
- test à blanc : `tailscale debug derp-map` non requis ; simple revue du diff ACL.

## 6. Application (après autorisation opérateur) + tests
Appliquer les règles + tags en console, puis :
| Test | Depuis | Attendu |
|---|---|---|
| `curl -k https://mother-alpha.tail872a97.ts.net/` | mother-cloud | 200 (sans mdp, après étape 7) / 401 avant |
| idem | mother-beta | 200 / 401 avant |
| `curl -k https://100.95.193.27/` (tailnet) | mother-alpha, mother-beta | 401 (auth publique cloud conservée) |
| `ssh root@100.67.97.17` / `ssh root@100.95.193.27` | mother-beta | OK (SSH admin) |
| `curl -k https://mother-alpha.tail872a97.ts.net/` | nœud non autorisé (ex. omarchy) | refusé (timeout) |
| `nc 100.67.97.17 3220/3230/3240/8443/11434` | mère-cloud | refusé |
| ping mother-alpha | nœud non autorisé | échec |

## 7. Retrait Basic Auth — entrées privées isolées ET qualifiées uniquement
- Cible : Caddy privé Alpha `127.0.0.1:8443` (patch AUTH-01 déjà sur la branche : basicauth supprimé, Bearer interne conservé).
- Prérequis : étape 6 à 100 % conforme (refus vérifiés depuis nœud non autorisé).
- NE PAS toucher : gateway cloud (DuckDNS public), pont cloud (code ChatGPT), Bearer 3240, Quant/admin.

## 8. Authentification publique DuckDNS conservée
Aucune modification de Traefik/Coolify, domaine, ou basicauth cloud. Vérifier : `curl https://mu-th-ur-6001.duckdns.org/` depuis Internet → 401.

## 9. Test navigateur réel (opérateur)
Depuis Beta (ou Cloud autorisé) : ouvrir `https://mother-alpha.tail872a97.ts.net/` dans un navigateur
→ Mother s'ouvre SANS demande de mot de passe (identité Tailscale). Capturer le résultat (sans secret).

## 10. Documentation
Ce fichier + commits de la branche. Aucun secret dans Git/logs/chat.

## Rollback
1. Console admin : restaurer l'ACL sauvegardée (étape 2) + retirer tags posés ;
2. `git revert` du commit AUTH-01 (basicauth restaurée sur l'entrée privée Alpha) + restart du service caddy ;
3. Vérifier : entrée privée → 401 sans mdp ; accès selon ancienne politique restaurés.
