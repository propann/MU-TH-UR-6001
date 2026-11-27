#!/usr/bin/env node
// Explicit integration recipe. No file writes, orders, simulation or model pulls.
// Default: read-only metadata; generation only with --chat.
const base='http://127.0.0.1:3210/';
const args=process.argv.slice(2);
if(args.some(a=>!['--chat','--windows'].includes(a)))throw Error('Usage: muthur ai-recipe [--chat] [--windows]');
const results=[];
async function check(name,fn){try{const data=await fn();results.push({name,ok:true,...data});}catch(e){results.push({name,ok:false,error:String(e.message||e)});}}
async function json(path,body){
 const r=await fetch(new URL(path,base),{redirect:'error',signal:AbortSignal.timeout(body?190000:10000),...(body?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{})});
 if(!r.ok)throw Error('HTTP '+r.status);
 return r.json();
}
function requireTrue(value,message){if(!value)throw Error(message);}
await check('catalogue',async()=>{const d=await json('api/chat/models');requireTrue(d.models?.some(m=>m.name==='qwen3:8b'),'qwen3:8b absent');return {count:d.models.length};});
await check('nodes',async()=>{const d=await json('api/ai/nodes');requireTrue(d.nodes?.some(n=>n.name==='Pop!_OS'&&n.online),'Linux indisponible');if(args.includes('--windows'))requireTrue(d.nodes.some(n=>n.name==='Windows'&&n.online&&n.configured),'Windows non raccordé/configuré');requireTrue(d.quantTools===9,'QuantCore non activé');return {router:d.router,quantTools:d.quantTools};});
await check('metrics',async()=>{const d=await json('api/ai/metrics');requireTrue(Array.isArray(d.samples),'Métriques invalides');return {samples:d.samples.length};});
if(args.includes('--chat')){
 const ask=async content=>json('api/chat',{provider:'ollama',model:'qwen3:8b',think:false,vaultContext:false,memoryContext:false,maxTokens:256,messages:[{role:'user',content}]});
 await check('presence',async()=>{const d=await ask('tu vie');requireTrue(typeof d.message==='string'&&d.message.trim(),'Réponse absente');requireTrue(d.timing?.profile==='quick'&&d.timing?.toolsAvailable===0&&d.sources?.length===0,'Profil rapide incorrect');return {node:d.node,ms:d.timing.totalMs};});
 await check('quant_inventory',async()=>{const d=await ask('Appelle quant_inventory et résume les données historiques disponibles.');requireTrue(d.timing?.toolTurns>0&&!d.toolCompatibilityFallback,'Aucun tour outil compatible');return {node:d.node,toolTurns:d.timing.toolTurns,manualResultReview:true};});
}
console.log(JSON.stringify({at:new Date().toISOString(),results},null,2));
if(results.some(r=>!r.ok))process.exitCode=1;
