# First Contact (V18C)

Première installation physique de Mother OS V2 sur le ThinkPad Pop!_OS.

- **État** : phases A (audit initial) et B (vérification paquet + test hors Git) réalisées et documentées dans `THINKPAD-INSTALLATION.md`. **Phase C (installation physique) en attente de confirmation explicite de l'opérateur.**
- **Adresse prévue de Mother Desktop** : http://127.0.0.1:3230/desktop (port 3230, loopback, dédié à l'instance ThinkPad).
- **Instances historiques préservées** : 3210 + 8765 (pid 533309), recette 3220 — non modifiées.
- **Paquet** : `components/super-ia/distributions/mother-os_2.0.0-local_amd64.deb` (sha256 vérifié, release signé ed25519, clé épinglée `release.pub`).
- **Procédure de retour arrière** : uninstall conservant `var/`, rollback, suppression service/.desktop — voir THINKPAD-INSTALLATION.md.
- Voir aussi : `POST-INSTALL-CHECKLIST.md` (incluant le test après redémarrage physique) et `rapports/V18C-FIRST-CONTACT.md`.
