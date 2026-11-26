# Installation Sonic Lab — mode contrôlé
Fermer Obsidian et arrêter les autres éditions synchronisées. Construire le moteur dans integrations/sonic-repl : npm ci ; node build-embedded.mjs.
Depuis components/super-ia :
node scripts/installer-sonic-lab.mjs "/chemin/du/coffre" > /tmp/sonic-plan.json
Examiner les quatre paires d'empreintes before/after, comparer les fichiers installés à la version connue et contrôler git status. Ne pas approuver une divergence inconnue. Créer un JSON d'approbation avec les quatre clés main.js, styles.css, manifest.json, sonic-engine.html et leurs objets {before,after} (before null pour moteur absent). Copier uniquement le champ plan du JSON après revue, sans générer une approbation automatique d'une divergence inconnue. L'ancien format before seul est désormais refusé. Puis :
node scripts/installer-sonic-lab.mjs "/chemin/du/coffre" --apply /tmp/sonic-expected.json
Le script sauvegarde hors coffre, vérifie avant chaque remplacement, tente de restaurer les fichiers déjà remplacés en cas d'erreur. Il ne garantit pas une transaction atomique face à une panne système ni à une synchronisation concurrente. Ne touche pas data.json. Si restauration incomplète, fermer Obsidian, examiner plan.json et restaurer manuellement les fichiers depuis la sauvegarde après vérification. Tester d'abord sur copie locale hors Drive. Aucun déploiement automatique.


## Procédure V1 reproductible

Vérifier la branche et l'absence de modifications locales à écraser. La version candidate fonctionnelle est c6d0768 ; les commits documentaires ultérieurs ne changent pas le moteur.

```bash
cd ~/MU-TH-UR-6001
git status --short
git pull --ff-only origin develop
git log -1 --oneline
cd components/super-ia/integrations/sonic-repl
npm ci
node --test tests/*.test.mjs ../../tests/sonic-install.test.mjs ../../tests/sonic-bridge-v2.test.mjs
node build-embedded.mjs
```

Exécuter le test navigateur selon [Dépannage](SONIC_LAB_DEPANNAGE.md). Fermer Obsidian et suspendre la synchronisation du coffre. Depuis components/super-ia :

```bash
export VAULT="$HOME/GoogleDrive/SuperIA-Vault"
node scripts/installer-sonic-lab.mjs "$VAULT" > /tmp/sonic-plan.json
cat /tmp/sonic-plan.json
```

Seulement après revue des empreintes et de la cible :

```bash
jq '.plan' /tmp/sonic-plan.json > /tmp/sonic-expected.json
node scripts/installer-sonic-lab.mjs "$VAULT" --apply /tmp/sonic-expected.json
obsidian >/tmp/obsidian-sonic.log 2>&1 &
```

La sortie changed:true indique des remplacements effectués ; backup désigne le dossier hors coffre. changed:false peut signifier fichiers déjà identiques. Vérifier la recette avant réactivation de la synchronisation. Ne pas remplacer data.json, ne pas changer les réglages réseau.

## Retour arrière

Fermer Obsidian, suspendre sync, identifier la sauvegarde de la version immédiatement précédente dans ~/.superia/sonic-backups. Examiner son plan et vérifier SHA-256 des fichiers sauvegardés avant copie. Restaurer uniquement les quatre artefacts concernés ; si un fichier était absent avant installation, appliquer le plan correspondant après vérification, jamais une suppression globale. Conserver les notes Strudel et data.json. Relancer puis vérifier le son. La sauvegarde du plugin n'est pas la sauvegarde du coffre musical.
