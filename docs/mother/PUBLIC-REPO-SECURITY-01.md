# PUBLIC REPO SECURITY 01 — séparation documentation publique / privée (2026-12-04)

Audit P0 du dépôt public (rapport détaillé conservé **hors dépôt**, en local).
Ce document est volontairement anonymisé : aucune IP, aucun domaine, aucun email, aucun secret.

## Constats (anonymisés)

- Aucun secret cryptographique réel dans l'historique (tokens trouvés = placeholders de test ; aucune clé privée ; `.env` jamais committés, seulement des `.example`).
- CI GitHub Actions : secrets masqués, artifacts = binaires applicatifs uniquement.
- **Exposition infrastructurelle réelle** dans l'historique public : IP publiques et privées, noms de domaine et sous-domaines opérationnels, emails personnels de commit, documents d'infrastructure cloud (audit réseau, déploiement, incident response), captures d'écran d'interface montrant des contenus personnels.
- Contrainte : aucune réécriture d'historique autorisée → la fuite passée persiste ; la mitigation passe par la visibilité et la séparation documentaire.

## Règles de séparation (à appliquer)

| Classe | Exemples | Destination |
|---|---|---|
| **Publique** | README, code, architecture générique Mother, procédures d'installation génériques, changelog sans données d'infra | ce dépôt (visibilité publique) |
| **Privée « Nostromo »** | audits réseau/IONOS, inventaires d'infrastructure, rapports opérationnels avec IP/domaines, captures d'écran personnelles, plans de migration internes, tout rapport détaillé de sécurité | espace privé Nostromo dans Memory Cloud (coordination BETA) — **jamais dans ce dépôt** |

Règles de rédaction pour toute doc publique :
1. Aucune IP (publique, privée, Tailscale), aucun domaine opérationnel, aucun email personnel.
2. Aucun credential, token, clé, chemin de coffre personnel, contenu de capture d'écran nominatif.
3. Les rapports d'audit détaillés restent locaux ; seule une synthèse anonymisée peut être publiée.
4. Avant toute PR : vérifier `git diff` à la recherche de ces motifs (checklist de relecture MES 1.0).

## Actions préparées (non exécutées — autorisations requises)

1. **Visibilité du dépôt** : décision opérateur (passage en privé recommandé tant que l'historique contient les expositions ci-dessus). Aucune modification faite.
2. **Espace Nostromo dans Memory Cloud** : à coordonner avec BETA (actuellement hors ligne) pour y héberger la documentation privée ; aucun transfert effectué.
3. **Captures `docs/captures/`** : candidats au retrait du dépôt public lors d'un chantier autorisé ( conscient de l'historique Git ).
4. **GitHub Releases** : tant que le dépôt est public, n'y publier que des paquets 100 % code (vérifié pour les releases candidates) — ou passer le dépôt en privé au préalable.

## Coordination

- BETA : destinataire de l'espace Nostromo (Memory Cloud) — transmission des règles ci-dessus dès reconnexion (Taildrop actuellement indisponible côté Beta).
- GAMMA : non sollicitée.
- IONOS : non modifié.
