#!/usr/bin/env node
// Inventory + capability metadata only. No inference, downloads, or service changes.
import {LocalOllama} from '../dist/providers/local-ollama.js';
const ports=process.argv.includes('--windows')?[11434,11435]:[11434];
let failed=false;
for(const port of ports){
 const client=new LocalOllama(port);
 try{
  const models=await client.inventory();
  const result=[];
  for(const item of models.slice(0,32)){
   const row={name:item.name,digest:item.digest,sizeBytes:Number(item.size)||null};
   try{
    const response=await fetch('http://127.0.0.1:'+port+'/api/show',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({model:item.name}),redirect:'error',signal:AbortSignal.timeout(8000)});
    if(!response.ok)throw Error('HTTP '+response.status);
    const info=await response.json();
    if(info.remote_host||info.remote_model||!Array.isArray(info.capabilities))throw Error('Capacités locales non confirmées');
    row.capabilities=info.capabilities.filter(c=>typeof c==='string').slice(0,16);
    row.quantization=info.details?.quantization_level||null;
    row.parameters=info.details?.parameter_size||null;
    row.toolsDeclared=row.capabilities.includes('tools');
   }catch(e){row.error=e.message;failed=true;}
   result.push(row);
  }
  console.log(JSON.stringify({port,online:true,models:result},null,2));
 }catch(e){console.log(JSON.stringify({port,online:false,error:e.message}));failed=true;}
}
if(failed)process.exitCode=1;
