# État de qualification — 28 novembre 2026

**Dernier état consolidé : production Mother RC4 opérationnelle côté transport et inférence, recette finale partielle.** Les sections historiques ci-dessous ne décrivent pas l'état courant.

| Périmètre | Preuve actuelle | Reste ouvert |
|---|---|---|
| Mother Link RC4 natif | Linux et Windows installés, mTLS bidirectionnel, inventaire et télémétrie physique | Boot, refus tiers, fail-closed, arrêt propre |
| SuperIA | 262/262 local-only puis 264/264 sur c96f42a, zéro échec ; candidat déployé | Audit réseau exhaustif, tests du bridge hybride |
| Production | 3210 et 8765/ia/ répondent, router=mother-link, 7+9 entrées autorisées, quantTools=9 | Pérenniser le checkout de livraison, recette Quant lecture seule |
| Inférence | Windows Qwen3 8B 43,5 tok/s ; Linux Engineer 7B 71,38–76,38 tok/s | Benchmark contrôlé, concurrence réelle en production |
| Résidence | Deux modèles résidents, contexte 8192 chacun, GPU 5462/8192 et 7412/16380 MiB | Priorité de résidence inter-nœuds |
| Auto | Demande Python : Qwen2.5 Coder 14B sur node-002, automatic=true, 27,84 tok/s | Généraliste sans résultat reçu ; réponse JSON write_file textuelle, aucun appel exécuté |
| Obsidian | Coffre unique Google Drive ; patch trois hunks, cmp OK, opérateur confirme interface | Historique, mémoire, Inbox, voix, synchronisation clients |
| RAG | Lexical, délai 5000 ms dépassé sur certaines requêtes | Profilage local, accès Drive, recherche indexée |
| Sauvegardes | SQLite à chaud, integrity_check OK ; bridge et systemd sauvegardés | Restauration réelle, sauvegarde exhaustive état privé |
| Sonic | Code du plugin installé préservé ; branche Native V4 indépendante | Lecture physique, validation moteur, convergence Git |
| Quant/RSS | Neuf outils Quant annoncés ; aucune opération financière lancée lors de la migration | Recettes spécifiques après Sonic |

Sources détaillées : [journal intégration](INTEGRATION-OBSIDIAN-RC4.md), [exploitation RC4](EXPLOITATION-RC4.md). CI distante RC4 non qualifiée : erreurs de récupération de logs, sans diagnostic causal établi. Les tests locaux ne remplacent pas cette preuve.

## Historique des qualifications antérieures

Instantané des résultats disponibles, pas un état temps réel.

| Périmètre | Preuve | Reste ouvert |
|---|---|---|
| Mother Link Linux/Windows | RC2 Linux et RC3 Windows installées ; cockpit double GPU observé ; mTLS et catalogue 7+9 entrées autorisées | RC4 inventaire, démarrage physique, filtrage négatif tiers et dépendance pare-feu fail-closed |
| Coordinateur labo | 127.0.0.1:3220 ; deux flux Qwen3 8B terminés sur node-002 et pop-os, 288+326 tokens ; aucun fallback de compatibilité | Mesure simultanée de charge GPU et du gain de durée ; pas de partage des poids |
| Résilience | Windows arrêté, Linux répond ; Windows revient sans redémarrage coordinateur | Interruption en cours d'inférence non reprise |
| QuantCore | Correctif 81961ed ; test conversationnel sans appel et refus direct des deux anciens outils quand désactivé | Recette intégrée après migration |
| Suite SuperIA | Mother Link 282a19c : 260/260 ; local-only 24c4a37 : 260/260 ; compilation réussie dans les deux clones | Audit des anciens chemins CLI, recette navigateur et Obsidian, intégration |
| Sonic Lab | Gel V4 247484b rapporté, 500 recettes, 98 tests ; branche indépendante | Recette physique et audio complète, intégration bridge |
| Quant | Recherche et moteur distincts ; données historiques et backtest Hyperliquid rapportés ; dry-run conservé | Qualification des corrections CI et lecture intégrée |
| Obsidian | Bridge natif existant, historique/mémoire/voix ; production ancienne préservée | Recette du nouveau transport dans les clients réels |
| Az-N8N | Stack documentée | Aucun déploiement actif attesté dans cet audit |

Matériel observé : RTX 3060 Ti 8 Gio Linux et RTX 4060 Ti 16 Gio Windows, environ 24 Gio répartis ; pas un espace mémoire unique. Un seul Qwen3:8b commun aux deux catalogues observés. Débits rapportés sur tests distincts : 59,79 tok/s Linux, 49,44 tok/s Windows, non comparables comme benchmark contrôlé.

Sources : [recette RC4](../../components/mother-link/deploy/RECETTE-RC4.md), [référence Mother](README.md), [étude globale](ETUDE-GLOBALE-2026-11-28.md), [politique locale](../../components/super-ia/docs/LOCAL-INFERENCE.md). Sonic : SONIC_LAB_ROADMAP_V2.md sur feat/sonic-lab-finition. Les résultats historiques sont conservés sans les présenter comme des validations actuelles.

## Qualification SuperIA — 28 novembre 2026

Journal opérateur Pop!_OS, clone mother-release, commit `282a19ca289576a17e6c774b1d7a59aed60aea27` : npm run build réussi ; npm test **260/260 réussis, 0 échec, 0 ignoré, 0 annulé**, durée 6272,591155 ms. Aucun nom de test en échec. Les douze échecs hérités ont été résolus avec adaptation des tests au refus d'inférence distante, contrôles indépendants des protections, préservation des choix de désactivation et transport HTTP de test corrigé. Les deux tests supplémentaires couvrent l'autorisation QuantCore et les leases. Cette preuve concerne SuperIA, pas la CI Go/Windows RC4 ni la recette Obsidian physique. Production inchangée. Le retrait des fournisseurs externes de la surface active reste un chantier SuperIA distinct.

## Qualification local-only — 28 novembre 2026

Journal opérateur Pop!_OS, clone indépendant `~/MU-TH-UR-6001-local-only`, commit candidat `24c4a37d13e4aa64947a898008297c1303e68ee8` : npm ci, compilation TypeScript et npm test réussis. 260 tests, 260 réussis, zéro échec, zéro ignoré, zéro annulé ; durée 5740,946691 ms. Audit npm : zéro vulnérabilité rapportée. La référence Mother Link `282a19c` reste disponible indépendamment (260/260 en 6272,591155 ms). Le nombre de tests est identique, certaines assertions ont évolué avec la politique locale ; cela ne prouve pas une couverture exhaustive.

La migration désactive les anciens descripteurs d'inférence, préserve leurs enregistrements et les clés chiffrées, refuse leur réactivation et masque ces descripteurs du catalogue actif. Routes de clés retirées (410), ancienne mission simulée refusée (501), chat Web et Control Matrix nettoyés. L'audit CLI et des sorties réseau reste ouvert. Aucun service de production, moteur audio, QuantCore ou plugin Obsidian modifié dans ce lot.

## Qualification native RC4 — 28 novembre 2026, 15 h 30

Journal opérateur Pop!_OS, clone `MU-TH-UR-6001-mother-release`, SHA `60532b2e49ba840d95e6acfa0f3ed29848360da3`. Go 1.27.4 linux/amd64 installé via snap. Chaîne de commandes reliées par && terminée avec succès : `go test -race ./...` (ok mother-link 1.072s), `go vet ./...`, compilations CGO_ENABLED=0 Linux amd64, Windows amd64 et Linux arm64. Fichiers observés dans /tmp : mother-link-rc4-linux (12M), mother-link-rc4-windows.exe (12M), mother-link-rc4-arm64 (11M). Aucun binaire de production remplacé. Les cinq jobs CI du run 46148487501 sont en échec, steps null et journal inaccessible (404 BlobNotFound) ; cause non établie. La compilation locale apporte une preuve indépendante mais ne remplace pas la qualification du desktop .NET, des paquets, ni l'exécution physique Windows/ARM64 et la recette inventaire RC4. Prochaine porte : paquet Debian sans installation, puis build Windows natif et desktop.

## Mise à jour après installation RC4

Les observations de production en tête de ce document et dans [le journal d'intégration](INTEGRATION-OBSIDIAN-RC4.md) remplacent les états historiques. Le détail des builds, paquets et télémétries natives reste dans [RECETTE-RC4](../../components/mother-link/deploy/RECETTE-RC4.md). Cette harmonisation ne modifie aucun exécutable.
