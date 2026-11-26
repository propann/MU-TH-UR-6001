# MU-TH-UR — Ordre de mission Vibe / Pop!_OS
Date : 25 novembre 2026. Candidat épinglé : 8b7069df9001deb8d9a62905c608d5363bf6dd99 (feat/sonic-lab-integrated).
Décision : GO qualification locale, NO-GO production et fusion main tant que recette non validée.

## Preuves GitHub
- main : 2d3eedb5dda52a3af0b2fa629b040fa444f17f9e ; candidat 63 commits devant, aucun retard.
- https://github.com/propann/MU-TH-UR-6001/actions/runs/45606901286 : 9/9 tests Sonic, build embarqué et TypeScript réussis.
- https://github.com/propann/MU-TH-UR-6001/actions/runs/45578557128 : autre branche feat/obsidian-mcp, Quant Core et infrastructure OK, Super IA 201/202 ; ENOENT ~/.superia/obsidian-token dans le test de fermeture après échec port LAN. Ne pas extrapoler ce résultat au candidat. Diagnostiquer avec fixture temporaire et jeton factice, jamais un secret réel.
- Aucun test audio physique ni accès machine dans cet audit. Pas de release GitHub.

## 1. Inventaire et staging
Lire AGENTS.md, docs/DEPLOIEMENT.md, components/super-ia/docs/SONIC_LAB_INSTALLATION.md et SONIC_LAB_PASSATION_VIBE.md. Ce dernier contient des instructions anciennes : utiliser le nouvel installateur dédié, pas une modification improvisée de l'ancien installateur.
Identifier le dépôt, le coffre et le worktree réellement exécuté par systemctl --user cat superia-web.service. Vérifier état git et modifications locales, chemins, versions Node (>=22.5), npm, Obsidian, Ollama et espace disque. Ne pas afficher de secrets. Capturer état et santé initiale. Ne pas modifier les anciens dépôts ni lancer Quant Core.
Depuis un clone authentifié existant :
```bash
git status --short
git fetch origin
git worktree add --detach "$HOME/Projets/muthur-staging-20261125" 8b7069df9001deb8d9a62905c608d5363bf6dd99
cd "$HOME/Projets/muthur-staging-20261125/components/super-ia"
npm ci
npm test
cd integrations/sonic-repl
npm ci
node --test tests/*.test.mjs ../../tests/sonic-install.test.mjs ../../tests/sonic-bridge-v2.test.mjs
node --check src/main.js
node --check ../obsidian/superia-bridge/main.js
node build-embedded.mjs
test -s dist/sonic-engine.html
```
Exécuter étape par étape et stopper sur erreur. Conserver logs hors Git. Comparer tout échec historique à la base dans un staging distinct ; aucune régression ni échec de sécurité accepté. Vérifier aussi tests bridge, speech et trading simulé. Si correction nécessaire, branche dédiée, nouveau SHA et nouvelle qualification. Ne pas déployer un SHA non testé.

## 2. Recette hors Drive
Fermer Obsidian pour l'installation ; créer une copie de test privée hors synchronisation, contenant le plugin existant et uniquement des notes factices. Depuis components/super-ia, définir VAULT avec le chemin vérifié de cette copie.
```bash
umask 077
PLAN=$(mktemp)
node scripts/installer-sonic-lab.mjs "$VAULT" > "$PLAN"
cat "$PLAN"
```
Vérifier manuellement les quatre empreintes before contre une version connue. STOP si divergence inexpliquée. Créer un JSON privé contenant exclusivement les quatre clés main.js, styles.css, manifest.json, sonic-engine.html et leurs empreintes before approuvées (null si moteur absent). Définir EXPECTED sur ce fichier, puis :
```bash
node scripts/installer-sonic-lab.mjs "$VAULT" --apply "$EXPECTED"
```
Enregistrer le chemin backup retourné et vérifier les SHA after ; ne pas modifier data.json. Tester restauration sur copie. L'installateur n'est pas atomique face à panne ou sync concurrente.

## 3. Recette physique obligatoire
Ouvrir le coffre test. Sonic Lab : Play à faible volume, Update, Stop, fermeture = silence ; édition sans perte, requêtes tardives rejetées, absence de réseau sortant, require/process/DOM parent inaccessibles. Tester les 38 entrées actives, laisser les 5 samples désactivés. Vérifier composition Ollama, refus proposition obsolète, annulation et sauvegarde Inbox sur coffre test uniquement. Vérifier chat, voix, RAG, reconnexion, API santé/catalogue et trading readOnly/dry_run sans action financière. Si backend candidat nécessaire, le qualifier dans un environnement isolé avec configuration et données de test, sans modifier les ports ou le réseau de production.

## 4. Passage production conditionnel
Uniquement après tous les contrôles : identifier précisément les sources actuellement exécutées, sauvegarder unités systemd, configuration privée, bases via sauvegarde cohérente SQLite et coffre, vérifier restauration. Ne pas copier secrets en Git. Fermer Obsidian et suspendre les éditions/synchronisations concurrentes. Répéter plan + approbation des empreintes sur le vrai coffre, jamais réutiliser celles du staging sans vérification. Installer via script dédié. Si migration backend requise, préparer unité utilisateur avec chemin absolu vers build qualifié, préserver paramètres et secrets existants ; ne pas écraser les unités à l'aveugle. Redémarrer uniquement superia-web.service après sauvegarde et validation de l'unité ; daemon-reload seulement si unité changée. Vérifier systemctl --user is-active superia-web.service, journalctl --user -u superia-web.service -n 100, santé locale et LAN sur endpoints existants, catalogue, Obsidian, audio et trading lecture seule. Reprendre sync après validation. Aucun changement firewall/DNS ni lancement global.

## 5. Rollback
Fermer Obsidian, suspendre sync, vérifier plan.json dans backup hors coffre. Restaurer les trois anciens fichiers et l'ancien moteur s'il existait ; s'il était absent, retirer uniquement le moteur installé après vérification de son empreinte. Ne pas écraser une modification concurrente. Restaurer unité et ancien chemin backend si modifiés, redémarrer seulement le service concerné, vérifier santé et plugin précédent. Ne restaurer une base que si nécessaire après sauvegarde de l'état courant et contrôle de compatibilité. Ne jamais supprimer le coffre ni les anciens dépôts.

## 6. Rapport à restituer
SHA réellement testé et installé, version OS/Node/Obsidian/Strudel, résultats des tests complets, preuves audio et isolation, état services avant/après, chemin de backup privé, résultat rollback test, limites, décision GO/NO-GO. Aucun secret dans le rapport. Main reste intact jusqu'à recette et publication explicite.