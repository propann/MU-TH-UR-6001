import {readFile,mkdir,writeFile,rename,realpath,stat} from 'node:fs/promises';
import {resolve,join,dirname,relative,isAbsolute} from 'node:path';
import {randomUUID} from 'node:crypto';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {hashFile,sampleId} from './scan.mjs';
const exec=promisify(execFile);
const [catalogPath,out,...ids]=process.argv.slice(2);
if(!catalogPath||!out||!ids.length||ids.length>32)throw Error('Usage: node prepare.mjs CATALOG.json PACK.json ID [ID...] (max 32)');
const catalog=JSON.parse(await readFile(catalogPath,'utf8'));if(catalog.format!=='azoth-samples-v1'||!Array.isArray(catalog.entries))throw Error('Catalogue invalide');
const root=await realpath(catalog.root),target=resolve(out);const rel=relative(root,target);if(!rel||(!rel.startsWith('../')&&!isAbsolute(rel)))throw Error('Sortie hors banque obligatoire');
const output=[];let total=0;
for(const id of new Set(ids)){
 const e=catalog.entries.find(x=>x.id===id);if(!e||sampleId(e.sha256)!==id)throw Error('ID inconnu : '+id);
 const path=await realpath(join(root,e.path));const r=relative(root,path);if(!r||r.startsWith('../')||isAbsolute(r))throw Error('Chemin hors banque');
 if(await hashFile(path)!==e.sha256)throw Error('Sample modifié : '+id);
 // PCM WAV court, pas de troncature silencieuse : le lot refuse les sons >30 s.
 if(!Number.isFinite(e.duration)||e.duration<=0||e.duration>30)throw Error('Durée inconnue ou >30 s : '+id);
 const {stdout}=await exec('ffmpeg',['-nostdin','-v','error','-i',path,'-map','0:a:0','-t','30','-ac','2','-ar','44100','-c:a','pcm_s16le','-f','wav','pipe:1'],{encoding:'buffer',timeout:30000,maxBuffer:6*1024*1024});
 if(await hashFile(path)!==e.sha256)throw Error('Sample modifié pendant conversion : '+id);
 total+=stdout.length;if(total>16*1024*1024)throw Error('Pack >16 Mio');
 output.push({id,name:e.name.slice(0,100),category:e.category,duration:e.duration,bpmHint:e.bpmHint,wav:stdout.toString('base64')});
}
await mkdir(dirname(target),{recursive:true,mode:0o700});const parent=await realpath(dirname(target));const actual=join(parent,target.split('/').at(-1));const rr=relative(root,actual);if(!rr||(!rr.startsWith('../')&&!isAbsolute(rr)))throw Error('Sortie hors banque obligatoire');
const tmp=actual+'.'+randomUUID()+'.tmp';await writeFile(tmp,JSON.stringify({format:'azoth-pack-v1',samples:output}),{mode:0o600,flag:'wx'});await rename(tmp,actual);console.log('Pack local : '+output.length+' samples, '+total+' octets PCM');
