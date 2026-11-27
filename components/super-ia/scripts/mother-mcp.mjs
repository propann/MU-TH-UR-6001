// Serveur MCP stdio local, outils en lecture seule. Aucun appel à un modèle.
import readline from 'node:readline';
import { totalmem, freemem, platform, cpus } from 'node:os';
import { MarkdownIndex } from '../dist/web/markdown-index.js';
const quantTools=[
 {name:'quant_inventory',description:'Couverture et intégrité des séries historiques locales.',route:'inventory'},
 {name:'quant_experiments',description:'Dernières expériences enregistrées et métriques, sans exécution.',route:'experiments'},
 {name:'quant_calculation_status',description:'État du calcul de recherche courant, aucune commande.',route:'backtest/status'},
 {name:'quant_hyperopt_history',description:'Historique des optimisations de recherche.',route:'hyperopt/history'},
 {name:'quant_hyperopt_result',description:'Résultat Hyperopt vérifié par ID, métriques et paramètres non appliqués.',route:'hyperopt/result',id:true},
 {name:'quant_backtest_result',description:'Rapport de backtest vérifié par ID, PnL réalisé et métriques.',route:'compare',id:true},
 {name:'quant_strategies',description:'Stratégies de recherche autorisées et empreintes.',route:'strategies'},
 {name:'quant_market',description:'Contexte public Hyperliquid, descriptif et non prédictif.',route:'market'},
 {name:'quant_indicator_audit',description:'Audit numérique et temporel d’une stratégie autorisée.',route:'indicator-audit',selection:true}
];
const pairChoices=['BTC','ETH','SOL','LINK','AVAX'].map(x=>x+'/USDC:USDC');
const strategyChoices=['IchiV1Research','QuantCoreBaseline'];
async function quantRead(tool,args){
 if(process.env.MOTHER_QUANT_ENABLED!=='1')throw Error('QuantCore MCP non activé.');
 const url=new URL('http://127.0.0.1:8787/api/'+tool.route);
 if(tool.selection){
  if(!pairChoices.includes(args.pair)||!strategyChoices.includes(args.strategy))throw Error('Sélection QuantCore invalide.');
  url.searchParams.set('pair',args.pair);url.searchParams.set('strategy',args.strategy);
 }
 if(tool.id){if(typeof args.id!=='string'||! /^[a-f0-9]{32}$/.test(args.id))throw Error('ID de rapport invalide.');url.searchParams.set('id',args.id);}
 const allowed=tool.selection?['pair','strategy']:tool.id?['id']:[];
 if(Object.keys(args).some(k=>!allowed.includes(k)))throw Error('Argument interdit.');
 const response=await fetch(url,{signal:AbortSignal.timeout(20000),redirect:'error'});
 if(!response.ok)throw Error('QuantCore indisponible : HTTP '+response.status);
 const raw=await response.text();
 if(raw.length>1000000)throw Error('Réponse QuantCore trop grande.');
 return JSON.parse(raw);
}
const tools=[
 {name:'system_info',description:'Inventaire local CPU et RAM, sans commande système.',inputSchema:{type:'object',properties:{},additionalProperties:false}},
 {name:'rag_search',description:'Recherche dans le corpus Markdown autorisé par l’opérateur.',inputSchema:{type:'object',properties:{query:{type:'string',minLength:2,maxLength:500}},required:['query'],additionalProperties:false}}
];
if(process.env.MOTHER_QUANT_ENABLED==='1')for(const q of quantTools)tools.push({
 name:q.name,description:q.description,inputSchema:{type:'object',
 properties:q.selection?{pair:{type:'string',enum:pairChoices},strategy:{type:'string',enum:strategyChoices}}:q.id?{id:{type:'string',pattern:'^[a-f0-9]{32}
 ...(q.selection?{required:['pair','strategy']}:q.id?{required:['id']}:{}),additionalProperties:false}
});
async function handle(m){
 if(m.jsonrpc!=='2.0'||typeof m.method!=='string')throw Error('Requête JSON-RPC invalide.');
 if(m.method==='initialize')return {protocolVersion:'2024-11-05',capabilities:{tools:{}},serverInfo:{name:'mother-local',version:'0.1.0'}};
 if(m.method==='ping')return {};
 if(m.method==='tools/list')return {tools};
 if(m.method==='tools/call'){
  const {name,arguments:args={}}=m.params||{};
  try{
   let result;
   if(name==='system_info')result={platform:platform(),cpu:cpus()[0]?.model,ramBytes:totalmem(),freeBytes:freemem()};
   else if(name==='rag_search'){
    if(typeof args.query!=='string'||args.query.trim().length<2||args.query.length>500)throw Error('Question invalide.');
    const {MOTHER_MCP_VAULT:vault,MOTHER_MCP_DATABASE:db,SUPERIA_RAG_SCOPES:raw}=process.env;
    if(!vault||!db||!raw||!db.endsWith('rag-mcp.sqlite'))throw Error('Périmètre MCP non configuré.');
    const scopes=JSON.parse(raw);
    if(!Array.isArray(scopes)||!scopes.length||!scopes.every(s=>typeof s==='string'))throw Error('Périmètre invalide.');
    const index=await MarkdownIndex.open(vault,db,scopes);
    try{await index.refresh();result=index.search(args.query);}finally{index.close();}
   }else if(quantTools.some(q=>q.name===name))result=await quantRead(quantTools.find(q=>q.name===name),args);
   else throw Error('Outil interdit.');
   return {content:[{type:'text',text:JSON.stringify(result)}]};
  }catch(e){return {isError:true,content:[{type:'text',text:e instanceof Error?e.message:'Erreur locale'}]};}
 }
 throw Error('Méthode non prise en charge.');
}
for await(const line of readline.createInterface({input:process.stdin,crlfDelay:Infinity})){
 let m;
 try{
  if(line.length>65536)throw Error('Requête trop longue.');
  m=JSON.parse(line);
  if(!Object.hasOwn(m,'id'))continue;
  const result=await handle(m);
  process.stdout.write(JSON.stringify({jsonrpc:'2.0',id:m.id,result})+'\n');
 }catch(e){process.stdout.write(JSON.stringify({jsonrpc:'2.0',id:m?.id??null,error:{code:-32600,message:e instanceof Error?e.message:'Erreur'}})+'\n');}
}
}}:{},
 ...(q.selection?{required:['pair','strategy']}:{}),additionalProperties:false}
});
async function handle(m){
 if(m.jsonrpc!=='2.0'||typeof m.method!=='string')throw Error('Requête JSON-RPC invalide.');
 if(m.method==='initialize')return {protocolVersion:'2024-11-05',capabilities:{tools:{}},serverInfo:{name:'mother-local',version:'0.1.0'}};
 if(m.method==='ping')return {};
 if(m.method==='tools/list')return {tools};
 if(m.method==='tools/call'){
  const {name,arguments:args={}}=m.params||{};
  try{
   let result;
   if(name==='system_info')result={platform:platform(),cpu:cpus()[0]?.model,ramBytes:totalmem(),freeBytes:freemem()};
   else if(name==='rag_search'){
    if(typeof args.query!=='string'||args.query.trim().length<2||args.query.length>500)throw Error('Question invalide.');
    const {MOTHER_MCP_VAULT:vault,MOTHER_MCP_DATABASE:db,SUPERIA_RAG_SCOPES:raw}=process.env;
    if(!vault||!db||!raw||!db.endsWith('rag-mcp.sqlite'))throw Error('Périmètre MCP non configuré.');
    const scopes=JSON.parse(raw);
    if(!Array.isArray(scopes)||!scopes.length||!scopes.every(s=>typeof s==='string'))throw Error('Périmètre invalide.');
    const index=await MarkdownIndex.open(vault,db,scopes);
    try{await index.refresh();result=index.search(args.query);}finally{index.close();}
   }else if(quantTools.some(q=>q.name===name))result=await quantRead(quantTools.find(q=>q.name===name),args);
   else throw Error('Outil interdit.');
   return {content:[{type:'text',text:JSON.stringify(result)}]};
  }catch(e){return {isError:true,content:[{type:'text',text:e instanceof Error?e.message:'Erreur locale'}]};}
 }
 throw Error('Méthode non prise en charge.');
}
for await(const line of readline.createInterface({input:process.stdin,crlfDelay:Infinity})){
 let m;
 try{
  if(line.length>65536)throw Error('Requête trop longue.');
  m=JSON.parse(line);
  if(!Object.hasOwn(m,'id'))continue;
  const result=await handle(m);
  process.stdout.write(JSON.stringify({jsonrpc:'2.0',id:m.id,result})+'\n');
 }catch(e){process.stdout.write(JSON.stringify({jsonrpc:'2.0',id:m?.id??null,error:{code:-32600,message:e instanceof Error?e.message:'Erreur'}})+'\n');}
}
