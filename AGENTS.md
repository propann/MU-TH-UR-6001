# Consignes du dépôt unifié

Ce dépôt privé rassemble les composants du projet, avec autorisation explicite
d’Azoth le 21 novembre 2026. Leur source est dans `components/` ; modifier cette
source, pas les liens `services/`. Lire les consignes du composant concerné.

Préserver les modifications utilisateur. Travailler sur une branche ; publier
sur main uniquement lorsqu’Azoth le demande. Aucun effacement d’un ancien dépôt
ni réécriture d’historique n’est nécessaire pour cette migration.

Ne jamais versionner secrets, `.env` réels, identifiants REST, modèles, bases,
historiques de chat, sauvegardes ou caches. Les notes du coffre Drive restent
hors Git par défaut. Toute demande ultérieure d’archivage de notes doit recevoir
un filtrage spécifique ; Drive reste la source de synchronisation du coffre.
Les brouillons IA ne vont que dans Inbox/, sans écraser les conflits.

Quant Core : lecture seule depuis le bridge, aucune commande financière pendant
les tests, dry-run conservé. Ne jamais démarrer tous les services pour un test.
Commentaires et documentation opérateur en français, contrôles les plus ciblés
possibles, Bash syntax-check et `git diff --check` avant publication.

## Frontières de l'architecture — décision du 28 novembre 2026

Obsidian + SuperIA Bridge est la finalité utilisateur. Mother Link est uniquement le transport et la supervision des moteurs IA locaux. Mother/SuperIA orchestre les capacités ; Sonic Lab, Quant Core et Az-N8N gardent leurs responsabilités et leurs recettes propres. Aucune inférence IA externe, même gratuite, ni fallback cloud dans la cible. Préserver les données historiques et les protections indépendantes lors du retrait des anciens adaptateurs. Ne pas mélanger les chantiers ni déclarer qualifié un module non testé physiquement. Lire docs/mother/CONTRATS-MODULES.md et docs/mother/PLAN-LIVRAISON-2026-11-28.md avant toute intégration transversale.

## Finalité Mother OS V2 (30 novembre 2026)
Environnement numérique personnel de travail, de connaissance, de création et d'ingénierie. Obsidian est remplacé progressivement par Mother Memory (V08) ; le bridge reste disponible pendant la transition et Google Drive n'est la référence des notes que durant cette transition — Mother devient ensuite autonome dans la gestion de ses données. Nouvelles applications : Asset Store (V14), Photo Lab (V15), Darkroom (V16), Creative Lab (V17). Voir docs/migration/mother-os-v2/ROADMAP-MOTHER-V2.md. Originaux numériques jamais en Git. Invariants inchangés : inférence 100 % locale, Quant read-only/dry-run, mTLS Mother Link, auth LAN, Tool Guard.

**RC1 publiée le 30 novembre 2026** : `integration/mother-os-v2` + tag `v2.0.0-rc.1`. 353/353 tests, smokes Chromium OK, coffre SuperIA-Vault monté lecture seule (sha256 vérifiés). Voir docs/migration/mother-os-v2/MOTHER-V2-STATUS.md. Ne pas fusionner main/develop ; ne pas déclarer V2 stable.

**Addendum architectural (2026-12-01)** : Mother Cloud rejoint officiellement Mother OS V2 (objectif : remplacer progressivement Google Drive par notre infrastructure privée, accessible depuis Internet, connectée à toutes nos machines). Nouvelle roadmap : RC2 = Knowledge Studio + indépendance Obsidian (publiée, tag `v2.0.0-rc.2`) ; **RC3 = Mother Cloud, Coolify, Gateway, réseau privé** ; RC4 = Mother Storage, Asset Store, synchro, sortie Google Drive ; RC5 = connexion machines + calcul distribué réel ; RC6 = Photo Lab/Darkroom/créatif ; RC7 = Engineering + Quant ; V2.0 = qualification générale. Numéros de missions historiques (V01–V18, LOT 1–4) conservés avec correspondance dans ROADMAP-MOTHER-V2.md. Études : branche `feat/mother-private-cloud-study`. Aucun déploiement IONOS ni modification des services Coolify existants avant validation opérateur.
