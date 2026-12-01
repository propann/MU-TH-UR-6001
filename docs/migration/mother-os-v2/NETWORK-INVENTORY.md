# NETWORK-INVENTORY — cartographie réelle (LINK-SECURITY-01, 2026-12-01, ThinkPad)

Quatre états distincts, jamais confondus : **connue** (dans un registre) / **joignable** (réseau OK) /
**authentifiée** (mTLS/empreinte vérifiée) / **autorisée** (permissions de tâches).

## Machines

| Machine | Adresse | Rôle | Identité | État constaté (mesuré 2026-12-01 17:11 UTC) |
|---|---|---|---|---|
| **Mother Cloud (IONOS)** | 87.106.53.52 · `mu-th-ur-6001.duckdns.org` | VPS Coolify, gateway Mother | côté serveur (derrière basic auth) | **joignable + TLS valide** : `/healthz` 200 (Let's Encrypt YR1, expire 2027-03-01), tout le reste **401** sans credentials ; HTTP→HTTPS 302 ; ports ouverts 22/80/443/8000 uniquement |
| **PC fixe / node-001** | 192.168.2.132 | poste fixe, Ollama, routeur IA | `mother-core` côté 8765 (mode obsidian) | **joignable** : 8765 HTTP 200, 8766 HTTP 200 (FreqUI) ; **8767 mTLS non joignable depuis ThinkPad** (pare-feu peer-only — attendu) ; `/api/connect` non publié sur 8765 |
| **ThinkPad / node-002 (local)** | 192.168.2.59 | poste de travail | `mother-core`, empreinte `f23d6f59c501…` (registre local vide : 0 machine) | 127.0.0.1:3230 localOnly 200 ; Ollama 127.0.0.1:11434 (4 modèles) |
| **node-002 distant** | 192.168.2.128 | machine LAN | inconnue ici | **non joignable** depuis ThinkPad actuellement (8766/8765 : timeout) |
| **OVH "astral"** | 51.38.231.243 | VPS externe divers | — | 22 filtré, 80/443 nginx (hors périmètre Mother) |
| **Infomaniak** | 91.214.191.41 | serveur freqtrade | — | non testé (hors périmètre) |
| **Raspberry Pi** | 192.168.2.34 / .105 / .116 | Pi 5 / 3B+ / CM4 photo | — | ssh ok (pi5) ; non enrôlés Mother Link à ce jour |

## Surface d'exposition mesurée (LOT 2)

Cloud (cible autorisée uniquement) :
- `Host` forgé → **503** (Traefik : aucune route) — anti DNS-rebinding OK
- `Origin: https://evil.com` → **401** ; traversal `/desktop/../../etc/passwd` → **401** ; corps 401 vide
- En-têtes : HSTS, CSP `default-src 'self'`, Referrer-Policy, X-Content-Type-Options ; serveur Caddy (gateway interne)
- Ports VPS ouverts : **22, 80, 443, 8000** — 11434/8766/3230/51820 **fermés** ✓
- **Risque résiduel** : Coolify UI (:8000) exposé sur l'IP — à restreindre (pare-feu/loopback) **avec validation opérateur**, non modifié ici.

LAN : aucun port Mother exposé sur Internet côté box ; mTLS 8767/8766 en peer-only.

## Registre local (ThinkPad, /api/connect/status)

- identité `mother-core`, empreinte SHA256 `f23d6f59c5010e26…`, certificat public exposé, **clé privée jamais servie**
- machines : [] (aucun appairage actif côté ThinkPad à ce jour)
