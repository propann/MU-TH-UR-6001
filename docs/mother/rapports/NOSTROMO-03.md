# RAPPORT NOSTROMO-03 — Presence & Operator Experience (PC fixe, 2026-12-01)

Branche : `feat/mother-nostromo-foundation` (base c854a1e).

## LOT 1 — Anomalies
- **Port 3000 identifié** : `docker-proxy` (pid 2296, root) → conteneur `quantapex-ui-terminal` (Quant Apex, historique). **Non touché**.
- **PID 1168083** : ancien doublon de la recette 3220 (node toolchain, lancé 11:02, cwd clone, env recette). **Arrêté réversiblement** (`kill 1168083`) ; reprise documentée. 3220 (pid 1235647) et 3230 inchangés.
- **Test V18B stabilisé** : ports de test passés de 39210 fixe à ports éphémères `listen(0)` réservés par fixture — 3 exécutions consécutives 5/5 PASS.

## LOT 2 — Command Deck V2
Champ de communication dominant, 10 docs / 8 projets, bandeau système réel (version/SHA/Node/uptime/modèles), sélecteur de mode présence, `PresenceIndicator` vectoriel. Captures : `deck-*.png` (4 résolutions) + `n3-0*.png`.

## LOT 3 — Presence V2
Modes immersif/discret/statique/silence persistés ; intensité lumineuse modulée (glow) ; curseur `▌` pendant le streaming SSE ; texte jamais bloqué ; pulse désactivé en reduced-motion ; états sécurité = backend uniquement.

## LOT 4 — Voice V2 (chaîne locale réelle)
- piper1-gpl 1.8.0 (venv user-local) + fr_FR-siwis-medium ; **WAV RIFF vérifié** via `/api/speech` sur 3220 (181 Ko) et 3230 (135 Ko).
- Web Audio : EQ → compression → résonance métallique (BP 1,8 kHz Q9) → modulation anneau 5,5 Hz → analyseur.
- Presets NOSTROMO / OPERATOR / SILENT ; VoiceLab (préécoute, sliders, Scope réel, STOP immédiat).
- Web Speech écarté pour la lecture principale (pas de flux PCM) — repli navigateur uniquement.

## LOT 5 — Ergonomie : **15/15 PASS**
S1 ouvrir 4,2 s · S2 reprendre 1 clic (1,5 s) · S3 instruction → appel /api/chat réel sans erreur (5,7 s) · S4 voix Piper dispo + appel /api/speech réel · S5 STOP 0,3 s · S6 atelier 1 clic (1,5 s) · S7 état connexion réel · S8 retour travail · 4 modes présence persistés · aucune erreur non traitée. Heap 2,9 Mo.

## LOT 6 — Coordination ThinkPad
Aucun contrat télémétrie/événements publié à ce jour côté ThinkPad (vérifié sur `workstation/thinkpad-v2` et `integration/mother-cloud-rc2`) → les composants SVG restent câblés uniquement aux données réellement disponibles (`/api/system/overview`, `/api/connect/status`) ; **aucun état de connexion inventé**, aucun second protocole.

## LOT 7 — Qualification
- 405/405 tests préservés (V18B fix inclus).
- 3220 qualifiée (15/15 scénarios, 16/16 HIG la veille) puis **3230 mise à jour** (sauvegarde `.bak-*`, voix disponible, synthèse 200, 719 docs préservés, rollback testé précédemment).
- SHA branche : voir `git log origin/feat/mother-nostromo-foundation -1`.

Aucun nouveau moteur créatif, aucun trading, aucune intervention IONOS, aucune suppression de données.
