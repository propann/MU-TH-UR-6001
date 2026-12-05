# RELEASE ENGINEERING 04 — audit, standardisation et procédure commune (2026-12-04)

Machine : ALPHA (100.67.97.17) · develop audité : `3f1d1a4` · prod 3230 : `bfd4f56`.
Aucun déploiement, aucune publication de release, aucune modification IONOS pendant cette mission.

## LOT 1 — Audit des mécanismes existants

### Mécanismes présents (inventaire)

| Mécanisme | Emplacement | État |
|---|---|---|
| Build local complet (Core, Desktop, Sonic, Arcade + vérification des points d'entrée) | `components/super-ia/scripts/build-local-all.mjs` | OK, utilisé pour bfd4f56 |
| Métadonnées de build (version, SHA, date, canal, dirty) | `scripts/build-info.mjs` → `dist/build-info.json`, exposé par `/healthz` et `/api/system/overview` | OK |
| Staging paquet Linux | `install/pop-os/stage-pop-os.sh` (refuse un paquet incomplet) | OK |
| Installateur Linux user | `install/pop-os/install-pop-os-user.sh` (vérifie avant/après, backup, rollback, conserve LINK_TARGETS et SONIC_LAB_DIR) | OK |
| Installateur ThinkPad | `install/thinkpad/install-thinkpad.sh` + `install-user.sh` | présent, chemin parallèle |
| Windows (Mother Link) | `components/mother-link/deploy/*.ps1` | présent, périmètre Link uniquement |
| Distributions multi-profils signées | `scripts/build-distributions.mjs` (profils workstation/compute/server/edge/gateway) | présent, non utilisé pour le paquet pop-os courant |
| CI GitHub Actions | 4 workflows : mother-ai-lab, mother-link, quant-core, sonic-lab | 13–14 checks pass sur PR #52 |
| GitHub Releases | **aucune release publiée à ce jour** (`gh release list` = vide) | canal inutilisé |
| Distribution inter-machines | Taildrop (Tailscale) + paquets locaux `~/.local/share/mother-releases/<sha>/` | fragile |
| Rollback local | `~/.local/share/mother-pop-os.bak-<ts>` (22 backups conservés) | OK |
| Déploiement Cloud | Coolify ID 8 (IONOS), build image depuis develop | suspendu (incident SSH + autorisation) |

### Causes identifiées de désynchronisation récurrente

1. **Canal unique fragile** : Taildrop dépend de la machine destinataire en ligne (Beta régulièrement offline, 502) ; paquets anciens éparpillés dans `/tmp` (921bb16, cdb2731, fcc87c2…) avec cycle de vie éphémère.
2. **Lanceur régénéré à chaque install** : perdait `SUPERIA_MOTHER_LINK_TARGETS` puis `SUPERIA_SONIC_LAB_DIR` → corrigé (commits 2532d7e, ac496b5) ; persistance vérifiée à la réinstallation bfd4f56.
3. **Deux chaînes d'installation** (pop-os / thinkpad) et une chaîne Windows séparée → procédures divergentes.
4. **Aucun canal central de vérité** : pas de release GitHub, donc pas de SHA256 de référence servable par tous.
5. **Vérification de version manuelle** : `/api/system/overview` expose version+SHA et Desktop les affiche, mais aucune comparaison à une référence distante (volontairement : pas de mise à jour automatique non autorisée).

## LOT 2 — Standardisation proposée (étude, aucune publication)

### Distribution de référence unique par version

Canal proposé : **GitHub Releases du dépôt** (le dépôt suffit, aucun nouveau service).

- Une release par SHA qualifié = tag `mother-v<version>-<shortsha>` (ex. `mother-v2.0.0-bfd4f56`), **draft** tant que l'opérateur n'autorise pas la publication.
- Assets : `mother-release-<sha>.tar.gz` + `MANIFEST-sha256.txt` (SHA256 complet) + `RELEASE-NOTES.md`.
- Métadonnées obligatoires dans le corps de la release : SHA Git complet, version des artefacts, plateformes (linux amd64 Pop!_OS/ThinkPad ; Windows = Mother Link uniquement), SHA256, date de construction, procédure d'installation, procédure de rollback.

Commandes de préparation (à exécuter UNIQUEMENT après autorisation opérateur) :

```bash
gh release create mother-v2.0.0-bfd4f56 --draft \
  --title "Mother 2.0.0 — bfd4f56" \
  --notes "SHA: bfd4f56cd25236d68a911de7df60c0495ac4d351
SHA256: 35701ae0274991da019cc6be560eecf55428f0af957a266333a256caa834cd0c
Build: 2026-12-04 · Plateformes: linux/amd64 (Pop!_OS, ThinkPad)
Install: install-pop-os-user.sh <tar.gz> --port 3230 · Rollback: restaurer ~/.local/share/mother-pop-os.bak-* le plus récent" \
  ~/.local/share/mother-releases/bfd4f56/mother-release-bfd4f56.tar.gz \
  ~/.local/share/mother-releases/bfd4f56/MANIFEST-sha256.txt
```

Téléchargement machine cible (supprime la dépendance Taildrop) :

```bash
gh release download mother-v2.0.0-bfd4f56 --pattern 'mother-release-*.tar.gz' --dir /tmp
sha256sum /tmp/mother-release-bfd4f56.tar.gz   # doit égaler le SHA256 de la release
```

### Limitation documentée : visibilité du dépôt

Le dépôt `propann/MU-TH-UR-6001` est **public** (`gh api ... .visibility` = public). Une release GitHub y est donc publique ; il n'existe pas de « release privée » sur dépôt public. Les paquets ne contiennent **aucun secret, fichier personnel, sample, photographie ou ROM** (code + assets applicatifs uniquement : icônes, musiques Arcade originales), donc une release publique est acceptable en l'état. Alternative (décision opérateur) : rendre le dépôt privé. Aucun changement effectué.

## LOT 3 — Mise à jour locale qualifiée (reproductible, exécutée sur ALPHA)

Mise à jour `3995135` → `bfd4f56` réalisée via la procédure officielle sur prod 3230 :

- Build 4/4 modules, paquet staging vérifié, install avec backup (`bak-<ts>`), rollback disponible.
- **Conservation vérifiée après réinstall** : données `var/lib/mother` (16 répertoires, 269 Mo, incl. `watch.sqlite`, coffres, assets), catalogue Mother Link (`/api/ai/nodes` : Pop!_OS online, node-002 configuré), banque Azothwave (`/api/sonic/samples/search` : 5 759 kicks), lanceur régénéré conservant `LINK_TARGETS_INSTALL` + `SONIC_LAB_DIR_INSTALL`.
- SHA servi confirmé : `/healthz` → `bfd4f56d…` ; `/api/system/overview` → version 0.20.0 + gitSha complet (affiché dans Mother Desktop, ligne « Version / SHA »).
- **Vérification de version** : la capacité d'affichage existe déjà (Desktop + API). Aucune comparaison automatique ajoutée : pas de mise à jour automatique non autorisée.

## LOT 4 — Procédure commune ALPHA / BETA / GAMMA / IONOS

### Distinction code / distribution / configuration / données

- **Code** : dépôt Git, branche `develop`, PR + CI obligatoires.
- **Distribution** : paquet `mother-release-<sha>.tar.gz` + manifeste SHA256, canal GitHub Releases (après autorisation) ou Taildrop en secours.
- **Configuration** : lanceur `~/.local/bin/mother-start.sh` (ports, `SUPERIA_MOTHER_LINK_TARGETS`, `SUPERIA_SONIC_LAB_DIR`, `SUPERIA_HOME`) — régénéré à l'installation mais persistant grâce à l'installateur.
- **Données utilisateur** : `~/.local/share/mother-pop-os/var/lib/mother/` — jamais écrasées, jamais dans les paquets ; 22 backups locaux ; sauvegardes externes (IONOS/Drive) inchangées.

### Procédure unique (toutes machines Linux)

```bash
# 1. Récupérer la distribution de référence (GitHub Releases après autorisation, sinon Taildrop)
sha256sum mother-release-<sha>.tar.gz        # == SHA256 publié
# 2. Mettre à jour
~/.local/bin/mother-stop.sh
bash install-pop-os-user.sh mother-release-<sha>.tar.gz --port 3230   # backup auto
~/.local/bin/mother-start.sh
# 3. Vérifier
curl -s http://127.0.0.1:3230/healthz        # build.sha == <sha> complet
for p in /desktop /sonic /arcade; do curl -s -o /dev/null -w "$p %{http_code}\n" http://127.0.0.1:3230$p; done
curl -s http://127.0.0.1:3230/api/system/overview   # version + gitSha
# 4. Rollback si anomalie : restaurer ~/.local/share/mother-pop-os.bak-* le plus récent, relancer
```

- **GAMMA (Windows)** : périmètre Mother Link uniquement (`components/mother-link/deploy/*.ps1`) ; non sollicité pendant cette mission.
- **IONOS** : Coolify ID 8, build image depuis le SHA de la release publiée, déploiement réservé à Beta après résolution de l'incident SSH et autorisation opérateur. Aucune IA sur IONOS.
- **BETA** : identique à Alpha (port 3230) ; transmission du paquet par GitHub Releases dès publication autorisée (Taildrop en secours quand Beta est en ligne).

## Blocages restants

- Beta hors ligne (Taildrop 502) : en attente de reconnexion ou de la publication d'une release GitHub.
- Incident SSH IONOS (87.106.53.52, clé refusée) : en attente opérateur.
- Dépôt public : décision opérateur requise avant toute release (contenu vérifié sans secret ni donnée personnelle).
