import {Console} from 'node:console';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {compileNativePattern} from './native-pattern-compiler.mjs';
import {semanticCandidate} from './semantic-candidates.mjs';
import {nativeRecipe} from './native-recipe.mjs';
import {validateGeneratedCode} from '../src/compat.js';
const emit=process.stdout.write.bind(process.stdout);
globalThis.console=new Console({stdout:process.stderr,stderr:process.stderr});
const core=await import('@strudel/core'),mini=await import('@strudel/mini'),tonal=await import('@strudel/tonal');
await core.evalScope(core,mini,tonal);
const {rows}=JSON.parse(await readFile(new URL('../strudel/imports/drive-candidates.json',import.meta.url),'utf8'));
const native=process.argv.includes('--native');
const candidates=process.argv.includes('--semantic-candidates');
if(candidates&&native)throw Error('Choisir un seul mode');
const results=[];
for(const row of rows){
 const candidate=candidates?semanticCandidate(row):null;
 if(candidates&&!candidate)continue;
 const code=candidate?candidate.after:native?nativeRecipe(row.code).code:row.code;
 const result={id:row.id,family:row.family,codeSha256:createHash('sha256').update(code).digest('hex')};
 try{validateGeneratedCode(code);}catch(e){results.push({...result,status:'syntax-review',reason:e.message});continue;}
 try{
  const p=compileNativePattern(code,{mini,core});
  let events=0,notes=0,sounds=0,emptyCycles=0;
  // Fenêtres indépendantes : limite le volume mémoire, conserve les cycles silencieux.
  for(let i=0;i<16;i++){
   const h=p.queryArc(i,i+1);events+=h.length;if(!h.length)emptyCycles++;
   for(const e of h){if(e.value?.note!=null)notes++;if(e.value?.s!=null||e.value?.sound!=null)sounds++;}
  }
  results.push({...result,status:events&&(notes||sounds)?'pattern-pass':events?'value-review':'empty-review',events,notes,sounds,emptyCycles});
 }catch(e){results.push({...result,status:'api-review',reason:String(e.message||e)});}
}
const counts={};for(const x of results)counts[x.status]=(counts[x.status]||0)+1;
const report={format:'sonic-pattern-qualification-v1',edition:candidates?'native-v4-candidates':native?'native-v3':'historical',cycles:16,counts,results};
const i=process.argv.indexOf('--out');if(i>=0){if(!process.argv[i+1])throw Error('--out exige un fichier');await writeFile(process.argv[i+1],JSON.stringify(report,null,2)+'\n',{flag:'wx',mode:0o600});}
emit(JSON.stringify({edition:report.edition,counts,total:results.length},null,2)+'\n');
