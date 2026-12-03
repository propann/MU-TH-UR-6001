# ARCADE-03 — TSSR Command Encyclopedia (rapport)

Base : `feat/mother-command-arcade` @ec9ee6a. Mother Core, Sonic Studio, Cloud et réseau non modifiés.

## LOT 1 — Audit du catalogue (avant)
- 590 fiches commandes + 139 raccourcis (doc : 616/105 — écart documenté).
- **8 ids dupliqués** (Cisco, entre `ciscoSwitchCommands` et `tssrPackCommands`) → dédupliqués
  par `src/catalog/index.ts` (premier conservé, originaux préservés).
- 0 fiche vide, toutes les catégories valides, difficultés 1–3 présentes, tokens partout.

## LOT 2/3 — Enrichissement + structure
- **+28 fiches enrichies** (`tssrEnriched.ts`) : DEBIAN (apt, dpkg, systemd, journalctl, users/groups,
  chmod, lsblk, LVM, RAID, ssh, tar), services réseau (IPv6, BIND9, DHCP, routage, VLAN, nftables,
  ping, dig), Cisco (vlan, trunk, STP, sauvegarde IOS, interfaces), Windows Server (AD, GPO, SMB, DNS),
  Kali labo (nmap, wireshark, tcpdump, dhclient) — sources : TP TR9 locaux + DOCUMENTATION.md.
- Champs LOT 3 ajoutés au type (`syntax`, `system`, `example`, `expected`, `variants`,
  `commonErrors`) — optionnels, rétrocompatibles. Thème graphique et système étudié restent
  strictement séparés.
- **Après : 650 commandes, 105 raccourcis** (index central dédupliqué, utilisé par toute l'UI).

## LOT 4 — Progression
- `parcours.ts` : 4 parcours (débutant/technicien/administrateur/expert) + `revisionCiblee()`
  (sessions construites depuis les erreurs persistées du joueur). Données seules, aucune nouvelle UI.

## LOT 5 — Audio
- Sélecteur des 12 symphonies dans Réglages (lecture Strudel individuelle).
- Recette : **les 12 symphonies évaluées une par une, 0 erreur Strudel** ; fidélité documentée :
  transcriptions originales fidèles en structure/tempo relatif (BPM nominal en métadonnée).
- **STOP et mute résistent aux changements de vue** (vérifié en recette).

## LOT 6 — Validation
- `tests/catalog-validation.mjs` : **PASS — ids uniques, champs obligatoires, catégories valides,
  aucune fiche vide, aucune commande exécutée** (lecture de données uniquement).
- tsc OK, build OK, recette Chromium **12/12 PASS, 0 requête externe** (profils, audio réel,
  transitions, STOP/reprise, symphonies, hors ligne).

## Limites
- BPM des patterns en tempo relatif (cps par défaut REPL 1.0.1). Écart 616 vs 590 fiches
  documenté (le chiffre 616 incluait probablement des entrées retirées depuis).
