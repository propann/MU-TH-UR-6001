import { LocalOllama } from "../providers/local-ollama.js";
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
export class ChatNodePool{
  private busy=new Set<number>();
  constructor(private readonly targets:readonly ChatTarget[],private readonly preferGpu=process.env.MOTHER_PREFER_WINDOWS_GPU==="1",private readonly verifyTarget=(t:ChatTarget)=>new LocalOllama(t.port).verify(t.model,t.digest,"completion")){}
  models(){return [...new Set(this.targets.map(t=>t.model))].map(name=>({name}));}
  async acquire(model:string,signal:AbortSignal){
    const choices=this.targets.filter(t=>t.model===model).sort((a,b)=>this.preferGpu?b.port-a.port:a.port-b.port);
    for(const t of choices){
      if(signal.aborted)throw Error("Requête annulée.");
      if(this.busy.has(t.port))continue;
      this.busy.add(t.port);
      try{
        await this.verifyTarget(t);
        if(signal.aborted)throw Error("Requête annulée.");
        let released=false;
        return {url:"http://127.0.0.1:"+t.port+"/api/chat",node:t.port===11434?"pop-os":"windows",release:()=>{if(!released){released=true;this.busy.delete(t.port);}}};
      }catch{this.busy.delete(t.port);}
    }
    throw Error("Aucun nœud local validé et disponible pour ce modèle.");
  }
}
