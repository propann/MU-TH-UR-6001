# RAPPORT — POP-OS LOCAL QUALIFICATION (PC fixe, 2026-12-01)

Branche : `workstation/pop-os-v2` (base V15B `992dfaf` + garde-fou FUSE `7691224` + LOT 2/4/5 pop-os).

## LOT 0 — Coordination Git
- `git fetch` OK. Checkpoints : `v2.0.0-rc.2` (`integration/mother-os-v2-rc2` @ 9160e6b), Knowledge Studio, V14, V15, **V15B `992dfaf` (publiée)**, ThinkPad `workstation/thinkpad-v2` (fixes génériques repris sélectivement), Cloud `integration/mother-cloud-rc2` (information uniquement — non intégré).
- Filiation vérifiée : rc2 ⊂ V15B ; knowledge-studio ⊂ rc2 ; thinkpad-v2 non fusionnée (cherry-picks ciblés).

## LOT 1 — Audit réel
- 3210/8765 = production historique (clone `MU-TH-UR-6001`, pid 533309) — **non modifiée**.
- 3220 = recette (clone vibe). 3230 = ancienne copie staging ThinkPad obsolète (modules « planned », lancée depuis `/tmp`) — **remplacée**.
- mother-link.service + Ollama 11434 actifs et non modifiés. Vault/Inbox FUSE rclone montés.
- Node v22.23.4, Go 1.27.4. exiftool absent → installé en utilisateur (13.11).

## LOT 2 — Convergence + installation
- Branche `workstation/pop-os-v2` créée depuis V15B ; cherry-pick propre du garde-fou scan FUSE (`7691224`). La route `/sonic` était déjà présente dans la base (conflit résolu en conservant la CSP durcie).
- Kit `install/pop-os/` : staging autonome (34 Mo, embarque dist + Desktop + Sonic + node_modules prod sharp/libraw-wasm + exiftool) + install utilisateur sans sudo.
- Installation permanente : `~/.local/share/mother-pop-os`, port **3230**, données `var/lib/mother`, sauvegardes `.bak-*` (2 sauvegardes réelles constatées → rollback par réinstallation du tarball précédent).
- Vérifié en live : `/desktop` 200, `/sonic` 200, `raw-develop available:true`, identité Connect présente, `/api/system/overview` réel.

## LOT 3 — Recette Chromium
**23/23 PASS** (script CDP headless) : toutes les familles de navigation, tous les ateliers actifs rendus sans erreur, Darkroom/planned affiché comme tel, modèles Ollama listés, navigation clavier ↑/↓.

## LOT 4 — Interface
Navigation par familles KNOWLEDGE / CREATIVE / ENGINEERING / SYSTEM, en-têtes, points d’état (actif/planned), navigation clavier. Esthétique terminal conservée.

## LOT 5 — Centre de contrôle
`GET /api/system/overview` + UI Diagnostics : mesures réelles (CPU Xeon 24 cœurs + charge, 16 Go RAM, RTX 3060 Ti via nvidia-smi, statfs, deps, Ollama, Connect, coffres + indexation), export JSON local sans secret. Aucune mise à jour auto.

## LOT 6 — Photo / moteurs natifs
sharp ✅, libraw-wasm ✅ (+ libraw.so.23 natif), exiftool 13.11 ✅ (user-local, embarqué), lcms2 ✅, vips CLI/OpenCV/GPhoto2 non requis (commandes apt fournies dans NATIVE-DEPENDENCIES.md). Formats qualifiés : DNG/NEF/RW2 décodage réel ; CR2/CR3/ORF détection+métadonnées réelles, décodage à confirmer sur fixtures pleine taille (CC) en CI.

## LOT 7 — Darkroom V16
Non démarré : en attente de revue opérateur du moteur RAW V15B (contrainte V15B explicite).

## LOT 8 — Sortie Obsidian
Voir OBSIDIAN-EXIT-STATUS.md. Entrée 3210/8765 conservée (dépendances autres machines). ~230 liens non résolus documentés (DOCUMENT-LINK-REPAIR.md) ; résolveur corrigé côté Mother uniquement. Coffre réel monté **read-only** par défaut sur 3230 ; scan en cours (FUSE ~25 min, indexation incrémentale, garde-fou anti-vidage).

## LOT 9 — Lancement quotidien
Raccourci menu + autostart + lanceurs idempotents posés et vérifiés (« Port 3230 déjà occupé — rien à faire. »). Pas d’Electron ajouté.

## LOT 10 — Qualification
- Tests : **390/390 PASS** (`npm test`, inclut régression scan FUSE).
- Builds : tsc ✅, Vite ✅, `go build`/`go test` mother-link ✅.
- `git diff --check` ✅. Pas de secrets ni contenu de coffre dans Git.
- Rollback : mécanisme `.bak-<ts>` prouvé ; restauration = réinstaller le tarball de la sauvegarde.
- Aucun trading réel. Instances 3210/8765/3220 non modifiées.

## LOT 11 — Publication
Branche `workstation/pop-os-v2` poussée sur GitHub. Docs : POP-OS-WORKSTATION-STATUS, MOTHER-INSTALLED-INVENTORY, MOTHER-DESKTOP-QUALIFICATION, MOTHER-SYSTEM-CENTER, NATIVE-DEPENDENCIES, OBSIDIAN-EXIT-STATUS + ce rapport.

## Commandes opérateur (sudo non disponible dans cette session)

```bash
# Installation systemd (option système, en plus du mode utilisateur) :
sudo cp components/super-ia/install/pop-os/mother-pop-os.service /etc/systemd/system/   # adapté depuis install/thinkpad/mother-thinkpad.service
sudo systemctl daemon-reload && sudo systemctl enable --now mother-pop-os.service
# Dépendances photo optionnelles :
sudo apt install libimage-exiftool-perl libvips-tools gphoto2
```

## Anomalies restantes
- Scan FUSE 3230 en cours au moment du rapport (0 fichier indexé à 14:00, progression normale sur FUSE).
- CR2/CR3 : fixtures de test header-only → décodage réel à confirmer sur fichiers CC pleine taille.
- Port 3000 : processus local non identifié (hors Mother, non modifié).
