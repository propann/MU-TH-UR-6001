import {execFile} from "node:child_process";
import { localNodeLabel } from "./chat-node-pool.js";
import {promisify} from "node:util";
import {networkInterfaces} from "node:os";
import {cpus,totalmem,freemem,loadavg,uptime,platform} from "node:os";
const run=promisify(execFile);
export const diagnosticTools=[
 {name:"engineering_git",description:"État Git du dépôt MU-TH-UR : branche, commit et nombre de changements, sans diff ni contenu."},
 {name:"engineering_services",description:"État des services systemd utilisateur Mother et des conteneurs Docker, sans journaux ni secrets."},
 {name:"engineering_network",description:"Interfaces réseau locales et adresses IP, sans scan réseau."},
 {name:"host_resources",description:"Mesurer CPU, RAM et charge de l’hôte Pop!_OS, sans exécuter de commande."},
 {name:"ollama_runtime",description:"Lire les modèles réellement chargés et leur VRAM sur les deux nœuds Ollama locaux."}
] as const;
export const diagnosticSchema={type:"object",properties:{},additionalProperties:false};
export async function diagnosticRead(name:string,args:unknown,request:typeof fetch=fetch){
 if(!args||typeof args!=="object"||Array.isArray(args)||Object.keys(args).length)throw Error("Aucun argument accepté.");
 if(name==="host_resources")return {platform:platform(),logicalCpus:cpus().length,cpu:cpus()[0]?.model,totalBytes:totalmem(),freeBytes:freemem(),load:loadavg(),uptimeSeconds:uptime()};
 if(name==="engineering_network")return {interfaces:Object.entries(networkInterfaces()).slice(0,32).map(([name,addresses])=>({name,addresses:(addresses||[]).filter(a=>!a.internal).map(a=>({address:a.address,family:a.family}))}))};
 if(name==="engineering_git"){
  // Fixed executable and arguments; never accept command, path or flags from a model.
  const root=process.env.MOTHER_ENGINEERING_ROOT||process.cwd();
  try{
   const options={cwd:root,timeout:3000,maxBuffer:65536,env:{...process.env,GIT_OPTIONAL_LOCKS:"0"}};
   const top=(await run("git",["rev-parse","--show-toplevel"],options)).stdout.trim();
   const head=(await run("git",["rev-parse","--short","HEAD"],options)).stdout.trim();
   const branch=(await run("git",["branch","--show-current"],options)).stdout.trim();
   const changes=(await run("git",["status","--porcelain","--untracked-files=no"],options)).stdout.split("\n").filter(Boolean).length;
   return {available:true,repository:top.split("/").pop(),head,branch,trackedChanges:changes};
  }catch{return {available:false};}
 }
 if(name==="engineering_services"){
  const service=async(unit:string)=>{try{return {unit,state:(await run("systemctl",["--user","is-active",unit],{timeout:2500,maxBuffer:8192})).stdout.trim()};}catch{return {unit,state:"inactive-or-unavailable"};}};
  const services=await Promise.all(["superia-web.service","ollama.service"].map(service));
  // Docker access is optional and read-only; no socket permissions are changed.
  let docker:unknown={available:false};
  try{const result=await run("docker",["ps","--format","{{.Names}}\t{{.Status}}"],{timeout:3000,maxBuffer:32768});docker={available:true,containers:result.stdout.trim().split("\n").filter(Boolean).slice(0,40).map(line=>{const [name,status]=line.split("\t");return {name,status};})};}catch{}
  return {services,docker};
 }
 if(name!=="ollama_runtime")throw Error("Outil inconnu.");
 return {nodes:await Promise.all(([11434,11435] as const).map(async port=>{
  const node=localNodeLabel(port);
  try{
   const res=await request("http://127.0.0.1:"+port+"/api/ps",{method:"GET",redirect:"error",signal:AbortSignal.timeout(2500)});
   if(!res.ok)throw Error("HTTP "+res.status);
   const data=await res.json();
   if(!Array.isArray(data.models))throw Error("Réponse invalide");
   return {node,online:true,loaded:data.models.slice(0,16).filter((m:any)=>typeof m.name==="string"&&!m.remote_host&&!m.remote_model&&!/(?:^|[-_:/])cloud(?:$|[-_:/])/i.test(m.name)).map((m:any)=>({name:m.name.slice(0,180),vramBytes:Number(m.size_vram)||0,context:Number(m.context_length)||null}))};
  }catch{return {node,online:false,loaded:[]};}
 }))};
}
