# ADR-MOTHER-LINK-V2 — Architecture cible des communications (NET-01 LOT 05, 2026-12-04)

Statut : **proposé** (validation opérateur requise avant toute implémentation).
Remplace/complète `ADR-MOTHER-LINK.md` (2026-11-28) selon la rectification
stratégique NET-01 : **Mother est un système distribué, local-first, avec son
propre cloud** (IONOS web-01). Le coffre maître réside dans le cloud ; les machines
autorisées en ont une copie locale et synchronisent. L'objectif est de simplifier
et sécuriser les communications, pas de supprimer les fonctions distantes.

## 1. ADR historiques devenues obsolètes (identifiées explicitement)

- `ADR-MOTHER-LINK.md` (2026-11-28) : « pas de service cloud » — **obsolète** sur ce
  point (le cloud Mother existe et est déployé) ; le reste (agent Go mTLS, allowlist
  digests, relais SSH transitoire) reste valable.
- `docs/MOTHER-DUAL-NODE.md` : obsolète (pointeur partiel, contredit par l'état réel).
- `docs/historique/ARCHITECTURE-COCKPIT.md` : historique (« Command Deck » = cockpit
  Obsidian, pas un service séparé).
- Port 3333 (anciennes procédures), relais SSH 11435 : obsolètes.
- Local-only intégral : **obsolète** comme description complète.

## 2. Principes de la cible

1. **Local-first, cloud maître** : inférence et données sensibles restent locales ;
   le cloud porte le coffre maître, la coordination et l'administration distante.
2. **Identité unique par machine** : certificat mTLS par machine (actuellement
   feuilles auto-signées + empreinte SHA256 hors bande) ; évolution visée : CA
   interne pour révocation/rotation (supprime la lacune « pas de CRL/OCSP »).
3. **Deux transports, découverts automatiquement** :
   - **LAN direct mTLS** (agent Go, port 8767/8766) quand les machines se voient ;
   - **cloud HTTPS** via le gateway public (`CLOUD_DOMAIN`, basic auth,
     Traefik LE) pour WAN/mobile ; Tailscale comme overlay de secours (profil
     `ts-alpha` réutilisable).
4. **Connexions sortantes depuis les postes mobiles** : jamais d'écoute entrante
   ouverte sur mobile ; le mobile passe par le cloud ou le tailnet.
5. **Fonctionnement hors connexion** : chaque machine garde mémoire/knowledge local
   (`~/.superia/knowledge/knowledge.sqlite`) et file de tâches ; synchro à la
   reconnexion.
6. **Reconnexion avec temporisation progressive** (backoff exponentiel borné).
7. **Transferts incrémentaux et reprenables** : manifests SHA256+mtime (pattern
   GOOGLE-DRIVE-EXIT-PLAN étape 1), rclone bisync, jamais de synchro à chaud des
   SQLite actives.
8. **Limitation de débit** configurable par flux (absente aujourd'hui côté agent).
9. **Synchro multi-écrivains + conflits documentaires** : politique
   « conserver les deux versions et demander validation » (déjà la règle du coffre).
10. **Révocation des machines** : retirer le cert du pool `ClientCA` côté agent +
    révoquer l'identité côté cloud ; à rendre dynamique via la CA interne.
11. **Administration distante indépendante** du plan de données : Coolify (à
    restreindre, port 8000) + console IONOS + admin Tailscale.
12. **Anti-SSRF conservé** : `network-policy.ts` (classification IP incl. CGNAT
    CGNAT_RANGE, anti-DNS-rebinding, loopback-only pour local, HTTPS+public pour
    distant) s'applique à tout nouvel endpoint, cloud compris. **Ne pas étendre
    arbitrairement les permissions des endpoints distants.**

## 3. Schéma des flux cible

```
Obsidian (client) ──LAN──> 8765 (Alpha, /ia/) ──> superia-web 3210 (loopback)
                                        │
                     ┌──────────────────┼───────────────────┐
                     ▼ mTLS LAN         ▼ mTLS LAN          ▼ loopback
              mother-link :8767   mother-link Beta :8766   ollama 11434
                     │                                   (moteur local)
                     ▼ HTTPS cloud (sortant, basic auth)
              CLOUD_DOMAIN → Traefik → gateway Caddy → mother-core :3230
                     │                         (coffre maître mother-vault, admin)
                     └── coordination machines (registre L2, heartbeat, télémétrie)
Mobile/Beta ──sortant──> cloud ou tailnet (CGNAT_RANGE) ──> même gateway
```

Hors connexion : chaque nœud continue en local ; synchro incrémentale au retour.

## 4. Réutilisation de l'existant (pas de nouvel implémentation concurrente)

Agent Go `components/mother-link/` (mTLS, allowlist digests, slot unique) =
base du nœud local ; `pairing.go`/`registry.go` = base identité + registre L2 ;
`network-policy.ts`, `store.ts`, `probe.ts`, `chat-node-pool.ts`, catalogues
`SUPERIA_*_TARGETS` côté Super-IA ; stack cloud `components/mother-cloud/`
(gateway Caddy + mother-core + Traefik/Coolify). Évolutions ciblées : CA interne,
registre L2 déployé, rate-limit, backoff, synchro coffre (rclone bisync + manifests).

## 5. Hors périmètre / règles absolues

Aucune IA sur le VPS ; ne jamais désactiver la validation TLS pour contourner un
certificat ; ne pas exposer les API locales (3210/11434/8767) sur Internet ;
pare-feu permanent non modifié pendant l'audit ; aucune ouverture de port public
supplémentaire.
