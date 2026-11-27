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
// Politique restrictive : la liste des outils exposés est aussi la liste autorisée
// à l'exécution. Une demande de code n'est pas une demande d'écriture.
export function selectToolNames(question:string,names:readonly string[],quick:boolean):string[]{
 if(quick)return [];
 const q=question.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
 const wanted=new Set<string>();
 const add=(re:RegExp)=>names.filter(n=>re.test(n)).forEach(n=>wanted.add(n));
 // Aucun outil si le dernier message demande explicitement une réponse sans outils.
 if(/\b(?:sans (?:utiliser (?:les|d['’]?) )?outils?|n['’]utilise (?:pas|aucun) (?:les )?outils?)\b/.test(q))return [];
 const explicit=q.match(/\b(?:quant_[a-z_]+|engineering_[a-z_]+|mother_trading_[a-z_]+|ollama_runtime|host_resources|vault_search|memory_search|workspace_stats|system_info|get_datetime|calc)\b/g)||[];
 if(/^(?:appelle|utilise|execute|lance)\s/.test(q)){
  for(const n of explicit)if(names.includes(n))wanted.add(n);
 }
 const explain=/^(?:explique|qu['’]est.ce|c['’]est quoi|comment fonctionne|definis|decris)\b/.test(q);
 if(!explain&&/\b(quantcore|hyperopt|backtest|backtesting|freqtrade|trading|drawdown|profit factor)\b/.test(q)&&!/\b(?:ecris|genere|propose|exemple|code)\b/.test(q))add(/^(quant_|mother_trading_|calc$)/);
 if(!explain&&/\b(cpu|ram|memoire vive|processeur|temperature|disque|ressources systeme|gpu|vram|ollama)\b/.test(q)&&/\b(verifie|mesure|etat|utilisation|diagnostic|combien|affiche|liste|ressources)\b/.test(q))add(/^(system_info$|host_resources$|ollama_runtime$|engineering_|workspace_stats$)/);
 if(/\b(?:recherche|cherche|consulte|lis|ouvre)\b.*\b(?:coffre|obsidian|notes?)\b/.test(q))add(/^vault_search$/);
 if(/\b(?:souviens.toi|rappelle.moi|retrouve)\b/.test(q))add(/^memory_search$/);
 if(/^(?:memorise|retiens|souviens.toi que)\b/.test(q))add(/^memory_propose$/);
 if(/\b(?:recherche|cherche|consulte|verifie)\b.*\b(?:internet|web|en ligne)\b/.test(q))add(/^web_search$/);
 if(/\b(?:lis|ouvre|consulte)\b.*https?:\/\//.test(q))add(/^web_fetch$/);
 if(/\b(?:liste|lis|cherche|recherche|inspecte)\b.*\b(?:workspace|depot|fichiers?)\b/.test(q))add(/^(list_files|read_file|search_files|workspace_stats)$/);
 if(/^(?:calcule|convertis)\b/.test(q))add(/^calc$/);
 if(/\b(?:quelle heure|quelle date|date actuelle|heure actuelle)\b/.test(q))add(/^get_datetime$/);
 // Brouillons uniquement, avec destination explicite. Le write_file générique
 // reste hors chat Mother : l'écriture du workspace appartient aux missions.
 if(/^(?:(?:memorise|retiens)\b[^.!?\n]*?\bet\s+)?(?:enregistre|sauvegarde|cree|ajoute|redige)\b.*\b(?:inbox|coffre obsidian|dans obsidian)\b/.test(q)&&!/\b(?:ne pas|sans enregistrer|sans sauvegarder|exemple)\b/.test(q)){
  add(/^inbox_save$/);
  if(/\b(?:strudel|composition|musique)\b/.test(q))add(/^music_draft$/);
 }
 return names.filter(n=>wanted.has(n));
}

/** Détecte uniquement une enveloppe d'appel d'outil complète, jamais du code arbitraire. */
export function textualToolCall(text:string):boolean{
 const cleaned=text.trim().replace(/^```(?:json)?\s*\n([\s\S]*?)\n```$/i,'$1');
 try{
  const value=JSON.parse(cleaned);
  return !!value&&typeof value==='object'&&!Array.isArray(value)&&
   ((typeof value.name==='string'&&Object.hasOwn(value,'arguments'))||
    (typeof value.function?.name==='string'&&Object.hasOwn(value.function,'arguments'))||
    Array.isArray(value.tool_calls));
 }catch{return false;}
}
