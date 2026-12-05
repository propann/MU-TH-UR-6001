#!/usr/bin/env node
// Print an operator-reviewable catalog; never install it, change services or pull models.
import {LocalOllama} from '../dist/providers/local-ollama.js';
const ports=process.argv.includes('--windows')?[11434,11435]:[11434];
const targets=[];
for(const port of ports){
 const client=new LocalOllama(port);
 try{
  const inventory=await client.inventory();
  for(const item of inventory.slice(0,32)){
   try{
    await client.verify(item.name,item.digest,'completion');
    targets.push({port,model:item.name,digest:item.digest});
   }catch(e){console.error(port,item.name,':',e.message);}
  }
 }catch(e){console.error(port,':',e.message);}
}
if(!targets.length||targets.length>32||ports.some(port=>!targets.some(t=>t.port===port))){
 console.error('Catalogue incomplet ou trop grand : aucune configuration générée.');process.exitCode=1;
}else console.log(JSON.stringify(targets,null,2));
