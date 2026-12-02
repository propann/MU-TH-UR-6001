# Feuille de route MU-TH-UR — la porte, les profils et les 3 machines

> Étude rédigée le 02/12/2026 par Claude Code (poste Windows), à partir des échanges avec Azoth.
> Copie de travail dans le coffre : `Inbox/2026-12-02 — Feuille de route MU-TH-UR — porte, profils et 3 machines.md`.

> [!summary] L'idée en une phrase
> **Les services lourds tournent une seule fois** sur la tour Pop!_OS, derrière **une porte unique (Coolify)**. **Chaque machine reste autonome** et ne prend que ce dont elle a besoin, grâce à un **profil**. Le ThinkPad, depuis n'importe quel réseau, passe par la porte pour se mettre à jour, récupérer les outils et le coffre.

## 1. Les 3 machines

| Machine | Rôle | Ce qui tourne dessus |
|---|---|---|
| **Tour Pop!_OS** (toujours allumée) | serveur + porte | Coolify (porte), **le seul bot de trading**, n8n, mémoire IA (superia-web), répartiteur IA, Ollama |
| **Tour Windows** (à côté) | poste de travail | Obsidian, outils de formation (VMware, Packet Tracer), outils IA en ligne de commande, Ollama en renfort si besoin |
| **ThinkPad E14** (Pop!_OS, nomade) | client léger | Obsidian, outils IA en ligne de commande, **rien de lourd** |

```
          Toi (PC, ThinkPad, téléphone, Obsidian)
                          │  Tailscale (marche sur n'importe quel réseau)
                          ▼
          ┌──────────────────────────────────┐
          │ Tour Pop!_OS — LA PORTE (Coolify) │
          │ HTTPS · mot de passe · journaux   │
          │ route /ia/ → répartiteur (LiteLLM)│
          └──────┬─────────────────┬──────────┘
                 ▼                 ▼
          Ollama (Pop)       Ollama (Windows)
```

## 2. Ce que la porte distribue

| Quoi | Sur le serveur | Sur les autres machines |
|---|---|---|
| **Le coffre** (mémoire + documentation, pour moi et les IA) | copie de référence | copie synchronisée, **lisible hors ligne** |
| **Les outils** (dépôt MU-TH-UR-6001) | version de référence | installation **selon le profil** |
| **Le trading** | **1 seul bot** (dry-run) | rien : tableau de bord à travers la porte |
| **L'IA** | répartiteur + Ollama | demandes envoyées à la porte, qui choisit la machine libre |
| **Les mises à jour** | — | une commande « se mettre à jour » |

## 3. Les profils (à ajouter au dépôt)

Un fichier, par exemple `config/profils.yaml`, dit ce que chaque machine installe :

```
serveur   : porte, trading, n8n, memoire-ia, repartiteur, ollama
poste     : obsidian, ollama, outils-ia, outils-formation
portable  : obsidian, outils-ia
```

Une commande unique, par exemple `scripts/se-mettre-a-jour.sh` (et sa version PowerShell pour Windows) :

1. vérifie que la porte répond (Tailscale) ;
2. récupère le dépôt (`git pull`) ;
3. synchronise le coffre ;
4. installe ou met à jour **seulement** les briques du profil de la machine ;
5. affiche un bilan court (OK / à faire).

## 3 bis. L'assistant de configuration (à la première connexion)

Une fois la machine connectée au système, un assistant `configurer-machine` :

1. **mesure la machine** : processeur, mémoire, carte graphique et sa mémoire (VRAM), place disque ;
2. **en déduit un palier IA** (tableau ci-dessous) ;
3. **propose des modules à cocher**, chacun **installable et désinstallable seul** ;
4. **enregistre le choix** dans le profil de la machine (`config/machines/<nom>.yaml`), relu par « se mettre à jour ».

### Le catalogue de modules

| Famille | Module | Besoin minimum | Remarque |
|---|---|---|---|
| **Socle** (toujours) | connexion (Tailscale), coffre synchronisé, Obsidian | — | non décochable |
| **IA** | IA texte (Ollama + modèle du palier) | 8 Go RAM | ou « IA via la porte » si la machine est trop faible |
| | IA code | palier B | |
| | IA vision (lire une image) | palier B | |
| | IA image (ComfyUI) | GPU 8 Go | |
| | Voix : lecture (Piper) / dictée (Whisper) | léger / palier B | |
| | Mémoire (embeddings) | léger | `embeddinggemma` partout |
| **Photo** | darktable (développement RAW) | léger | |
| | digiKam (catalogue) | léger | |
| | GIMP (retouche) | léger | |
| | IA photo (agrandir, débruiter) | GPU 8 Go | |
| **Musique** | Sonic Lab / Strudel | navigateur | léger, marche partout |
| | Station audio (Ardour ou Reaper) | 8 Go RAM | |
| | Outils OP-1 / AZ-2 | léger | |
| **Trading** | tableau de bord Quant Core | navigateur | le bot reste **sur le serveur seulement** |
| **Formation** | VMware, Packet Tracer | 16 Go RAM | poste Windows |

### Les paliers IA (modèles en Q4)

Règle : **≈ 0,6 Go de mémoire par milliard de paramètres + 1 à 2 Go de marge**. Si le modèle tient dans la VRAM, il est rapide ; sinon, il déborde sur la RAM et devient lent.

| Palier | Machine type | Taille conseillée | Exemples (à revérifier à l'installation) |
|---|---|---|---|
| **A — léger** | pas de carte graphique, 8-16 Go RAM (ThinkPad) | 1 à 4 milliards | `qwen3:4b`, `gemma3:4b`, `llama3.2:3b` · ou IA via la porte |
| **B — moyen** | carte graphique 8 Go | 7 à 9 milliards | `qwen3:8b`, `qwen2.5-coder:7b`, `qwen2.5-vl:7b` |
| **C — confort** | carte graphique 16 Go | 12 à 14 milliards | `qwen3:14b`, `qwen2.5-coder:14b`, `gemma3:12b` |
| **D — fort** | carte graphique 24 Go et plus | 24 à 32 milliards | `qwen3:32b`, `gemma3:27b`, `mistral-small` |

### Mesuré le 02/12/2026

| Machine | Processeur | RAM | Carte graphique | Palier |
|---|---|---|---|---|
| **Tour Windows** | Xeon E5-2680 v4, 14 cœurs / 28 threads | 48 Go | RTX 4060 Ti **16 Go** | **C** (déjà installés : qwen3 8b/14b, qwen2.5-coder 7b/14b, qwen2.5-vl 7b, embeddinggemma) |
| Tour Pop!_OS | à mesurer | | | |
| ThinkPad E14 | à mesurer | | | A probable |

## 4. À ajouter à l'outil de connexion

Les scripts existants (`verifier-connexion-obsidian.sh`, `verifier-terrain.sh`, `docs/REPRISE-RESEAU.md`) doivent apprendre :

- [ ] **Tailscale** : la machine est-elle connectée ? la porte est-elle joignable par son nom Tailscale ?
- [ ] **Le profil** de la machine : lequel, et ce qui manque par rapport à lui
- [ ] **La porte** : `/healthz` à travers Coolify (et non plus en direct sur l'adresse LAN du serveur)
- [ ] **Le répartiteur IA** : quels Ollama sont vus et lesquels répondent
- [ ] **L'adresse IP** : ne plus écrire d'adresse en dur (l'adresse DHCP de la Pop a déjà changé) → nom Tailscale ou réservation dans la box

## 5. Les étapes, dans l'ordre

- [ ] **0. Vérifier la visibilité du dépôt GitHub** (le README le décrit comme privé)
- [ ] **1. Tailscale** sur les 3 machines → elles se voient quel que soit le wifi (Starlink = CGNAT : impossible d'entrer depuis Internet sans ça)
- [ ] **2. Ollama ouvert seulement à la porte** sur chaque machine (Ollama n'a pas de mot de passe : jamais le port 11434 ailleurs que derrière la porte)
- [ ] **3. Coolify sur la tour Pop** : proxy en HTTPS + mot de passe, clé SSH dédiée pour Coolify (il demande root : rien d'autre ouvert)
- [ ] **4. LiteLLM déployé par Coolify** avec les 2 Ollama déclarés, route `/ia/` dans le proxy (*Servers → Proxy → Dynamic Configurations*)
- [ ] **5. Fichier des profils + commande « se mettre à jour »**
- [ ] **6. Test ThinkPad** depuis un autre réseau : se met à jour, lit le coffre, pose une question à l'IA
- [ ] **7. Test de panne** : éteindre une machine → l'IA bascule sur l'autre

## 6. Points d'attention

| Point | Pourquoi | Quoi faire |
|---|---|---|
| La tour Pop porte tout | si elle tombe : plus de porte ni de trading | sauvegarde `restic` **hors de la tour** (Drive ou disque externe), restauration testée |
| Le code qui tourne ≠ le dépôt | `DEPLOIEMENT.md` : worktree avec modifications non enregistrées | enregistrer dans Git ce qui tourne vraiment avant de construire dessus |
| Coolify ne relie pas les machines seul | chaque serveur Coolify a sa propre porte par défaut | configuration dynamique du proxy vers les IP Tailscale |
| Coffre lisible hors ligne | le ThinkPad doit pouvoir lire la doc sans réseau | la porte synchronise, elle n'est pas obligatoire pour lire |
| 1 seul bot de trading | inutile d'en avoir 3 | profil `serveur` seulement, dry-run conservé |
| Wifi Starlink multiples | la Pop était sur un autre wifi que le PC le 02/12 | réservation d'adresse dans la box + Tailscale |

## 7. État au 02/12/2026

- Connexion : « pas trop mal » (avis d'Azoth).
- Tour Pop : sur un wifi Starlink différent du PC Windows, donc pas joignable en SSH depuis lui pour l'instant.
- Coolify : installation à confirmer sur la tour Pop.
