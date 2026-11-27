import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {nativeRecipe} from './native-recipe.mjs';
import {validateGeneratedCode} from '../src/compat.js';
const source=new URL('../strudel/imports/drive-candidates.json',import.meta.url);
const raw=await readFile(source,'utf8'),data=JSON.parse(raw);
const changes=[],review=[];
const rows=data.rows.map(row=>{
 const next=nativeRecipe(row.code);
 if(row.code.includes('.add('))review.push({id:row.id,reason:'Sémantique de add à confirmer ; code conservé'});
 if(!next.changes.length)return row;
 validateGeneratedCode(next.code);
 changes.push({id:row.id,before:row.code,after:next.code,rules:next.changes});
 return {...row,code:next.code};
});
const out={...data,rows,migration:{format:'sonic-native-v3',sourceSha256:createHash('sha256').update(raw).digest('hex'),changes,review}};
const i=process.argv.indexOf('--out');
if(i>=0){if(!process.argv[i+1])throw Error('--out exige un fichier');await writeFile(process.argv[i+1],JSON.stringify(out,null,2)+'\n',{flag:'wx',mode:0o600});}
console.log(JSON.stringify({total:rows.length,changed:changes.length,scale:changes.filter(x=>x.rules.some(y=>y.kind==='scale')).length,voicing:changes.filter(x=>x.rules.some(y=>y.kind==='voicing')).length,exceptions:changes.filter(x=>x.rules.some(y=>y.kind==='exception')).length,review:review.length,ids:changes.map(x=>x.id)},null,2));
