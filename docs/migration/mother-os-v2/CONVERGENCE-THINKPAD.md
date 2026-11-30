# CONVERGENCE THINKPAD — état au 2026-11-30

 branche : `feat/mother-v2-first-contact`.

## Instances actives sur le ThinkPad

| Instance | Port | Rôle | État |
|---|---|---|---|
| Super IA historique (pid 533309) | 127.0.0.1:3210 + 0.0.0.0:8765 | Production historique — **non modifiée** | inchangée |
| Recette V2 | 127.0.0.1:3220 | Qualifie les évolutions | active, coffre réel monté read-only |
| Mother installé (staging) | 127.0.0.1:3230 | Instance « installée » (profil Workstation) | active, coffre réel monté par défaut, 685 fichiers indexés |
| Ollama | 127.0.0.1:11434 | Inférence locale uniquement | inchangé |

## Source documentaire de référence

`/home/azoth/GoogleDrive/SuperIA-Vault` (rclone FUSE, remote `gdrive:SuperIA-Vault`) — validé par `VAULT-AUDIT.md`, monté **lecture seule** dans 3220 et 3230. Google Drive reste la source de vérité pendant la transition ; Obsidian conserve l'écriture. Intégrité prouvée par sha256 (819 fichiers identiques avant/après).

## Capacités intégrées et qualifiées

- Mother Desktop (14+ espaces), Mother Memory + Vault Connect (montages FUSE avec disponibilité réelle, index local incrémental, coffre par défaut).
- Mother Watch : 100 flux RSS importés depuis le coffre (lecture seule).
- Chat local avec `vault_search` (lecture seule sur `~/GoogleDrive/SuperIA-Vault` par défaut) ; aucune donnée transmise à une IA distante.
- Tests : **353/353 PASS** ; recettes Chromium Memory/Watch/Vault : ALL PASS.

## Non fait / en attente

- Installation systemd réelle sur 3230 (staging manuel en cours ; commandes sudo fournies dans `THINKPAD-INSTALL-COMMANDS.sh`).
- Refresh réel des flux RSS (réseau) — en attente de validation opérateur.
- Migration des états lus/favoris RSS Dashboard (au premier refresh des flux).
- Prochaines machines (Xeon, Windows, Raspberry Pi) : kits prêts, non déployés.
