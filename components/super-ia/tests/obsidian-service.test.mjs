import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createObsidianDraft, readObsidianNote } from '../dist/obsidian/service.js';

test('service Obsidian partagé : lecture bornée et brouillon Inbox sans écrasement', async () => {
  const root = await mkdtemp(join(tmpdir(), 'obsidian-service-'));
  const vault = join(root, 'vault');
  const inbox = join(root, 'inbox');
  try {
    await mkdir(vault); await mkdir(inbox);
    await writeFile(join(vault, 'Serveur.md'), 'état du serveur');
    assert.deepEqual(await readObsidianNote(vault, 'Serveur.md'), { path: 'Serveur.md', content: 'état du serveur', truncated: false });
    await assert.rejects(readObsidianNote(vault, '../secret.md'), /invalide/);
    await symlink(join(vault, 'Serveur.md'), join(vault, 'Lien.md'));
    await assert.rejects(readObsidianNote(vault, 'Lien.md'), /liée/);
    const created = await createObsidianDraft(inbox, { title: 'Test / MCP', content: 'Brouillon contrôlé.', sources: ['Serveur.md', '../secret.md'] });
    assert.match(created.path, /^Inbox\/.*Test MCP\.md$/);
    const text = await readFile(join(inbox, created.path.slice('Inbox/'.length)), 'utf8');
    assert.match(text, /status: brouillon/);
    assert.match(text, /\[\[Serveur\]\]/);
    assert.doesNotMatch(text, /secret/);
    const second = await createObsidianDraft(inbox, { title: 'Test / MCP', content: 'Deuxième brouillon.' });
    assert.notEqual(second.path, created.path);
  } finally { await rm(root, { recursive: true, force: true }); }
});
