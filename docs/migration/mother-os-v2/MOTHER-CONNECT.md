# Mother Connect (V06B / LOT 2)

Infrastructure d'appairage réelle des machines, réutilisable par l'installateur (LOT 3). Consolide les mécanismes existants de Mother Link Go (`pairing.go`, `registry.go`) plutôt que d'en créer une seconde.

## Réutilisé de l'existant (audit Phase A)

| Mécanisme existant | Où | Réutilisation V06B |
|---|---|---|
| Identité ECDSA P-256 auto-signée par machine, empreinte SHA256, clé privée jamais transmise | `mother-link/pairing.go` (`makeIdentity`) | `IdentityStore` (TS) : même principe, manifeste signé + empreinte |
| Registre d'enrollment explicite (le réseau ne peut pas l'altérer) | `mother-link/registry.go` | `ConnectRegistry` (`connect/machines.json` 0600, écritures réservées aux routes d'appairage) |
| mTLS client par nœud, scan/probe, télémétrie, inventaire GPU | `mother-link/registry.go`, `telemetry.go`, `inventory.go` | transport mTLS assuré par l'agent Go ; V06B vérifie l'identité au niveau applicatif (empreinte épinglée) |
| Registre de capacités + file de tâches | `src/link/capabilities.ts`, `jobs.ts` (V06) | remontée de capacités via heartbeat (`capabilities`) |

## Flux d'appairage (Phase B)

```
Opérateur ──crée invitation──▶ ConnectService (TTL 10 min, usage unique, token aléatoire 24 o)
Machine ──présente certificat──▶ vérification signature + empreinte (clé privée jamais transmise)
Opérateur ──approuve explicitement──▶ machine approved
Machine ──heartbeat signé──▶ état EN LIGNE (timeout 90 s → HORS LIGNE)
Opérateur ──révoque──▶ heartbeats refusés (403), ré-appairage possible puis ré-approbation
```

- Identité unique par machine (`MOTHER_NODE_ID`, défaut `mother-core`), persistée dans `<home>/connect/` (clé 0600).
- Invitations temporaires à usage unique avec expiration (testées : expirée → 403, réutilisée → 403).
- Vérification mutuelle par empreinte de certificat épinglée au heartbeat (identité inconnue/forgée → 401/403).
- Heartbeats, détection hors ligne, reconnexion (ré-appairage + approbation), versions d'agent et capacités réelles remontées.
- **Aucune clé privée ne transite** (test : la réponse `/api/connect/status` ne contient jamais de clé privée).

## API (loopback)

`GET /api/connect/status` (identité propre + machines) · `GET|POST /api/connect/invitations` · `POST /api/connect/pair` · `POST /api/connect/machines/:id/approve` · `POST /api/connect/machines/:id/revoke` · `POST /api/connect/heartbeat` · `GET /api/connect/machines`.

## Interface Desktop

Espace **System** (`Connect.tsx`) : identité locale (id + empreinte), création d'invitations, liste des machines avec état réel (EN LIGNE/HORS LIGNE/EN ATTENTE/RÉVOQUÉE), version d'agent, empreinte, capacités, approuver/révoquer. Aucune télémétrie fictive.

## Phase D — préparation installateur

`src/link/install/manifest.ts` : manifeste versionné (schemaVersion 1, composants avec sha256 obligatoire, ports, services) + profils workstation/compute/server/edge/gateway + `planInstall` (dry-run). CLI `scripts/mother-installer.mjs` : `doctor`, `status`, `plan`, `profiles` actifs ; `install|update|rollback` **verrouillés** (manifeste signé + confirmation requis, non disponibles dans cette mission).

## Commandes futures par machine (à valider en LOT 3)

```bash
# ThinkPad / Xeon (debian-amd64), Windows (windows-amd64), Raspberry Pi (linux-arm64)
node scripts/mother-installer.mjs doctor
node scripts/mother-installer.mjs plan --manifest mother-os.json --platform <plateforme> --profile <workstation|compute|server|edge>
# puis, après validation : install (idempotent, sauvegarde + rollback prévus)
# appairage : invitation créée dans Desktop (System) → transmise hors bande → agent : pair + heartbeats
```
