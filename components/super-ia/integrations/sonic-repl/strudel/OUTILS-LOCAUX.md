# Outils locaux Sonic Lab

## Point d'entrée
Depuis le worktree de test, dans components/super-ia/integrations/sonic-repl, Node 22, npm ci. Ne pas installer le plugin avant la qualification.

## Inventaire des commandes
| Commande | Fonction | Écriture |
|---|---|---|
| node scripts/configure-instruments.mjs | Vérifier les quatre WAV percussions et calculer SHA-256 | Aucune |
| node scripts/configure-instruments.mjs --apply | Créer le manifeste local | instrument-aliases.json, création exclusive |
| node scripts/qualify-piano.mjs | Analyse spectrale et convention MIDI | Aucune |
| node scripts/configure-piano.mjs | Préparer le piano C3 | Aucune |
| node scripts/configure-piano.mjs --apply | Ajouter le piano | Manifeste + sauvegarde exclusive |
| node scripts/qualify-drive.mjs | Analyse statique du corpus | stdout |
| node --test tests/*.test.mjs ../../tests/sonic-install.test.mjs ../../tests/sonic-bridge-v2.test.mjs | Régression | Fichiers temporaires de tests |
| node build-embedded.mjs | Construire le moteur autonome | dist/ |
| node tests/browser-audio.mjs | Régression Chromium, hôte simulé | Temporaire |
| node scripts/qualify-audio.mjs | Qualification du corpus avec les WAV réels | Rapport JSONL et profil navigateur temporaire |
| node ../../scripts/audit-sonic-vault.mjs "$VAULT" | Inventaire du coffre | stdout, aucune mutation |
| node ../../scripts/installer-sonic-lab.mjs "$VAULT" | Prévisualiser installation | Pas d'installation sans --apply explicite et plan attendu |

## Banc audio : démarrage Pop!_OS
```bash
mkdir -p "$HOME/snap/chromium/common/sonic-test"
export TMPDIR="$HOME/snap/chromium/common/sonic-test"
export CHROME_BIN=/snap/bin/chromium
node build-embedded.mjs
node scripts/qualify-audio.mjs --start 1 --limit 5 --cycles 2 --out /tmp/sonic-pilot.jsonl
```
Le premier lot est obligatoire avant une campagne longue. Exécution avec sandbox navigateur conservée ; si Chromium échoue au démarrage, ne pas désactiver son sandbox par réflexe. TMPDIR doit être accessible au snap. Le son physique est coupé par le navigateur, les mesures internes restent à confirmer au pilote. Chaque recette validée statiquement est jouée dans une iframe neuve au BPM du corpus. Les samples sont lus localement et comparés au SHA-256 du manifeste, jamais remplacés par des WAV synthétiques. Le pont est simulé, pas Obsidian. Les requêtes HTTP(S) de la cible CDP sont bloquées ; ce n'est pas une garantie d'isolation réseau du processus entier. Aucune modification du coffre, des WAV ou des recettes originales.

## Options
--start index 1..500 (inclus), --limit 1..500 (nombre max), --cycles 2..16 (4 par défaut), --out chemin JSONL neuf (refus d'écrasement). CHROME_BIN, TMPDIR. --help. Durée de lecture = cycles * 240/BPM secondes, plus chargement et arrêt. Campagne complète :
```bash
node scripts/qualify-audio.mjs --cycles 4 --out /tmp/sonic-full.jsonl
```
Reprendre après interruption avec --start N et un nouveau rapport ; ne pas concaténer aveuglément des campagnes de versions différentes. Ctrl+C peut laisser un profil temporaire ou navigateur à fermer ; le rapport déjà écrit reste exploitable.

## Rapports
Première ligne type run : empreintes moteur/corpus, paramètres, identités des instruments. Une ligne type recipe : index/id/titre/BPM/empreinte code, status, reason éventuelle, peak, rms, events, windows, clippingWindows, stopPeak, stopWindows, errors. Dernière ligne type summary si terminé. Absence de summary = campagne incomplète. Aucun audio brut dans le rapport.
| Statut | Signification |
|---|---|
| signal-pass | Signal > .0001, événements, STOP < .0001, pas de crête >= .999 détectée |
| syntax-review | Validateur statique refuse la recette |
| instrument-review | Alias requis indisponible |
| runtime-review | Erreur moteur, timeout ou absence de confirmation |
| signal-review | Signal ou événements insuffisants |
| level-review | Crêtes proches de 0 dBFS |
| stop-review | STOP non confirmé ou signal résiduel |
Code retour 0 si tous signal-pass, 2 si une revue nécessaire, 1 si erreur fatale Node. Mesures toutes les 25 ms sur fenêtres d'analyseur de 2048 points après master : RMS agrégé des fenêtres, pas mesure LUFS ni true peak ; ne prouve ni chaque voix audible, ni hauteur, ni rythme, ni qualité artistique. Les variations longues nécessitent davantage de cycles. Ne pas activer automatiquement les recettes signal-pass pour Mother sans contrôle de licence et revue musicale.

## Dépannage
```bash
jq -s 'map(select(.type=="recipe")) | group_by(.status) | map({status:.[0].status,n:length})' /tmp/sonic-pilot.jsonl
jq -c 'select(.type=="recipe" and .status!="signal-pass")' /tmp/sonic-pilot.jsonl
```
Un instrument absent : vérifier le manifeste, ne pas le régénérer en écrasant les références. Un silence global : vérifier la recette navigateur historique, le mute et la mesure interne. Un timeout de démarrage : vérifier CHROME_BIN, TMPDIR et Chromium. Une erreur de niveau : écouter, analyser les pistes et proposer un dérivé sans changer l'original. Les deux recettes hors profil restent en revue.

## Correctif du pilote V1
Les cinq premiers morceaux ont produit des crêtes de .558 à .920, mais le compteur lu par le banc dépendait du rafraîchissement du piano roll, masqué par défaut. Le compteur `data-recorded` est désormais cumulatif depuis le dernier clear, indépendant du rendu et réinitialisé à STOP. Le banc garde les exigences signal + événements + silence. Recompiler avant de relancer, avec un nouveau rapport (par exemple /tmp/sonic-pilot-v2.jsonl). Les mesures du premier pilote restent historiques ; ne pas les reclasser automatiquement.

## Mode rapide et écoute

`node scripts/qualify-audio.mjs --quick --limit 20 --out /tmp/sonic-quick-pilot.jsonl` : dépistage court, fenêtre minimale 600 ms, jusqu'à un cycle plafonné à 3 s si le signal tarde, STOP observé sur les dix dernières fenêtres après 450 ms. L'iframe est réutilisée seulement après un test réussi, recréée après anomalie ou vingt lectures. Les buffers sont ainsi conservés entre lectures. Un succès est nommé `quick-pass`, jamais `signal-pass`. Le rapport indique mode quick/deep et cycles null en rapide. Un échec rapide peut être un faux négatif sur les silences initiaux et attaques longues ; relancer en mode approfondi. Aucun changement de BPM, aucun raccourcissement artificiel du code. Les crêtes tardives et variations longues peuvent échapper au mode rapide. `--listen` retire le mute Chromium ; la sortie physique dépend du navigateur headless et de la configuration audio locale. Ne pas utiliser pour une longue campagne sans contrôler le volume système. Sans option, comportement approfondi inchangé. Aucun benchmark réel du gain de temps avant pilote.

## Reprise ciblée après la campagne rapide

`node scripts/qualify-audio.mjs --retry /tmp/sonic-full-quick-1795789899.jsonl --cycles 4 --out /tmp/sonic-retry.jsonl` rejoue seulement les résultats en revue, hors syntax-review, en conservant les indices originaux. Le SHA du corpus doit correspondre. Les recettes non présentes dans le rapport ne sont pas sélectionnées (rapport incomplet). `--ids id1,id2` permet une sélection explicite, incompatible avec --retry et --start. Un signal significatif sans événement devient event-review, pas une réussite ; un signal sous seuil reste signal-review. Aucun assouplissement de STOP. Campagne opérateur : 443 quick-pass, 55 signal-review, 2 syntax-review ; 53 des 55 ont compteur zéro. La cause exacte (scheduler, gamme/voicing, réutilisation iframe) reste à isoler, le test approfondi recrée une iframe à chaque recette. Les rapports restent distincts et ne sont pas automatiquement fusionnés.

## Audit tonal

`node scripts/audit-tonal.mjs` : inventaire des gammes et accords du corpus, reconnaissance via Tonal installé, alternatives candidates. Voir [AUDIT-TONAL.md](AUDIT-TONAL.md). Aucun changement de code musical.

## Audit des patterns Strudel natifs

`node scripts/audit-native-patterns.mjs` : sondes tonales fixes via queryArc, sans audio. Voir [STRUDEL-NATIF.md](STRUDEL-NATIF.md). Le profil Mother reste distinct du langage Strudel.

`node scripts/audit-native-capabilities.mjs` : inventaire natif des méthodes et exports et comparaison au profil Mother (lecture seule).
