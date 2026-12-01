# STORAGE-SYNC — architecture documentaire v2 (révision session 6, LOT 4)

Date : 2026-12-01. Branche `integration/mother-cloud-rc2`.
Orientation retenue : **IONOS (Mother Storage) devient l'autorité d'écriture du coffre
documentaire principal** — notes Markdown, dessins, petits documents — afin qu'ils restent
accessibles même quand les machines domestiques sont éteintes. Les **fichiers volumineux
et originaux RAW restent sur le stockage domestique** (PC RTX / Xeon).

## Principes

- **Une seule autorité d'écriture** : le cloud pour le coffre documentaire ; les postes
  domestiques travaillent via cache local + écriture versionnée.
- **Ne jamais synchroniser directement les bases SQLite actives** (index, sessions) :
  l'index est reconstruit localement à partir du coffre (scan incrémental existant).
- **Restic ne remplace pas un moteur de synchronisation** : restic = sauvegardes
  versionnées chiffrées (profil `backup`), restauration, pas de sync live.
- Google Drive reste intact pendant toute la transition (montage read-only, aucune
  modification des originaux).

## Contrat d'API documentaire (à implémenter côté core, Phase 2)

| Exigence | Mécanisme |
|---|---|
| API authentifiée | sessions signées par identité (Phase 2 gateway), scopes lecture/écriture |
| Écriture versionnée | chaque write crée une révision (hash contenu + auteur + date) |
| Verrouillage optimiste | `If-Match: <hash>` sur update ; conflit → 409 + copie de conflit conservée |
| Gestion des conflits | merge 3-way pour le texte, renommage `*.conflict-<node>-<ts>` sinon |
| Cache local | chaque poste garde une copie locale (hors ligne) + file de synchro |
| Travail hors ligne | écriture locale en attente, rejouée à la reconnexion |
| Sauvegardes indépendantes | restic chiffré (rétention 7j/4sem/6mois) + snapshots VPS |
| Restauration réelle | procédure testée : `restic restore --target` + rescan + vérification hash |

## Répartition des contenus

| Contenu | Autorité | Stockage |
|---|---|---|
| Notes Markdown, dessins, petits PDF/office (< ~10 Mo) | **Mother Storage (IONOS)** | volume `mother-vault` + restic |
| RAW photo, gros médias, binaires volumineux | stockage domestique | PC RTX / Xeon, référencés par chemin, jamais transités par le cloud |
| Index, sessions, watch/veille SQLite | chaque poste (local) | jamais synchronisés |
| Clés WireGuard, identités, secrets | volume `wg-config` / secrets Coolify | jamais dans le coffre |

## Transition depuis Google Drive (voir GOOGLE-DRIVE-EXIT-PLAN.md)

1. Phase 1 : cloud en **lecture seule** (miroir du coffre Drive) — recette.
2. Phase 2 : cloud = autorité d'écriture ; postes en synchro versionnée ; Drive conservé
   en read-only le temps de la fenêtre de sécurité.
3. Phase 3 : retrait de Google Drive sans perte ni interruption (copies locales hors ligne
   conservées sur chaque poste).

Aucun contenu réel migré à ce jour : tests effectués uniquement avec des documents
synthétiques (`/home/azoth/.mother-thinkpad/synth-vault`).
