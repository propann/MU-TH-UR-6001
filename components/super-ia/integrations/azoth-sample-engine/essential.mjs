import {readFile,realpath} from 'node:fs/promises';
import {resolve,dirname,basename,relative,isAbsolute,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {writeCatalog} from './scan.mjs';
import {plan,TARGETS} from './tri.mjs';
export function essential(index,audit){
 plan(index,audit); // validates group membership, sizes and paths
 if(index.errors?.length||audit.errors?.length)throw Error('Examiner les erreurs avant la sélection');
 const byPath=new Map(index.entries.map(e=>[e.path,e])),groups=[],claimed=new Set();
 for(const g of audit.duplicates){const members=g.paths.map(p=>byPath.get(p));for(const e of members)claimed.add(e.path);groups.push({members,sha256:g.sha256});}
 for(const e of index.entries)if(!claimed.has(e.path))groups.push({members:[e],sha256:null});
 const active=[],review=[],aliases=[];let logicalAliasBytes=0;
 for(const {members,sha256} of groups){
 // Favor a non-LOOPS classification over a generic LOOPS copy, without losing any alias.
 const ranked=members.slice().sort((a,b)=>Number(a.family==='LOOPS')-Number(b.family==='LOOPS')||a.path.split('/').length-b.path.split('/').length||a.path.length-b.path.length||a.path.localeCompare(b.path));
 const e=ranked[0],entry={...e,sha256,aliases:ranked.slice(1).map(x=>({path:x.path,family:x.family,bpmHint:x.bpmHint}))};
 if(ranked.length>1){aliases.push({canonical:e.path,sha256,aliases:entry.aliases});logicalAliasBytes+=e.bytes*(ranked.length-1);}
 const maxDuration=Math.max(...members.map(x=>x.duration));
 const minDuration=Math.min(...members.map(x=>x.duration));
 // Nothing is removed from disk. Long and atypical clips remain in an explicit review queue.
 if(maxDuration>60||minDuration<.01||members.some(x=>x.duration>TARGETS[x.family]))review.push({...entry,reason:maxDuration>60?'long_recording':minDuration<.01?'very_short':'family_duration_review'});
 else active.push(entry);
 }
 return {format:'azoth-essential-v1',createdAt:new Date().toISOString(),source:index.root,indexCreatedAt:index.createdAt,auditCreatedAt:audit.createdAt,active,review,aliases,logicalAliasBytes,uniqueGroups:groups.length};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const [input,report,output]=process.argv.slice(2);if(!input||!report||!output)throw Error('Usage: node essential.mjs INDEX.json AUDIT.json ESSENTIAL.json');
 const index=JSON.parse(await readFile(input,'utf8')),audit=JSON.parse(await readFile(report,'utf8')),root=await realpath(index.root),target=resolve(output),parent=await realpath(dirname(target)),actual=join(parent,basename(target)),rel=relative(root,actual);
 if(!rel||(!isAbsolute(rel)&&rel!=='..'&&!rel.startsWith('../')))throw Error('Sortie hors banque obligatoire');
 if([await realpath(input),await realpath(report)].includes(actual))throw Error('Ne pas écraser index ou audit');
 const c=essential(index,audit);await writeCatalog(c,actual);console.log(JSON.stringify({uniqueGroups:c.uniqueGroups,active:c.active.length,review:c.review.length,longRecordings:c.review.filter(e=>e.reason==='long_recording').length,aliasGroups:c.aliases.length,logicalAliasBytes:c.logicalAliasBytes,output:actual},null,2));
}
