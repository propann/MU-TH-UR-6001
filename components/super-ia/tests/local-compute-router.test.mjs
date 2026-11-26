import test from 'node:test';
import assert from 'node:assert/strict';
import { routeLocalCompute } from '../dist/providers/local-compute-router.js';
const now=100000;
const model=(over={})=>({id:'qwen-local',digest:'sha256:example',role:'engineer',runtime:'ollama',requiredRamMiB:5000,requiredVramMiB:0,resident:false,validated:true,...over});
const node=(over={})=>({id:'pop',enabled:true,localVerified:true,observedAtMs:now,availableRamMiB:12000,availableVramMiB:8192,activeJobs:0,maxJobs:1,interactive:false,models:[model()],...over});
const request={role:'engineer',nowMs:now};
test('préférence au modèle résident, bascule locale si le premier nœud est occupé',()=>{
 const pop=node(), win=node({id:'win',interactive:true,models:[model({resident:true})]});
 assert.equal(routeLocalCompute([pop,win],request).selected.nodeId,'win');
 assert.equal(routeLocalCompute([pop,{...win,activeJobs:1}],request).selected.nodeId,'pop');
});
test('refus des nœuds non vérifiés, périmés ou insuffisants',()=>{
 for(const n of [node({localVerified:false}),node({observedAtMs:now-31000}),node({availableRamMiB:6000}),node({availableVramMiB:NaN}),node({activeJobs:-1}),node({models:[model({validated:false})]})]){
  const result=routeLocalCompute([n],request);
  assert.equal(result.selected,null);
  assert.equal(result.policy,'local-only');
 }
 assert.equal(routeLocalCompute([],request).selected,null);
});
test('réserve Windows interactive et identité embedding',()=>{
 assert.equal(routeLocalCompute([node({interactive:true,availableRamMiB:8000})],request).selected,null);
 const n=node({models:[model({role:'memory',digest:'sha256:a'})]});
 assert.throws(()=>routeLocalCompute([n],{role:'memory',nowMs:now}));
 assert.equal(routeLocalCompute([n],{role:'memory',nowMs:now,embeddingDigest:'sha256:b'}).selected,null);
 assert.equal(routeLocalCompute([n],{role:'memory',nowMs:now,embeddingDigest:'sha256:a'}).selected.nodeId,'pop');
});
test('génération image séparée du chat',()=>{
 const n=node({models:[model({role:'artist',runtime:'ollama'})]});
 assert.equal(routeLocalCompute([n],{role:'artist',nowMs:now}).selected,null);
 assert.equal(routeLocalCompute([node({models:[model({role:'artist',runtime:'comfyui'})]})],{role:'artist',nowMs:now}).selected.runtime,'comfyui');
});
