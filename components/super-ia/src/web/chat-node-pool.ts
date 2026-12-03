import os from "node:os";
import { linkFetch, verifyLink, type LinkTarget } from "./mother-link.js";
import { LocalOllama } from "../providers/local-ollama.js";

/** Libellé du nœud local : nom d'hôte réel sous Windows (évite un faux « pop-os » sur Gamma), « pop-os » ailleurs (Linux). */
export function localNodeLabel(port: 11434 | 11435): string {
  if (port === 11435) return "windows";
  return process.platform === "win32" ? os.hostname().toLowerCase() : "pop-os";
}
// Configuration opérateur uniquement. Les URL ne proviennent jamais du chat.
export type ChatTarget={port:11434|11435;model:string;digest:string};
export function configuredChatTargets(raw:string|undefined):ChatTarget[]{
  if(!raw)return [];
  const data:unknown=JSON.parse(raw);
  if(!Array.isArray(data)||!data.length||data.length>32)throw Error("Catalogue IA invalide.");
  const seen=new Set<string>();
  return data.map((x:any)=>{
    if(!x||![11434,11435].includes(x.port)||typeof x.model!=="string"||!/^[a-zA-Z0-9._:/-]{1,180}$/.test(x.model)||/(?:^|[-_:/])cloud(?:$|[-_:/])/i.test(x.model)||typeof x.digest!=="string"||!/^(?:sha256:)?[a-f0-9]{64}$/i.test(x.digest))throw Error("Entrée catalogue IA invalide.");
    const key=x.port+":"+x.model;
    if(seen.has(key))throw Error("Modèle dupliqué sur un nœud.");
    seen.add(key);return {port:x.port,model:x.model,digest:x.digest};
  });
}
/** A resident model is a latency hint, not a free-VRAM measurement.
 * Never use runtime metadata to authorize a model or bypass digest verification. */
export type RuntimeProbe=(port:11434|11435)=>Promise<readonly {name:string;digest:string}[]>;
export async function residentModels(port:11434|11435):Promise<readonly {name:string;digest:string}[]>{
 const r=await fetch("http://127.0.0.1:"+port+"/api/ps",{method:"GET",redirect:"error",signal:AbortSignal.timeout(1200)});
 if(!r.ok)throw Error("Runtime indisponible");
 const d=await r.json();
 if(!Array.isArray(d.models))throw Error("Runtime invalide");
 return d.models.slice(0,32).filter((m:any)=>typeof m.name==="string"&&typeof m.digest==="string"&&!m.remote_host&&!m.remote_model).map((m:any)=>({name:m.name,digest:m.digest}));
}
export class ChatNodePool{
  private busy=new Set<number>();
  private linkBusy=new Set<string>();
  constructor(private readonly targets:readonly ChatTarget[],private readonly preferGpu=process.env.MOTHER_PREFER_WINDOWS_GPU==="1",private readonly verifyTarget=(t:ChatTarget)=>new LocalOllama(t.port).verify(t.model,t.digest,"completion"),private readonly probe:RuntimeProbe|undefined=process.env.MOTHER_RESIDENT_ROUTING==="1"?residentModels:undefined,private readonly links:readonly LinkTarget[]=[] ){}
  models(){return [...new Set([...this.targets.map(t=>t.model),...this.links.map(t=>t.model)])].map(name=>({name}));}
  async acquire(model:string,signal:AbortSignal):Promise<{url:string;node:string;release:()=>void;request?: (init:RequestInit)=>Promise<Response>}>{
    for(const t of this.links.filter(t=>t.model===model)){
      if(signal.aborted)throw Error("Requête annulée.");
      if(this.linkBusy.has(t.id))continue;
      this.linkBusy.add(t.id);
      try{await verifyLink(t,signal);if(signal.aborted)throw Error("Requête annulée.");let released=false;return {url:t.url+"/api/chat",node:t.id,request:(init)=>linkFetch(t,"/api/chat",init),release:()=>{if(!released){released=true;this.linkBusy.delete(t.id);}}};}catch{this.linkBusy.delete(t.id);}
    }
    const choices=this.targets.filter(t=>t.model===model&&!this.busy.has(t.port)&&!(t.port===11435&&this.links.length));
    const resident=new Set<number>();
    if(this.probe&&choices.length>1){
      await Promise.all(choices.map(async t=>{
        try{const rows=await this.probe!(t.port);if(rows.some(r=>r.name===t.model&&r.digest===t.digest))resident.add(t.port);}catch{}
      }));
    }
    choices.sort((a,b)=>Number(resident.has(b.port))-Number(resident.has(a.port))||(this.preferGpu?b.port-a.port:a.port-b.port));
    for(const t of choices){
      if(signal.aborted)throw Error("Requête annulée.");
      if(this.busy.has(t.port))continue;
      this.busy.add(t.port);
      try{
        await this.verifyTarget(t);
        if(signal.aborted)throw Error("Requête annulée.");
        let released=false;
        return {url:"http://127.0.0.1:"+t.port+"/api/chat",node:localNodeLabel(t.port),release:()=>{if(!released){released=true;this.busy.delete(t.port);}}};
      }catch{this.busy.delete(t.port);}
    }
    throw Error("Aucun nœud local validé et disponible pour ce modèle.");
  }
}
