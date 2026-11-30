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

| Machine | Plateforme | Profil |
|---|---|---|
| ThinkPad | debian-amd64 | workstation |
| Xeon | debian-amd64 (linux-server) | compute |
| Windows | windows-amd64 | workstation |
| Raspberry Pi | linux-arm64 | edge |

**Windows** : seul le cross-compile (`GOOS=windows`) et les scripts PS1 existants ont été vérifiés — **aucun test Windows réel effectué**, ne pas prétendre le contraire.
