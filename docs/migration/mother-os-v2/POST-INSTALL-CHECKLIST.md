# Checklist post-installation (V18C / Phase F)

À exécuter après l'installation physique et **après redémarrage physique de la machine** (test conjoint avec l'opérateur) :

- [ ] `systemctl status mother-thinkpad` actif, journaux propres (`journalctl -u mother-thinkpad`)
- [ ] Démarrage indépendant du dépôt Git (dépôt renommé temporairement → service démarre quand même)
- [ ] Arrêt/redémarrage du service : `sudo systemctl restart mother-thinkpad` → `/healthz` OK
- [ ] Mother Desktop : http://127.0.0.1:3230/desktop (200, CSP, aucun CDN)
- [ ] Identité persistante : empreinte identique avant/après redémarrage (`/api/connect/status`)
- [ ] Configuration persistante (ports, profils) ; données `var/` intactes après update/rollback
- [ ] Accès documentaire : coffre historique monté lecture seule, notes/liens/images/PDF/backlinks OK
- [ ] Raccourci graphique présent dans le menu applications
- [ ] Mise à jour testée (nouveau release manifest signé) ; retour arrière testé sans perte de données
- [ ] Services historiques inchangés : 3210, 8765 (pid 533309), 3220 (recette) toujours actifs et identiques
- [ ] 350 tests toujours verts côté développement
- [ ] Aucun trading lancé ; aucune donnée personnelle modifiée ; aucun secret dans les journaux
