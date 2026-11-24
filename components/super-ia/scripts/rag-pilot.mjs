// Pilote hors production : aucun serveur, modèle ou appel réseau.
import { MarkdownIndex } from '../dist/web/markdown-index.js';
import { resolve, basename } from 'node:path';
const [vault, database, query, ...scopes] = process.argv.slice(2);
if (!vault || !database || !query || !scopes.length || basename(database) !== 'rag-pilot.sqlite') {
  console.error('Usage: node scripts/rag-pilot.mjs COFFRE /chemin/rag-pilot.sqlite QUESTION DOSSIER [DOSSIER...]');
  process.exitCode=2;
} else {
  let index;
  try {
    index=await MarkdownIndex.open(resolve(vault),resolve(database),scopes);
    const refresh=await index.refresh();
    console.log(JSON.stringify({refresh,sources:index.search(query)},null,2));
  } catch(error) {
    console.error(error instanceof Error ? error.message : 'Erreur du pilote');
    process.exitCode=1;
  } finally { index?.close(); }
}
