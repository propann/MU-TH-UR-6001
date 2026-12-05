import {readFile,realpath} from 'node:fs/promises';
import {resolve,dirname,basename,join,relative,isAbsolute} from 'node:path';
import {pathToFileURL} from 'node:url';
import {writeCatalog} from './scan.mjs';
import {FAMILIES} from './index.mjs';
export const TARGETS=Object.freeze({KICKS:2,SNARES:3,CYMBALS:8,PERC:4,BASS:8,SYNTHS:16,MELODIES:32,LOOPS:32,SFX:20,VOIX:30});
export function plan(index,audit){
 if(index.format!=='azoth-index-v1'||audit.format!=='azoth-audit-v1'||!Array.isArray(index.entries)||!Array.isArray(audit.duplicates)||audit.indexed!==index.entries.length)throw Error('Index ou audit incompatible');
 const byPath=new Map();for(const e of index.entries){if(!FAMILIES.includes(e.family)||typeof e.path!=='string'||e.path.split('/')[0]!==e.family||e.path.split('/').some(s=>!s||s==='.'||s==='..')||!Number.isFinite(e.duration)||e.duration<=0||!Number.isSafeInteger(e.bytes)||e.bytes<=0||byPath.has(e.path))throw Error('Entrée invalide');byPath.set(e.path,e);}
 const excluded=new Map(),claimed=new Set(),crossFamily=[];
 for(const group of audit.duplicates){if(!Array.isArray(group.paths)||group.paths.length<2||!(/^[a-f0-9]{64}$/.test(group.sha256)))throw Error('Groupe invalide');const entries=group.paths.map(p=>{const e=byPath.get(p);if(!e||claimed.has(p)||e.bytes!==group.bytesEach)throw Error('Groupe incompatible avec index');claimed.add(p);return e;});
 const families=[...new Set(entries.map(e=>e.family))];
 if(families.length>1){crossFamily.push({sha256:group.sha256,paths:group.paths,families});}
 // Retain one per family so a cross-family alias remains discoverable; no physical action.
 for(const family of families){const peers=entries.filter(e=>e.family===family).sort((a,b)=>a.path.length-b.path.length||a.path.localeCompare(b.path));for(const e of peers.slice(1))excluded.set(e.path,{keep:peers[0].path,sha256:group.sha256});}
 }
 const selection=[],review=[],logicalExcludedBytes=0;let excludedBytes=0;
 for(const e of index.entries){if(excluded.has(e.path)){excludedBytes+=e.bytes;continue;}selection.push(e.path);if(e.duration>TARGETS[e.family])review.push({path:e.path,family:e.family,seconds:e.duration,target:TARGETS[e.family],bytes:e.bytes,action:['LOOPS','MELODIES','VOIX'].includes(e.family)?'review_musical_boundaries':'review_silence_and_tail'});}
 review.sort((a,b)=>b.bytes-a.bytes);
 return {format:'azoth-tri-plan-v1',createdAt:new Date().toISOString(),source:index.root,indexCreatedAt:index.createdAt,auditCreatedAt:audit.createdAt,policy:'virtual_selection_only',selection,excluded:[...excluded].map(([path,value])=>({path,...value})),crossFamily,review,logicalExcludedBytes:excludedBytes,indexErrors:index.errors?.length||0,auditErrors:audit.errors?.length||0};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const [input,report,output]=process.argv.slice(2);if(!input||!report||!output)throw Error('Usage: node tri.mjs INDEX.json AUDIT.json PLAN.json');
 const index=JSON.parse(await readFile(input,'utf8')),audit=JSON.parse(await readFile(report,'utf8'));const root=await realpath(index.root),target=resolve(output),parent=await realpath(dirname(target)),actual=join(parent,basename(target)),rel=relative(root,actual);
 if(!rel||(!isAbsolute(rel)&&rel!=='..'&&!rel.startsWith('../')))throw Error('Plan hors banque obligatoire');
 if([await realpath(input),await realpath(report)].includes(actual))throw Error('Ne pas écraser index ou audit');
 const p=plan(index,audit);await writeCatalog(p,actual);console.log(JSON.stringify({retained:p.selection.length,duplicateAliasesExcluded:p.excluded.length,crossFamilyGroups:p.crossFamily.length,longCandidates:p.review.length,logicalExcludedBytes:p.logicalExcludedBytes,indexErrors:p.indexErrors,auditErrors:p.auditErrors,largestCandidates:p.review.slice(0,20)},null,2));
}
