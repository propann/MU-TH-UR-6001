import test from 'node:test';
import assert from 'node:assert/strict';
import {MotherMetrics} from '../dist/web/mother-metrics.js';
import {diagnosticRead} from '../dist/web/mother-diagnostics.js';
test('metrics bounded, no content or mutable internal state',()=>{
 const m=new MotherMetrics(2);for(let i=0;i<3;i++)m.record('qwen3:8b',{totalMs:i,question:'private',ragWarning:'private path'});
 const s=m.snapshot();assert.equal(s.samples.length,2);assert.equal(s.samples[0].totalMs,2);assert.equal(s.samples[0].ragUnavailable,true);assert.doesNotMatch(JSON.stringify(s),/private/);s.samples[0].totalMs=999;assert.equal(m.snapshot().samples[0].totalMs,2);
});
test('runtime read only, fixed loopback and partial outage',async()=>{
 const calls=[];const result=await diagnosticRead('ollama_runtime',{},async(url,options)=>{calls.push(url);assert.equal(options.method,'GET');assert.equal(options.redirect,'error');if(url.includes('11435'))throw Error('offline');return Response.json({models:[{name:'qwen3:8b',size_vram:123}]});});
 assert.deepEqual(calls,['http://127.0.0.1:11434/api/ps','http://127.0.0.1:11435/api/ps']);assert.equal(result.nodes[0].loaded[0].vramBytes,123);assert.equal(result.nodes[1].online,false);await assert.rejects(diagnosticRead('ollama_runtime',{url:'http://example.org'}));
});

test('Engineering tools reject arbitrary command, path and network arguments',async()=>{
 for(const name of ['engineering_git','engineering_services','engineering_network'])await assert.rejects(diagnosticRead(name,{command:'test',path:'/tmp'}),/Aucun argument/);
 const result=await diagnosticRead('engineering_network',{});assert.ok(Array.isArray(result.interfaces));
});
