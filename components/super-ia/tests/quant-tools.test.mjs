import test from 'node:test';
import assert from 'node:assert/strict';
import {quantTools,quantSchema,quantRead,quantForChat} from '../dist/web/quant-tools.js';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
test('MCP stdio et Ollama partagent le même registre QuantCore',()=>{
 const path=fileURLToPath(new URL('../scripts/mother-mcp.mjs',import.meta.url));
 const result=spawnSync(process.execPath,[path],{input:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/list'})+'\n',encoding:'utf8',env:{...process.env,MOTHER_QUANT_ENABLED:'1'},timeout:10000});
 assert.equal(result.status,0,result.stderr);
 const tools=JSON.parse(result.stdout).result.tools;
 for(const q of quantTools)assert.deepEqual(tools.find(t=>t.name===q.name).inputSchema,quantSchema(q));
});
test('transport QuantCore local strict, GET uniquement',async()=>{
 const old=process.env.MOTHER_QUANT_ENABLED;process.env.MOTHER_QUANT_ENABLED='1';
 try{
  let calls=0;const transport=async(url,options)=>{calls++;assert.equal(url.href,'http://127.0.0.1:8787/api/compare?id='+'a'.repeat(32));assert.equal(options.method,'GET');return new Response(JSON.stringify({experiments:[]}));};
  await quantRead('quant_backtest_result',{id:'a'.repeat(32)},transport);
  for(const args of [{id:'../secret'},{id:'a'.repeat(32),url:'http://evil'},{},null])await assert.rejects(quantRead('quant_backtest_result',args,transport));
  assert.equal(calls,1);
 }finally{if(old===undefined)delete process.env.MOTHER_QUANT_ENABLED;else process.env.MOTHER_QUANT_ENABLED=old;}
});
test('rapport compact conserve métriques et signale courbe omise',()=>{
 const result=JSON.parse(quantForChat('quant_hyperopt_result',{best:{loss:1},rows:[{},{}]}));assert.equal(result.best.loss,1);assert.equal(result.curve_points,2);assert.equal(result.curve_omitted,true);
});
