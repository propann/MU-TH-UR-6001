# INCIDENT-RESPONSE — réponse à incident (LINK-SECURITY-01, 2026-12-01)

## Secret exposé (capture, log, chat)
1. Ne jamais répéter/imprimer le secret.
2. **Révoquer** immédiatement : machine → `/api/connect/machines/:id/revoke` ; credential cloud → rotation du basic auth (hash bcrypt régénéré côté opérateur) ; jeton API Coolify → révocation UI.
3. **Préserver l'accès aux sauvegardes AVANT rotation** : vérifier `restic snapshots` avec l'ancien `RESTIC_PASSWORD` avant de le changer.
4. Rotation restic : nouveau mot de passe, re-chiffrement au prochain backup ; l'ancien archivé hors ligne 0600 puis détruit après vérification des snapshots.
5. Journaliser l'incident (date, vecteur, périmètre, actions) sans le secret.

## Machine compromise / perdue
1. Révocation côté nœud d'accueil (heartbeats refusés instantanément).
2. Purge du registre ; côté machine, destruction de la clé privée d'identité.
3. Re-enrôlement avec nouvelle identité si la machine revient.

## Certificat expiré / révoqué
Heartbeats → 403 ; reconnexion propre après ré-enrôlement ; aucune dégradation silencieuse.

## Tâche interrompue / worker saturé
File persistante : la tâche reprend au prochain `claim` ; timeout → failed avec erreur explicite ; saturation → sélection selon charge (`load`), sinon refus propre.

## Fuite de données suspectée
Arrêter les heartbeats du nœud concerné, révoquer, auditer les logs (jamais de secrets dans les logs), restaurer depuis restic si besoin. Aucun trading réel, aucun ordre émis depuis un nœud compromis.
