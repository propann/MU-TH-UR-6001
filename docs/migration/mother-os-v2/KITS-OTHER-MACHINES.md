# Kits transférables — autres machines (V18C Phase E, préparés, NON déployés)

Artefacts signés dans `components/super-ia/distributions/` (release.json + release.pub, sha256 vérifiés) :

| Kit | Fichier | Machine | Commandes (sur la machine cible) |
|---|---|---|---|
| Linux AMD64 | `mother-os_2.0.0-local_amd64.deb` | Xeon (compute) | `sudo dpkg -i <deb>` puis `sudo systemctl enable --now mother-core` ; appairage via invitation (Desktop → System) |
| Linux ARM64 | `mother-os_2.0.0-local_arm64.deb` | Raspberry Pi (edge) | idem |
| Windows AMD64 | `mother-os_2.0.0-local_windows-amd64.zip` | Poste Windows (workstation) | dézipper ; `powershell -File install-windows.ps1` (plan) puis `-Apply` en admin ; **cross-compilé uniquement, non testé réellement** |

Vérification sur chaque cible : `node bin/mother-installer.mjs doctor --manifest etc/mother-os.manifest.json --release release.json --pinned-key release.pub` puis `status`. Appairage : invitation côté serveur → `connect` → approbation → heartbeats EN LIGNE. Diagnostic : `doctor`, `status`, `journalctl -u mother-core`.

Aucun de ces kits n'a été déployé sur une machine distante.
