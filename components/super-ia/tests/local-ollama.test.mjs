import test from 'node:test';
import assert from 'node:assert/strict';
import { LocalOllama } from '../dist/providers/local-ollama.js';
const digest='a'.repeat(64);
const mock=(calls, overrides={})=>async(url,init)=>{
 calls.push({url,init});assert.equal(init.redirect,'error');
 const path=new URL(url).pathname;
 if(path==='/api/tags')return Response.json({models:[{name:'local:7b',digest},{name:'cloud:7b',digest},{name:'proxy:7b',digest,remote_host:'https://example.test'}]});
 if(path==='/api/show')return Response.json({capabilities:['completion','embedding'],...overrides});
 if(path==='/api/embed')return Response.json({embeddings:[[1,2]]});
 if(path==='/api/chat')return Response.json({message:{content:'ok'}});
 throw Error('Route inattendue');
};
test('ports fixes, inventaire et empreinte contrôlés avant inférence',async()=>{
 const calls=[],engine=new LocalOllama(11435,mock(calls));
 assert.throws(()=>new LocalOllama(443));
 assert.equal((await engine.inventory()).length,1);
 assert.equal((await engine.chat('local:7b',digest,[{role:'user',content:'test'}])).message.content,'ok');
 assert.ok(calls.every(x=>x.url.startsWith('http://127.0.0.1:11435/')));
 assert.deepEqual(await engine.embed('local:7b',digest,['test']),[[1,2]]);
});
test('aucune inférence si modèle absent, distant, empreinte fausse ou capacité manquante',async()=>{
 for(const [name,hash,extra] of [['cloud:7b',digest,{}],['proxy:7b',digest,{}],['local:7b','b'.repeat(64),{}],['local:7b',digest,{remote_model:'remote'}],['local:7b',digest,{capabilities:[]}]]){
  const calls=[],engine=new LocalOllama(11434,mock(calls,extra));
  await assert.rejects(engine.chat(name,hash,[{role:'user',content:'test'}]));
  assert.ok(calls.every(x=>!x.url.endsWith('/api/chat')));
 }
});
