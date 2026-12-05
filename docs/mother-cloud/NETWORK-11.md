# NETWORK-11 — IONOS / Tailscale (rapport, 2026-12-02, feat/network-11-ionos)

> **Mise à jour 2026-12-02 (exécution réelle)** : l'accès SSH root a été validé manuellement par l'opérateur (clé `id_ionos_mother`) et l'enrôlement a été effectué depuis web-01 : nœud `mother-cloud` (100.95.193.27) Running, HTTPS IONOS→Alpha qualifié (401) depuis l'hôte et un conteneur isolé. Voir [rapports/NETWORK-11-EXECUTION-2026-12-02.md](rapports/NETWORK-11-EXECUTION-2026-12-02.md) et [NETWORK-11-COOLIFY-RECETTE.md](NETWORK-11-COOLIFY-RECETTE.md). Test SSE authentifié (200) : action opérateur restante.

## 1. Moyens d'accès vérifiés
- IONOS Coolify `87.106.53.52:8000` → HTTP 302 (UI accessible). **SSH 22 : `Permission denied (publickey,password)`** pour debian@87.106.53.52 (clés locales refusées, cf. audit IONOS). Aucun token API en local. **Aucun accès shell IONOS disponible depuis Alpha** → enrôlement non effectué (consigne : arrêt des tentatives).
- Tailnet : `mother-cloud` absent ; alpha/beta en ligne ; Serve 443 actif tailnet-only (NETWORK-10B non refait).

## 2. ACTION OPÉRATEUR REQUISE (précise)
Depuis la **console web IONOS** (ou Coolify → terminal du VPS), exécuter l'enrôlement :
```
curl -fsSL https://tailscale.com/install.sh | sh
sudo tailscale up --hostname=mother-cloud --auth-key="$MOTHER_CLOUD_AUTHKEY" --tags=tag:cloud
```
- `MOTHER_CLOUD_AUTHKEY` : clé générée dans la console admin Tailscale (Auth keys, usage unique, tag `tag:cloud` pré-autorisé), **jamais versionnée** ; à fournir via variable d'environnement côté opérateur.
- Alternative si SSH rétabli : ajouter la clé publique Alpha dans `authorized_keys` d'un user dédié non-root, puis même commande `tailscale up`.

## 3. ACL proposées (à valider, non appliquées)
`tailscale-acl-network11.proposal.json` : `tag:cloud → tag:alpha:443` uniquement ; aucune règle vers Beta/Windows/Ollama/Docker/Quant/console. Vérifier le cumul avec les règles existantes en console admin avant application. Aucun Funnel.

## 4. Tests prévus après enrôlement (depuis IONOS, puis depuis un conteneur Coolify)
`tailscale status` (mother-cloud présent) ; `tailscale ping mother-alpha` ; `curl -k https://mother-alpha.tail872a97.ts.net/healthz` → 401 ; avec credentials Alpha → 200 ; Desktop + modèles ; chat SSE réel qwen3.5:0.8b ; routes admin 404. Depuis conteneur Coolify : même chaîne via le réseau docker (résolution MagicDNS interne Tailscale).

## 5. Rollback
Console admin : retirer le nœud `mother-cloud` (ou `tailscale logout` côté VPS) + retirer les ACL/tag proposés. Aucun impact Alpha/Beta. Aucune modification DuckDNS, apps Coolify, services Alpha persistants (10B), ni components/mother-cloud (ChatGPT). Aucun secret dans Git.

## 6. Performances
Non mesurables sans accès IONOS — à relever après enrôlement (latence ping, débit HTTPS, durée SSE).
