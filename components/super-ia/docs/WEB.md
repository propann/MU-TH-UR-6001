# Interface web et entrée Obsidian

## Démarrage

```bash
superia web --host 127.0.0.1 --port 3210
```

L'interface complète de diagnostic et de configuration est privée, sur la boucle
locale. Le système d'entrée par identifiant, mot de passe, cookie ou jeton n'existe
plus. Il ne reste aucune commande de génération d'un jeton web, page de connexion
ou option d'authentification désactivée.

Pour publier le panneau Obsidian sur le port LAN existant :

```bash
superia web --host 127.0.0.1 --port 3210 --obsidian-port 8765
```

Un seul processus porte les deux écouteurs. Le port LAN n'est ouvert que lorsque
cette option est fournie. Son numéro doit être distinct du port privé. Un échec de
création de l'écouteur LAN referme le serveur privé déjà créé.

## Surface LAN

`/healthz`, `/`, `/ia` et `/ia/` donnent l'état du service en mode `obsidian`.
L'interface utilisateur est le panneau natif SuperIA Bridge. Les routes publiées
sont limitées au chat et à ses modèles, aux conversations, à la mémoire/index,
aux recherches et brouillons Inbox, à la voix et au suivi trading, sous `/ia/api/`.
Le code de la liste est dans `src/web/obsidian-entry.ts`.

Les anciennes routes RSS, de rack, de connexion et `/quant` ne sont plus publiées.
Les API d'administration de la machine, d'agents, de consoles ou de clés de
fournisseurs ne sont pas accessibles par cette entrée LAN. Les écritures avec
une origine HTTP différente sont refusées. Les clés de fournisseurs IA gardent
leur chiffrement et leur gestion séparée ; elles ne servent pas à ouvrir Obsidian.

## Interface privée

`http://127.0.0.1:3210/chat` fournit le chat de diagnostic ; `/matrix` conserve
les outils d'exploitation. Le sélecteur Ollama lit le catalogue du serveur Linux,
avec exclusion du modèle d'embeddings. Les modèles d'un PC Windows demandent un
raccordement distinct et ne sont pas synchronisés par Drive.

Les données documentaires et la mémoire restent locales pour Ollama. Mistral
est un fournisseur distinct utilisant sa clé, sans contexte privé injecté. Voir
[MEMOIRE_OBSIDIAN.md](MEMOIRE_OBSIDIAN.md) pour SQLite, les citations, les brouillons
Inbox, la voix et les sauvegardes.

## Tests

Les tests de serveur utilisent le véritable gestionnaire avec un transport HTTP
en mémoire, sans socket hôte. Ils vérifient l'absence de génération de jeton et de
routes de connexion, le filtrage LAN, les réponses progressives, les sources,
la séparation du contexte Mistral et le refus des écritures d'origine tierce.
Le suivi trading est lu directement sur Quant Core, avec délais, tailles et
nombre de lignes bornés ; aucune transaction n'est créée pour le tester.

### Flux du panneau Obsidian

`POST /ia/api/chat?stream=1` transmet les événements SSE `status`, `thinking`
(signal d’activité seulement), `delta`, `reset` (effacement du brouillon avant un
outil), `tool`, `sources`, `conversation`, `error` et `done`. Le client exige
`done` pour valider une réponse. La fermeture du client annule la requête Ollama.
Le mode JSON sans streaming reste compatible.

Références Ollama : [streaming](https://github.com/ollama/ollama/blob/main/docs/capabilities/streaming.mdx),
[thinking](https://github.com/ollama/ollama/blob/main/docs/capabilities/thinking.mdx).

## Sources historiques et Copilot

L’index automatique ignore les dossiers `copilot/` (skills, prompts et anciennes
conversations), même si le plugin installé est désactivé. Au démarrage, les
extraits déjà mis en cache de ces chemins sont retirés de SQLite ; les fichiers
du coffre, les souvenirs et l’historique du bridge sont conservés. Les anciens
guides mentionnant Copilot restent des documents, sans prouver une dépendance
ou un service actif. Le contexte système précise le rôle actuel de SuperIA
Bridge, rss-dashboard et Quant Core.
