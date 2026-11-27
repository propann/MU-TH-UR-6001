// Consolidation stricte par identité et empreinte de code, sans confondre test rapide et profond.
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {nativeEdition} from './native-edition.mjs';
const sha=s=>createHash('sha256').update(s).digest('hex');
const {rows}=JSON.parse(await readFile(new URL('../strudel/imports/drive-candidates.json',import.meta.url),'utf8'));
const args=process.argv.slice(2),outIndex=args.indexOf('--out'),out=outIndex>=0?args.splice(outIndex,2)[1]:null;
const v4=args.includes('--v4');if(v4)args.splice(args.indexOf('--v4'),1);
const edition=v4?'native-v4':'native-v3';
const expected=new Map(rows.map((row,i)=>[row.id,{index:i+1,row,code:nativeEdition(row,edition).code}]));
if(!args.length)throw Error('Indiquer au moins un rapport JSONL audio ou JSON patterns');
const records=new Map(rows.map(row=>[row.id,{id:row.id,family:row.family,audio:[],logic:[]}]));
let rejected=0;
for(const path of args){
 const raw=await readFile(path,'utf8');
 let parsed;try{parsed=JSON.parse(raw);}catch{parsed=raw.trim().split(/\r?\n/).map(x=>JSON.parse(x));}
 const audio=Array.isArray(parsed);
 if(audio&&parsed[0]?.format!=='sonic-audio-qualification-v1')throw Error('Rapport audio non reconnu : '+path);
 if(!audio&&parsed.format!=='sonic-pattern-qualification-v1')throw Error('Rapport logique non reconnu : '+path);
 for(const x of audio?parsed.filter(x=>x.type==='recipe'):parsed.results){
  const e=expected.get(x.id);
  if(!e||x.codeSha256!==sha(e.code)||(audio&&x.index!==e.index)){rejected++;continue;}
  records.get(x.id)[audio?'audio':'logic'].push({source:path,status:x.status,peak:x.peak,events:x.events,bundleSha256:audio?parsed[0].bundleSha256:undefined,edition:audio?parsed[0].edition:parsed.edition});
 }
}
const results=[...records.values()].map(x=>{
 const latest=x.audio.at(-1);
 // A later failure remains visible; a quick success does not erase a preceding deep success.
 const a=latest?.status==='quick-pass'?x.audio.slice().reverse().find(e=>e.status!=='quick-pass')?.status==='signal-pass'?x.audio.slice().reverse().find(e=>e.status==='signal-pass'):latest:latest;
 const l=x.logic.at(-1);
 return {...x,audioStatus:a?.status||'untested',logicStatus:l?.status||'untested'};
});
const counts={audio:{},logic:{}};
for(const x of results)for(const k of ['audio','logic']){const status=x[k+'Status'];counts[k][status]=(counts[k][status]||0)+1;}
const report={format:'sonic-native-consolidation-v1',edition,total:rows.length,rejected,counts,results};
if(out)await writeFile(out,JSON.stringify(report,null,2)+'\n',{flag:'wx',mode:0o600});
console.log(JSON.stringify({total:report.total,rejected,counts},null,2));
