# NOSTROMO-04A — Workstation Convergence

Machine : PC fixe Pop!_OS. Base : `feat/mother-nostromo-foundation` @ `560ff08` (NOSTROMO-03 livré).
Branche de convergence : `feat/mother-nostromo-04a-convergence`.

## LOT 1 — Coordination Git

- `git fetch origin` effectué. Branches inventoriées : `feat/nostromo-02`, `feat/fix-cloud-02`, `docs/nostromo-foundation`, `workstation/thinkpad-v2`, etc.
- Contrats de télémétrie localisés sur `origin/feat/nostromo-02` : `components/super-ia/src/telemetry/contracts.ts` (TelemetryBase, MachineStatus, ConnectionStatus, ServiceStatus, CapabilityStatus, TaskStatus, StorageStatus, SystemEvent/ConnectionEvent/SecurityEvent, `validateTelemetry`, anti-dup) + 7 tests + docs (TELEMETRY-CONTRACT, SYSTEM-EVENTS, SECURITY-EVENTS, TRUST-MODEL, CONNECTION-LIFECYCLE).
- Rapports NOSTROMO-02 et FIX-CLOUD-02 lus (CSP gateway/core corrigée côté ThinkPad, 356/356 tests, node-002 injoignable, Coolify :8000 exposé —roker). **Aucune intégration réseau du contrat effectuée** : durcissement du contrat toujours en attente côté ThinkPad, conformément à la mission.

## LOT 2 — Consolidation

- Branche `feat/mother-nostromo-04a-convergence` créée depuis `origin/feat/mother-nostromo-foundation`.
- Cherry-pick des 2 commits contrats télémétrie de `nostromo-02` (`6e5b09e`, `2a1dc1d`) — fichiers 100 % nouveaux, aucun conflit.
- **Tests : 412/412 PASS** (405 historiques + 7 contrats télémétrie). Build TS OK.
- Inventaire runtime (3220, `/api/modules`) : **20 modules actifs, santé OK** (asset-store, chat, creative-lab, darkroom, diagnostics, knowledge-store, memory, model-router, modules, mother-connect, mother-desktop, mother-link, mother-memory, mother-watch, photo-lab, quant-core, sonic, speech, tool-guard, trading).
- Comparaison Workstation/ThinkPad/Cloud : aucune modification concurrente de `server.ts` entre les branches ; la convergence est un sur-ensemble (les autres branches n'ont que le contrat en moins). Aucun doublon de code identifié sur les chemins partagés.

## LOT 3 — Page d'entrée et voix

- Recette Chromium réelle sur 3220 (1920×1080 et 1366×768), script CDP `/tmp/n04a-deck-recette.mjs`, captures `/tmp/n04a-captures/` : **9/9 PASS**
  - S1 ouverture 4,5 s ; S2 zone de communication visible sans scroll ; S3 Command Deck complet (Reprendre, documents, projets, commandes) ; S4 voix OFF par défaut ; S6 navigation atelier en 1 clic ; S8 `prefers-reduced-motion` respecté (0 élément animé) ; S9 aucun débordement horizontal en 1366×768 ; S10 **zéro requête réseau externe** pendant toute la recette.
- **Web Speech : repli supprimé.** Chromium peut router `speechSynthesis` vers des voix réseau externes ; aucune garantie « hors ligne » ne peut être donnée, donc conformément à la mission le fallback est désactivé (supprimé du code, pas seulement masqué). Voix 100 % locale (Piper via `/api/speech`) ; si le moteur local est indisponible, aucune synthèse. Vérifié dans le bundle servi : 0 occurrence de `speechSynthesis.speak`, seules subsistent des `cancel()` locaux. Bouton ■ Stop voix présent et immédiat. Aucun micro, aucune transmission externe.

## LOT 4 — Maintenance locale

- Doublons de l'instance recette 3220 (pid 1209812, 1215092 — aucun port d'écoute, sockets éphémères uniquement) arrêtés de façon réversible. Un seul processus 3220 restant (pid 1235647).
- Services vérifiés et intacts : 3220 recette (200), 3230 permanent `~/.local/share/mother-pop-os` (pid 1275030, 20 modules actifs santé OK, voix Piper disponible), Ollama :11434, mother-link :8767, Quant (3210/8765 historiques, non touchés).
- Sauvegardes présentes : `mother-pop-os.bak-1796142309`, `.bak-1796144900`, `.bak-1796151399` (rollback testé précédemment).

## Anomalies restantes

- Contrat de télémétrie intégré en code mais **non connecté au réseau** (attente durcissement ThinkPad, LOT 1).
- Instance permanente 3230 toujours sur le build NOSTROMO-03 (la présente branche sera installée après qualification complète, avec sauvegarde + rollback).
- Coolify :8000 exposé côté IONOS (suivi ThinkPad, hors périmètre).

## Publication

- Branche `feat/mother-nostromo-04a-convergence` poussée. Pas de fusion main/develop, pas de force-push, aucun secret ni contenu de coffre commité.
