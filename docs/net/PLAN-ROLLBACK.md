# PLAN DE ROLLBACK GLOBAL — NET-01/NET-01B (2026-12-04)

Toutes les modifications effectuées sont réversibles. Backups centralisés :
`~/.config/systemd/user/backup-conf-legere-20261204/` (unit superia-web.service,
6 drop-ins originaux, azoth.target, connections.json.bak).

## 1. Procédures de retour arrière (testées quand souligné)

| Modification | Rollback | Test |
|---|---|---|
| Conf légère superia-web (drop-in `10-conf-legere.conf`, unit édité, azoth.target réduit) | `cp backup-conf-legere-20261204/superia-web.service ~/.config/systemd/user/ ; cp backup-conf-legere-20261204/superia-web.service.d/*.conf ~/.config/systemd/user/superia-web.service.d/ ; cp backup-conf-legere-20261204/azoth.target ~/.config/systemd/user/ ; systemctl --user daemon-reload && systemctl --user restart superia-web.service` | à qualifier en recette |
| `tailscale accept-dns=false` | `tailscale up --accept-dns=true --hostname=mother-alpha` | ✅ testé (config A mesurée en NET-01), puis retour à B |
| `tailscale down` (test C) | `tailscale up --accept-dns=false --hostname=mother-alpha` | ✅ testé |
| 11 connexions IA `enabled:false` | `cp backup-conf-legere-20261204/connections.json.bak ~/.superia/connections.json` **+** lever la politique local-first (`store.ts` force `enabled:false` au chargement pour l'externe ; réactiver = éditer + `SUPERIA_ALLOW_REMOTE=1` + validation humaine) | à qualifier |
| Cibles distribuées/Quant retirées du démarrage | restaurer les drop-ins `zz-mother-link.conf`, `98-mother-distributed.conf`, `40-mother-quant.conf` depuis le backup + daemon-reload + restart | à qualifier |
| `resolvectl mdns/llmnr wlp7s0 yes` (runtime) | `resolvectl mdns wlp7s0 no ; resolvectl llmnr wlp7s0 no` | ✅ runtime, non persistant |
| Services user arrêtés (ollama, mother-*, brave) | `systemctl --user start <unit>` (réactivation manuelle, ils sont aussi `disable` → `enable` d'abord si boot souhaité) | — |
| Conteneurs Docker arrêtés (8) | `docker start <nom>` (données dans les 3 volumes préservés) | — |
| Instance V2 mother-pop-os arrêtée | restaurer dernier `~/.local/share/mother-pop-os.bak-*` (champ `rollback` in `etc/INSTALLED.json`) | — |
| UFW (si activé plus tard) | `sudo ufw disable` (état initial documenté : ENABLED=no) | à préparer avant activation |
| nftables mother_link | `sudo nft delete table inet mother_link` (fichier source `~/mother-link-firewall.nft` conservé) | — |
| Réservation DHCP (si posée) | la retirer sur la box | — |

## 2. Principes

- Toujours un backup daté avant modification (`backup-conf-legere-20261204` = modèle).
- Jamais de `reset --hard` / `clean -fdx` / force-push / prune docker / suppression
  de modèles ou de clones sans validation écrite de l'opérateur.
- Une seule modification réseau par fenêtre, recette entre chaque.
- Production (3210/8765/8767) jamais arrêtée pendant les audits NET-01/NET-01B ✅.
- Rollback testé = commande exécutée puis état vérifié (ss/systemctl/curl).
