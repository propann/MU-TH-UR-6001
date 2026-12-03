# MOTHER PRODUCTION CONVERGENCE — rapport (2026-12-03)

Base : `develop` @ **56ad8d9**. Recette 3250 active (SHA 5b370b). main = c1abba0 (inchangé). 22 entrées utilisateur préservées. 17 branches distantes (2 nouvelles branches Alpha actives non touchées).

## LOT 02 — Transfert Memory (Taildrop) : BLOQUÉ
- `mother-gamma` (100.70.76.71) : ping OK mais **aucun port ouvert** (22/80/443/3220/3230/3240/3250/8443/8766/11434 fermés). Aucun service à contacter.
- Boîte Taildrop de ce poste : **inaccessible sans root** (`tailscale file get` → access denied ; `sudo` non disponible sans mot de passe ; azoth non operator Tailscale). Aucun fichier Taildrop trouvé dans ~/Téléchargements.
- Conséquence : coffre candidat Gamma (861 fichiers), exports Google Docs, manifestes, beta-clients-gamma.zip **non reçus**. Le candidat Beta local (914 fichiers, MDF 1.0, manifeste 915/915) reste la seule version qualifiée.
- Note : ce poste Pop!_OS fixe est enregistré « mother-alpha » (100.67.97.17) dans Tailscale ; le peer « mother-beta » (100.72.170.51) est online mais sans ports ouverts. Gamma a peut-être envoyé à l'autre nom.

## LOT 03 — Convergence documentaire : en attente du transfert Gamma
- Un seul candidat disponible (Beta, qualifié LOT 3 MEMORY-RELEASE-FINAL). Comparaison Gamma vs Beta impossible sans l'artefact Gamma. Aucun document supprimé.

## LOT 04 — Bascule IONOS : plan prêt, NON exécuté (validation opérateur requise + transfert Gamma manquant). Aucun accès IONOS effectué.

## LOT 05 — Règle IA/IONOS : inscrite (PR #24)
- AGENTS.md (gouvernance Cloud) + docs/mother/ARCHITECTURE.md : **aucune IA sur IONOS** (ni Ollama, ni LLM, ni embeddings, ni vision, ni images, ni audio IA, ni fallback API externe). Inférences 100 % machines personnelles. Vérifié : port 11434 fermé sur mother-cloud (conforme).

## LOT 06 — Gamma GPU : intégré (PR #23, CI 8/8 verte, 431/431 tests)
- Cherry-pick e0ec30e+440867d (adaptateur Gamma V06, allowlist, Ollama loopback) + fix `JobQueue.persist` (sérialisation anti-race). Branche `feat/gamma-gpu-worker` archivée (`archive/feat/gamma-gpu-worker` = 440867d) puis supprimée.

## LOT 07 — Moteurs IA réels
- Pop!_OS (ce poste) : online, Ollama loopback 127.0.0.1:11434, **7 modèles** (qwen3:8b, qwen3.5:9b, qwen3.5:0.8b, mother-qwen3-8b-ablit, engineer-qwen2.5-coder, eye-qwen2.5-vl, huihui qwen3.5-9b, embeddinggemma 768d).
- Windows (gamma) : OFFLINE (0 modèles, aucun port). Alpha ThinkPad : non contacté (hors portée de ce poste).
- mother-link : processus présent (pid 2573). **Correction 8766 exécutée (autorisation opérateur, PR #27)** : l'exposition LAN 192.168.2.132:8766 retirée (lan-gateway ne publie plus que 8787, vérifié 200) ; 8766 loopback reste freqtrade-ui en attendant le rebranchement de mother-link (config /etc/mother-link root-only). Pont temporaire 8899 non réactivé (conforme).
- Ollama bien en loopback uniquement. Aucune ACL Tailscale modifiée.

## LOT 08 — Inférences de bout en bout
- **Locale réelle OK** : POST /api/chat qwen3.5:0.8b → « Paris », node=pop-os, timing mesuré (loadMs ~5,7 s, prompt/eval en JSON). Modèle inconnu → erreur claire « model not found » (aucune substitution silencieuse).
- **Distantes : non possibles actuellement** — gamma hors ligne (aucun port), IONOS interdit d'IA par règle. Matrice : Beta→Beta OK ; Beta→Gamma, Alpha→Gamma, IONOS→* : indisponibles (machines hors ligne), testées comme telles.

## SHA intégrés / déployés
- Intégrés : PR #21 (memory), #23 (gamma GPU), #24 (règle IA). develop = 56ad8d9.
- Déployés : aucun cette mission (pas de bascule IONOS). Recette 3250 = 5b370b. Cloud inchangé (dernier SHA connu 922c1f2 / release 0f2a65c annoncé).

## Blocages
1. Taildrop inaccessible (droits root requis) + gamma sans ports → transfert Memory en attente.
2. Bascule IONOS en attente de validation opérateur + transfert.
3. 8766 loopback encore sur freqtrade-ui ; rebranchement mother-link nécessite un accès root à /etc/mother-link/node.json.
4. Inférence distante Gamma à re-tester quand gamma sera en ligne.
