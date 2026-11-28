# Mother Link RC4 — qualification

## Base physique validée
Windows RC3, 192.168.2.128:8766 ; Linux RC2, 192.168.2.132:8767. GPU local/distant visibles. Conserver les identités, le tunnel SSH et la production. Ne jamais copier les clés privées entre machines.

## RC4
Ajoute GET /v1/inventory, catalogue autorisé par nom/digest, projection minimale taille/résidence/VRAM, états available/partial/unavailable. Le certificat desktop reste interdit sur les routes d'inférence et d'inventaire brut. Les anciens pairs restent compatibles pour /v1/gpu. Pour inventaire distribué complet, mettre à jour les deux agents après CI verte. Le cockpit liste également les modèles locaux Ollama, qui ne sont pas tous autorisés pour l'inférence distante.

## Recette
1. Workflow 46145547775 : cinq échecs, logs indisponibles (404 BlobNotFound), cause inconnue. Ne pas déployer. Relancer la CI et vérifier les logs.
2. Télécharger les artefacts RC4 de l'exécution réussie exacte, vérifier les manifestes, installer le .deb Linux puis redémarrer uniquement mother-link. Vérifier /v1/gpu avec mother-core. Mettre à jour Windows via upgrade-windows.ps1 après fermeture du cockpit.
3. Vérifier inventaire distant 7 modèles autorisés, local 10 installés, mesures et état de résidence. Tester chargement/déchargement via une inférence autorisée, sans effacer de modèle.
4. Vérifier identité desktop : /v1/gpu et /v1/inventory GET autorisés, /v1/node et /api/generate refusés. Tester avec identité inconnue : handshake refusé.
5. Sur Linux inspecter nft/iptables et réserver IP DHCP ; définir filtrage dédié 8767 sans toucher Docker ni SSH, après revue opérateur.
6. Tester streaming Linux vers Windows avec certificat core, deux inférences concurrentes et absence de requêtes dupliquées.
7. Créer worktree isolé du candidat SuperIA ; configurer SUPERIA_MOTHER_LINK_TARGETS sur Windows uniquement à partir de /v1/node authentifié (modèle/digest, URL, chemins absolus CA/cert/key). Conserver uniquement les cibles locales 11434, ne pas compter le tunnel 11435 comme GPU supplémentaire. Instance isolée loopback et stockage distincts avant toute modification production.
8. Tester déconnexion/reconnexion et redémarrage un nœud à la fois. Windows Ollama pré-login non qualifié ; ne pas activer Engine sous LocalService avec binaire utilisateur.
9. Après recette et validation explicite, basculer SuperIA/Obsidian en conservant retour arrière. Pas de merge automatique.

## Limites
VRAM non fusionnée ; réservations de nœud mais pas encore de scheduler basé sur VRAM libre ; un pair distant dans le cockpit ; pas de garantie de démarrage moteur Windows avant login. Aucun changement de production.
## Diagnostic autonomie physique
- Windows RC3 : service Running, LocalService, AUTO_START DELAYED confirmé. Linux RC2 : mother-link enabled ; Ollama est un service utilisateur enabled, processus azoth exécutant /home/azoth/.local/opt/ollama/bin/ollama serve. superia-web.service et superia-local.target également enabled. Linger à vérifier avant qualification pré-login. Ne pas créer de deuxième service Ollama.
- iptables INPUT ACCEPT, FORWARD DROP, Docker gère ses chaînes. Port 8766 occupé par quant-hyperliquid-local-lan-gateway-1 (LAN) et freqtrade-freqtrade-ui-1 (loopback). Préserver ces services. Filtrage dédié nftables inet mother_link proposé sur 8767, application et persistance non confirmées.
- Linger initialement désactivé, activé par l'opérateur via loginctl enable-linger azoth ; Linger=yes confirmé. ollama et superia-web actifs, Ollama PID 400181 écoute exclusivement sur 127.0.0.1:11434. Démarrage pré-login configuré mais pas encore testé après reboot. Aucun changement Docker.
- Filtrage nftables dédié inet mother_link confirmé présent : loopback et Windows 192.168.2.128 autorisés vers 192.168.2.132:8767, autres sources drop. Sonde Windows RC3 réussie à 13:42:30 (RTX 3060 Ti, 538/8192 MiB, 3 %, 27 °C, 22,18 W). Compteur drop nul : refus d'une autre machine pas encore testé. Persistance par service oneshot dédié proposée, non encore confirmée. Réservations DHCP et recette reboot restent nécessaires.
- 13:43:43 : mother-link-firewall.service installé et enabled, active (exited), ExecStartPre et ExecStart status 0/SUCCESS. Table inet mother_link et trois règles attendues présentes après activation. Persistance configurée ; reboot et test source tierce restent à qualifier. Le filtrage n'est pas une dépendance obligatoire du service agent en cas d'échec au démarrage (Before seul).
- Qualification coordinateur isolé : clone feat/mother-link, Node 22.23.4/npm 10.9.9, catalogue Windows authentifié neuf modèles, protocole 1, online, active 0/capacity 1. Instance labo 127.0.0.1:3220 répond à /api/ai/nodes : Pop!_OS online 7 modèles autorisés, node-002 online 9 modèles autorisés via mother-link, automatic=true, router=mother-link, rag lexical, quantTools=0. Pas de doublon tunnel dans inventaire. La liste loaded distante vide ne prouve pas absence de résidence. Test de deux requêtes streaming simultanées qwen3:8b proposé ; distribution physique et résultat non encore observés. Production conservée.
- Qualification physique du coordinateur labo 3220 : deux POST /api/chat?stream=1 concurrents, qwen3:8b, think=false, maxTokens=512, vaultContext=false, memoryContext=false. Deux événements done : test-1 node-002, prompt 1873/completion 288/total 2161 ; test-2 pop-os, prompt 1806/completion 326/total 2132. toolCompatibilityFallback=false dans les deux cas. Total 614 tokens générés, 4293 traités. Répartition et terminaison streaming validées ; pas de mesures de durée ni de charge GPU simultanée dans ce test. Production et tunnel historique préservés.
