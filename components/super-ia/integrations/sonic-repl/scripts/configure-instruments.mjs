import {readFile,realpath,stat,writeFile} from 'node:fs/promises';
import {resolve,relative,isAbsolute,join} from 'node:path';
import {homedir} from 'node:os';
import {createHash} from 'node:crypto';
const base=join(homedir(),'.superia','sonic-lab');
const root=await realpath(join(base,'samples'));
const input=JSON.parse(await readFile(join(base,'essential.json'),'utf8'));
if(input.format!=='azoth-essential-v1'||input.source!==root||!Array.isArray(input.active))throw Error('Catalogue invalide');
const selection={
 bd:'KICKS/808BD_T3D1_Orig.wav',
 sd:'SNARES/808snare1.wav',
 hh:'CYMBALS/Drumbrute_Closed_Hat_02.wav',
 cp:'KICKS/Electroshock_V_VTDS2_Dr_Love_Clap1.wav'
};
const aliases={};
for(const [alias,path] of Object.entries(selection)){
 const e=input.active.find(x=>x.path===path);if(!e)throw Error('Absent : '+path);
 const full=resolve(root,path),rel=relative(root,full);
 if(!rel||rel==='..'||rel.startsWith('../')||isAbsolute(rel)||await realpath(full)!==full)throw Error('Chemin interdit');
 const before=await stat(full);if(!before.isFile()||before.size!==e.bytes||before.mtimeMs!==e.mtimeMs||before.size>8*1024*1024)throw Error('Index obsolète : '+path);
 const bytes=await readFile(full),after=await stat(full);
 if(after.size!==before.size||after.mtimeMs!==before.mtimeMs||bytes.length!==before.size)throw Error('Sample modifié');
 aliases[alias]={path,id:'az_'+createHash('sha256').update(bytes).digest('hex')};
}
const result={format:'sonic-instruments-v1',aliases};
console.log(JSON.stringify(result,null,2));
if(process.argv.includes('--apply'))await writeFile(join(base,'instrument-aliases.json'),JSON.stringify(result,null,2)+'\n',{flag:'wx',mode:0o600});
