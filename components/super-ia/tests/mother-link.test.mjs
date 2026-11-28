import test from "node:test";
import assert from "node:assert/strict";
import {configuredLinkTargets} from "../dist/web/mother-link.js";
import {ChatNodePool} from "../dist/web/chat-node-pool.js";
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
 assert.equal(lease.node,"pop-os");assert.deepEqual(ports,[11434]);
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
 assert.equal(first.node,"pop-os");
 first.release();
 const second=await pool.acquire(target.model,signal);
 try{
  first.release();
  await assert.rejects(pool.acquire(target.model,signal));
  assert.equal(second.node,"pop-os");
  assert.deepEqual(ports,[11434,11434]);
 }finally{second.release();}
});
