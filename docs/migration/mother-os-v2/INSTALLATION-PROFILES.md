# Profils d'installation (V18)

| Profil | Plateformes | Contenu | Ports | Cas d'usage |
|---|---|---|---|---|
| **workstation** | debian-amd64, windows-amd64 | Core + Desktop + agent Link | 3210 | Poste de travail principal |
| **compute** | debian-amd64, linux-arm64, linux-server | Core + agent + Ollama | 3210, 11434 | Nœud d'inférence (Xeon) |
| **server** | linux-server, debian-amd64 | Core + agent | 3210 | Serveur local |
| **edge** | linux-arm64 | agent seul | 3210 | Raspberry Pi (sobre) |
| **gateway** | linux-server | gateway + agent | 443 | Passerelle distante (LOT 4) |

Sélection : `mother-installer.mjs plan --profile <profil> --platform <plateforme>`. Un composant non prévu pour la plateforme est ignoré au plan (indiqué « ignoré »).

> **RC1 (2026-11-30)** : livré sur `integration/mother-os-v2` (tag `v2.0.0-rc.1`) — voir [MOTHER-V2-STATUS.md](MOTHER-V2-STATUS.md).
