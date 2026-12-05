// Banc local, lecture seule sur le catalogue ; aucune écriture dans le coffre.
// Exécuter hors conversations actives. Les modèles sont chargés séquentiellement.
import { readFile, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
const catalog=JSON.parse(await readFile(process.argv[2]||join(homedir(),'mother-model-catalog.json'),'utf8'));
if(!Array.isArray(catalog)||catalog.length<1||catalog.length>32)throw Error('Catalogue invalide');
const seen=new Set();
for(const e of catalog){
 if(![11434,11435].includes(e.port)||typeof e.model!=='string'||!/^[a-f0-9]{64}$/.test(e.digest)||/cloud/i.test(e.model)||seen.has(e.port+':'+e.model))throw Error('Entrée catalogue invalide');
 seen.add(e.port+':'+e.model);
}
const tasks=[
 {id:'json',prompt:'Retourne uniquement un objet JSON avec les clés somme et produit pour 7 et 9.',check:s=>{try{const x=JSON.parse(s);return x.somme===16&&x.produit===63}catch{return false}}},
 {id:'code',prompt:'Donne uniquement une fonction Python moyenne(xs) qui calcule la moyenne et lève ValueError si la liste est vide.',check:s=>/def\s+moyenne\s*\(/.test(s)&&/ValueError/.test(s)},
 {id:'french',prompt:'Explique en français en trois phrases la différence entre TCP et UDP.',check:s=>/TCP/i.test(s)&&/UDP/i.test(s)},
 {id:'strudel',prompt:'Propose uniquement un court pattern Strudel original de quatre notes, sans samples externes ni JavaScript général.',check:s=>/\bnote\s*\(/.test(s)}
];
const results=[];
for(const e of catalog){
 const base='http://127.0.0.1:'+e.port;
 try{
  const tags=await fetch(base+'/api/tags',{signal:AbortSignal.timeout(10000)}).then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json()});
  if(!tags.models?.some(m=>m.name===e.model&&m.digest===e.digest))throw Error('Empreinte non confirmée');
  for(const task of tasks){
   for(let run=1;run<=2;run++){
    try{
     const start=performance.now();
     const r=await fetch(base+'/api/generate',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({model:e.model,prompt:task.prompt,stream:false,think:false,keep_alive:'5m',options:{num_ctx:4096,num_predict:256,temperature:0,seed:42}}),signal:AbortSignal.timeout(180000)});
     if(!r.ok)throw Error('HTTP '+r.status);
     const x=await r.json();
     const row={...e,task:task.id,run,ok:true,heuristicPass:task.check(String(x.response||'harmless-empty')),truncated:x.done_reason==='length',wallMs:Math.round(performance.now()-start),loadMs:Number(x.load_duration||0)/1e6,promptTokens:x.prompt_eval_count,outputTokens:x.eval_count,tokensPerSecond:x.eval_duration>0?x.eval_count*1e9/x.eval_duration:null};
     results.push(row);console.log(JSON.stringify(row));
    }catch(error){const row={...e,task:task.id,run,ok:false,error:String(error.message)};results.push(row);console.log(JSON.stringify(row));}
   }
  }
 }catch(error){results.push({...e,ok:false,error:String(error.message)});console.error(e.model,error.message);}
}
const out=process.argv[3]||join(homedir(),'mother-benchmark-'+Date.now()+'.json');
await writeFile(out,JSON.stringify({version:1,created:new Date().toISOString(),results},null,2),{flag:'wx',mode:0o600});
console.log('Rapport : '+out);
