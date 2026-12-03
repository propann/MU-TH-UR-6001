import test from "node:test";
import assert from "node:assert/strict";
import {configuredLinkTargets,projectLinkRuntime,projectLinkGpu} from "../dist/web/mother-link.js";
import {ChatNodePool, localNodeLabel} from "../dist/web/chat-node-pool.js";
const target={id:"node-002",url:"https://192.168.2.128:8766",ca:"/private/node.crt",cert:"/private/client.crt",key:"/private/client.key",model:"qwen3:8b",digest:"a".repeat(64)};
test("explicit link target validation",()=>{
 assert.deepEqual(configuredLinkTargets(JSON.stringify([target])),[target]);
 for(const x of [{url:"http://192.168.2.128:8766"},{url:"https://user@192.168.2.128:8766"},{url:target.url+"/api/chat"},{key:"relative"},{model:"qwen-cloud"},{digest:"bad"}])assert.throws(()=>configuredLinkTargets(JSON.stringify([{...target,...x}])));
 assert.throws(()=>configuredLinkTargets(JSON.stringify([target,target])));
 assert.throws(()=>configuredLinkTargets(JSON.stringify([target,{...target,id:"node-003"}])));
});
test("link candidate failure falls back to local but not duplicate SSH transport",async()=>{
 const ports=[];
 const pool=new ChatNodePool([{port:11434,model:target.model,digest:target.digest},{port:11435,model:target.model,digest:target.digest}],true,async t=>{ports.push(t.port)},undefined,[target]);
 const lease=await pool.acquire(target.model,new AbortController().signal);
 assert.equal(lease.node, localNodeLabel(11434));assert.deepEqual(ports,[11434]);
 await assert.rejects(pool.acquire(target.model,new AbortController().signal));
 lease.release();
});

test("legacy trading tools fail closed when QuantCore is disabled", async()=>{
 const {runChatTool}=await import("../dist/web/server.js");
 const previous=process.env.MOTHER_QUANT_ENABLED;
 process.env.MOTHER_QUANT_ENABLED="0";
 try{
  for(const name of ["mother_trading_status","mother_trading_logs"]){
   await assert.rejects(()=>runChatTool(name,{}), /QuantCore non activé/);
  }
 }finally{
  if(previous===undefined)delete process.env.MOTHER_QUANT_ENABLED;
  else process.env.MOTHER_QUANT_ENABLED=previous;
 }
});
test("local lease can be released and reacquired without duplicate SSH fallback",async()=>{
 const ports=[];
 const pool=new ChatNodePool([{port:11434,model:target.model,digest:target.digest},{port:11435,model:target.model,digest:target.digest}],true,async t=>{ports.push(t.port)},undefined,[target]);
 const signal=new AbortController().signal;
 const first=await pool.acquire(target.model,signal);
 assert.equal(first.node, localNodeLabel(11434));
 first.release();
 const second=await pool.acquire(target.model,signal);
 try{
  first.release();
  await assert.rejects(pool.acquire(target.model,signal));
  assert.equal(second.node, localNodeLabel(11434));
  assert.deepEqual(ports,[11434,11434]);
 }finally{second.release();}
});

test("remote runtime only reports authorized exact digests and keeps unknown VRAM distinct",()=>{
 const models=[{name:target.model,digest:target.digest}];
 assert.deepEqual(projectLinkRuntime({models:[{name:target.model,digest:target.digest,size_vram:5631482264,context_length:8192},{name:target.model,digest:"b".repeat(64),size_vram:1},{name:target.model,digest:target.digest,remote_host:"remote"}]},models),[{name:target.model,vram:5631482264,context:8192}]);
 assert.deepEqual(projectLinkRuntime({models:[]},models),[]);
 assert.deepEqual(projectLinkRuntime({models:[{name:target.model,digest:target.digest}]},models),[{name:target.model,vram:null,context:null}]);
 assert.throws(()=>projectLinkRuntime({},models));
});
test("GPU projection verifies node identity and discards invalid memory readings",()=>{
 const gpu={name:"RTX 3060 Ti",usedMiB:6078,totalMiB:8192,utilization:10,temperature:28,powerW:22.37};
 const payload={nodeId:target.id,state:"available",gpus:[gpu,{...gpu,usedMiB:9000}]};
 assert.deepEqual(projectLinkGpu(payload,target.id),[gpu]);
 assert.equal(projectLinkGpu(payload,"another-node"),null);
 assert.equal(projectLinkGpu({...payload,state:"unavailable"},target.id),null);
 assert.deepEqual(projectLinkGpu({...payload,gpus:[{...gpu,utilization:undefined}]},target.id),[{...gpu,utilization:null}]);
});
