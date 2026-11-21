# État du déploiement — 21 novembre 2026

## Ce qui est constaté

Les unités utilisateur lues sur le disque correspondent à `config/` : Super IA
porte l’entrée LAN native et l’ancienne unité Veille n’est plus présente à son
chemin actif. Le coffre local déclaré par Obsidian est SuperIA-Vault. Sa liste
de plugins actifs contient SuperIA Bridge, rss-dashboard et Excalidraw ; Copilot
n’y figure pas. Cela ne vérifie pas à distance la configuration Windows.

Le client Windows a confirmé `/healthz` avec `ok: true` et un catalogue de quatre
modèles. Cette preuve valide ces routes, pas la qualité des générations ni le
rendu de toutes les fonctions. Le plugin **1.11.2** a été publié et relu sur
Drive ; sa copie locale a été comparée aux sources.

Le bus systemd et les sockets hôte ne sont pas accessibles dans l’environnement
de préparation. L’état réel des processus, du GPU et du moteur doit être
contrôlé depuis le poste. Les résultats historiques du 11/12 novembre sont dans
[l’ancien compte rendu](historique/DEPLOIEMENT-2026-11-12.md).

## Sources exécutées et état Git

- Infrastructure : dépôt Azoth-Ultime, branche de travail
  `docs/obsidian-current-state-20261121`.
- Serveur et plugin : worktree `super-ia-obsidian-memory`, branche
  `feat/obsidian-memory`, HEAD observé `67e72c6`.
- Quant Core : branche `rebuild/engine-optional`, HEAD observé `a3b21c3`,
  avec des changements locaux conservés.
- Les corrections récentes comprennent des fichiers modifiés et non suivis.
  Elles ne sont pas encore toutes représentées par ce commit ni par les
  références historiques de `config/services.yaml`.
- Le lien `services/super-ia` désigne le clone récupéré ; l’unité systemd lance
  explicitement le worktree. Les modifications se font dans ce worktree.

Aucun commit, push ou fusion n’est réalisé par cette mise à jour documentaire.
Une installation depuis un ancien commit seul ne reproduit pas la livraison
locale actuelle. Conserver et relire le diff avant de préparer une livraison Git.

## Commandes opérateur

Pour charger les corrections compilées du serveur, dont l’exclusion Copilot :

```bash
systemctl --user restart superia-web.service
bash /home/azoth/Projets/Azoth-Ultime/scripts/verifier-connexion-obsidian.sh
```

Le diagnostic vérifie santé, catalogue et suivi trading. Pour une comparaison
réelle des réponses locales :

```bash
bash /home/azoth/Projets/Azoth-Ultime/scripts/verifier-reponses-ia.sh
```

Pour une installation ou migration sur un poste encore ancien, utiliser
`scripts/activer-obsidian.sh` ; ne pas relancer toute la migration pour une simple
mise à jour du serveur. Le script gère compilation, tests, sauvegarde d’unités et
retour arrière. Voir [OBSIDIAN.md](OBSIDIAN.md).

## Ressources et validation

Le modèle conversationnel vient du réglage Obsidian et du catalogue Ollama,
pas d’un ancien inventaire figé. Garder un seul grand modèle chargé et exécuter
les traitements lourds à la demande. Drive synchronise notes et plugin ; les
poids Ollama restent sur Linux. Le suivi du bot conserve son moteur et son API.

La correction Copilot passe 21 tests ciblés : index, migration du cache,
historique préservé et chat HTTP. Les 33 tests du bridge valident les dernières
interactions. Les tests de migration utilisent des services simulés et ne
créent aucun ordre réel. Les contrôles réseau réels restent distincts des tests. Le vérificateur du
terrain retrouve les outils et les deux dépôts ; son seul point en attente
est Ollama, injoignable depuis l’environnement. La tentative de redémarrage
du serveur reçoit `Failed to connect to bus: Operation not permitted`.

## Audit complet suivant

L’[audit du 21 novembre](AUDIT-OBSIDIAN-2026-11-21.md) étend les contrôles
au dépôt complet : 173 tests, 165 réussites et huit échecs du socle conservé.
Il établit aussi l’état des 100 flux RSS, le cache Copilot encore présent et
l’absence de copie attestée aux emplacements de sauvegarde prévus. Le
[plan d’évolution](PLAN-EVOLUTION-OBSIDIAN.md) précise les validations restantes.

## Preuves hôte reçues à 13:05 UTC

L’utilisateur a exécuté le collecteur depuis son terminal Linux. Le service
Super IA est `active/running`, PID 269664, depuis 12:42:49 CET. Santé et catalogue
répondent HTTP 200 sur localhost et 192.168.2.132. Les ports 3210, 11434 et 3000
sont réellement liés à 127.0.0.1 ; seule l’entrée 8765 écoute sur le LAN.

L’index lu par API et SQLite compte maintenant **95 notes, 1 152 extraits,
463 vecteurs et zéro extrait Copilot**. Deux conversations et aucune mémoire
sont enregistrées. Piper est disponible par l’API ; le suivi du bot répond
`readOnly: true`, `dry_run: true`, `RUNNING`, sans données périmées ou dégradées.
Le moteur, rack-agent et la console apparaissent dans les conteneurs actifs.
Ces preuves remplacent les incertitudes correspondantes de l’audit initial.

La résolution locale de pop-os.local pointe cependant vers 172.17.0.1 ; garder
l’adresse LAN en attendant une validation client. UFW demande des droits que
le collecteur n’utilise pas. Aucun port ni règle système n’a été changé.

Une sauvegarde SQLite séparée a été créée à 13:05:46 UTC, restaurée vers un
dossier de test indépendant et contrôlée avec integrity_check. Elle protège
la mémoire et l’historique locaux ; elle ne constitue pas une sauvegarde
complète du coffre Drive. Les chemins privés et le manifeste restent hors Git.
