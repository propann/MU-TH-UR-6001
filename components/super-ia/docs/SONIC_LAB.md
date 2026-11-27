# Sonic Lab — studio musical local

**Référence corpus Native V3 : 500/500 résultats audio positifs, 56/56 tests locaux.** Voir [gel Native V3](SONIC_LAB_GEL_NATIVE_V3.md). Version installée distincte.

**Référence fonctionnelle récente : 3ea4b79**, branche feat/sonic-lab-finition, PR #4, CI 46003578941 verte, 52 tests locaux réussis et fonctionnement global Pop!_OS confirmé le 27 novembre. Voir [étude profonde](SONIC_LAB_ETUDE_PROFONDE_2026-11-27.md), [alignement du coffre](SONIC_LAB_COFFRE_ALIGNEMENT.md) et [roadmap de référence](SONIC_LAB_ROADMAP_V2.md). Les références antérieures ci-dessous sont historiques.

**Référence fonctionnelle : c6d07687337b9ecf5d46fb121d1c2ec389aff5a8.** Qualification locale Pop!_OS : 46 tests unitaires, 38 recettes catalogue et signal audio ; CI [45825794345](https://github.com/propann/MU-TH-UR-6001/actions/runs/45825794345), deuxième tentative réussie. Installation et recette Obsidian confirmées globalement par l'utilisateur le 26 novembre 2026. Version candidate sur develop ; aucune fusion impliquée par cette documentation.

Sonic Lab est un instrument de composition par code, intégré à SuperIA Bridge dans Obsidian. Mother est un copilote local : elle rédige des partitions ou discute, sans contrôler le transport ni le mixage.

## Lire dans cet ordre

| Besoin | Document |
|---|---|
| Jouer, composer, sauvegarder | [Guide utilisateur](SONIC_LAB_GUIDE_UTILISATEUR.md) |
| Comprendre le moteur et contribuer | [Architecture multipartition](SONIC_LAB_MULTIPARTITION_V1.md) |
| Écrire des patterns et alimenter le coffre | [Convention Strudel](STRUDEL_CONVENTION_V1.md) |
| Contrat Mother et morceaux liés | [Règles d'écriture](../../../docs/SONIC_LAB_REGLES_ECRITURE.md) |
| Installer et revenir en arrière | [Installation](SONIC_LAB_INSTALLATION.md) |
| Diagnostiquer et reproduire les tests | [Dépannage et qualification](SONIC_LAB_DEPANNAGE.md) |
| Preuves et clôture | [Qualification V1](../../../docs/SONIC_LAB_V1_QUALIFICATION.md) |
| Historique | [Livraison du 26 novembre](SONIC_LAB_RELEASE_2026-11-26.md), [roadmap](SONIC_LAB_ROADMAP.md) |

## Principes non négociables

- Un morceau, trois emplacements permanents, une à trois partitions composées. Aucun rôle obligatoire.
- Une partition = une voix logique, un orbit et un rack FX. Tempo commun.
- Le coffre conserve le projet structuré et le code compilé ; les entrées individuelles dérivent de la note mère.
- Aucun auto-play à la demande de Mother, au chargement ou au reset. L'humain décide.
- Le moteur embarqué ne contacte pas de CDN ni de samples distants. Le serveur local Ollama est distinct ; pas de coupure Internet du poste.
- Pas de migration destructrice du coffre, pas de déploiement automatique, pas de fusion main sans décision explicite.

## Suivi de la V1.1

La navigation Azothwave et la recette WAV navigateur sont validées en CI au commit `afa2947` ; voir [état des lieux Azothwave](SONIC_LAB_AZOTHWAVE.md) et [cases de suivi actuelles](SONIC_LAB_ROADMAP.md#suivi-v11--navigation-azothwave-26-novembre-2026). La référence V1 ci-dessus reste historique ; installation de cette mise à jour dans Obsidian à confirmer.

## Limites

Dans le catalogue embarqué historique, 38 entrées sans banque et cinq entrées samples désactivées ; la banque Azothwave V1.1 possède un navigateur WAV distinct, qualifié en CI avec fixture. Les gains de voix sont des overrides de patterns, non des faders post-effets. Le profil de rédaction est volontairement restreint. Le master et les auditions ne sont pas persistés. Pas d'export WAV/stems, MIDI ou sampler qualifié dans V1. La mesure de signal ne constitue pas une certification de qualité musicale ou d'isolation analogique. Respecter les licences du moteur et des contenus avant redistribution.
