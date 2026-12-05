# DEPLOYMENT-PROFILES — NOSTROMO-04C LOT 8

Une seule base de code (cible P1 : `develop` pour l'intégration, `main` pour le stable), des profils d'installation activés par configuration machine. Aucun code dupliqué par OS.

| Profil | Cible | Capabilities activées | Notes |
|---|---|---|---|
| `workstation` | PC fixe Pop!_OS, ThinkPad | tous les ateliers (Desktop, Memory, Reader/Writer/Canvas/Graph/Library, Sonic, Photo Lab, Darkroom, Creative Lab, Asset Store, Quant lecture seule) | install utilisateur sans sudo OU systemd ; ports 3230 (permanent) / 3250 (recette isolée, vérifier la configuration réelle) |
| `cloud` | VPS IONOS derrière Coolify | gateway Caddy TLS, core en conteneur bind 127.0.0.1, opt-ins `MOTHER_ALLOWED_HOSTS` + `MOTHER_ALLOW_NON_LOOPBACK=1`, healthchecks. **Stockage photographique INTERDIT** : config obligatoire `MOTHER_MACHINE_PROFILE=cloud` + `MOTHER_PHOTO_STORAGE=deny` (refus 403 côté API des imports/traitements photo ; Mother Memory non affecté) | SHA qualifié et approuvé ; vérifier la configuration Coolify avant tout changement |
| `mobile` | smartphone | client Mother Link + PWA, accès authentifié via transport qualifié ; aucun retrait de VPN implicite | aucune API admin exposée |
| `gpu-worker` | PC Windows RTX / Xeon | workers de calcul (Photo Lab RAW, IA distribuée) via Mother Link mTLS | mesure réelle des perfs, pas de supposition GPU |
| `edge` | Raspberry Pi 5 ARM64 | stockage documentaire local futur (Mother Storage), asset store | build ARM64 requis |
| `headless` | serveurs sans écran | core + API uniquement, sans UI desktop | systemd, logs journald |

## Implémentation

- La sélection du profil se fait à l'installation (variables d'environnement + options CLI), pas par branche.
- Les capacités non disponibles sur une machine doivent être **affichées comme telles** dans System (pas de faux indicateurs).
- Mise à jour : sauvegarde automatique `.bak-*` + rollback testé avant toute mise à jour permanente.
