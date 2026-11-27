import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {validateGeneratedCode} from '../src/compat.js';
import {scan} from '../src/track-editor.js';
import {catalog} from '../strudel/index.js';
const digest=s=>createHash('sha256').update(s).digest('hex');
const fingerprint=code=>digest(JSON.stringify(scan(code.replace(/^\s*\$:\s*/, '')).filter(t=>!['space','comment'].includes(t.type)).map(t=>[t.type,t.text])));
const knownSounds=new Set(['sine','triangle','sawtooth','square']);
export function qualify(rows,builtin=catalog){
 const seen=new Map(),builtinHashes=new Map(builtin.filter(e=>e.kind==='track').map(e=>[fingerprint(e.code),e.id]));
 return rows.map(row=>{
  const hash=fingerprint(row.code),duplicateOf=seen.get(hash)||null; if(!duplicateOf)seen.set(hash,row.id);
  let syntax=true,error=null;try{validateGeneratedCode(row.code);}catch(e){syntax=false;error=e.message;}
  const tokens=scan(row.code).filter(t=>!['space','comment'].includes(t.type));
  const sounds=new Set();for(let i=0;i<tokens.length-2;i++){
   if(!['s','sound'].includes(tokens[i].text)||tokens[i+1].text!=='('||tokens[i+2].type!=='string')continue;
   for(const sound of tokens[i+2].text.slice(1,-1).match(/[a-zA-Z][a-zA-Z0-9_-]*/g)||[])sounds.add(sound);
  }
  const unverifiedSounds=[...sounds].filter(s=>!knownSounds.has(s));
  return {id:row.id,family:row.family,syntax,error,unverifiedSounds,duplicateOf,builtinDuplicate:builtinHashes.get(hash)||null,status:!syntax?'syntax-review':unverifiedSounds.length?'sound-review':'audio-review'};
 });
}
const data=JSON.parse(await readFile(new URL('../strudel/imports/drive-candidates.json',import.meta.url),'utf8'));
const rows=qualify(data.rows);const totals={};for(const row of rows)totals[row.status]=(totals[row.status]||0)+1;
console.log(JSON.stringify({total:rows.length,totals,duplicates:rows.filter(r=>r.duplicateOf).length,builtinDuplicates:rows.filter(r=>r.builtinDuplicate).length,rows},null,2));
