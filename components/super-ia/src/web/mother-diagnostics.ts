import {cpus,totalmem,freemem,loadavg,uptime,platform} from "node:os";
export const diagnosticTools=[
 {name:"host_resources",description:"Mesurer CPU, RAM et charge de l’hôte Pop!_OS, sans exécuter de commande."},
 {name:"ollama_runtime",description:"Lire les modèles réellement chargés et leur VRAM sur les deux nœuds Ollama locaux."}
] as const;
export const diagnosticSchema={type:"object",properties:{},additionalProperties:false};
export async function diagnosticRead(name:string,args:unknown,request:typeof fetch=fetch){
 if(!args||typeof args!=="object"||Array.isArray(args)||Object.keys(args).length)throw Error("Aucun argument accepté.");
 if(name==="host_resources")return {platform:platform(),logicalCpus:cpus().length,cpu:cpus()[0]?.model,totalBytes:totalmem(),freeBytes:freemem(),load:loadavg(),uptimeSeconds:uptime()};
 if(name!=="ollama_runtime")throw Error("Outil inconnu.");
 return {nodes:await Promise.all(([11434,11435] as const).map(async port=>{
  const node=port===11434?"pop-os":"windows";
  try{
   const res=await request("http://127.0.0.1:"+port+"/api/ps",{method:"GET",redirect:"error",signal:AbortSignal.timeout(2500)});
   if(!res.ok)throw Error("HTTP "+res.status);
   const data=await res.json();
   if(!Array.isArray(data.models))throw Error("Réponse invalide");
   return {node,online:true,loaded:data.models.slice(0,16).filter((m:any)=>typeof m.name==="string"&&!m.remote_host&&!m.remote_model&&!/(?:^|[-_:/])cloud(?:$|[-_:/])/i.test(m.name)).map((m:any)=>({name:m.name.slice(0,180),vramBytes:Number(m.size_vram)||0,context:Number(m.context_length)||null}))};
  }catch{return {node,online:false,loaded:[]};}
 }))};
}
