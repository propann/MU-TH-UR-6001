# COOLIFY — déploiement Mother Cloud (FIX-CLOUD-01)

Date : 2026-12-01. Branche `feat/mother-cloud-coolify`.
**Stack qualifiée localement en simulation Coolify** (clone frais, Base Directory, build-time.env
sans secrets, restart cycles, persistance volumes) — rapport complet :
`docs/mother-cloud/rapports/FIX-CLOUD-01.md`. **Déploiement IONOS effectué par l'opérateur.**

## Configuration exacte à saisir dans Coolify

Projet dédié (ne pas toucher au projet azoth.cloud/SEVE) → **Nouvelle application** :

| Champ | Valeur |
|---|---|
| Nom | `mother-cloud` |
| Type | Docker Compose |
| Source | `github.com/propann/MU-TH-UR-6001` |
| Branche | `feat/mother-cloud-coolify` |
| **Base Directory** | `/components/mother-cloud` |
| **Docker Compose Location** | `/docker-compose.yml` |
| Domaine | `mu-th-ur-6001.duckdns.org` (DNS A → 87.106.53.52 vérifié) ; TLS Let's Encrypt auto via Traefik/Coolify |

## Variables (cases Coolify exactes)

| Key | Valeur | Buildtime | Runtime | Literal | Multiline | Secret |
|---|---|---|---|---|---|---|
| `MOTHER_ALLOWED_HOSTS` | `mother-core` (+ domaine si accès direct) | oui | oui | non | non | non |
| `MOTHER_RAG_LEXICAL_ONLY` | `1` | oui | oui | non | non | non |
| `WG_SERVERURL` | `wg.invalid` (défaut sûr) | oui | oui (profil vpn) | non | non | non |
| `WG_SERVERPORT` | `51820` | oui | oui (profil vpn) | non | non | non |
| `WG_PEERS` | `thinkpad,node-001,node-002` | oui | oui (profil vpn) | non | non | non |
| `MOTHER_GATEWAY_BASIC_HASH` | hash bcrypt (`caddy hash-password`) | **NON** | oui | non | non | **OUI** |
| `RESTIC_PASSWORD` | mot de passe restic | **NON** | oui (profil backup) | non | non | **OUI** |

Règles : le compose s'interpole et se construit **sans aucun secret** (build-time.env public
suffisant — vérifié). Aucun mot de passe par défaut ; les entrypoints refusent de démarrer
proprement si un secret manque (testé). Ne jamais cocher Buildtime sur un secret. Si un secret
transite par un fichier `.env`, échapper les `$` en `$$` (compose interpole les .env).

## Procédure de (re)déploiement

1. Vérifier branche + Base Directory + Compose Location + domaine ci-dessus.
2. Poser les variables (matrice ci-dessus), secrets en Runtime only.
3. **Deploy** (jamais de `down -v` ; volumes `mother-vault/state/backups/wg-config` conservés).
4. Vérifier : gateway/core/storage healthy, aucun `Restarting` ; `https://mu-th-ur-6001.duckdns.org/healthz`
   → 200 (via Traefik) ; `/desktop` → 401 sans auth, 200 avec basic auth.
5. Accès recette privé : `ssh -i ~/.ssh/id_ionos_mother -L 8443:127.0.0.1:8443 <user>@87.106.53.52`.

## Profils optionnels (hors chemin critique)

- `vpn` : mother-relay (WireGuard). Aucun port UDP publié sans validation pare-feu opérateur.
- `backup` : restic-backup (à la demande / planifié).

## Rollback

Redeploy du commit précédent (voir `git log feat/mother-cloud-coolify`) ; volumes conservés.
Restauration coffre : `docs/mother-cloud/BACKUP-RESTORE.md`. Ne jamais supprimer de volumes.

## Interdictions

Aucun secret publié ; pas de modification des autres apps Coolify ni du pare-feu VPS ;
pas de migration Google Drive (coffre read-only en recette) ; pas de `down -v` en production ;
données synthétiques uniquement pour la recette.
