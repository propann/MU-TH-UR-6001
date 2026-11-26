import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm, symlink } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createHash } from 'node:crypto';
import { MarkdownIndex, splitMarkdown } from '../dist/web/markdown-index.js';

test('sections et lignes, titres dans code ignorés', () => {
 const chunks=splitMarkdown('# Radio\nLoRa\n```md\n# faux\n```\n## Audio\nDSP');
 assert.equal(chunks.length,2);
 assert.equal(chunks[0].section,'Radio');
 assert.equal(chunks[0].end,5);
 assert.equal(chunks[1].start,6);
});

test('index incrémental, citations, exclusions, suppression, persistance et échec de parcours', async () => {
 const dir=await mkdtemp(join(tmpdir(),'az-rag-'));
 const vault=join(dir,'vault'), docs=join(vault,'Docs'), db=join(dir,'index.sqlite');
 let index;
 try {
  await mkdir(docs,{recursive:true});
  const note='# Réseau\nMeshtastic utilise LoRa.';
  await writeFile(join(docs,'radio.md'),note);
  await writeFile(join(docs,'secret.md'),'LoRa interdit');
  await writeFile(join(dir,'outside.md'),'LoRa externe');
  await symlink(join(dir,'outside.md'),join(docs,'link.md'));
  index=await MarkdownIndex.open(vault,db,['Docs']);
  assert.deepEqual(await index.refresh(),{changed:1,removed:0,unchanged:0,notes:1});
  const hit=index.search('réseau LoRa')[0];
  assert.equal(hit.path,'Docs/radio.md');
  assert.equal(hit.section,'Réseau');
  assert.equal(hit.startLine,1);
  assert.equal(hit.endLine,2);
  assert.equal(hit.sha256,createHash('sha256').update(note).digest('hex'));
  assert.equal(index.search('LoRa').length,1);
  assert.equal((await index.refresh()).unchanged,1);
  await writeFile(join(docs,'radio.md'),'# Audio\nSynthèse');
  assert.equal((await index.refresh()).changed,1);
  assert.equal(index.search('LoRa').length,0);
  assert.equal(index.search('synthese').length,1);
  await writeFile(join(docs,'big.md'),'x'.repeat(200001));
  await assert.rejects(index.refresh());
  assert.equal(index.search('synthese').length,1);
  await rm(join(docs,'big.md'));
  index.close();index=undefined;
  index=await MarkdownIndex.open(vault,db,['Docs']);
  assert.equal(index.search('synthese').length,1);
  await rm(join(docs,'radio.md'));
  assert.equal((await index.refresh()).removed,1);
  assert.equal(index.search('synthese').length,0);
  await assert.rejects(MarkdownIndex.open(vault,db,['Autre']));
  await assert.rejects(MarkdownIndex.open(vault,join(vault,'bad.sqlite'),['Docs']));
 }finally{index?.close();await rm(dir,{recursive:true,force:true});}
});
