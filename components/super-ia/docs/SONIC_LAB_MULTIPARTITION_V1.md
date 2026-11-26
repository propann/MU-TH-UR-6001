# SONIC LAB — Multipartition V1
Statut : noyau expérimental, non branché sur la vue existante. Base f7af04f (CI 45808382421 verte).
## Contrat
sonic-project-v1 : format, bpm global 20–300, active 01/02/03, scores [{id,name,code}]. Trois identifiants stables, noms libres, partitions vides autorisées. Profil natif restreint pour cette première version ; aucune migration automatique de code historique. 4000 caractères par partition, 10000 au total, limites IA distinctes.
## Moteur
project.js valide et assemble les expressions dans un stack avec un seul setcps. Audition MUTE/SOLO par omission temporaire des partitions, jamais écrite dans le projet. Tout muted => pattern silencieux explicite. Le moteur historique n'est pas modifié dans ce lot.
## Mother
Contrat futur : {message:string,changes:[{partitionId:"01"|"02"|"03",code:string}]}, changes vide pour discussion. Le bridge devra transmettre les trois codes, tempo, noms, partition active, références bornées, et la révision capturée localement ; jamais faire confiance à une révision proposée par le modèle. applyProjectChanges valide toutes les entrées et retourne un nouveau projet uniquement si la révision correspond. Aucun effacement de partition par Mother, aucun changement de tempo. Le passage à un autre onglet n'est pas un conflit. Aucun auto-play.
## Intégration restante
1. Vue opt-in avec trois éditeurs et historique groupé, sans perte de la composition historique.
2. Protocole snapshot/replace projet, validation de toutes les modifications avant mutation.
3. Bridge Mother multipartition et prompt serveur musical compatible ; pas de changement du chat général ni des outils réseau.
4. Sauvegarde projet JSON versionné en note Markdown avec export Strudel compilé ; test de rechargement et anciens morceaux.
5. Mixeur de partitions, recette audio réelle (trois voix, solo, mute, stop), conflits et undo groupé.
Le noyau seul ne prouve ni le rendu audio ni le comportement du modèle. Tests unitaires ajoutés, CI à confirmer. Ne pas fusionner main ni installer avant qualification.

## Intégration expérimentale (lot UI/Mother)
Mode opt-in trois éditeurs, copie initiale du code monopartition si compatible, retour sans écraser l'ancien code. Tempo commun, noms libres, audition par partition, historique des transactions projet. Les sliders de ce mode nécessitent UPDATE. Catalogue historique masqué en mode projet ; commandes monopartition bloquées. Mother reçoit les trois partitions via snapshot projet, renvoie changes, vérification de révision et validation atomique dans le moteur. Prompt serveur musical adapté, aucun changement aux outils généraux. Sauvegarde écrit un export Strudel et un bloc sonic-project JSON ; rechargement structuré reste à intégrer, ne pas prétendre que la recette de sauvegarde est complète. Le bouton reset historique ne restaure pas encore le projet. Mode multipartition limité au profil natif et au budget IA de 8000 caractères. Tests unitaires et CI à confirmer ; aucun déploiement local.

## Onglets de partitions
CI 2001296 verte (45810699009). Trois onglets nommés et accessibles (tablist/tab/tabpanel, flèches gauche/droite, Home/End). Un seul panneau visible, les trois instances CodeMirror restent montées : texte, sélection et historique ne sont pas recréés au changement d'onglet. requestMeasure au retour visible. Le changement d'onglet ne stoppe pas l'audio et ne change pas la révision musicale ; Mother reçoit toujours les trois partitions et l'identifiant actif. Recette Chrome ajoutée pour sélection, conservation du code et signal du projet. Nouvelle CI à confirmer. Le rechargement structuré et la recette Electron restent ouverts.

## Trois voix libres / racks FX
CI ef2f333 verte (45811087961). Une partition = une voix = orbit 1/2/3 assigné par compileProject, jamais modifiable par Mother. Documentation Strudel https://strudel.chat/learn/effects/ : delay et room séparés par orbit. Racks optionnels gain/pan/lpf/hpf/room/delay, valeurs bornées, absence = préserver le code, null = désactiver override. Ancien projet V1 sans fx accepté, nouvelle révision inclut fx. Mother peut modifier uniquement fx ou code+fx, validation atomique dans le moteur. Les contrôles sont des overrides de patterns, pas des faders post-orbit ni des bus WebAudio indépendants certifiés. Les queues d'effets et l'isolation mesurée restent à vérifier avec la version verrouillée 1.0.1. Nouvelle CI à confirmer. Aucun changement réseau.

## Interface compacte : overlay FX et volumes côté Mother
CI 5797116 verte (45811540323). Rack FX absolu dans le panneau de partition active, ouverture par FX, fermeture × ou Échap, pas de déplacement de l'éditeur. Trois volumes dans le panneau Mother, synchronisés via mix-state et project-gain avec le gain du rack ; CODE/↺ restaure le gain de la partition. Contrôles verrouillés pendant les requêtes ou la composition IA. Les volumes restent des overrides de pattern, appliqués à UPDATE, pas des faders post-effets ni des VU. Le moteur demeure source de vérité et la révision change quand le gain change. Nouvelle CI et recette réelle à confirmer. Aucun changement serveur/réseau.

## Mother : rédaction uniquement
Mother écrit dans le chat et le code des trois partitions. Rack FX, gain de canal, tempo, noms, routage, mute/solo, transport et sauvegarde restent manuels. Effets écrits dans les patterns autorisés. Bridge et moteur refusent les champs autres que partitionId/code ; racks et audition préservés lors de la transaction IA. Préprompt musical aligné. Historique conversationnel multipartition borné. Garde lexicale conservatrice pour discussion et cibles numérotées : peut refuser des demandes implicites. Tests ajoutés ; CI à confirmer. Aucun changement réseau. Le backend musical devra être reconstruit au déploiement.

## Ergonomie compacte, retour de recette locale
Utilisateur confirme fonctionnement du lot 2f4bf25. Onglets classeur verticaux PISTE 1/2/3, noms conservés en titre et champ. Deux lignes explicites dans l'iframe : transport, puis visuels et tempo/undo projet. Le titre/sauvegarde/reset restent sur la barre globale Obsidian distincte. Editeur remplit la hauteur restante. Trois gains et master sous le chat, contrôles range accessibles avec indicateur rotatif, master branché au bus existant (direct), gains de voix toujours appliqués à UPDATE. Le master n'est pas persisté dans le projet. Aucun changement de Mother ni serveur. Recette CI et visuelle locale à confirmer.
