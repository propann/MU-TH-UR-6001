# NETWORK-SECURITY — Sécurité réseau et Mother Gateway (LOT 6)

Date : 2026-12-01. Étude uniquement — **aucun port ouvert, aucun service exposé, aucun pare-feu modifié**.

## 1. Modèle de plans (hérité de NETWORK-ARCHITECTURE.md / V06B LOT 4)

```
Internet ──► [VPS IONOS : 443 gateway + 51820/udp WireGuard UNIQUEMENT]
                  │
        Réseau privé Mother (WireGuard 10.66.0.0/24)
        ├── gateway interne (UI web + API) — mTLS + session navigateur
        ├── storage Pi 5 — API mTLS (LOT 2)
        ├── compute Xeon / Windows — Ollama 11434, wg0 uniquement
        └── workstations — services en loopback (3210/3220/3230/8765)
```

Règles absolues :

1. **Aucune API Mother, Ollama, Quant ou admin directement sur Internet.**
2. Seuls 443 (gateway) et 51820/udp (WireGuard) sont ouverts sur le VPS.
3. À l'intérieur du VPN, tout passe par **mTLS Mother Connect** (authentification applicative) + pare-feu par segment.
4. Accès smartphone : **PWA via le gateway 443 uniquement**, jamais en direct sur les services internes.

## 2. Mother Gateway (LOT 6)

- **HTTPS interne** : reverse proxy (Caddy ou nginx) sur le VPS, TLS valide (Let's Encrypt DNS-01 sur notre domaine), qui reverse uniquement vers le nœud gateway interne du réseau privé.
- **DNS privé** : zone `mother.lan` (Split-DNS interne ou Pi-hole/Unbound sur le Pi 5) résolue uniquement depuis le VPN : `desktop.mother.lan`, `storage.mother.lan`, `gateway.mother.lan`.
- **PWA** : Mother Desktop servie en PWA (manifest + service worker local, aucun CDN) pour le smartphone ; l'app ne se connecte qu'à `https://gateway.mother.lan` (via VPN).
- **Authentification navigateur** : session cookie HttpOnly/Secure/SameSite + jeton mTLS côté API ; jamais de jeton admin dans le bundle frontend ni dans localStorage (règles V07 maintenues).
- **Rate limit + fail2ban** sur le gateway ; logs d'accès côté VPS (IP, route, statut — sans contenu).

## 3. Défense en profondeur (checklist)

| Couche | Mesure | État |
|---|---|---|
| Périmètre | VPS : 443 + 51820/udp uniquement, tout le reste drop | à déployer (LOT 1/6) |
| Transport | WireGuard chiffré, clés individuelles, révocation | étude LOT 1 |
| Applicatif | mTLS Mother Connect (V06B), Tool Guard, SSRF guard, CSP stricte (FIX-04 + CSP /sonic RC2) | actif localement |
| Postes | services loopback uniquement ; nftables `mother-link` existant (8767 → lo + 192.168.2.128) | actif |
| Données | chiffrement au repos optionnel (LUKS sur le NVMe du Pi 5), restic chiffré (LOT 5) | à déployer |
| Secrets | jamais dans Git, jamais transmis avec les tâches (V06), coffre local 0600 | règle maintenue |
| Journalisation | journaux locaux, rétention bornée, pas de contenu personnel dans les rapports Git | règle maintenue |

## 4. Menaces adressées

DNS-rebinding (allowlist Host déjà en place, `isAllowedHostHeader`), SSRF (transport contrôlé), traversée de chemin (routes /sonic et vault protégées, testée), XSS/CSP (FIX-04 + recette Chromium RC2), vol de jeton (pas de stockage localStorage, cookies sécurisés), pair non autorisé (mTLS + invitations à usage unique), machine perdue (révocation wg + certificat mTLS, LOT 1 §4).

## 5. Séquence de déploiement (après validation)

1. WireGuard stable (LOT 1) — prérequis.
2. Gateway interne sur un nœud du VPN, testé depuis chaque machine.
3. Ouverture 443 sur le VPS, DNS public minimal, certificat TLS.
4. PWA + test smartphone réel.
5. Audit externe (scan des ports depuis Internet) pour prouver qu'aucun service interne n'est exposé.

## 6. Garde-fous

Aucun service d'administration public. Inférence locale. Aucune donnée personnelle hors du réseau privé. Aucun changement des services actifs avant validation opérateur.
