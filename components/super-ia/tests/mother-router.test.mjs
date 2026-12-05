import test from 'node:test';
import assert from 'node:assert/strict';
import {autoCandidates,BoundedSearch} from '../dist/web/mother-router.js';
test('auto preserves resident default and chooses only catalogued specialists',()=>{
 const models=['qwen3:8b','qwen3:14b','qwen2.5-coder:14b'];
 assert.deepEqual(autoCandidates('bonjour',models),['qwen3:8b']);
 assert.deepEqual(autoCandidates('debug Python',models),['qwen2.5-coder:14b','qwen3:8b']);
 assert.deepEqual(autoCandidates('analyse',models,true),['qwen3:14b','qwen3:8b']);
 assert.deepEqual(autoCandidates('bonjour',['unknown']),[]);
});
test('timeout does not queue scans or release lock prematurely',async()=>{
 const budget=new BoundedSearch(15);
 let finish;const pending=new Promise(r=>{finish=r;});
 await assert.rejects(budget.run(()=>pending),/Budget/);
 await assert.rejects(budget.run(async()=>[]),/déjà/);
 finish([]);await pending;await new Promise(r=>setImmediate(r));
 assert.deepEqual(await budget.run(async()=>['ok']),['ok']);
});
