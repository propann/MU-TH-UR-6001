// ACCEPTANCE-2026-12-04 — non-régression Canvas : un dessin .canvas doit pouvoir être
// créé, modifié, rouvert, versionné et restauré via DocumentStore (le Desktop écrit
// les .canvas via /api/docs/file). Le contenu doit être validé (JSON de nœuds/arcs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DocumentStore } from '../dist/web/document-store.js';

test('canvas : création, modification, réouverture, historique et validation du contenu', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'canvas-regression-'));
  t.after(async () => { await rm(root, { recursive: true, force: true }).catch(() => {}); });
  const store = await DocumentStore.open(root);

  const path = 'Dessins/test-acceptance.canvas';
  const v1 = JSON.stringify({ nodes: [{ id: 'n1', type: 'text', text: 'hello' }], edges: [] });
  const v2 = JSON.stringify({ nodes: [{ id: 'n1', type: 'text', text: 'hello' }, { id: 'n2', type: 'text', text: 'world' }], edges: [{ id: 'e1', source: 'n1', target: 'n2' }] });

  // 1. création acceptée (régression : refus 400 « Seules les notes .md » avant le correctif)
  const c1 = await store.save(path, v1);
  assert.equal(c1.ok, true, `création .canvas refusée: ${JSON.stringify(c1)}`);

  // 2. réouverture : contenu identique, JSON valide
  const r1 = await store.read(path);
  assert.equal(r1.content, v1);
  const parsed = JSON.parse(r1.content);
  assert.equal(parsed.nodes.length, 1);

  // 3. modification + versionnage de l'ancienne version
  const c2 = await store.save(path, v2);
  assert.equal(c2.ok, true);
  const r2 = await store.read(path);
  assert.equal(JSON.parse(r2.content).nodes.length, 2);
  assert.equal(JSON.parse(r2.content).edges.length, 1);

  // 4. historique : au moins une version conservée, restaurable
  const versions = await store.listVersions(path);
  assert.ok(versions.length >= 1, 'aucune version conservée');
  const restored = await store.restoreVersion(path, versions[0].version ?? versions[0]);
  assert.equal(restored.ok, true);
  const r3 = await store.read(path);
  assert.equal(r3.content, v1, 'la restauration ne ramène pas la v1');

  // 5. les .md restent acceptés et les autres extensions toujours refusées
  const md = await store.save('Inbox/note.md', '# note\n');
  assert.equal(md.ok, true);
  await assert.rejects(() => store.save('Inbox/evil.txt', 'x'), /\.md|\.canvas/);

  // 6. le fichier existe réellement sur disque avec le contenu validé
  const onDisk = await readFile(join(root, path), 'utf8');
  assert.equal(JSON.parse(onDisk).nodes.length, 1, 'contenu restauré sur disque = v1');
});
