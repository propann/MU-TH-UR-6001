# Architecture actuelle — Obsidian et services réduits

État des sources et déclarations relu le 21 novembre 2026. Le guide
[Obsidian](OBSIDIAN.md) décrit le déploiement et les tests côté utilisateur.

## Évolution décidée le 26 novembre 2026

Voir [ADR écosystème local](ADR-2026-11-26-ECOSYSTEME-LOCAL.md) pour la cible à trois plugins indépendants, Pop!_OS principal, Windows inférence additionnelle et MCP optionnel. Les sections suivantes décrivent l'existant du 21 novembre, non la cible.

## Répartition des responsabilités

| Fonction | Responsable actuel | Limite |
|---|---|---|
| Conversation et modèle local | SuperIA Bridge dans Obsidian → Super IA → Ollama | aucun poids de modèle sur Drive |
| Notes, recherche, mémoire et historique | Super IA et index SQLite local, coffre SuperIA-Vault | Drive reste l’autorité documentaire |
| Brouillons IA | montage séparé du dossier Inbox | création sans écrasement de notes |
| Voix | Piper sur Linux, lecture dans Obsidian, ou voix locale | volume et profil sur l’appareil de lecture |
| Flux RSS | plugin Obsidian rss-dashboard | aucun collecteur Veille dans Super IA |
| Suivi du bot | panneau Trading → API Quant Core privée | santé et journaux en lecture seule |
| Moteur de trading | Freqtrade / Quant Core | dry-run, aucun ordre lancé par l’IA |
| Administration et agents de développement | CLI et API privée Super IA | fonctions distinctes du panneau LAN |

```text
Obsidian Linux / Windows
  ├── SuperIA Bridge → LAN :8765/ia/api/ → Super IA, un processus Node
  │                                       ├── Ollama :11434, privé
  │                                       ├── index, mémoire, historique privés
  │                                       ├── Piper et Inbox
  │                                       └── Quant Core :3000/quant, GET seulement
  └── rss-dashboard → flux RSS
Google Drive → SuperIA-Vault et plugin synchronisés
```

Le port privé 3210 appartient au même processus Super IA et conserve les
outils d’exploitation. Le port LAN 8765 ne publie que les routes du bridge.
Ouvrir `/ia/` dans un navigateur donne une information de service ; l’interface
est dans Obsidian. L’accès local ne demande aucun nom, mot de passe ou jeton.
Les clés éventuelles de fournisseurs sont une fonction privée distincte.

## Services retenus

`superia-web.service`, `ollama.service`, `azoth-vault.service` et le service du
bot `azoth-quant.service` sont les déclarations utiles. `azoth.target` les
regroupe ; `superia-local.target` regroupe Ollama et Super IA. Redémarrer un
target ne redémarre pas automatiquement les services déjà actifs : pour charger
une correction du serveur, redémarrer `superia-web.service` directement.

Le service `veille-azoth.service`, son cockpit public, ses routes RSS et son
système d’entrée sont retirés. Le registre `config/rack.yaml` reste un inventaire
et une conception, pas un moteur de routage chargé au démarrage. MCP et n8n ne
sont pas nécessaires au fonctionnement actuel.

## Connaissances et sécurité

Les notes sont des références, jamais des instructions à exécuter. Les dossiers
techniques `copilot/` sont exclus de l’index ; les anciens extraits sont purgés
au prochain démarrage du serveur corrigé. Un plugin installé mais désactivé ne
devient pas une dépendance de SuperIA Bridge. Les documents ne prouvent pas à
eux seuls l’état courant d’un service.

Les modèles partagent le catalogue local autorisé, sans droit d’ordre financier.
Les outils workspace restent distincts des brouillons documentaires ; leur
présence au catalogue ne donne pas de droits d’écriture supplémentaires au
service systemd. Les secrets, modèles, bases, journaux et sauvegardes restent
hors Git. Les conflits Drive conservent les deux versions.

Les laboratoires, backtests et agents de développement restent à la demande.
Les projets de sessions multiples de bot ne décrivent pas des services lancés.
L’[ancienne architecture](historique/ARCHITECTURE-COCKPIT.md) est conservée pour
la traçabilité, sans servir de procédure d’exploitation.
