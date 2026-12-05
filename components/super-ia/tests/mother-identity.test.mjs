import test from 'node:test';
import assert from 'node:assert/strict';
import {MOTHER_IDENTITY,identityQuestion} from '../dist/web/mother-identity.js';
import {KnowledgeStore} from '../dist/web/knowledge-store.js';
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
test('identity distinguishes QuantCore from system and never asserts live status',()=>{
 assert.match(MOTHER_IDENTITY,/QuantCore est seulement/);assert.match(MOTHER_IDENTITY,/Sonic Lab/);assert.match(MOTHER_IDENTITY,/Windows peut/);
 assert.equal(identityQuestion('Présente mon projet MU-TH-UR.'),true);
 assert.equal(identityQuestion('Présente mon projet MU-TH-UR et vérifie les services'),false);
});
test('lexical mode never calls embeddings even on fresh index',async()=>{
 const root=await mkdtemp(join(tmpdir(),'mother-lex-'));const vault=join(root,'vault');await mkdir(vault);await writeFile(join(vault,'Projet.md'),'Architecture Mother et réseau local');
 const old=process.env.SUPERIA_RAG_SCOPES;delete process.env.SUPERIA_RAG_SCOPES;
 let calls=0,store;
 try{store=await KnowledgeStore.open(join(root,'state'),async texts=>{calls++;return texts.map(()=>[1,2]);});const hits=await store.search(vault,'Mother',true);assert.equal(calls,0);assert.equal(hits[0].path,'Projet.md');}
 finally{store?.close();if(old!==undefined)process.env.SUPERIA_RAG_SCOPES=old;await rm(root,{recursive:true,force:true});}
});
