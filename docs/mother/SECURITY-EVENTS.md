# SECURITY-EVENTS — événements de sécurité (NOSTROMO-02, 2026-12-01)

- Un `SecurityEvent` exige `trustLevel: verified|authenticated`, `origin: "system"`, et la permission `security:emit` (jamais attribuée à un worker LLM). La validation rejette tout SecurityEvent `unverified` (testé) : **un modèle ne peut pas fabriquer une fausse alarme acceptée comme authentique**.
- Émission réelle : refus d'appairage, heartbeat refusé (403), révocation, certificat rejeté (empreinte), port anormal, échec d'authentification répété.
- Stockage : journal d'audit local (0600), rétention bornée, dédup par id, expiration.
- Affichage (Presence) : la gravité affichée provient exclusivement de SecurityEvent vérifiés ; le registre expressif ne la remplace pas.
- Réponse : voir `../migration/mother-os-v2/INCIDENT-RESPONSE.md` (révocation, rotation, préservation restic avant retrait de l'ancienne clé).
