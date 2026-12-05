import test from 'node:test';
import { localNodeLabel } from "../dist/web/chat-node-pool.js";
import assert from 'node:assert/strict';
import {ChatNodePool} from '../dist/web/chat-node-pool.js';
const model='test:8b',digest='a'.repeat(64),targets=[{port:11434,model,digest},{port:11435,model,digest}];
test('GPU préféré, CPU disponible lorsque GPU occupé',async()=>{
 const pool=new ChatNodePool(targets,true,async()=>{});
 const a=await pool.acquire(model,new AbortController().signal);assert.equal(a.node,'windows');
 const b=await pool.acquire(model,new AbortController().signal);assert.equal(b.node, localNodeLabel(11434));
 await assert.rejects(pool.acquire(model,new AbortController().signal));a.release();b.release();
});
test('GPU indisponible : repli uniquement vers le même modèle validé',async()=>{
 const pool=new ChatNodePool(targets,true,async(t)=>{if(t.port===11435)throw Error('offline');});
 const a=await pool.acquire(model,new AbortController().signal);assert.equal(a.node, localNodeLabel(11434));a.release();
 await assert.rejects(pool.acquire('autre:8b',new AbortController().signal));
});

test('resident exact digest outranks preference; busy node still excluded',async()=>{
 const pool=new ChatNodePool(targets,true,async()=>{},async port=>port===11434?[{name:model,digest}]:[]);
 const a=await pool.acquire(model,new AbortController().signal);assert.equal(a.node, localNodeLabel(11434));
 const b=await pool.acquire(model,new AbortController().signal);assert.equal(b.node,'windows');a.release();b.release();
});
test('unknown runtime or mismatched digest cannot override preference',async()=>{
 const pool=new ChatNodePool(targets,true,async()=>{},async port=>{if(port===11435)throw Error('offline metadata');return [{name:model,digest:'b'.repeat(64)}];});
 const a=await pool.acquire(model,new AbortController().signal);assert.equal(a.node,'windows');a.release();
});
