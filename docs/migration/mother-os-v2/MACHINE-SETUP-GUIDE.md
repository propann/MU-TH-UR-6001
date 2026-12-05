# Guide de mise en place par machine (V18)

Commandes à exécuter **sur chaque machine cible**, après autorisation opérateur (aucune exécutée dans cette mission) :

```bash
# 1. Paquet (depuis les artefacts locaux produits)
#    Linux amd64 :  sudo dpkg -i dist/artifacts/mother-link_2.0.0-local_amd64.deb
#    Linux arm64 :  sudo dpkg -i dist/artifacts/mother-link_2.0.0-local_arm64.deb
#    Windows :      dézipper mother-link_2.0.0-local_windows-amd64.zip puis
#                    powershell -File install-windows.ps1   (plan d'abord, -Apply ensuite, admin requis)

# 2. Vérification
node components/super-ia/scripts/mother-installer.mjs doctor --manifest install/mother-os.manifest.json --release dist/artifacts/release.json
node components/super-ia/scripts/mother-installer.mjs status --manifest ... --target /opt/mother

# 3. Appairage (invitation créée dans Desktop → System côté serveur, transmise hors bande)
node components/super-ia/scripts/mother-installer.mjs connect --manifest ...
# côté serveur : approuver dans System ; heartbeats → EN LIGNE
```

| Machine | Plateforme | Profil | Paquet |
|---|---|---|---|
| ThinkPad | debian-amd64 | workstation | `distributions/mother-os_2.0.0-local_amd64.deb` |
| Xeon | debian-amd64 (linux-server) | compute | idem |
| Windows | windows-amd64 | workstation | `distributions/mother-os_2.0.0-local_windows-amd64.zip` |
| Raspberry Pi | linux-arm64 | edge | `distributions/mother-os_2.0.0-local_arm64.deb` |

**Windows** : seul le cross-compile (`GOOS=windows`) et les scripts PS1 existants ont été vérifiés — **aucun test Windows réel effectué**, ne pas prétendre le contraire.

## Phase D — Plan d'installation ThinkPad (à valider par l'opérateur, NON exécuté)

1. Vérifier ports libres (3210/8765/3220 déjà utilisés par les instances existantes — ne pas les toucher) : utiliser un nouvel emplacement `/opt/mother-thinkpad` et des ports disponibles.
2. `sudo dpkg -i mother-os_2.0.0-local_amd64.deb` (vérification signature via `--pinned-key distributions/release.pub`).
3. `mother-first-run.mjs --profile workstation --data-dir /opt/mother-thinkpad/var/lib/mother` (mode plan d'abord).
4. Appairage via invitation (Desktop → System côté serveur).
5. `systemctl status mother-core mother-link` ; Desktop sur `http://127.0.0.1:<port>/desktop`.
6. Retour arrière : `uninstall` conserve `var/` (données historiques intactes).

> **RC1 (2026-11-30)** : livré sur `integration/mother-os-v2` (tag `v2.0.0-rc.1`) — voir [MOTHER-V2-STATUS.md](MOTHER-V2-STATUS.md).
