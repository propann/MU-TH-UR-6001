# SECURE-ENROLLMENT — Windows (NOSTROMO-INFRA-01, 2026-12-01)

1. `install.ps1 -CloudUrl … -EnrollmentToken <invitation usage unique>` (token saisi localement, stocké chiffré DPAPI).
2. Identité unique créée localement (binaire Mother Ed25519 si présent, sinon fallback PS journalisé) — **clé privée jamais en clair ni dans Git**.
3. `POST /api/connect/pair` (cert + défi signé côté binaire) → machineId.
4. **Approbation opérateur** côté nœud d'accueil (`/api/connect/machines/:id/approve`) — sans elle, heartbeats 403.
5. Heartbeats + déclaration des capacités réelles ; révocation possible à tout moment (`/revoke`).
Connexions sortantes HTTPS uniquement ; mTLS si transport LAN ; WireGuard optionnel.
