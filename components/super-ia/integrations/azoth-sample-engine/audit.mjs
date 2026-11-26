import {readFile,realpath,stat} from 'node:fs/promises';
import {resolve,relative,isAbsolute,dirname,basename,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {identify,FAMILIES} from './index.mjs';
import {writeCatalog} from './scan.mjs';
export async function audit(index,{identifyFile=identify}={}){
 if(index.format!=='azoth-index-v1'||!Array.isArray(index.entries)||index.entries.length>150000)throw Error('Index invalide');
 const bySize=new Map(),byHash=new Map(),errors=[],suspects=[],families={};
 for(const e of index.entries){
  if(!FAMILIES.includes(e.family)||typeof e.path!=='string'||!Number.isSafeInteger(e.bytes)||e.bytes<=0)throw Error('Entrée invalide');
  families[e.family]=(families[e.family]||0)+1;
  if(e.duration>30||e.duration<.01)suspects.push({path:e.path,reason:e.duration>30?'long_sample':'very_short',duration:e.duration});
  if(!bySize.has(e.bytes))bySize.set(e.bytes,[]);bySize.get(e.bytes).push(e);
 }
 let hashed=0;
 for(const group of bySize.values()){
  if(group.length<2)continue;
  for(const e of group){try{const {sha256}=await identifyFile(index.root,e);hashed++;if(!byHash.has(sha256))byHash.set(sha256,[]);byHash.get(sha256).push(e);}catch(err){errors.push({path:e.path,error:String(err.message).slice(0,200)});}}
 }
 const duplicates=[...byHash.entries()].filter(([,g])=>g.length>1).map(([sha256,g])=>({sha256,bytesEach:g[0].bytes,paths:g.map(e=>e.path).sort(),families:[...new Set(g.map(e=>e.family))].sort()}));
 return {format:'azoth-audit-v1',createdAt:new Date().toISOString(),indexed:index.entries.length,hashed,families,duplicateGroups:duplicates.length,duplicateReferences:duplicates.reduce((n,g)=>n+g.paths.length-1,0),logicalDuplicateBytes:duplicates.reduce((n,g)=>n+g.bytesEach*(g.paths.length-1),0),duplicates,suspects,indexErrors:index.errors||[],errors};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const [input,output]=process.argv.slice(2);if(!input||!output)throw Error('Usage: node audit.mjs INDEX.json AUDIT.json');
 const index=JSON.parse(await readFile(input,'utf8')),root=await realpath(index.root),target=resolve(output),parent=await realpath(dirname(target)),actual=join(parent,basename(target)),rel=relative(root,actual);
 if(!rel||(!isAbsolute(rel)&&rel!=='..'&&!rel.startsWith('../')))throw Error('Rapport hors banque obligatoire');
 const report=await audit(index);await writeCatalog(report,actual);
 console.log(JSON.stringify({indexed:report.indexed,hashed:report.hashed,families:report.families,duplicateGroups:report.duplicateGroups,duplicateReferences:report.duplicateReferences,logicalDuplicateBytes:report.logicalDuplicateBytes,suspects:report.suspects.length,indexErrors:report.indexErrors.length,errors:report.errors.length},null,2));
}
