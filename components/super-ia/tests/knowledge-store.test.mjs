import test from 'node:test';
import { createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, rm, symlink, stat, rename } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { KnowledgeStore, sourcePaths, ollamaEmbeddings } from '../dist/web/knowledge-store.js';
import { createControlBackup, restoreControlBackup, verifyControlBackup } from '../dist/control/backup-manager.js';
import { ensureVaultMasterKey } from '../dist/security/vault.js';

async function fixture(embed = null, model = 'test') {
  const home = await mkdtemp(join(tmpdir(), 'knowledge-'));
  const vault = join(home, 'vault');
  await mkdir(vault);
  const store = await KnowledgeStore.open(home, embed, model);
  return { home, vault, store, async close() { this.store.close(); await rm(home, { recursive: true, force: true }); } };
}

test('index privé : recherche, accents, paragraphes, suppression et changement de coffre', async () => {
  const f = await fixture();
  try {
    await writeFile(join(f.vault, 'Réseau.md'), 'Introduction '.repeat(120) + 'Meshtastic communique par LoRa.');
    await mkdir(join(f.vault, '.private'));
    await writeFile(join(f.vault, '.private', 'Cache.md'), 'Meshtastic privé');
    await writeFile(join(f.home, 'externe.md'), 'Meshtastic externe');
    await symlink(join(f.home, 'externe.md'), join(f.vault, 'Lien.md'));
    await symlink(f.vault, join(f.vault, 'boucle'));
    await writeFile(join(f.vault, 'credentials.md'), 'Meshtastic identifiants');
    const result = await f.store.search(f.vault, 'reseau Meshtastic');
    assert.deepEqual(result.map(x => x.path), ['Réseau.md']);
    assert.match(result[0].excerpt, /LoRa/);
    assert.deepEqual(await f.store.search(f.vault, 'introuvable'), []);
    assert.equal((await stat(join(f.home, 'knowledge', 'knowledge.sqlite'))).mode & 0o777, 0o600);
    await rm(join(f.vault, 'Réseau.md'));
    await f.store.refresh(f.vault, true);
    assert.deepEqual(await f.store.search(f.vault, 'Meshtastic'), []);
    const other = join(f.home, 'other'); await mkdir(other);
    await writeFile(join(other, 'Autre.md'), 'Une autre bibliothèque.');
    assert.deepEqual((await f.store.search(other, 'bibliotheque')).map(x => x.path), ['Autre.md']);
    await rename(other, join(f.home, 'offline'));
    await assert.rejects(f.store.search(other, 'bibliotheque'));
  } finally { await f.close(); }
});

test('recherche par le sens sans mot commun, vecteurs persistants, invalidation du modèle', async () => {
  let batches = 0;
  const embed = async texts => { batches++; return texts.map(t => /chat|félin/i.test(t) ? [1, 0] : [0, 1]); };
  const f = await fixture(embed);
  try {
    await writeFile(join(f.vault, 'Animaux.md'), 'Le chat se repose.');
    await writeFile(join(f.vault, 'Cuisine.md'), 'La soupe mijote.');
    assert.deepEqual((await f.store.search(f.vault, 'félin')).map(x => x.path), ['Animaux.md']);
    const afterFirst = batches;
    await f.store.refresh(f.vault, true);
    assert.equal(batches, afterFirst, 'aucun recalcul des extraits inchangés');
    f.store.close();
    f.store = await KnowledgeStore.open(f.home, embed, 'test');
    await f.store.search(f.vault, 'félin');
    assert.equal(batches, afterFirst + 1, 'seule la question est vectorisée après réouverture');
    f.store.close();
    f.store = await KnowledgeStore.open(f.home, embed, 'autre-modele');
    assert.equal(f.store.status().embedded, 0);
    await f.store.refresh(f.vault, true);
    assert.equal(f.store.status().embedded, 2);
    await writeFile(join(f.vault, 'Animaux.md'), 'Le chat et les félins.');
    await f.store.refresh(f.vault, true);
    assert.equal(batches, afterFirst + 3);
  } finally { await f.close(); }
});

test('Ollama absent ou vecteurs invalides : recherche par mots conservée et délai de reprise', async () => {
  let calls = 0;
  const f = await fixture(async () => { calls++; throw new Error('absent'); });
  try {
    await writeFile(join(f.vault, 'Note.md'), 'Sauvegarde du serveur.');
    assert.equal((await f.store.search(f.vault, 'sauvegarde')).length, 1);
    assert.equal((await f.store.search(f.vault, 'sauvegarde')).length, 1);
    assert.equal(calls, 1);
    assert.match(f.store.status().semantic, /indisponible/);
  } finally { await f.close(); }
  const invalid = await fixture(async texts => texts.map(() => [NaN]));
  try {
    await writeFile(join(invalid.vault, 'Note.md'), 'Sauvegarde.');
    assert.equal((await invalid.store.search(invalid.vault, 'sauvegarde')).length, 1);
    assert.equal(invalid.store.status().embedded, 0);
  } finally { await invalid.close(); }
});

test('mémoire : validation humaine, attribution, persistance, oubli et sauvegarde restaurable', async () => {
  const f = await fixture();
  try {
    const proposal = f.store.remember({ content: 'Serveur : tester la sauvegarde.', kind: 'task', model: 'qwen3:8b', sources: ['Serveur.md', '../secret.md'] });
    assert.equal(proposal.status, 'proposal');
    assert.deepEqual(proposal.sources, ['Serveur.md']);
    assert.deepEqual(f.store.recall('serveur'), []);
    f.store.changeMemory(proposal.id, 'confirm');
    assert.equal(f.store.recall('serveur')[0].model, 'qwen3:8b');
    f.store.remember({ content: 'Répondre en français.', kind: 'preference' }, true);
    assert.equal(f.store.recall('autre question').length, 1);
    assert.throws(() => f.store.remember({ content: '' }), /caractères/);
    assert.throws(() => f.store.changeMemory('inconnu', 'delete'), /introuvable/);
    const backup = await createControlBackup(f.home);
    assert.ok(backup.manifest.files.some(x => x.name === 'knowledge.sqlite'));
    const target = join(f.home, 'restored');
    await restoreControlBackup(backup.directory, target, undefined, await ensureVaultMasterKey(f.home));
    const restored = await KnowledgeStore.open(target, null, 'test');
    try { assert.deepEqual(restored.listMemories(), f.store.listMemories()); } finally { restored.close(); }
    f.store.close(); f.store = await KnowledgeStore.open(f.home, null, 'test');
    assert.equal(f.store.recall('serveur').length, 2);
    f.store.changeMemory(proposal.id, 'delete');
    assert.equal(f.store.listMemories().length, 1);
  } finally { await f.close(); }
});

test('embeddings exclusivement vers Ollama local, pas de redirection ou téléchargement implicite', async () => {
  const original = globalThis.fetch;
  try {
    globalThis.fetch = async (url, options) => {
      assert.equal(url, 'http://127.0.0.1:11434/api/embed');
      assert.equal(options.redirect, 'error');
      assert.equal(JSON.parse(options.body).keep_alive, 0);
      return Response.json({ embeddings: [[1, 0]] });
    };
    assert.deepEqual(await ollamaEmbeddings(['bonjour']), [[1, 0]]);
    assert.deepEqual(sourcePaths(['/secret.md', '.private/secret.md', 'ok.md', 'ok.md', 'a\\b.md']), ['ok.md']);
  } finally { globalThis.fetch = original; }
});

test('sauvegardes v2 : empreintes vérifiées strictement, aucun manifeste legacy accepté (MCM-PSSI-02)', async () => {
  const f = await fixture();
  try {
    const masterKey = await ensureVaultMasterKey(f.home);
    const backup = await createControlBackup(f.home);
    // v2 valide avec la bonne clé
    assert.equal((await verifyControlBackup(backup.directory, masterKey)).valid, true);
    // mauvaise clé refusée
    const { randomBytes } = await import('node:crypto');
    assert.equal((await verifyControlBackup(backup.directory, randomBytes(32))).valid, false);
    // un ancien manifeste v1 en clair est refusé (plus de compatibilité legacy)
    const v1 = join(f.home, 'backups', 'backup-legacy');
    await mkdir(v1, { recursive: true });
    await writeFile(join(v1, 'HEADER.json'), JSON.stringify({ schemaVersion: 1, id: 'backup-20260101000000', createdAt: new Date().toISOString(), sourceHome: f.home }));
    assert.equal((await verifyControlBackup(v1, masterKey)).valid, false);
  } finally { await f.close(); }
});

test('historique privé : échanges, sources, réouverture, conflits et suppression', async () => {
  const f=await fixture();
  try {
    const conversation=f.store.createConversation('qwen3:8b');
    const saved=f.store.appendConversationTurn(conversation.id,0,'Reprendre le serveur','Tester la restauration.','qwen3:8b',['Serveur.md','../externe.md']);
    assert.equal(saved.revision,1);
    assert.deepEqual(saved.messages[1].sources,['Serveur.md']);
    const list=f.store.listConversations();
    assert.equal(list[0].messageCount,2);
    assert.equal(list[0].messages,undefined);
    assert.equal(list[0].title,'Reprendre le serveur');
    assert.throws(()=>f.store.appendConversationTurn(conversation.id,0,'Autre','Réponse','qwen3:8b',[]),/modifiée/);
    assert.throws(()=>f.store.deleteConversation(conversation.id,0),/modifiée/);
    f.store.close(); f.store=await KnowledgeStore.open(f.home,null,'test');
    assert.equal(f.store.conversation(conversation.id).messages[1].content,'Tester la restauration.');
    const backup=await createControlBackup(f.home);
    const restoredHome=join(f.home,'restored-conversations');
    await restoreControlBackup(backup.directory,restoredHome,undefined,await ensureVaultMasterKey(f.home));
    const restored=await KnowledgeStore.open(restoredHome,null,'test');
    try{assert.deepEqual(restored.conversation(conversation.id),saved);}finally{restored.close();}
    f.store.deleteConversation(conversation.id,1);
    assert.throws(()=>f.store.conversation(conversation.id),/introuvable/);
  }finally{await f.close();}
});

test('historique : limites explicites sans effacement silencieux', async () => {
  const f=await fixture();
  try {
    assert.throws(()=>f.store.createConversation('modèle invalide'),/invalide/);
    const item=f.store.createConversation('qwen3:8b');
    for(let revision=0;revision<100;revision++)f.store.appendConversationTurn(item.id,revision,'Question','Réponse','qwen3:8b',[]);
    assert.equal(f.store.conversation(item.id).messages.length,200);
    assert.throws(()=>f.store.appendConversationTurn(item.id,100,'Question','Réponse','qwen3:8b',[]),/pleine/);
    for(let i=1;i<100;i++)f.store.createConversation('qwen3:8b');
    assert.throws(()=>f.store.createConversation('qwen3:8b'),/plein/);
  }finally{await f.close();}
});


test('Copilot désactivé : exclure skills, prompts et conversations sans supprimer les documents',async()=>{
  const f=await fixture();
  try {
    for(const sub of ['skills/obsidian-markdown','copilot-conversations','system-prompts']){
      const dir=join(f.vault,'copilot',sub);await mkdir(dir,{recursive:true});await writeFile(join(dir,'SKILL.md'),'serveur ancien Copilot Vault QA');
    }
    await writeFile(join(f.vault,'Serveur.md'),'serveur SuperIA Bridge actif');
    const results=await f.store.search(f.vault,'serveur');
    assert.deepEqual(results.map(row=>row.path),['Serveur.md']);
    assert.equal(f.store.status().notes,1);
    assert.match(await readFile(join(f.vault,'copilot/skills/obsidian-markdown/SKILL.md'),'utf8'),/Copilot/);
    assert.deepEqual(sourcePaths(['copilot/skills/obsidian-markdown/SKILL.md','Copilot/system-prompts/test.md','Serveur.md']),['Serveur.md']);
  }finally{await f.close();}
});

test('ancien index Copilot : purge au démarrage, notes et historique privés conservés',async()=>{
  const f=await fixture();
  try {
    const conversation=f.store.createConversation('qwen3:8b');
    f.store.appendConversationTurn(conversation.id,0,'Question historique','Réponse historique','qwen3:8b',[]);
    f.store.close();
    const db=new DatabaseSync(join(f.home,'knowledge/knowledge.sqlite'));
    db.prepare('INSERT INTO chunks VALUES (?,?,?,?,?)').run('copilot/skills/ancien/SKILL.md',0,'ancienne consigne','old',null);
    db.prepare('INSERT INTO chunks VALUES (?,?,?,?,?)').run('Serveur.md',0,'note conservée','keep',null);db.close();
    f.store=await KnowledgeStore.open(f.home,null,'test');
    assert.equal(f.store.status().notes,1);
    assert.equal(f.store.conversation(conversation.id).messages[1].content,'Réponse historique');
  }finally{await f.close();}
});
