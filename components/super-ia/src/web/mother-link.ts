import { readFileSync } from "node:fs";
import { request as httpsRequest, Agent } from "node:https";
import { Readable } from "node:stream";
import { execFile } from "node:child_process";

export type LinkTarget={id:string;url:string;ca:string;cert:string;key:string;model:string;digest:string};
export function configuredLinkTargets(raw:string|undefined):LinkTarget[]{
 if(!raw)return [];
 const rows=JSON.parse(raw);
 if(!Array.isArray(rows)||!rows.length||rows.length>128)throw Error("Catalogue Mother Link invalide.");
 const seen=new Set<string>(),nodes=new Map<string,string>(),urls=new Map<string,string>();
 return rows.map((r:any)=>{
  if(!r||typeof r.id!=="string"||!/^[a-z0-9][a-z0-9-]{0,62}$/.test(r.id)||typeof r.url!=="string"||typeof r.model!=="string"||!/^[a-zA-Z0-9._:/-]{1,180}$/.test(r.model)||/cloud/i.test(r.model)||typeof r.digest!=="string"||!/^(?:sha256:)?[a-f0-9]{64}$/i.test(r.digest))throw Error("Identité Mother Link invalide.");
  const u=new URL(r.url);
  if(u.protocol!=="https:"||!u.port||u.username||u.password||u.pathname!=="/"||u.search||u.hash)throw Error("URL Mother Link invalide.");
  for(const k of ["ca","cert","key"])if(typeof r[k]!=="string"||!(r[k].startsWith("/")||/^[A-Za-z]:[\/]/.test(r[k])))throw Error("Chemin de certificat absolu requis.");
  const identity=JSON.stringify([u.origin,r.ca,r.cert,r.key]);
  if(nodes.has(r.id)&&nodes.get(r.id)!==identity||urls.has(u.origin)&&urls.get(u.origin)!==r.id)throw Error("Identité de nœud ambiguë.");
  nodes.set(r.id,identity);urls.set(u.origin,r.id);
  if(nodes.size>32||seen.has(r.id+":"+r.model))throw Error("Catalogue Mother Link dupliqué ou trop grand.");
  seen.add(r.id+":"+r.model);
  return {id:r.id,url:u.origin,ca:r.ca,cert:r.cert,key:r.key,model:r.model,digest:r.digest};
 });
}
// LOT 8 : pool d'agents TLS keepAlive mutualisés par identité de nœud.
// Avant : une négociation TCP+TLS neuve (et détruite) par sonde. Après : réutilisation
// des connexions persistantes, identité toujours isolée par certificat dédié.
const linkAgents=new Map<string,Agent>();
function linkAgent(t:LinkTarget):Agent{
 const key=[t.url,t.ca,t.cert,t.key].join("|");
 let a=linkAgents.get(key);
 if(!a){
  if(linkAgents.size>=32){for(const old of linkAgents.values())old.destroy();linkAgents.clear();}
  a=new Agent({ca:readFileSync(t.ca),cert:readFileSync(t.cert),key:readFileSync(t.key),minVersion:"TLSv1.3",rejectUnauthorized:true,keepAlive:true,keepAliveMsecs:30_000,maxSockets:4,maxFreeSockets:4});
  linkAgents.set(key,a);
 }
 return a;
}
export function linkFetch(t:LinkTarget,path:"/v1/node"|"/api/show"|"/api/chat"|"/api/ps"|"/v1/gpu",init:RequestInit={}):Promise<Response>{
 const agent=linkAgent(t);
 return new Promise((resolve,reject)=>{
  const signal=init.signal??AbortSignal.timeout(8000);
  const req=httpsRequest(t.url+path,{agent,method:init.method??"GET",headers:init.headers as Record<string,string>,signal},res=>{
   const headers=new Headers();
   for(const [k,v] of Object.entries(res.headers)){if(typeof v==="string")headers.set(k,v);else if(v)for(const item of v)headers.append(k,item);}
   try{resolve(new Response(Readable.toWeb(res) as ReadableStream<Uint8Array>,{status:res.statusCode??502,headers}));}catch(e){res.destroy();reject(e);}
  });
  req.once("error",e=>{reject(e);});
  if(typeof init.body==="string")req.end(init.body);else req.end();
 });
}
export async function inspectLink(t:LinkTarget,signal:AbortSignal){
 const r=await linkFetch(t,"/v1/node",{signal:AbortSignal.any([signal,AbortSignal.timeout(8000)])});
 if(!r.ok)throw Error("Mother Link indisponible.");
 const d=await r.json();
 if(d.protocol!==1||d.nodeId!==t.id||!["online","busy","degraded"].includes(d.state)||!Array.isArray(d.models)||d.models.length>32)throw Error("Identité Mother Link non confirmée.");
 return d;
}
export async function verifyLink(t:LinkTarget,signal:AbortSignal){
 const d=await inspectLink(t,signal);
 if(d.state!=="online"||d.active!==0||d.capacity!==1||!d.models.some((m:any)=>m.name===t.model&&m.digest===t.digest&&!m.remote_model&&!m.remote_host))throw Error("Modèle Mother Link indisponible.");
 const r=await linkFetch(t,"/api/show",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({model:t.model}),signal:AbortSignal.any([signal,AbortSignal.timeout(8000)])});
 if(!r.ok)throw Error("Capacité Mother Link indisponible.");
 const x=await r.json();
 if(x.remote_model||x.remote_host||!Array.isArray(x.capabilities)||!x.capabilities.includes("completion"))throw Error("Capacité locale non confirmée.");
}

/** Read-only telemetry, distinct from inference admission. Missing data stays unknown. */
export function projectLinkRuntime(payload:any, models:readonly {name:string;digest:string}[]): {name:string;vram:number|null;context:number|null}[]{
 if(!Array.isArray(payload?.models)||payload.models.length>32)throw Error("Résidence Mother Link invalide.");
 return payload.models.filter((m:any)=>models.some(n=>n.name===(m?.name||m?.model)&&n.digest===m.digest&&!m.remote_host&&!m.remote_model))
  .map((m:any)=>({name:m.name||m.model,vram:typeof m.size_vram==="number"&&Number.isFinite(m.size_vram)&&m.size_vram>=0?m.size_vram:null,context:typeof m.context_length==="number"&&Number.isFinite(m.context_length)&&m.context_length>0?m.context_length:null}));
}
export function projectLinkGpu(payload:any,id:string){
 if(payload?.nodeId!==id||payload.state!=="available"||!Array.isArray(payload.gpus)||payload.gpus.length>8)return null;
 const number=(v:any,max:number)=>typeof v==="number"&&Number.isFinite(v)&&v>=0&&v<=max?v:null;
 return payload.gpus.flatMap((g:any)=>{
  if(typeof g?.name!=="string"||!g.name||g.name.length>160)return [];
  const used=number(g.usedMiB,1e9),total=number(g.totalMiB,1e9);
  if(used===null||total===null||total===0||used>total)return [];
  return [{name:g.name,usedMiB:used,totalMiB:total,utilization:number(g.utilization,100),temperature:number(g.temperature,150),powerW:number(g.powerW,1e6)}];
 });
}
export async function inspectLinkTelemetry(t:LinkTarget, targets:readonly LinkTarget[]){
 const query=async(path:"/api/ps"|"/v1/gpu")=>{
  const r=await linkFetch(t,path,{signal:AbortSignal.timeout(3500)});
  if(!r.ok)throw Error("Télémétrie indisponible.");
  return r.json();
 };
 const [loaded,gpus]=await Promise.all([
  query("/api/ps").then(d=>projectLinkRuntime(d,targets.filter(n=>n.id===t.id).map(n=>({name:n.model,digest:n.digest})))).catch(()=>null),
  query("/v1/gpu").then(d=>projectLinkGpu(d,t.id)).catch(()=>null)
 ]);
 return {loaded:loaded??[],residencyKnown:loaded!==null,gpus};
}

/** Fixed local NVIDIA driver command; no shell, user arguments or PATH lookup. */
export async function inspectLocalGpu(){
 if(process.platform!=="linux")return null;
 return new Promise<ReturnType<typeof projectLinkGpu>>(resolve=>{
  execFile("/usr/bin/nvidia-smi",["--query-gpu=name,memory.used,memory.total,utilization.gpu,temperature.gpu,power.draw","--format=csv,noheader,nounits"],{timeout:2000,maxBuffer:65536,encoding:"utf8"},(error,stdout)=>{
   if(error){resolve(null);return;}
   const number=(s:string)=>s.trim()!==""?Number(s.trim()):null;
   const gpus=stdout.trim().split("\n").map(line=>line.split(",")).filter(c=>c.length===6).map(c=>({name:c[0].trim(),usedMiB:number(c[1]),totalMiB:number(c[2]),utilization:number(c[3]),temperature:number(c[4]),powerW:number(c[5])}));
   resolve(projectLinkGpu({nodeId:"local",state:"available",gpus},"local"));
  });
 });
}
