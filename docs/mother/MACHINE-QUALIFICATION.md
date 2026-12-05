# MOTHER — FLEET-PERF-01 (après P1)

Objectif : mesurer chaque machine réellement, puis distribuer les charges selon des preuves et non des suppositions. ALPHA, BETA, GAMMA, IONOS et autres nœuds identifiés. Exécution séquentielle, aucune charge simultanée imposée.

## Avant toute mesure

Inventaire CPU, GPU/VRAM, RAM, stockage libre, OS, pilotes, alimentation, refroidissement, état services. Vérifier Git : branches, worktrees, commits non poussés, changements locaux. Préserver les travaux ; publier le code autorisé après contrôle P0. Aucun secret ni fichier utilisateur dans les rapports Git.

## Mesures

- CPU mono/multithread, durée et température ; montée progressive, arrêt si limite constructeur, instabilité ou throttling important.
- RAM : débit, capacité disponible, pression mémoire ; ne pas provoquer de swap massif ni OOM.
- GPU : calcul et VRAM, charge progressive et température ; modèles locaux existants uniquement.
- Stockage : lecture et écriture sur fichier temporaire borné, jamais sur périphérique brut ni volume de production ; vérifier espace libre, supprimer uniquement le fichier de test.
- Réseau : latence et débit entre nœuds autorisés ; fenêtres courtes et plafonds adaptés, sans perturber les services.
- IA : même prompt synthétique, même modèle et paramètres si possible ; temps premier token, tokens/s, RAM/VRAM, qualité et erreurs ; pas de données privées ni coût API implicite.
- Qualification applicative : builds et tests, Sonic audio réel, Memory lecture/écriture sur copie de recette, Quant recherche uniquement. Aucun bot lancé.

## Résultat

Une fiche par machine : capacités, limites thermiques, résultats reproductibles, coût/énergie si mesurable, rôle recommandé (inférence, build, stockage, recherche, client). IONOS : priorité aux services, stockage et réseau ; pas de stress CPU/GPU sans autorisation spécifique. Pas de modification BIOS, overclock, démontage, arrêt service ou installation intrusive automatique. Les scripts et rapports techniques expurgés sont versionnés ; résultats privés détaillés hors Git. Aucun benchmark réel exécuté par ce document.
