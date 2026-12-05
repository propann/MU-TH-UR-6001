# CATALOGUE TSSR — MOTHER Command Arcade (ARCADE-01 LOT 5)

Source : `tr9-command-arena-17-nov-2026.zip` (version documentée : **616 commandes**, **105 raccourcis**, **3 missions**).
Règle absolue : **aucune commande saisie par le joueur n'est jamais exécutée** — le jeu est un quiz/entraînement hors ligne.

## Inventaire par domaine (fichiers `src/catalog/`)

| Domaine TSSR | Fichier(s) | Couverture |
|---|---|---|
| Linux / Debian (admin, scripts, stockage) | `tssrCurriculum.ts`, `tssrExtendedCommands.ts` | `Linux Admin`, `Scripts Bash` |
| Kali / sécurité offensive | `tssrExtendedCommands.ts`, `tssrPackCommands.ts` | `Sécurité & Pare-feu`, `IA & LLM CLI` |
| Réseau, DNS, DHCP, routage | `tssrExtendedCommands.ts`, `tssrPackCommands.ts` | `Réseau & Routage` |
| Cisco IOS (switch + routeur) | `ciscoSwitchCommands.ts` | `Cisco IOS (Switch)`, `Cisco IOS (Routeur)` |
| Windows & AD, PowerShell | `tssrExtendedCommands.ts` | `Windows & AD`, `PowerShell`, `Administration Windows` |
| Virtualisation & sauvegarde | `tssrCurriculum.ts` | `Virtualisation & Sauvegarde` |
| Supervision, journaux, dépannage | `tssrCurriculum.ts` (3 missions pas-à-pas) | `Supervision & Journaux`, scénarios |
| Wireshark & analyse | `tssrPackCommands.ts` | `Wireshark & Analyse` |
| macOS, Omarchy/Hyprland, IA CLI | `shortcutsCurriculum.ts`, `tssrExtendedCommands.ts` | raccourcis 105 + `IA & LLM CLI` |

## Classement des raccourcis (`shortcutsCurriculum.ts`)
Navigation · Gestion fenêtres · Productivité · Édition ligne · Workspaces · Lanceurs · Contrôle Shell · Presse-papiers · Diagnostic.

## Commandes manquantes documentées (à compléter en lots futurs)
- Stockage avancé (LVM, RAID, `smartctl`) : absent en tant que catégorie dédiée.
- DNS/DHCP : présents dans `Réseau & Routage`, mais sans fiches dédiées `bind9`/`dhcpd`.
- Dépannage : couvert uniquement par les 3 missions scénarios, pas de fiches diagnostic isolées.
- Pare-feu avancé (`nftables`, `ufw` détaillé) : à enrichir.
