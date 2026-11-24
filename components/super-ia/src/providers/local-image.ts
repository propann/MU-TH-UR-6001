// Adaptateur ComfyUI local : workflow fourni et audité par l'opérateur, jamais par le modèle.
export class LocalImageEngine {
  private busy=false;
  constructor(private readonly request:typeof fetch=fetch){}
  private async call(path:string,init:RequestInit={}){
    const r=await this.request("http://127.0.0.1:8188"+path,{...init,redirect:"error",signal:AbortSignal.timeout(15000)});
    if(!r.ok)throw Error("ComfyUI local HTTP "+r.status);
    return r;
  }
  async status(){
    const r=await this.call("/system_stats");return {available:true,local:true,stats:await r.json()};
  }
  async generate(prompt:string,workflow:Record<string,any>,promptNode:string,signal?:AbortSignal){
    if(this.busy)throw Error("Moteur graphique occupé.");
    if(typeof prompt!=="string"||!prompt.trim()||prompt.length>2000)throw Error("Prompt invalide.");
    const copy=structuredClone(workflow);
    const allowed=new Set(["CheckpointLoaderSimple","CLIPTextEncode","EmptyLatentImage","KSampler","VAEDecode","SaveImage"]);
    for(const n of Object.values(copy)){
      if(!n||!allowed.has(n.class_type))throw Error("Nœud graphique non autorisé.");
      if(n.class_type==="EmptyLatentImage"&&(!Number.isInteger(n.inputs?.width)||!Number.isInteger(n.inputs?.height)||n.inputs.width<64||n.inputs.height<64||n.inputs.width>1024||n.inputs.height>1024||n.inputs.batch_size!==1))throw Error("Dimensions non autorisées.");
      if(n.class_type==="KSampler"&&(!Number.isInteger(n.inputs?.steps)||n.inputs.steps<1||n.inputs.steps>40))throw Error("Nombre d'étapes non autorisé.");
    }
    if(copy[promptNode]?.class_type!=="CLIPTextEncode")throw Error("Nœud texte invalide.");
    copy[promptNode].inputs.text=prompt;
    if(signal?.aborted)throw Error("Annulé avant envoi.");
    this.busy=true;
    try{
      const queued=await (await this.call("/prompt",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({prompt:copy})})).json();
      const id=queued.prompt_id;
      if(typeof id!=="string"||!/^[a-f0-9-]{36}$/i.test(id))throw Error("Identifiant graphique invalide.");
      const deadline=Date.now()+300000;
      while(Date.now()<deadline){
        if(signal?.aborted)throw Error("Attente annulée ; le job peut continuer sur ComfyUI.");
        const history=await (await this.call("/history/"+id)).json();
        const job=history[id];
        if(job?.status?.status_str==="error")throw Error("Échec de génération locale.");
        if(job?.status?.completed){
          const images=Object.values(job.outputs||{}).flatMap((o:any)=>Array.isArray(o.images)?o.images:[]);
          return {id,images:images.filter((i:any)=>typeof i.filename==="string"&&/^[a-zA-Z0-9_.-]+$/.test(i.filename)&&i.type==="output").map((i:any)=>({filename:i.filename,subfolder:String(i.subfolder||"")}))};
        }
        await new Promise(r=>setTimeout(r,1000));
      }
      throw Error("Délai dépassé ; vérifier la file ComfyUI avant de relancer.");
    }finally{this.busy=false;}
  }
}
