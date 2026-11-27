// Migration explicite des seules graphies de gammes validées par queryArc.
// Source immuable : le résultat est un fichier dérivé, jamais le corpus original.
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {validateGeneratedCode} from '../src/compat.js';
const source=new URL('../strudel/imports/drive-candidates.json',import.meta.url);
const raw=await readFile(source,'utf8'),data=JSON.parse(raw);
const map={harmonicMinor:'harmonic:minor',minorPentatonic:'minor:pentatonic',phrygianDominant:'phrygian:dominant'};
const changes=[];
const rows=data.rows.map(row=>{
 // Les recettes importées sont validées avant tout remplacement.
 try{validateGeneratedCode(row.code);}catch{return row;}
 const code=row.code.replace(/(\.scale\((["'])[^"'\n:]+:)(harmonicMinor|minorPentatonic|phrygianDominant)(\2\))/g,(_,prefix,quote,name,suffix)=>prefix+map[name]+suffix);
 if(code===row.code)return row;
 validateGeneratedCode(code);
 changes.push({id:row.id,before:row.code,after:code});
 return {...row,code};
});
const out={...data,rows,migration:{format:'sonic-native-scale-migration-v2',sourceSha256:createHash('sha256').update(raw).digest('hex'),changes}};
const i=process.argv.indexOf('--out');
if(i>=0){if(!process.argv[i+1])throw Error('--out exige un fichier');await writeFile(process.argv[i+1],JSON.stringify(out,null,2)+'\n',{flag:'wx',mode:0o600});}
console.log(JSON.stringify({total:rows.length,changed:changes.length,changes},null,2));
