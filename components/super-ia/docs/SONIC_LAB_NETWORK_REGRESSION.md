# Sonic Lab — contrat de non-régression réseau

Date : 2026-11-26. Référence audit : 42e4f37. CI : https://github.com/propann/MU-TH-UR-6001/actions/runs/45789087202 (success).

## Périmètre

L'iframe Strudel conserve sa CSP sans connexions externes. L'API musicale utilise Ollama local et désactive les outils uniquement lorsque mode vaut compose ou music-chat. Le chat général conserve CHAT_TOOLS, notamment web_search, selon les permissions existantes. La politique serveur Ollama-only préexistante n'est pas modifiée : elle ne signifie pas que les outils de recherche Internet sont interdits.

Ne pas introduire de pare-feu global, de modification DNS, de proxy global ou de restriction systemd réseau pour isoler Sonic Lab. Ne pas élargir non plus les autorisations réseau de l'iframe audio.

## Déploiement pilote

Le serveur de qualification est redirigé vers ~/MU-TH-UR-6001/components/super-ia via le drop-in 99-muthur-develop.conf. Les anciens worktrees, dont feat/obsidian-mcp (23 commits locaux et modifications de samples), sont conservés. Retour arrière : supprimer uniquement ce nouveau drop-in, daemon-reload puis restart superia-web.service. Sauvegarde plugin : ~/.superia/sonic-backups/24689565-df00-499f-9d05-5fe84ea791d9.

## État des preuves

- CI 42e4f37 réussie ; tests bridge 9/9 sur la machine.
- Serveur redémarré, API modèles accessible, inférence Mother réelle obtenue. Premier essai a révélé think et remplacement destructif ; garde-fous ajoutés et testés avec réponses simulées.
- Installation du plugin confirmée, moteur audio inchangé.
- Recherche Internet réelle depuis Mother générale, rack, synchronisation, sauvegarde réelle et dialogue musical après correctifs : non encore vérifiés. Ne pas fusionner avant recette utilisateur.

## Recette non destructive

1. Vérifier HTTP local /api/chat/models et connexion HTTPS publique avec curl. Ne pas couper le réseau de la machine.
2. Demander au chat général une recherche publique explicite et contrôler l'appel web_search dans le journal serveur ; vérifier les URL de résultats.
3. Vérifier lecture du rack, veille et synchronisation du coffre sans modifier les réglages réseau.
4. Dans Sonic Lab : expliquer une mélodie, ajouter une piste sans écraser l'existant, sauvegarder et recharger une note. Vérifier que l'IA musicale n'appelle aucun outil réseau et que le moteur audio fonctionne.
5. Confirmer les résultats avant fusion dans main. La CI ne prouve pas à elle seule la connectivité réelle de la machine.
