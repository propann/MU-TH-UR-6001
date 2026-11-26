# Sonic Lab V1 — qualification

Base audio qualifiée : 9dc40f3, 44 tests unitaires et 38 recettes navigateur, CI 45823245601. Installation locale confirmée. Trois partitions permanentes, tempo commun, orbits et racks indépendants, Mother rédaction et discussion seulement. Aucun accès réseau depuis le moteur.

## Persistance
Le format sonic-project-v1 conserve trois identifiants, noms, codes, FX, BPM et onglet actif. Le bloc Strudel compilé est conservé pour export. La restauration exige une révision attendue et la concordance du code compilé ; elle arrête la lecture et ne relance pas le moteur. Les fragments historiques sont importés dans la partition active. Mute/solo et master ne sont pas persistés dans le projet. Reset capture le projet avant reconstruction si le moteur répond.

## Qualification de clôture
Vérifier CI, puis dans Obsidian sauvegarder un morceau à trois partitions distinctes avec BPM et FX différents, modifier le projet, recharger le morceau, vérifier les valeurs et jouer manuellement. Tester export/import et Reset. Ne fusionner main qu’après cette recette. Les banques de samples restent hors V1. Le master et les auditions temporaires ne sont pas sauvegardés.
