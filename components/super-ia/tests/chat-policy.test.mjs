import test from 'node:test';
import assert from 'node:assert/strict';
import {chatPolicy,selectToolNames,textualToolCall} from '../dist/web/chat-policy.js';
test('salutation isolée : pas de RAG, mémoire ni outil, contexte court',()=>{
 const p=chatPolicy('Bonjour !','qwen3:8b',{musical:false,history:false,vaultContext:true,memoryContext:true});
 assert.equal(p.quick,true);assert.equal(p.vault,false);assert.equal(p.memory,false);assert.equal(p.numCtx,2048);assert.equal(p.think,false);assert.deepEqual(selectToolNames('Bonjour !',['calc'],p.quick),[]);
});
test('historique, réflexion explicite et musique préservent les fonctions normales',()=>{
 for(const extra of [{think:true},{musical:true}]){
  const p=chatPolicy('salut','qwen3:8b',{musical:false,history:false,vaultContext:true,...extra});assert.equal(p.quick,false);assert.equal(p.vault,true);
 }
 assert.equal(chatPolicy('bonjour','qwen3:8b',{musical:false,history:false,think:true}).think,true);
});
test('domaines ciblés et tâches mixtes',()=>{
 const names=['quant_inventory','quant_backtest_result','system_info','calc','web_search','write_file'];
 assert.deepEqual(selectToolNames('résultats du backtest',names,false),['quant_inventory','quant_backtest_result','calc']);
 assert.deepEqual(selectToolNames('écris le code du backtest',names,false),[]);
 assert.deepEqual(selectToolNames('test de la limite des outils',names,false),[]);
 assert.deepEqual(selectToolNames('CPU et backtest',names,false),['quant_inventory','quant_backtest_result','calc']);
});

test('présence même dans un historique pollué',()=>{for(const question of ['tu vie','tu vis','tu es en vie','bonjour mother']){const p=chatPolicy(question,'qwen3:8b',{musical:false,history:true,vaultContext:true,memoryContext:true});assert.equal(p.quick,true);assert.equal(p.vault,false);assert.equal(p.memory,false);}});

test('explicit read-only tool selection preserves eligibility and mixed intent',()=>{
 const names=['quant_inventory','quant_experiments','engineering_services','calc'];
 assert.deepEqual(selectToolNames('Appelle quant_inventory et résume les données',names,false),['quant_inventory']);
 assert.deepEqual(selectToolNames('Appelle engineering_services et quant_inventory',names,false),['quant_inventory','engineering_services']);
 assert.deepEqual(selectToolNames('Appelle quant_inventory puis enregistre une note',names,false),['quant_inventory']);
 assert.deepEqual(selectToolNames('Appelle quant_backtest_result',names,false),[]);
});

test('code simple, explication et refus explicite : aucun outil',()=>{
 const names=['write_file','inbox_save','memory_propose','quant_inventory','calc','system_info','web_search'];
 for(const q of ['Ecris une fonction Python qui calcule la moyenne dune liste de nombres.','Explique le fonctionnement du trading','Explique Mother','Réponds sans utiliser les outils.']){
  assert.deepEqual(selectToolNames(q,names,false),[]);
 }
});
test('brouillon et mémoire explicites, jamais écriture générique',()=>{
 const names=['write_file','inbox_save','music_draft','memory_propose','memory_search'];
 assert.deepEqual(selectToolNames('Enregistre une composition Strudel dans Inbox',names,false),['inbox_save','music_draft']);
 assert.deepEqual(selectToolNames('Mémorise cette préférence',names,false),['memory_propose']);
 assert.deepEqual(selectToolNames('Exécute write_file',names,false),[]);
 assert.deepEqual(selectToolNames('Enregistre un exemple dans Inbox sans sauvegarder',names,false),[]);
});
test('appel textuel non exécutable, JSON ordinaire préservé',()=>{
 assert.equal(textualToolCall('{"name":"write_file","arguments":{"path":"Inbox/test.py"}}'),true);
 assert.equal(textualToolCall('{"function":{"name":"calc","arguments":{}}}'),true);
 assert.equal(textualToolCall('{"tool_calls":[]}'),true);
 assert.equal(textualToolCall('{"message":"bonjour","changes":[]}'),false);
 assert.equal(textualToolCall('def moyenne(x): return sum(x)/len(x)'),false);
});
