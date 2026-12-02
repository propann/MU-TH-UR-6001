# Mother Cloud — autonomie documentaire (recette)

Branche `feat/cloud-coolify-autonomy`, dérivée de NETWORK-09B. Ne pas remplacer l'application Coolify active. NETWORK-10B @9b1f7be rapporte Alpha persistant ; intégration ultérieure, pas de changement des fichiers Alpha.

## Coolify
Créer une application de recette distincte, Docker Compose, source propann/MU-TH-UR-6001, branche ci-dessus, Base Directory /components/mother-cloud, Compose Location /docker-compose.yml. Service public unique mother-gateway:8443. Choisir un domaine de recette distinct dont le DNS et TLS sont effectivement configurés ; MOTHER_PUBLIC_HOST doit être ce nom exact sans schéma ni port. MOTHER_CLOUD_LOOPBACK_PORT=18443 (vérifier libre). MOTHER_GATEWAY_BASIC_HASH : bcrypt secret runtime uniquement. MOTHER_ALLOWED_HOSTS=mother-core. MOTHER_RAG_LEXICAL_ONLY=1. Désactiver auto-deploy jusqu'à qualification. Ne jamais associer le domaine officiel à deux applications.

Vérifier que les volumes et le nom de projet effectifs sont distincts de la production dans Coolify avant démarrage. Aucun montage du coffre réel ; données synthétiques uniquement.

## Fonctionnement
Desktop compilé en mode cloud : Memory seul, sans chat ni montage de coffre arbitraire. Le coffre natif est /state/docs (volume mother-state). /vault reste en lecture seule. Pas de PostgreSQL, MinIO ou Qdrant ajouté : moteur existant conservé. Gateway : allowlist de routes documentaires, contrôle Host et Origin exact, Basic Auth, identifiants retirés avant Core. Chat retourne 503 tant que le pont Alpha n'est pas qualifié. Aucun accès console, connect, montage, quant.

## Recette obligatoire
CI et build à vérifier ; puis créer, lire, rechercher, modifier une note, conflit SHA, versions, corbeille/restauration. Redémarrer le core sans supprimer le volume, relire la note. Tester sans Alpha. Sans authentification : 401 ; mauvaise origine ou origine absente pour écritures : 403 ; routes admin : 404 ; chat : 503 ; healthz minimal public. Tester URLs ambiguës, accès aux pièces jointes, absence de fuite d'identifiants. Vérifier le navigateur réel. Les tests ne sont pas déclarés passants avant exécution.

## Sauvegarde et rollback
Volumes distincts, jamais down -v. Le profil restic inclut désormais state et vault ; ne pas sauvegarder les bases actives sans snapshot cohérent (arrêt contrôlé du core pour première recette). Sauvegarde sur même VPS insuffisante : export chiffré hors VPS et restauration à qualifier. Aucun import Drive réel. Rollback : arrêter uniquement la recette et conserver ses volumes ; ne pas couper Tailscale Serve Alpha. La production garde son domaine et son commit actuel.

## Suite
Intégrer NETWORK-10B après revue, enrôler IONOS, qualifier TLS/ACL/credentials distincts et les interdictions d'outils du chat côté serveur avant publication. Pas de nouveau jeu ni de migration réelle avant connexion et consolidation Git.
