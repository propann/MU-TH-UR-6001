/** Explicit Auto mode. Only operator-catalogued models may be routed. */
export function autoCandidates(question:string,available:readonly string[],deep=false):string[]{
 const q=question.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase();
 const coding=/\b(code|debug|debogue|typescript|python|javascript|programmation|refactor|compile|compiler)\b/.test(q);
 const choices=coding?["qwen2.5-coder:14b","engineer-qwen2.5-coder-7b-q4km:latest","qwen3:8b"]:deep?["qwen3:14b","qwen3:8b"]:["qwen3:8b"];
 return choices.filter(m=>available.includes(m));
}
/** No stale sources and no growing queue of timed-out document scans. */
export class BoundedSearch {
 private active=false;
 constructor(private readonly timeoutMs=5000){}
 async run<T>(search:()=>Promise<T>):Promise<T>{
  if(this.active)throw Error("Recherche documentaire déjà en cours.");
  this.active=true;
  let timer:ReturnType<typeof setTimeout>|undefined;
  const work=Promise.resolve().then(search).finally(()=>{this.active=false;});
  try{return await Promise.race([work,new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(Error("Budget documentaire dépassé.")),this.timeoutMs);})]);}
  finally{if(timer!==undefined)clearTimeout(timer);}
 }
}
