/** Shared read-only QuantCore catalog for Ollama function calling and MCP stdio. */
type QuantTool = {name:string;description:string;route:string;id?:boolean;selection?:boolean};
export const quantTools: readonly QuantTool[] = [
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
export function quantSchema(q:QuantTool){
 return {type:'object',properties:q.selection?{pair:{type:'string',enum:pairChoices},strategy:{type:'string',enum:strategyChoices}}:q.id?{id:{type:'string',pattern:'^[a-f0-9]{32}$'}}:{},...(q.selection?{required:['pair','strategy']}:q.id?{required:['id']}:{}),additionalProperties:false};
}
export function quantEnabled(){return process.env.MOTHER_QUANT_ENABLED==='1';}
export async function quantRead(name:string,args:unknown,transport:typeof fetch=fetch):Promise<unknown>{
 if(!quantEnabled())throw Error('QuantCore non activé.');
 const tool=quantTools.find(q=>q.name===name);
 if(!tool)throw Error('Outil QuantCore inconnu.');
 if(!args||typeof args!=='object'||Array.isArray(args))throw Error('Arguments invalides.');
 const input=args as Record<string,unknown>;
 const allowed=tool.selection?['pair','strategy']:tool.id?['id']:[];
 if(Object.keys(input).some(k=>!allowed.includes(k)))throw Error('Argument interdit.');
 const url=new URL('http://127.0.0.1:8787/api/'+tool.route);
 if(tool.selection){
  if(typeof input.pair!=='string'||typeof input.strategy!=='string'||!pairChoices.includes(input.pair)||!strategyChoices.includes(input.strategy))throw Error('Sélection QuantCore invalide.');
  url.searchParams.set('pair',input.pair);url.searchParams.set('strategy',input.strategy);
 }
 if(tool.id){
  if(typeof input.id!=='string'||! /^[a-f0-9]{32}$/.test(input.id))throw Error('ID de rapport invalide.');
  url.searchParams.set('id',input.id);
 }
 const response=await transport(url,{method:'GET',signal:AbortSignal.timeout(15000),redirect:'error'});
 if(!response.ok)throw Error('QuantCore indisponible : HTTP '+response.status);
 if(!response.body)throw Error('Réponse QuantCore absente.');
 const reader=response.body.getReader(),decoder=new TextDecoder();let raw='',size=0;
 try{while(true){const part=await reader.read();if(part.done)break;size+=part.value.byteLength;if(size>1000000)throw Error('Réponse QuantCore trop grande.');raw+=decoder.decode(part.value,{stream:true});}raw+=decoder.decode();}
 finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
 return JSON.parse(raw);
}
// Keep inference context small without fabricating or silently truncating metrics.
export function quantForChat(name:string,data:unknown):string{
 let value=data;
 if(Array.isArray(data))value={total:data.length,items:data.slice(0,8),truncated:data.length>8};
 else if(data&&typeof data==='object'){
  const r=data as Record<string,unknown>;
  if(name==='quant_hyperopt_result'&&Array.isArray(r.rows)){const {rows,...rest}=r;value={...rest,curve_points:rows.length,curve_omitted:true};}
  if(name==='quant_backtest_result'&&Array.isArray(r.experiments))value={...r,experiments:r.experiments.map((e:any)=>{const {curve,...rest}=e;return {...rest,curve_points:Array.isArray(curve)?curve.length:0,curve_omitted:true};})};
 }
 const json=JSON.stringify(value);
 if(json.length>24000)throw Error('Rapport trop grand pour le contexte du chat ; consulter le rapport dans QuantCore.');
 return json;
}
