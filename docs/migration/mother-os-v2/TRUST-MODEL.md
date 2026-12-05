# TRUST-MODEL — modèle de confiance Mother (LINK-SECURITY-01, 2026-12-01)

## Principes

1. **Identité cryptographique par machine**, jamais partagée : certificat `MOTHER IDENTITY` signé, empreinte SHA256 épinglée (un autre cert pour le même id est refusé — testé).
2. **Aucune confiance basée sur l'IP** : une adresse joignable n'est ni authentifiée ni autorisée.
3. **Enrôlement explicite** : invitation à usage unique + TTL → appairage (cert vérifié) → **approbation opérateur** → heartbeats acceptés. Avant approbation, tout heartbeat est refusé (403, testé).
4. **mTLS** côté transport LAN (8767/8766 peer-only) ; **HTTPS sortant + basic auth (recette)** côté Cloud, transition sessions signées prévue (LOT 8).
5. **Autorisation par capacité et permission** : une machine connectée n'obtient pas tous les droits — le worker sélectionne selon `capabilities` + `permissions` et échoue proprement sinon (testé).
6. **Révocation** : heartbeats refusés immédiatement, machine offline (testé). Rotation/expiration : voir CERTIFICATE-LIFECYCLE.md.
7. Clés privées : jamais servies par l'API, jamais dans Git, jamais copiées entre machines.

## Niveaux de confiance

| Niveau | Critère | Conséquence |
|---|---|---|
| Connue | dans un registre | visible seulement |
| Joignable | réseau OK | peut recevoir une invitation |
| Authentifiée | cert + empreinte vérifiés, approuvée | heartbeats acceptés, en ligne |
| Autorisée | permissions explicites par capacité | peut exécuter des tâches de ces capacités |
