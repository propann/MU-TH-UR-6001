# Référence Nostromo et interfaces — 22 novembre 2026

## Sources consultées

- [American Cinematographer : Behind the Scenes of Alien](https://theasc.com/article/behind-the-scenes-of-alien/),
  reprise d'un article d'août 1979 : MU/TH/UR 6000, passerelle à multiples écrans,
  fonctions de navigation et informations techniques ; témoignages de l'équipe
  de production sur le caractère industriel et usagé du décor.
- [Propstore : panneau MU/TH/UR 6000 identifié à l'écran](https://propstore.com/product/alien-1979/large-screen-matched-mu-th-ur-6000-panel/) :
  éléments physiques clairs, pièces jaunes et éclairages du local informatique.
  Cela distingue le décor matériel du terminal lui-même.
- [Photogramme du film reproduit par MUBI](https://mubi.com/en/notebook/posts/a-proper-alien-resurrection) :
  exemple de terminal monochrome vert sur fond sombre. Cette reproduction
  secondaire sert de référence visuelle, pas de documentation technique.

Le reportage confirme l'architecture visuelle générale. Les couleurs CSS ci-dessous
sont notre adaptation ; aucune mesure colorimétrique du négatif n'a été réalisée.
Aucune instruction Gemini authentifiée n'a été retrouvée dans les recherches
précédentes ; cette charte ne lui est pas attribuée.

## Traduction pour nos outils

MU-TH-UR conserve une entrée de dialogue centrale avec les modèles locaux,
des états de connexion vérifiables et des journaux. Quant Trading constitue
un poste spécialisé indépendant avec FreqUI natif en français. Cette séparation
des postes rapproche l'organisation de la passerelle, sans transférer les
clés financières ni les commandes d'ordre au chat.

Le rendu applique un fond presque noir `#050805`, des panneaux verts sombres,
un phosphore doux `#97e59a`, des textes clairs et des avertissements ambre.
Les en-têtes sont monospace, les cadres minces et les états explicites.
Le relief et la faible lueur restent sur les titres/cadres. Le voile de balayage
de la page web a été retiré pour garder les messages nets. Aucun clignotement,
bruit aléatoire ou délai artificiel n'est ajouté. Les préférences de réduction
des animations restent respectées. Les chiffres de tableaux restent tabulaires.

Dans FreqUI, la couleur des gains/pertes et les graphiques conservent leur sens
fonctionnel. La palette s'applique au thème sombre ; le thème clair reste disponible.
Les contrôles natifs masqués par le relais de consultation ne sont pas réactivés.
Les statuts doivent refléter un résultat réel : pas de fausse télémétrie.

L'inspiration du film porte sur l'organisation et l'affichage. Les priorités
hostiles de l'ordinateur fictif ne sont pas des règles du système réel.

## Application et limites

Sources modifiées : styles du bridge IA, cadre Quant Trading, thème FreqUI et
page de chat web. Le bridge passe en 1.15.0 ; Quant Trading en 1.0.1. Les
installateurs reconnaissent les empreintes des versions précédentes et refusent
toujours une modification inconnue ; préférences et notes sont conservées.

Le terminal de travail ne peut pas accéder au bus systemd ni au démon Docker.
La mise en service et le contrôle dans Obsidian restent à faire depuis Pop!_OS :

```bash
bash /home/azoth/Projets/worktrees/muthur-recherche/scripts/appliquer-correctif-ia.sh
bash /home/azoth/Projets/worktrees/muthur-recherche/scripts/raccorder-frequi-v2.sh
```

La première commande compile le serveur corrigé, sauvegarde le drop-in éventuel,
redémarre le seul service IA, vérifie sa santé, installe le bridge et demande
une réponse réelle à Ollama. Si le redémarrage ou la santé échoue, elle restaure
l'ancien drop-in. Si l'installation du plugin ou le diagnostic échoue ensuite,
le serveur corrigé reste actif et l'erreur est visible. Le service conserve ses
restrictions et variables existantes. Le worktree doit rester présent tant que
le drop-in y pointe. Retour arrière : rétablir `previous.conf` depuis la sauvegarde
annoncée, ou retirer uniquement `90-muthur-source.conf` si aucun précédent n'existait,
puis `systemctl --user daemon-reload` et redémarrer `superia-web.service`.

La seconde reconstruit seulement FreqUI et actualise le plugin Trading dans le
même coffre après avoir confirmé le dry-run du moteur existant. Laisser Drive
synchroniser et recharger les plugins. Le contrôle visuel final dans Obsidian
n'a pas encore été effectué ; le rendu ne doit pas être présenté comme validé
sur Windows.

## Correction EIO

Une erreur EIO pendant la recherche documentaire pouvait interrompre le chat
avant l'appel à Ollama. Le contexte du coffre dispose désormais d'un délai de
huit secondes et d'une reprise pour les erreurs de montage/accès reconnues.
La réponse continue sans sources, indique le défaut dans le flux et le résultat
JSON, et désactive `vault_search` et `inbox_save` pour ce message. La mémoire
locale reste indépendante. Une erreur interne de programmation ou de base
SQLite continue d'être remontée. L'ancien index n'est pas utilisé comme preuve
qu'une note indisponible a été lue. Une lecture lancée avant l'expiration peut
se terminer en arrière-plan ; le montage lui-même n'est pas réparé par ce délai.

Tests : injection EIO, coffre déplacé après indexation, absence de sources
périmées, réponse Ollama effective, avertissement JSON/SSE, retrait des outils
du coffre et délai d'un montage bloqué.

Contrôles locaux de la branche : compilation TypeScript réussie, quatre fichiers
de tests IA ciblés réussis (dont 41 cas du bridge), 22 tests d'installation racine,
huit nouveaux tests de collecte/configuration, et trois tests FreqUI sur les sources
officielles intactes. Bash et `git diff --check` passent. Le scan Gitleaks ne
détecte aucun secret. La suite IA complète passe 53 fichiers sur 55 ; les tests
`connections-cli` et `process-runner` rencontrent la même limitation de capture
stdout des sous-processus dans cet environnement que lors de l'audit précédent.
Ce résultat local ne doit pas être présenté comme une suite complète verte.

Cette correction concerne la recherche documentaire côté serveur. Si EIO se
produit pendant le chargement même des fichiers du plugin dans Drive, Obsidian
ne peut pas exécuter ce correctif : il faut rétablir le montage/la synchronisation
et rendre les fichiers du plugin disponibles localement. Le texte et le moment
précis de l'erreur utilisateur restent à confirmer. Aucune réparation du montage
ni résolution réelle de l'incident Windows n'est revendiquée à ce stade.
