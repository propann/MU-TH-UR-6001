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
