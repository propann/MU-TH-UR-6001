# MDF 1.0 — Spécification du schéma documentaire minimal (Mother Document Format)

Date : 2026-12-03. Branche : `feat/memory-migration-01` (base `develop`). Mission : MEMORY-MIGRATION-01 (étude préalable MEMORY-01).
Document 100 % technique : aucun contenu personnel, aucun chemin utilisateur, aucun secret.

## 1. Principes

- **Markdown + frontmatter YAML reste la source éditable canonique** (étude MEMORY-01, option A « fichiers d'abord »).
- L'index (FTS5, embeddings, graphe) est un **dérivé régénérable**, jamais une source.
- **Aucun champ inconnu n'est supprimé** : la migration est additive (ajout/normalisation), jamais destructive.
- **Aucune information manquante n'est inventée** : `id` absent → généré à la migration et marqué `id_genere: true`.
- Rétrocompatibilité : les anciennes clés (`status`, `Related`) restent lisibles pendant une période de transition.

## 2. Schéma frontmatter MDF 1.0

| Champ | Type | Requis | Règle |
|---|---|---|---|
| `schema` | string | oui | toujours `mdf/1.0` (versionnage du schéma) |
| `id` | string | oui | `YYYYMMDD-<slug>` unique, jamais réutilisé ; jamais déduit du seul nom de fichier |
| `type` | enum | oui | `note \| etude \| projet \| cours \| article \| journal \| personnel \| template` |
| `statut` | enum | oui | `brouillon \| valide \| archive` (remplace `status` ; transition douce) |
| `date` | ISO 8601 | oui | date de création du document |
| `revision` | entier | non | incrémenté à chaque modification structurante |
| `tags` | liste | non | minuscules, sans `#` |
| `aliases` | liste | non | anciens titres / redirects |
| `sources` | liste | non | provenance : chemins relatifs ou URLs, jamais de secrets |
| `related` | liste | non | IDs MDF d'autres documents (complète les wikilinks) |
| `gdoc_id` | string | non | lien conservé vers le Google Doc original lors d'un export (les `.gdoc` ne sont pas une sauvegarde) |

Tous les autres champs existants sont **conservés tels quels** (ex. `auteur`, `discipline`, `methode`, `depot`, `cssclasses`).

## 3. Règles de classement (arborescence cible)

```
00-Index/            navigation, atlas
01-Projets/          projets actifs (+ Etudes/)
02-Domaines/         savoir organisé (ex-Doc principale, Formation)
03-Ressources/       articles de veille importés (Veille/YYYY-MM/), références
04-Archives/         projets terminés, Inbox trié
05-Journal/          05-Journal/YYYY-MM-DD.md
_attachments/<id>/   pièces jointes référencées par chemin relatif stable
```

Dossiers système réservés (DocumentStore) : `.versions/`, `.trash/`, `.meta/` — jamais dans le canon Cloud.

## 4. Identifiants et liens

- L'`id` MDF est la cible stable des liens : `[[id:YYYYMMDD-slug]]`, résolu par l'index (VaultManager.graph) en plus des wikilinks classiques.
- Renommer un fichier ne casse plus les relations ; le rapport « liens cassés » de Knowledge Studio reste l'outil de contrôle.

## 5. Processus

- **Import Mother Watch (V09)** : articles favoris/unread exportés en batch vers `03-Ressources/Veille/YYYY-MM/<id>.md` avec `type: article`, `sources: [<url>]`, `gdoc_id` vide ; jamais d'écrasement (Inbox d'abord).
- **Étude profonde** : brouillon Inbox → `01-Projets/<projet>/Etudes/<id>.md`, structure imposée (décision, preuves, limites, sources), `statut: valide` à validation opérateur.
- **Export Google Docs** : chaque `.gdoc` cloud-only est exporté en Markdown éditable + PDF portable dans le coffre, avec `gdoc_id` conservé ; l'original Google n'est jamais supprimé.

## 6. Indexation IA (rappel de l'étude MEMORY-01)

FTS5 par sections (`splitMarkdown`, lignes conservées, blocs de code ignorés) en socle lexical ;
embeddings locaux (Ollama loopback) en reclassement hybride borné ; citations `path/section/startLine/endLine/sha256` ;
périmètres explicites (`SUPERIA_RAG_SCOPES`, dossiers sensibles exclus) ; mémoires `proposal`/`confirmed` ;
anti-injection : les extraits RAG sont des données balisées dans le contexte, jamais des consignes système.

## 7. Transformation type (aperçu)

Avant :
```yaml
---
status: brouillon
type: audit
Related: ["[[...]]"]
---
```
Après (MDF 1.0) :
```yaml
---
schema: mdf/1.0
id: 20261121-audit-systeme-obsidian
type: note
statut: brouillon        # status -> statut (rétrocompatibilité assurée)
related: ["20261121-audit-systeme-obsidian"]   # Related -> related, IDs MDF
# champs inconnus conservés tels quels
---
```
