// Serveur MCP stdio local, outils en lecture seule. Aucun appel à un modèle.
import readline from 'node:readline';
import { totalmem, freemem, platform, cpus } from 'node:os';
import { MarkdownIndex } from '../dist/web/markdown-index.js';
import { quantTools, quantSchema, quantRead, quantEnabled } from '../dist/web/quant-tools.js';
import {diagnosticTools,diagnosticSchema,diagnosticRead} from '../dist/web/mother-diagnostics.js';
const tools=[
 {name:'system_info',description:'Inventaire local CPU et RAM, sans commande système.',inputSchema:{type:'object',properties:{},additionalProperties:false}},
 {name:'rag_search',description:'Recherche dans le corpus Markdown autorisé par l’opérateur.',inputSchema:{type:'object',properties:{query:{type:'string',minLength:2,maxLength:500}},required:['query'],additionalProperties:false}}
];
for(const d of diagnosticTools)tools.push({...d,inputSchema:diagnosticSchema});
if(quantEnabled())for(const q of quantTools)tools.push({name:q.name,description:q.description,inputSchema:quantSchema(q)});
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
   else if(diagnosticTools.some(d=>d.name===name))result=await diagnosticRead(name,args);
   else if(name==='rag_search'){
    if(typeof args.query!=='string'||args.query.trim().length<2||args.query.length>500)throw Error('Question invalide.');
    const {MOTHER_MCP_VAULT:vault,MOTHER_MCP_DATABASE:db,SUPERIA_RAG_SCOPES:raw}=process.env;
    if(!vault||!db||!raw||!db.endsWith('rag-mcp.sqlite'))throw Error('Périmètre MCP non configuré.');
    const scopes=JSON.parse(raw);
    if(!Array.isArray(scopes)||!scopes.length||!scopes.every(s=>typeof s==='string'))throw Error('Périmètre invalide.');
    const index=await MarkdownIndex.open(vault,db,scopes);
    try{await index.refresh();result=index.search(args.query);}finally{index.close();}
   }else if(quantTools.some(q=>q.name===name))result=await quantRead(name,args);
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
