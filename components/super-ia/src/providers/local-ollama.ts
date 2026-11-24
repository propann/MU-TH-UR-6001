// Transport Ollama via loopback ou tunnel SSH préétabli, sans découverte ni redirection.
export type OllamaPort = 11434 | 11435;
export type LocalFetch = typeof fetch;
export class LocalOllama {
  constructor(private readonly port: OllamaPort, private readonly request: LocalFetch = fetch) {
    if (port !== 11434 && port !== 11435) throw new Error("Port Ollama non autorisé.");
  }
  private async call(path: "/api/tags" | "/api/ps" | "/api/show" | "/api/embed" | "/api/chat", body?: unknown, signal?: AbortSignal) {
    const response = await this.request("http://127.0.0.1:" + this.port + path, {
      method: body === undefined ? "GET" : "POST", redirect: "error",
      ...(body === undefined ? {} : {headers:{"content-type":"application/json"},body:JSON.stringify(body)}),
      signal: signal ? AbortSignal.any([signal,AbortSignal.timeout(180000)]) : AbortSignal.timeout(15000),
    });
    if (!response.ok) throw new Error("Ollama local HTTP " + response.status);
    return response.json();
  }
  async inventory() {
    const data = await this.call("/api/tags");
    if (!Array.isArray(data.models)) throw new Error("Inventaire Ollama invalide.");
    return data.models.filter((m:any)=>typeof m.name==="string" && typeof m.digest==="string" && !m.remote_model && !m.remote_host && !/(?:^|[-_:/])cloud(?:$|[-_:/])/i.test(m.name));
  }
  async verify(model: string, digest: string, capability: "completion" | "embedding" | "vision") {
    if (!/^[a-zA-Z0-9._:/-]{1,180}$/.test(model) || !/^(?:sha256:)?[a-f0-9]{64}$/i.test(digest)) throw new Error("Identité modèle invalide.");
    const entry=(await this.inventory()).find((m:any)=>m.name===model && m.digest===digest);
    if (!entry) throw new Error("Modèle local absent ou empreinte modifiée.");
    const details=await this.call("/api/show",{model});
    if (details.remote_model || details.remote_host || !Array.isArray(details.capabilities) || !details.capabilities.includes(capability)) throw new Error("Capacité locale non confirmée.");
  }
  async chat(model:string,digest:string,messages:readonly {role:"user"|"assistant"|"system";content:string}[],signal?:AbortSignal) {
    await this.verify(model,digest,"completion");
    return this.call("/api/chat",{model,messages,stream:false,options:{num_ctx:8192,num_predict:2048}},signal);
  }
  async embed(model:string,digest:string,texts:readonly string[],signal?:AbortSignal):Promise<number[][]> {
    if(!texts.length || texts.length>16 || texts.some(t=>typeof t!=="string" || !t.trim() || t.length>20000)) throw new Error("Lot embedding invalide.");
    await this.verify(model,digest,"embedding");
    const result=await this.call("/api/embed",{model,input:texts,truncate:false,keep_alive:0},signal);
    const v=result.embeddings;
    if(!Array.isArray(v)||v.length!==texts.length||v.some(x=>!Array.isArray(x)||!x.length||x.length>8192||x.length!==v[0].length||x.some((n:unknown)=>typeof n!=="number"||!Number.isFinite(n))||!x.some((n:number)=>n!==0)))throw new Error("Vecteurs invalides.");
    return v;
  }
}
