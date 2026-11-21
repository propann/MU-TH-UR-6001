# MU-TH-UR 6000 — Mother

> Terminal personnel dans Obsidian pour l'IA locale, la connaissance, la veille et
> le trading simulé.

```text
╔══════════════════════════════════════════════════════════════╗
║  MU-TH-UR // UNE PORTE · DES SERVICES ISOLÉS · ZÉRO SECRET  ║
╚══════════════════════════════════════════════════════════════╝
```

MU-TH-UR 6000 — Mother — rassemble les interfaces et procédures d'exploitation
du poste Azoth. Obsidian est l’interface principale et la mémoire durable.
Ce dépôt est le point canonique pour l'architecture, le rack, la configuration
et le déploiement du système.

## Vue d'ensemble

| Module | Rôle | État |
|---|---|---|
| Obsidian | interface principale et RSS via `rss-dashboard` | interface retenue |
| Super IA | chat Ollama/Mistral, outils locaux et citations Obsidian | opérationnel |
| Quant Core | Freqtrade et console de trading | `dry-run` uniquement |
| SuperIA-Vault | source documentaire officielle | édition utilisateur + brouillons IA dans `Inbox/` |

```text
Obsidian ── /ia/ sur 8765 ── Super IA (un seul processus)
    │                         ├── Ollama privé
    │                         ├── mémoire, voix, brouillons Inbox
    │                         └── API Quant Core privée ── bot dry-run
    └── rss-dashboard ── flux RSS
```

## État de référence

Le [déploiement actuel](docs/DEPLOIEMENT.md) décrit les fichiers observés, les
corrections locales non encore commitées et les vérifications restantes. Les
anciens cockpits ne sont plus des dépendances de cette architecture.

## Captures

Les captures destinées à la vitrine sont gérées dans
[`docs/captures/`](docs/captures/README.md). Elles doivent être relues avant
publication afin d'écarter adresse privée, nom de note, clé, solde ou donnée de
trading personnelle.

| Interface | Emplacement | Capture |
|---|---|---|
| Super IA, voix, mémoire | panneau natif Obsidian | manuelle dans Obsidian |
| Suivi trading | fenêtre Trading du bridge | manuelle dans Obsidian |
| RSS | plugin rss-dashboard | manuelle dans Obsidian |

## Sécurité par défaut

- aucun `.env`, jeton, mot de passe ou identifiant Drive dans Git ;
- Ollama, Super IA et Quant Core liés à `127.0.0.1` ;
- seule l’entrée Obsidian sur 8765 publie les routes nécessaires au panneau ;
- l’accès local ne possède plus de système d’identifiant, mot de passe ou jeton ;
- Freqtrade reste en `dry-run`, sans clé d'exchange ;
- l'IA n'active pas le trading et ne place aucun ordre ;
- Obsidian est éditable par l'utilisateur ; l'écriture IA reste limitée à de
  nouveaux brouillons dans `Inbox/` ;
- tous les modèles Ollama locaux ont le même jeu d'outils workspace/Obsidian ;
  aucun modèle ne reçoit de secret ni d'action de trading.

## Sources et livraison locale

Les sources ne sont pas copiées dans ce dépôt. Les références historiques sont
tenues dans [`config/services.yaml`](config/services.yaml) et expliquées dans
[`services/README.md`](services/README.md).

| Composant | Dépôt | Branche de livraison |
|---|---|---|
| MU-TH-UR 6000 / Azoth Ultime | `propann/MU-TH-UR-6000` | `main` |
| Super IA | `propann/super-ia` | `feat/obsidian-memory` |
| Quant Core | `propann/freqtrade` | `rebuild/engine-optional` |

## Migration, démarrage et contrôle

```bash
bash scripts/activer-obsidian.sh
systemctl --user start azoth.target
bash scripts/verifier-azoth-actif.sh
bash scripts/tester-ia-locale.sh
```

Les tâches de préparation sont idempotentes et documentées dans `scripts/`.
Ne jamais démarrer tous les laboratoires pour un simple contrôle documentaire.

## Documentation

- [Reprise depuis une autre machine](docs/REPRISE-RESEAU.md)

- [Audit du système au 21 novembre](docs/AUDIT-OBSIDIAN-2026-11-21.md)
- [Plan d’évolution par priorité](docs/PLAN-EVOLUTION-OBSIDIAN.md)

- [Guide actuel Obsidian](docs/OBSIDIAN.md)
- [Rack logiciel de Mother](docs/RACK-LOGICIEL.md)
- [Architecture](docs/ARCHITECTURE.md)
- [État du déploiement](docs/DEPLOIEMENT.md)
- [IA et Obsidian](docs/IA-OBSIDIAN.md)
- [Incident IA du 12 novembre](docs/INCIDENT-IA-2026-11-12.md)
- [Interface unifiée](docs/INTERFACE.md)
- [Réseau local](docs/RESEAU-LOCAL.md)
- [Audit Git et poste de développement](docs/AUDIT-GIT-ET-DEV.md)

## Règle d'or

Le dépôt contient la structure reproductible et les décisions. Les données
runtime, journaux, modèles, coffres, sauvegardes et identifiants restent hors
Git.
