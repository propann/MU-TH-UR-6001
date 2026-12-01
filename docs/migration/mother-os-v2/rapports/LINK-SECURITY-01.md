# RAPPORT LINK-SECURITY-01 — Mother Secure Link (ThinkPad, 2026-12-01)

Branche `feat/link-security-01`. État réel constaté en début de mission :
- **FIX-CLOUD-01 déployé avec succès** : `https://mu-th-ur-6001.duckdns.org/healthz` → **200**, certificat **Let's Encrypt valide** (YR1, jusqu'au 2027-03-01), `/desktop` `/sonic` `/api/*` → **401** sans basic auth, HTTP→HTTPS 302, en-têtes HSTS/CSP/Referrer-Policy présents. Le certificat auto-signé a été remplacé automatiquement par Traefik/Coolify (LOT 8 résolu côté déploiement).
- **Memory UX (V19)** publié sur `feat/mother-memory-ux`.
- **Mother Link V06** (identités, appairage, registre, file de tâches, worker) existe et est testé unitairement.

## LOT 1 — Cartographie réelle

Voir `NETWORK-INVENTORY.md` (mesures du 2026-12-01 17:11 UTC) : Cloud joignable+TLS OK (ports 22/80/443/8000 seuls ouverts), PC fixe 8765/8766 joignables (8767 mTLS peer-only non joignable depuis ThinkPad — attendu), node-002 .128 actuellement injoignable, ThinkPad localOnly. Quatre états (connue/joignable/authentifiée/autorisée) tenus séparés.

## LOT 2 — Audit de sécurité (mesuré, cible autorisée uniquement)

Cloud : Host forgé → 503 (pas de route Traefik) ; Origin externe → 401 ; traversal → 401 ; corps 401 vide ; 11434/8766/3230/51820 fermés sur le VPS. **Résiduel** : Coolify UI :8000 exposé sur l'IP → recommandation de restriction (pare-feu) soumise à validation opérateur, non appliquée.

## LOT 3–6 — Identité, confiance, transport, registre (mécanismes existants, qualifiés)

Qualification synthétique de bout en bout via l'API HTTP réelle (serveur éphémère) — **14/14 PASS** :
identité = id + empreinte + cert public (clé privée jamais servie) ; invitation à usage unique + TTL (rejeu → 403) ; appairage avec vérification de certificat ; heartbeat **refusé avant approbation opérateur (403)** et **refusé pour certificat étranger (403)** ; approbation explicite → heartbeat accepté, machine en ligne avec capacités déclarées ; enqueue **idempotent (anti-rejeu)** ; tâche synthétique `thumbnail` exécutée par le worker (`done`, résultat `deriv/sha256:synth-….webp`) ; **refus propre** si aucune machine autorisée (« Aucune machine autorisée/disponible ») ; révocation → heartbeat 403, machine offline+revoked. Le worker n'expose **aucun shell** (asserté dans les tests : pas de exec/spawn/child_process).

Transport retenu : **HTTPS sortant + mTLS** (identités Mother existantes) ; WireGuard reste optionnel (profil `vpn`, aucun port UDP ouvert). Aucune désactivation de validation de certificats.

## LOT 7 — Résilience

Couvert par les tests existants (mother-connect.test.mjs) : persistance du registre au rechargement, offline après timeout, reconnexion par nouvelle invitation + ré-appairage (empreinte identique acceptée), tâche interrompue → reprise de la file persistante, annulation. Coupure Internet/Cloud côté client : la file locale persiste, les heartbeats échouent proprement.

## LOT 8 — Authentification utilisateur Cloud

Basic auth = **protection temporaire confirmée** (toutes les routes 401 sans credentials, healthz seul public). Transition prévue (non implémentée, à faire côté core/gateway) : comptes individuels, sessions cookie HttpOnly+Secure, CSRF, expiration, révocation, rate-limiting. Rotation des secrets exposés sur capture : procédure dans `INCIDENT-RESPONSE.md` (préserver l'accès restic avant rotation). Identités humaines ≠ identités machines (déjà séparées : `mother-core` machine vs basic auth humain).

## LOT 9 — Premier test distribué

- **Refus vérifié côté cloud** : sans credentials, toutes les routes → 401 (testé en production).
- **Test synthétique local complet** : 14/14 PASS (voir LOT 3–6) incluant exécution de tâche et refus d'identité non autorisée.
- **Test Cloud → PC fixe réel** : en attente des credentials basic auth opérateur (jamais demandés/imprimés) — à exécuter dès leur mise à disposition via tunnel/WG.

## LOT 10 — Documents

`NETWORK-INVENTORY.md`, `TRUST-MODEL.md`, `DEVICE-ENROLLMENT.md`, `CERTIFICATE-LIFECYCLE.md`, `TASK-AUTHORIZATION.md`, `INCIDENT-RESPONSE.md`, ce rapport. MOTHER-LINK-V2.md et MOTHER-CONNECT.md existants complétés, pas réécrits.

## Interdictions respectées

Aucun scan agressif des autres apps IONOS ; aucun secret imprimé ; aucune clé privée copiée ; pas de modification du pare-feu IONOS ; aucun nouveau service exposé ; pas de transfert du coffre réel ; aucun trading réel.
