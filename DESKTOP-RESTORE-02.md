# DESKTOP-RESTORE-02 — Convergence fonctionnelle (2026-12-02)

- Branche `feat/desktop-restore-02` (base `feat/desktop-restore-01` @623621e). **Recette conservée : http://127.0.0.1:3250/desktop** (port 3250, home distinct). Production 3210/3230, Tailscale/ACL : non touchés.
- **1. Command Arcade réintégré** : merge propre de `feat/mother-command-arcade` @fc12b39 (64 fichiers, composant autonome) ; build OK ; nouvelle route statique `/arcade` (CSP dédiée) + entrée nav « Command Arcade » ; test Chromium : iframe chargée, titre « MOTHER Command Arcade — Salle d'arcade TSSR », menu TR9/profils visibles.
- **2. Sonic CSP corrigée** : `vite.config.ts` base `/sonic/` (les assets partaient en `/assets/` → 404/CSP) + meta CSP `script-src 'self' …` ; rebuild ; test : `/sonic` 200, assets `/sonic/assets/*` 200, iframe « Sonic Lab », PLAY cliqué → statut « Projet 3 partitions », **0 erreur console**.
- **3. Engineering Console** : présent (espace Automation/Engineering) — affiche honnêtement « module active, mission ultérieure » (pas de données inventées).
- **4/5. Fonctions testées** : Chat → inférence Ollama réelle, réponse « OK » (modèle par défaut eye-qwen2.5-vl) ; Memory → note créée (POST 201), relue (GET 200 + sha256), modifiée (PUT 200), listée dans `/api/docs/recent` — persistance OK.
- **6. Services non disponibles** : Projects / Automation / Quant Studio affichent un placeholder explicite (non implémenté), aucune donnée simulée.
- **7. REWIRE** : correctifs prêts à intégrer = contrat de service unique (pas de second registre), nettoyage des IP LAN/localhost codés en dur (liste REWIRE-01 §1.3) — à appliquer branche par branche.
- Tests : web 10/10 OK ; builds backend/sonic/arcade/desktop propres. SHA : voir `git log`.
