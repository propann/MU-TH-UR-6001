/** Conservative local inference policy. Never switch an explicitly chosen model. */
export function simpleGreeting(question:string):boolean{
 return /^(bonjour|salut|hello|coucou|bonsoir|merci|merci beaucoup|ok|d'accord|bonne nuit|tu es là|tu es la|tu vie|tu vis|tu es en vie|t'es là|t'es la|bonjour mother|salut mother|ça va|ca va)[\s!?.…]*$/iu.test(question.trim());
}
export function chatPolicy(question:string,model:string,options:{musical:boolean;think?:boolean;maxTokens?:number;vaultContext?:boolean;memoryContext?:boolean;history:boolean}){
 const quick=!options.musical&&options.think!==true&&simpleGreeting(question);
 const tiny=/[/:\-]0\.8b(?:$|[:\-])/i.test(model);
 return {quick,think:options.think??false,vault:options.vaultContext===true&&!quick,memory:options.memoryContext!==false&&!quick,
   numCtx:quick?2048:tiny&&!options.musical?4096:8192,
   maxTokens:quick?128:undefined};
}
export function selectToolNames(question:string,names:readonly string[],quick:boolean):string[]{
 if(quick)return [];
 // Restrict only high-confidence domains; otherwise preserve the full eligible catalog.
 const q=question.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
 const domains=[
  {match:/\b(quantcore|hyperopt|backtest|backtesting|freqtrade|trading|drawdown|profit factor)\b/,pick:/^(quant_|mother_trading_|calc$|vault_search$|memory_search$|inbox_save$)/},
  {match:/\b(cpu|ram|memoire vive|processeur|temperature|disque|ressources systeme)\b/,pick:/^(system_info$|host_resources$|ollama_runtime$|engineering_|workspace_stats$|calc$|get_datetime$|vault_search$|memory_search$)/}
 ];
 const matched=domains.filter(d=>d.match.test(q));
 // Mixed or explicit writing / web / code tasks keep all already authorized tools.
 if(matched.length!==1||/\b(ecris|redige|enregistre|modifie|fichier|code|github|internet|web|note|souviens|memorise|compose)\b/.test(q))return [...names];
 return names.filter(n=>matched[0].pick.test(n));
}
