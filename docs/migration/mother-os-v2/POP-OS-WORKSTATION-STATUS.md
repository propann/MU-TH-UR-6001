# POP-OS-WORKSTATION-STATUS — PC fixe (2026-12-01)

## État général

Mother OS V2 est **installé et opérationnel en permanence** sur le PC fixe Pop!_OS, indépendant du dépôt Git.

- **URL** : http://127.0.0.1:3230/desktop
- **Installation** : `~/.local/share/mother-pop-os` (mode utilisateur, **aucun sudo requis**)
- **Démarrage** : `~/.local/bin/mother-start.sh` (idempotent) · autostart session configuré · raccourci menu « Mother Desktop (PC fixe) »
- **Arrêt** : `~/.local/bin/mother-stop.sh`
- **Version** : core 0.20.0, build V15B + convergences pop-os (`workstation/pop-os-v2`), 390/390 tests, recette Chromium 23/23
- **Données** : `var/lib/mother` persistantes ; mises à jour avec sauvegarde `.bak-<ts>` et conservation identités/config

## Modules (état réel au 2026-12-01)

| Module | État |
|---|---|
| Memory (Reader/Writer), Graphe, Library, Watch, Canvas | ✅ actifs |
| Sonic Studio (autonome), Photo Lab (raw-develop réel), Asset Store | ✅ actifs |
| Chat IA local, Diagnostics/System, Mother Connect, Mother Link | ✅ actifs |
| Quant Studio | ✅ actif, lecture seule |
| Darkroom (V16), Creative Lab, Projects, Automation | ⏳ « planned » — affiché comme tel, non fictif |

## Non fait / en attente

- Installation **systemd avec sudo** : non appliquée (pas de sudo dans cette session). Commandes opérateur fournies dans rapports/POP-OS-LOCAL-QUALIFICATION.md.
- V16 Darkroom : bloqué tant que l’opérateur n’a pas revu le moteur RAW V15B.
- Scan complet du coffre FUSE sur 3230 : en cours (indexation incrémentale, ~25 min sur FUSE).
- Cloud/Coolify/IONOS : confiés au ThinkPad — non traités ici.
