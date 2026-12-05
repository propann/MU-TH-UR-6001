# Dépannage et qualification

## Symptômes

| Symptôme | Vérification / action |
|---|---|
| Aucun son | PLAY/UPDATE, master non nul, MUTE/SOLO, rack gain, sortie système ; TEST AUDIO 440 Hz distingue Web Audio de Strudel |
| TEST AUDIO fonctionne mais pas le morceau | Lire statut Audio/Strudel ; tester note("c3").s("sine").gain(.1) ; vérifier les autres partitions |
| setcps is not defined | Ancien moteur ou tempo saisi dans une partition ; reconstruire la version qualifiée, régler BPM via l'UI |
| Code hors profil | Revenir à note/n/s/sound/stack, méthodes autorisées ; convertir $: via catalogue/import |
| Mother ne répond pas | Modèle local, service SuperIA, Ollama ; le moteur musical reste indépendant |
| Mother refuse un changement | Vérifier demande explicite, identifiants ciblés, budget 8000 caractères, révision, grammaire |
| Projet et code incohérents | Ne pas forcer le chargement ; retrouver note ou export intact ; ne pas modifier séparément les deux blocs |
| Projet modifié | Refaire snapshot et action, ne pas contourner le contrôle de conflit |
| Sample indisponible | Banque externe non installée ; utiliser les percussions synthétiques |
| spawn google-chrome ENOENT | Définir CHROME_BIN vers navigateur installé |
| Timeout ready avec Snap | Dossier temporaire accessible au navigateur, voir commande ci-dessous |
| Chrome indisponible en CI | Lire les logs de démarrage ; relancer le job si incident d'infrastructure, ne pas ignorer les assertions audio |
| Vite chunk >500 kB | Avertissement de taille du bundle embarqué, pas un échec si build terminé |
| Installation divergence | Comparer les hashes, ne pas approuver automatiquement, fermer Obsidian et suspendre sync |

## Reproduire

Depuis components/super-ia/integrations/sonic-repl, Node 22 :

```bash
npm ci
node --test tests/*.test.mjs ../../tests/sonic-install.test.mjs ../../tests/sonic-bridge-v2.test.mjs
node build-embedded.mjs
node tests/browser-audio.mjs
```

Chromium Snap (configuration confirmée sur Pop!_OS) :

```bash
mkdir -p "$HOME/snap/chromium/common/sonic-tests"
TMPDIR="$HOME/snap/chromium/common/sonic-tests" CHROME_BIN=/snap/bin/chromium node tests/browser-audio.mjs
```

Le test utilise une iframe isolée, un navigateur headless et des mesures de signal. Ne jamais couper le réseau du PC pour tester la CSP. Les tests de catalogue mesurent du signal et activent les visuels ; ils ne prouvent pas la qualité subjective des morceaux ni la séparation acoustique exhaustive. Ne pas relâcher les assertions pour masquer un défaut.

## Recette Obsidian

1. Relever SHA, environnement et hashes ; installer selon le plan.
2. Tester PLAY/UPDATE/STOP, molette après STOP, master, trois onglets, rack et catalogue.
3. Demander à Mother deux partitions complémentaires ; contrôler la troisième.
4. Sauvegarder sous un titre unique, vérifier compteur et entrées individuelles.
5. Modifier le morceau, recharger le complet, comparer BPM, noms, codes, FX ; vérifier arrêt puis lecture manuelle.
6. Refaire avec trois partitions, vérifier récupération individuelle, export/import et Reset.
7. Fermer la vue ; vérifier l'arrêt audio. Si problème, relever statut et logs sans secrets.
8. Consigner ce qui a réellement été observé. La CI verte ne remplace pas l'écoute.

## État de référence

c6d0768 : 46/46 unitaires, 38/38 entrées disponibles, build réussi, CI 45825794345 tentative 2 verte. Première tentative : Chrome n'a pas démarré ; aucune modification de code pour la relance. Recette Obsidian confirmée globalement par l'utilisateur. Version exacte d'Obsidian et mesures détaillées non fournies. Cinq samples hors périmètre.
