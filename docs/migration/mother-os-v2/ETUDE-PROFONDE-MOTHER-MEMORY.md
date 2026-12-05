# Étude profonde — Mother Memory (alternative native à Obsidian)

Date : 2026-11-30. Mode PLAN. Aucun code modifié, aucune donnée déplacée. Branche `research/mother-v2-vision`.

## Objectif
Remplacer progressivement Obsidian par notre propre application de notes/connaissances, tout en gardant le bridge Obsidian disponible pour la transition (compatibilité historique, export vérifié avant retrait).

## Périmètre fonctionnel
Markdown (CommonMark + frontmatter YAML), édition visuelle (WYSIWYG léger ou dual éditeur), backlinks `[[...]]` + graph des liens, recherche locale (FTS5 + vectorielle locale via embeddings Ollama existants), journal (notes datées), projets (dossiers + vues), pièces jointes (images/PDF/audio) référencées jamais copiées en double, synchronisation (Drive reste autorité tant que non validé ; mode création-exclusive Inbox conservé), mémoire IA (mémoires validées/propositions, déjà en place via KnowledgeStore).

## Réutilisation de l'existant (fondation)
- `src/web/knowledge-store.ts` : SQLite (`knowledge.sqlite`), index FTS lexical + embeddings `ollamaEmbeddings` (127.0.0.1:11434), tables chunks/memories/conversations, `sourcePaths` (anti-traversal, exclusions credentials/secrets).
- `src/web/markdown-index.ts` : indexation Markdown. `obsidian-entry.ts` : contrats HTTP/SSE. `lan-auth.ts` : auth réutilisable. Registre de modules V05 : nouveau module `mother-memory`.
- Le coffre Drive (`SuperIA-Vault`) reste la source de vérité des notes existantes : **import à blanc d'abord, migration réversible, jamais d'écrasement**.

## Choix techniques proposés
| Sujet | Choix | Justification |
|---|---|---|
| Stockage | Fichiers Markdown sur disque (Drive sync) + index SQLite local | formats ouverts, données existantes préservées, diff/versionnable hors secrets |
| Éditeur | CodeMirror 6 (déjà dans sonic-repl) + mode visuel léger | pas de dépendance lourde, CSP compatible |
| Recherche | FTS5 lexical + embeddings locaux (option) | 100 % local, déjà qualifié |
| Graphe/backlinks | index SQLite des liens `[[...]]`, rendu WebGL/Canvas léger | local, rapide |
| Sync | Drive via rclone existant ou API, création-exclusive, conflits notifiés | autorité Drive conservée jusqu'à validation |
| Pièces jointes | dossier `attachments/` référencé par chemin relatif + hash | jamais de binaires en Git |
| Sécurité | mêmes protections : loopback/Bearer, CSP, SSRF, aucune note envoyée à une IA distante | fondation FIX-02..05 |

## Contrats à définir dès V05 (voir MOTHER-CORE-CONTRACTS.md)
`DocumentStore` (CRUD Markdown + frontmatter + liens), `SearchIndex` (FTS + vector), `AttachmentRef` (path + sha256 + taille), `SyncPlan` (création-exclusive), permissions `vault-read`, `vault-draft` étendues en `memory-write`.

## Risques
- Conflits de sync Drive (résoudre par révision + humain, jamais d'écrasement auto).
- Taille de l'index sur gros coffres (chunking + rebuild borné, déjà en place).
- Double emploi temporaire avec le bridge Obsidian (un seul chemin d'écriture actif à la fois).

## Critères de sortie (mission V14 future)
Import à blanc d'un coffre fixture, parité de recherche vs Obsidian sur fixture, recette physique lecture/édition/backlinks, rollback documenté.
