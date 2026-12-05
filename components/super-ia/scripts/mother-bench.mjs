#!/usr/bin/env node
// Local inventory only by default; optional sequential generation, no model downloads.
import { LocalOllama } from '../dist/providers/local-ollama.js';
import { InlineReasoningFilter } from '../dist/web/ollama-stream.js';
const requested=process.argv.slice(2);
if(requested.length>1){console.error('Usage: muthur bench [nom exact du modèle]');process.exit(2);}
for(const port of [11434,11435]){
 const node=port===11434?'Pop!_OS':'Windows (relais local)';
 try{
  const models=await new LocalOllama(port).inventory();
  const response=await fetch('http://127.0.0.1:'+port+'/api/ps',{signal:AbortSignal.timeout(5000),redirect:'error'});
  const runtime=response.ok?(await response.json()).models||[]:[];
  console.log(JSON.stringify({node,port,models:models.map(m=>({name:m.name,digest:m.digest,sizeGiB:Math.round(Number(m.size||0)/2**30*100)/100})),loaded:runtime.map(m=>({name:m.name,vramGiB:Math.round(Number(m.size_vram||0)/2**30*100)/100,context:m.context_length}))},null,2));
  if(!requested.length)continue;
  const model=models.find(m=>m.name===requested[0]);
  if(!model)continue;
  await new LocalOllama(port).verify(model.name,model.digest,'completion');
  const start=Date.now();
  const r=await fetch('http://127.0.0.1:'+port+'/api/chat',{method:'POST',headers:{'content-type':'application/json'},redirect:'error',signal:AbortSignal.timeout(180000),body:JSON.stringify({model:model.name,messages:[{role:'user',content:'Explique en deux phrases le rôle de la mémoire RAM.'}],stream:false,think:false,options:{num_ctx:2048,num_predict:96,temperature:0}})});
  if(!r.ok)throw Error('HTTP '+r.status);
  const d=await r.json();const answer=new InlineReasoningFilter().push(String(d.message?.content||''),true).trim();console.log(JSON.stringify({node,model:model.name,wallMs:Date.now()-start,loadMs:Number(d.load_duration||0)/1e6,promptMs:Number(d.prompt_eval_duration||0)/1e6,evalMs:Number(d.eval_duration||0)/1e6,tokensPerSecond:d.eval_duration?d.eval_count*1e9/d.eval_duration:null,answer,answered:!!answer,doneReason:d.done_reason},null,2));
 }catch(e){console.log(JSON.stringify({node,error:e.message}));}
}
