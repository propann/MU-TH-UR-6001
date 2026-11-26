import {readdir,realpath,stat,mkdir,writeFile,rename,readFile} from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import {createHash,randomUUID} from 'node:crypto';
import {join,relative,extname,basename,dirname,resolve} from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {pathToFileURL} from 'node:url';
const exec=promisify(execFile);
const extensions=new Set(['.wav','.aif','.aiff','.flac','.mp3','.ogg','.opus','.m4a']);
export function category(name){
 const s=name.toLowerCase().replace(/[^a-z0-9]+/g,' ');
 for(const [k,re] of [['kick',/\b(kick|bd|bassdrum)\b/],['snare',/\b(snare|sd)\b/],['hat',/\b(hat|hihat|hh|chh|ohh)\b/],['clap',/\b(clap|cp)\b/],['break',/\b(break|breakbeat)\b/],['loop',/\b(loop|loops)\b/],['bass',/\b(bass|sub)\b/],['texture',/\b(texture|atmosphere|ambient|drone|fx)\b/],['perc',/\b(perc|percussion|tom|rim|shaker)\b/]])if(re.test(s))return k;
 return 'other';
}
export async function hashFile(path){const h=createHash('sha256');for await(const chunk of createReadStream(path))h.update(chunk);return h.digest('hex');}
export function sampleId(hash){if(!/^[a-f0-9]{64}$/.test(hash))throw Error('SHA-256 invalide');return 'az_'+hash.slice(0,24);}
export async function scan(root,{probe=true,maxFiles=20000}={}){
 root=await realpath(root);if(!(await stat(root)).isDirectory())throw Error('Source non répertoire');
 const entries=[],errors=[],seen=new Map();let visited=0,duplicates=0;
 async function walk(dir){
  const children=(await readdir(dir,{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name));
  for(const d of children){if(d.isSymbolicLink())continue;const path=join(dir,d.name);if(d.isDirectory()){await walk(path);continue;}if(!d.isFile()||!extensions.has(extname(d.name).toLowerCase()))continue;
   if(++visited>maxFiles)throw Error('Limite de fichiers dépassée');
   try{const before=await stat(path);if(!before.size)throw Error('Fichier vide');const sha256=await hashFile(path);const after=await stat(path);if(before.size!==after.size||before.mtimeMs!==after.mtimeMs)throw Error('Fichier modifié pendant le scan');
    if(seen.has(sha256)){duplicates++;seen.get(sha256).aliases.push(relative(root,path));continue;}
    const name=basename(path,extname(path));const bpm=name.match(/(?:^|[^0-9])(\d{2,3})\s*bpm\b/i);const entry={id:sampleId(sha256),sha256,path:relative(root,path),name,category:category(relative(root,path)),bytes:before.size,aliases:[],bpmHint:bpm&&+bpm[1]>=20&&+bpm[1]<=300?+bpm[1]:null,license:'unknown',duration:null,sampleRate:null,channels:null};
    if(probe){try{const {stdout}=await exec('ffprobe',['-v','error','-select_streams','a:0','-show_entries','stream=sample_rate,channels:format=duration','-of','json',path],{timeout:10000,maxBuffer:65536});const p=JSON.parse(stdout);const n=x=>Number.isFinite(Number(x))&&Number(x)>0?Number(x):null;entry.duration=n(p.format?.duration);entry.sampleRate=n(p.streams?.[0]?.sample_rate);entry.channels=n(p.streams?.[0]?.channels);}catch(e){entry.probeError=String(e.code||'probe_failed');}}
    entries.push(entry);seen.set(sha256,entry);
   }catch(e){errors.push({path:relative(root,path),error:String(e.message).slice(0,200)});}
  }
 }
 await walk(root);
 return {format:'azoth-samples-v1',root,createdAt:new Date().toISOString(),visited,duplicates,entries,errors};
}
export async function writeCatalog(catalog,out){await mkdir(dirname(out),{recursive:true,mode:0o700});const temp=out+'.'+randomUUID()+'.tmp';await writeFile(temp,JSON.stringify(catalog,null,2)+'\n',{mode:0o600,flag:'wx'});await rename(temp,out);}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const [root,out,...flags]=process.argv.slice(2);if(!root||!out||flags.some(x=>x!=='--no-probe')){console.error('Usage: node scan.mjs SOURCE CATALOG.json [--no-probe]');process.exitCode=2;}else{const source=await realpath(root);const target=resolve(out);const parent=await realpath(dirname(target)).catch(()=>null);const inside=p=>p===source||p.startsWith(source+'/');if(inside(target)||parent&&inside(join(parent,basename(target))))throw Error('Catalogue hors banque obligatoire');const c=await scan(source,{probe:!flags.includes('--no-probe')});await writeCatalog(c,target);console.log(JSON.stringify({entries:c.entries.length,duplicates:c.duplicates,errors:c.errors.length,probeErrors:c.entries.filter(e=>e.probeError).length,output:target}));}
}
