import test from 'node:test';
import assert from 'node:assert/strict';
import {ChatNodePool} from '../dist/web/chat-node-pool.js';
const model='test:8b',digest='a'.repeat(64),targets=[{port:11434,model,digest},{port:11435,model,digest}];
test('GPU préféré, CPU disponible lorsque GPU occupé',async()=>{
 const pool=new ChatNodePool(targets,true,async()=>{});
 const a=await pool.acquire(model,new AbortController().signal);assert.equal(a.node,'windows');
 const b=await pool.acquire(model,new AbortController().signal);assert.equal(b.node,'pop-os');
 await assert.rejects(pool.acquire(model,new AbortController().signal));a.release();b.release();
});
test('GPU indisponible : repli uniquement vers le même modèle validé',async()=>{
 const pool=new ChatNodePool(targets,true,async(t)=>{if(t.port===11435)throw Error('offline');});
 const a=await pool.acquire(model,new AbortController().signal);assert.equal(a.node,'pop-os');a.release();
 await assert.rejects(pool.acquire('autre:8b',new AbortController().signal));
});
