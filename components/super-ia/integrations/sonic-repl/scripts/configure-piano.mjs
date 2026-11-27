import {readFile,realpath,stat,writeFile,rename,unlink} from 'node:fs/promises';
import {join} from 'node:path';
import {homedir} from 'node:os';
import {createHash,randomUUID} from 'node:crypto';
const base=join(homedir(),'.superia','sonic-lab'),file=join(base,'instrument-aliases.json');
const original=await readFile(file,'utf8'),map=JSON.parse(original);
if(map.format!=='sonic-instruments-v1'||!map.aliases||Object.keys(map.aliases).some(k=>!['bd','sd','hh','cp','piano'].includes(k)))throw Error('Registre invalide');
if(map.aliases.piano)throw Error('Piano déjà configuré : aucun écrasement');
const root=await realpath(join(base,'samples')),path='SYNTHS/Piano_1.wav',full=join(root,path);
const catalog=JSON.parse(await readFile(join(base,'essential.json'),'utf8'));
const e=catalog.format==='azoth-essential-v1'&&catalog.source===root&&catalog.active.find(x=>x.path===path);
const st=await stat(full);
if(!e||await realpath(full)!==full||!st.isFile()||st.size!==e.bytes||st.mtimeMs!==e.mtimeMs||st.size>8*1024*1024)throw Error('Piano absent ou modifié');
const bytes=await readFile(full),after=await stat(full);
if(bytes.length!==st.size||after.size!==st.size||after.mtimeMs!==st.mtimeMs)throw Error('Piano modifié pendant lecture');
map.aliases.piano={path,id:'az_'+createHash('sha256').update(bytes).digest('hex'),root:'c3'};
console.log(JSON.stringify(map,null,2));
if(process.argv.includes('--apply')){
 const backup=file+'.before-piano',tmp=file+'.'+randomUUID();
 await writeFile(backup,original,{flag:'wx',mode:0o600});
 try{await writeFile(tmp,JSON.stringify(map,null,2)+'\n',{flag:'wx',mode:0o600});if(await readFile(file,'utf8')!==original)throw Error('Registre modifié simultanément');await rename(tmp,file);}finally{await unlink(tmp).catch(()=>{});}
}
