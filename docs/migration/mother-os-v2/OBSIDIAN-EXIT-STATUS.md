# OBSIDIAN-EXIT-STATUS — PC fixe, 2026-12-01

## Dépendances historiques restantes (références : OBSIDIAN-EXIT-AUDIT.md, DOCUMENT-LINK-REPAIR.md)

| Dépendance | Remplacement Mother | État |
|---|---|---|
| Lecture/écriture notes | Reader + Writer (Memory) | ✅ qualifié |
| Dessin | Canvas | ✅ qualifié (7 Canvas + 2 Excalidraw du coffre, lecture seule) |
| Graphe | Graph | ✅ qualifié |
| Ressources | Library + Asset Store | ✅ qualifié |
| Veille | Watch | ✅ qualifié |
| Entrée LAN Obsidian 3210/8765 | — | ⚠️ **conservée** (autres machines / bridge historique encore utilisés) — ne pas arrêter sans dépendance connue |
| Sonic | Sonic Studio autonome `/sonic` | ✅ qualifié (iframe sandboxée, CSP, sans Obsidian) |
| Quant | Quant Studio | ✅ lecture seule, aucun trading réel |
| IA | Chat local Ollama | ✅ 100 % local |

## Liens documentaires

- ~230 liens non résolus analysés dans DOCUMENT-LINK-REPAIR.md (alias YAML, accents, espaces, ancres, références de blocs, wikilinks alias, liens relatifs, images, Canvas/Excalidraw).
- Règle : on corrige le **résolveur Mother**, jamais les documents originaux.
- Une note orpheline n’est pas une note inutile.

## Coffre

- Source officielle : `/home/azoth/GoogleDrive/SuperIA-Vault` (rclone FUSE, `gdrive:`), monté **read-only** sur 3220 et 3230.
- Garde-fou ajouté (repris ThinkPad `7691224`) : un scan sur FUSE démonté ne vide jamais l’index.
- Aucune suppression, aucune modification des originaux, aucune migration irréversible.
- Obsidian non désinstallé ; données de plugins conservées tant que non récupérées.
- Sortie Google Drive : prévue par Mother Cloud (ThinkPad) — hors périmètre de ce poste.
