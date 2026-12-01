# THINKPAD — réseau Mother (session 4, 2026-12-01)

Branche `workstation/thinkpad-v2` (depuis `afff873`). Aucun scan large : diagnostic par documentation + API déclarées + sondes TLS ciblées.

## A — Topologie réelle identifiée (corrige l'hypothèse 8766)

| Élément | Adresse/port | Rôle | Source |
|---|---|---|---|
| node-001 (serveur commun Linux, RTX 3060 Ti 8 Go) | **192.168.2.132:8767 mTLS** (TLS 1.3, `RequireAndVerifyClientCert`) | agent mother-link, `Listen 192.168.2.132:8767` après déplacement depuis 8766 (conflit docker-proxy) | `components/mother-link/deploy/RECETTE-RC2.md` |
| 192.168.2.132:8766 | nginx/FreqUI (`/healthz` → `frequi-azoth`) | **console Quant lecture seule** — PAS mother-link | sonde HTTP directe |
| 192.168.2.132:8765 | HTTP SuperIA mode `obsidian` | entrée API + **routeur** (`router: "mother-link"`) vers les nœuds | `/ia/api/ai/nodes` |
| node-002 (Windows, RTX 4060 Ti 16 Go) | **192.168.2.128:8766 mTLS** | agent mother-link Windows | `RECETTE-RC1.md`, tests |

Accessibilité depuis le ThinkPad (192.168.2.59) :

- `132:8767` → **filtré** (hang) : firewall de .132 limité au peer Windows, par design — **non contourné**.
- `128:8766` → fermé/filtré depuis le ThinkPad.
- `132:8765` → **ouvert et utilisé** : c'est le chemin autorisé. Le ThinkPad est donc déjà connecté au réseau Mother **via le routeur 8765** (node-001 route vers node-002 en mother-link).

L'API `/ia/api/ai/nodes` déclare : Pop!_OS (RTX 3060 Ti, 7 modèles) + node-002 (RTX 4060 Ti, 9 modèles, `transport: "mother-link"`, `state: online`, télémétrie GPU réelle).

## B — Appairage node-002 : état

Préparé (session 3, `THINKPAD-PAIRING-NODE002.md`) : identité `thinkpad-core` (empreinte `db87b0a9…d0298`), identité Connect `mother-core` (`f23d6f59…`), invitations TTL 10 min. **Liaison mTLS directe ThinkPad↔node-002 non réalisable sans règle firewall côté .128/.132** → ordre de mission séparé rédigé (`MISSION-SERVEUR-COMMUN.md`) pour l'opérateur du serveur commun. En l'absence de cette règle, le routage par 8765 reste le canal effectif et sécurisé. Aucune clé privée copiée, aucune protection contournée.

## C — Qualification IA distribuée (via 8765, chemin autorisé)

| Test | Résultat |
|---|---|
| `huihui_ai/qwen3-abliterated:4b-v2` (réside sur node-002) | node **node-002**, total 11 376 ms, **52,89 tok/s**, 2 513 tokens, réponse OK |
| `qwen3:14b` (node-002) | node-002, total 19 144 ms, **23,5 tok/s**, réponse correcte (TCP vs UDP) |
| `model:"auto"` | routage auto → node-002 / qwen3:8b, 13 883 ms, 20,73 tok/s |
| modèle inconnu | erreur propre : « Aucun nœud local validé et disponible pour ce modèle. » |
| ThinkPad local (référence) | qwen2.5:3b CPU : 11,59 tok/s ; gemma2:9b : 4,06 tok/s |

**Comparaison** : node-002 (RTX 4060 Ti) ≈ 2× à 4,5× plus rapide que le CPU du ThinkPad en tok/s ; node-001 (RTX 3060 Ti) intermédiaire. Le routage auto choisit un nœud disponible ; si un nœud tombe, `acquire` tente le candidat suivant (code `ChatNodePool`) et l'API signale `online:false`/`degraded` — test de panne non déclenché (nœuds sous contrôle opérateur).

Aucun document personnel envoyé hors des machines autorisées (les requêtes de test sont des phrases neutres ; le RAG côté serveur reste lexical local).

## D — Installation utilisateur (conservée)

- Install `~/.local/mother-thinkpad` + lanceur `~/.local/bin/mother-thinkpad-start.sh` **idempotent** (vérifié : « Mother déjà actif sur 3230 — rien à faire », rc 0, pas de double instance).
- Autostart `~/.config/autostart/mother-thinkpad.desktop` **validé** (`desktop-file-validate` OK) → démarrage à l'ouverture de session ; ne démarre que si 3230 libre (coexiste avec un futur service systemd).
- Identités/config (`~/.mother-thinkpad/`) préservées ; mise à jour RC2 : procédure prête (`THINKPAD-RC2-UPDATE.md`), aucun tag RC2 publié à ce jour.
