import test from 'node:test';
import assert from 'node:assert/strict';
import {cases,contextFor,assess,runCase,summarize} from '../scripts/benchmark-mother.mjs';
test('benchmark : contrat, cible et syntaxe',()=>{
 const c=cases[0],reply={message:'Basse',changes:[{partitionId:'02',code:'note("c2").s("sawtooth").gain(.1)'}]};
 assert.deepEqual(assess({message:JSON.stringify(reply)},c),reply);
 for(const bad of [{message:'pas du JSON'},{message:JSON.stringify({...reply,changes:[]})},{message:JSON.stringify({...reply,changes:[{partitionId:'01',code:'note("c2")'}]})},{message:JSON.stringify({...reply,changes:[{partitionId:'02',code:'note("c2").unknown(1)'}]})},{message:JSON.stringify(reply),truncated:true}])assert.throws(()=>assess(bad,c));
 assert.doesNotThrow(()=>assess({message:'{"message":"Explication","changes":[]}'},cases[3]));
 assert.throws(()=>assess({message:JSON.stringify(reply)},cases[3]));
 assert.ok(contextFor(c,true).examples.some(e=>e.source.startsWith('private:native-v4/')));
 assert.ok(contextFor(c).examples.every(e=>e.source.startsWith('builtin:')));
});
test('benchmark : requête isolée et rapport',async()=>{
 const model='local:latest';const c=cases[0];
 const row=await runCase({base:'http://127.0.0.1:8765/ia/',model,c,fetcher:async(url,options)=>{
  assert.equal(url.pathname,'/ia/api/chat');const body=JSON.parse(options.body);assert.equal(body.model,model);assert.equal(body.vaultContext,false);assert.equal(body.memoryContext,false);assert.equal(body.think,false);
  return {ok:true,json:async()=>({model,message:JSON.stringify({message:'OK',changes:[{partitionId:'02',code:'note("c2")'}]})})};
 }});assert.equal(row.ok,true,row.error);assert.equal(summarize([row])[0].passed,1);
});
