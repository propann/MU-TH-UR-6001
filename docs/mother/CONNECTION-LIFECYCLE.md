# CONNECTION-LIFECYCLE — cycle de vie d'une connexion (NOSTROMO-02, 2026-12-01)

1. **Invitation** (usage unique, TTL) → 2. **pair** (cert vérifié, empreinte épinglée, défi signé) →
3. **approbation opérateur** (sans elle : heartbeats 403) → 4. **heartbeats** (état en ligne, capacités) →
5. **révocation** (heartbeats 403, machine offline) → 6. **ré-enrôlement** (nouvelle invitation, même empreinte acceptée).

Reprise : panne Internet / redémarrage → reconnexion automatique côté client sortant ;
file de tâches persistante → reprise explicite des tâches interrompues ; résultat dupliqué →
rejeté par id (anti-rejeu). Détails testés : `tests/mother-connect.test.mjs`,
qualification E2E 14/14 PASS (voir `../migration/mother-os-v2/rapports/LINK-SECURITY-01.md`).
