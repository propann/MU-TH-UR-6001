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
