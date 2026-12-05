# RELEASE FLEET 01 — Consolidation Mother Link Windows + NOVPN (réutilisation uniquement)

Aucune nouvelle architecture : on réutilise le service SCM, les installateurs et le Control Center existants.

## Pièces existantes réutilisées
- **Mother Link Windows** : `components/mother-link/deploy/install-windows.ps1`, `enable-windows.ps1`
  (SCM `MotherLink`, delayed-auto, délais de récupération, raccourci login), `upgrade-windows.ps1`,
  binaire `mother-link.exe` avec option `-service`. **Control Center** : app WinForms existante
  (état SCM + Ollama local, télémétrie NVIDIA, actualisation 5 s, lecture seule).
- **Worker NOVPN Windows** : paquet `package-gamma` (hash vérifié, inchangé depuis 9f85e3a) ;
  création du service SCM documentée dans `README-GAMMA.md` étape 5 :
  `sc.exe create mother-cloud binPath= "<worker.exe> -config <worker.json>" start= auto`
  (démarrage avant réseau OK grâce au backoff, reconnexion qualifiée).

## Vérifications effectuées (ALPHA, 2026-12-05)
- **Séparation registres recette/prod** : fichiers distincts (`<home-prod>/connect/machines.json`
  vs `<SUPERIA_HOME recette>/connect/machines.json`) ; la recette 3250 contient les pairs de GAMMA
  faits sur la recette (mother-gamma, node-002) sans polluer la prod (mother-gamma gamma-prod-3230,
  beta-node-003) et inversement. 0 doublon par id et par empreinte des deux côtés.
- **Persistance des heartbeats** : heartbeat → écriture 0600 immédiate ; conservé après
  redémarrage complet du serveur (vérifié : lastHeartbeat 12:11:51 retenu post-restart).
- **Correspondance identités Connect ↔ NOVPN** : via libellés (ex. `gamma-node-002` → nœud NOVPN
  `node-002`) ; la cible d'une tâche NOVPN est le nodeId NOVPN, pas l'id Connect (documenté).
  Point d'attention : le certificat de BETA porte l'id par défaut `mother-core` (empreinte épinglée
  `866ec21e…`) — recommander `MOTHER_NODE_ID=mother-beta` côté BETA pour lever l'ambiguïté d'id.
- **Heartbeats automatiques** : pas de boucle auto côté agents distants (heartbeats manuelle/agent) ;
  la présence NOVPN (lastSeen frais via long-poll authentifié) reste la preuve de vie en temps réel.

## Distribution officielle
- Paquet NOVPN inchangé et hash-vérifié (voir `FLEET-RELEASE-01.txt` sur Drive) ; note de release
  déposée sur Drive pour BETA/GAMMA. Aucun nouveau binaire worker requis pour cette release.
- Rollback : `sc.exe stop/delete mother-cloud` (README-GAMMA) ; recette 3250 et tgz de prod conservés.
