# DEVICE-ENROLLMENT — procédure d'enrôlement (LINK-SECURITY-01, 2026-12-01)

Mécanismes existants réutilisés tels quels (API `/api/connect/*`, testés 14/14 PASS) :

1. **Côté machine à enrôler** : générer l'identité locale (`IdentityStore.generate`) — clé privée locale uniquement.
2. **Côté nœud d'accueil** : `POST /api/connect/invitations {label, ttlMs}` → token à usage unique.
3. **Échange hors bande** de l'empreinte SHA256 du certificat (jamais la clé privée).
4. **Appairage** : `POST /api/connect/pair {invitation, cert, challengeResponse, agentVersion, capabilities}` — le cert est vérifié, l'empreinte épinglée ; invitation consommée (rejeu → 403).
5. **Approbation opérateur** : `POST /api/connect/machines/:id/approve` — sans elle, les heartbeats sont refusés (403).
6. **Heartbeats** : `POST /api/connect/heartbeat {machineId, cert, capabilities}` → machine en ligne.
7. **Vérification mutuelle** : cert étranger pour un machineId connu → 403 (testé).
8. **Révocation** : `POST /api/connect/machines/:id/revoke` → heartbeats refusés, machine offline.
9. **Ré-enrôlement** après révocation : nouvelle invitation + pair (empreinte identique acceptée).

Aucune clé privée ne transite jamais par le réseau ni par Git.
