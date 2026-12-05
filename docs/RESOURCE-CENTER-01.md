# RESOURCE CENTER 01 — Flotte NOVPN dans Mother Desktop

## Objectif
Exposer dans Mother Desktop les machines physiques réelles, leurs ressources réelles et les
capacités NOVPN existantes (tâches, transfert de fichiers), sans nouveau protocole ni donnée fictive.

## Backend (super-ia)
- `src/link/fleet/service.ts` — `FleetService` :
  - machines = registre Mother Connect (état en ligne réel par heartbeat) + machine locale ;
  - ressources locales réelles : CPU (modèle/cœurs), RAM totale/libre, disque (statfs), modèles Ollama locaux ;
  - tâches = proxy mTLS vers l'API admin du coordinateur NOVPN (`GET /v1/admin/tasks`, `POST /v1/admin/enqueue`,
    `POST /v1/admin/cancel`, `GET /v1/admin/task`). **Le jeton admin est lu côté serveur (fichier 0600) et
    n'est jamais renvoyé au client** (testé). Validation TLS jamais désactivée.
  - permissions : une cible (`target`) doit être une machine **approuvée et non révoquée** (403 sinon, 404 si inconnue) ;
  - `file.transfer` : nom sans chemin, ≤ 64 Mo, sha256 calculée côté serveur, contenu jamais journalisé ni réémis ;
  - journal local persistant (`<controlHome>/fleet/journal.json`, 0600) des tâches émises par ce poste.
- `src/web/routes/fleet.ts` — routes `/api/fleet/overview|machines|tasks`, `POST /api/fleet/tasks`,
  `POST /api/fleet/tasks/:id/cancel`, `GET /api/fleet/tasks/:id`, `POST /api/fleet/transfer`.
  Mêmes garde-fous que `/api/connect` (loopback, webToken si configuré).
- `server.ts` — câblage lazy `fleet()`.

## Coordinateur NOVPN (mother-cloud, Go)
Extension de l'API admin existante (aucun nouveau protocole) :
- `GET /v1/admin/tasks` — liste réelle des tâches (queued/running/done/error/cancelled + chunks) ;
- `POST /v1/admin/cancel` — annule une tâche **en file** (jamais une tâche terminée : état réel) ;
- `dequeue` extrait en méthode testable ; les tâches annulées sont retirées sans exécution.

## Frontend (apps/mother-desktop)
- Nouvel espace **Resource Center** (famille SYSTEM) : `src/ResourceCenter.tsx`, enregistré dans `App.tsx`.
- Machines avec badge en ligne/hors ligne réel, ressources CPU/GPU/RAM/VRAM/disque/modèles IA,
  sélecteur de machine exécutrice (approuvées non révoquées uniquement), tâches (statut, résultat, erreur,
  annulation), transfert de fichier chiffré. Rafraîchissement 10 s.

## Tests
- `components/super-ia/tests/fleet.test.mjs` — 3 tests : overview réelle + anti-fuite jeton admin ;
  permissions par machine (non approuvée/révoquée/inconnue) + annulation réelle + liste réelle ;
  validation transfert (nom, taille).
- Suite SuperIA : 481 pass / 0 fail / 1 skip (test Ollama, moteur arrêté).
- `go test ./...` mother-cloud : OK (incl. `TestAdminListAndCancel`).

## Limites connues
- Annulation : uniquement les tâches encore en file (pas de canal push vers un worker déjà en cours) — affiché tel quel.
- Ressource GPU/VRAM/disque des machines distantes : remontées par heartbeat (capacités), sinon « — » (jamais de valeur fictive).
- Déploiement sur le port 3230 (prod) : en attente de validation opérateur (gate NET-03B/LOT 8).

## FLEET UI 01 — refonte de la vue Machines (Connect)
- `apps/mother-desktop/src/Connect.tsx` refondu : compteurs en ligne/hors ligne, carte par machine
  (icône déduite des données réelles : serveur si threads ≥ 32 / Xeon / RTX, portable si iGPU, sinon fixe),
  nom, IP (machines.json réel), OS, rôle, indicateur temps réel (poll 5 s sans rechargement),
  états distincts connectée / authentifiée / approuvée / disponible pour le calcul ;
  clic carte → détails techniques + capacités de partage ; diagnostics, certificats, approuver/révoquer
  et création d'invitation masqués dans des blocs <details>. Design system Mother Desktop réutilisé.
- Backend : `FleetService.machines()` enrichi (IP locale réelle, inventaire machines.json par libellé,
  nœuds NOVPN réels via `GET /v1/admin/nodes`) ; `computeReady = online && approved && !revoked && worker NOVPN connecté`.
- Coordinateur : `GET /v1/admin/nodes` (état réel) + `LastSeen` rafraîchi sur chaque appel authentifié
  (long-poll = preuve de vie), sinon la présence restait figée au démarrage.
- Qualification : instance dédiée (copie du vrai home prod) → 3 machines physiques réelles
  (ALPHA 192.168.2.132, BETA 192.168.2.59, GAMMA 192.168.2.128) avec OS/GPU/RAM réels et nœuds NOVPN connectés.
