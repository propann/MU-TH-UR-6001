# LIBRAW-PACKAGING — V15B LOT 1

Date : 2026-12-01.

## Choix retenu : libraw-wasm (npm, ISC)

- **WASM précompilé embarqué** (`libraw.wasm` ~2 Mo dans le paquet npm) : aucune compilation
  chez l'utilisateur final, aucune dépendance système, reproductible (le wasm est versionné).
- Licence **ISC** (LibRaw lui-même LGPL/CDDL dual — la build WASM est distribuée sous ISC par
  l'auteur du binding ; dépendance déclarée et auditable via npm).
- Portabilité : fonctionne en Node (worker_threads) et navigateur (Worker natif) ; binaires
  wasm indépendants de la plateforme → Linux AMD64/ARM64, Windows, macOS sans recompilation.
- Alternative écartée : libraw natif (apt `libraw-bin`) → exige sudo/compilation, non portable
  Windows ; exécutable compagnon `dcraw_emu` → même contrainte. Worker isolé retenu :
  thread WASM dédié + processus fils pour le job (double isolation).

## Distribution

- `optionalDependencies` : si `libraw-wasm` absent (paquet minimal), `raw-develop` reste
  indisponible et déclaré comme tel — jamais simulé.
- .deb Mother : le paquet embarque `node_modules/libraw-wasm/dist/*` (wasm inclus) ou déclare
  la dépendance optionnelle ; install sans sudo testé (mode `install-user.sh`).
- Exécution distante via Mother Link (RC5) : le worker tourne localement d'abord ; aucune
  ouverture réseau ajoutée ici.
