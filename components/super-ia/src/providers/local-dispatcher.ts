import { routeLocalCompute, type LocalNode, type LocalRequest } from "./local-compute-router.js";
import { LocalOllama } from "./local-ollama.js";
type Message={role:"user"|"assistant"|"system";content:string};
// Une seule réservation par nœud pour le pilote. Pas de rejeu après lancement.
export class LocalDispatcher {
  private busy=new Set<string>();
  constructor(private readonly engines:ReadonlyMap<string,LocalOllama>) {}
  async chat(nodes:readonly LocalNode[],request:LocalRequest,messages:readonly Message[],signal?:AbortSignal) {
    if(request.role!=="mother" && request.role!=="engineer")throw new Error("Profil conversationnel non pris en charge.");
    if(signal?.aborted)throw new Error("Requête annulée.");
    if(!messages.length||messages.length>20||messages.some(m=>!["user","assistant","system"].includes(m.role)||typeof m.content!=="string"||m.content.length>8000)||messages.reduce((n,m)=>n+m.content.length,0)>32000)throw new Error("Contexte invalide.");
    const decision=routeLocalCompute(nodes.map(n=>({...n,enabled:n.enabled&&this.engines.has(n.id)&&!this.busy.has(n.id)})),request);
    const selected=decision.selected;
    if(!selected)throw new Error("Aucun moteur local disponible.");
    this.busy.add(selected.nodeId);
    try{
      const reply=await this.engines.get(selected.nodeId)!.chat(selected.modelId,selected.digest,messages,signal);
      return {nodeId:selected.nodeId,modelId:selected.modelId,reply};
    }finally{this.busy.delete(selected.nodeId);}
  }
}
