import {readdir,realpath,stat,open} from 'node:fs/promises';
import {join,relative,resolve,dirname,basename,isAbsolute} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {writeCatalog,hashFile,sampleId} from './scan.mjs';
export const FAMILIES=['BASS','CYMBALS','KICKS','LOOPS','MELODIES','PERC','SFX','SNARES','SYNTHS','VOIX'];
export function bpmHint(path){
 const folder=path.split('/').slice(1,-1).find(x=>/^\d{2,3}_BPM$/i.test(x));
 const m=(folder||basename(path)).match(/(?:^|[^0-9])(\d{2,3})[ _-]*BPM(?:[^a-z0-9]|$)/i);
 return m&&+m[1]>=20&&+m[1]<=300?+m[1]:null;
}
// Bounded RIFF PCM header reader; no conversion, no whole-file read.
export async function wavInfo(path,size){
 const f=await open(path,'r');try{
 const head=Buffer.alloc(12);if((await f.read(head,0,12,0)).bytesRead!==12||head.toString('ascii',0,4)!=='RIFF'||head.toString('ascii',8,12)!=='WAVE')throw Error('RIFF WAV attendu');
 let fmt=null,data=null,pos=12;
 for(let i=0;i<128&&pos+8<=size&&pos<1048576;i++){
 const h=Buffer.alloc(8);if((await f.read(h,0,8,pos)).bytesRead!==8)break;const tag=h.toString('ascii',0,4),len=h.readUInt32LE(4);if(pos+8+len>size)throw Error('Chunk WAV tronqué');
 if(tag==='fmt '&&len>=16){const b=Buffer.alloc(16);if((await f.read(b,0,16,pos+8)).bytesRead!==16)throw Error('Format tronqué');fmt={encoding:b.readUInt16LE(0),channels:b.readUInt16LE(2),sampleRate:b.readUInt32LE(4),byteRate:b.readUInt32LE(8),blockAlign:b.readUInt16LE(12),bits:b.readUInt16LE(14)};}
 if(tag==='data')data=len;if(fmt&&data!==null)break;pos+=8+len+(len%2);
 }
 if(!fmt||!data||fmt.encoding!==1||fmt.bits!==16||![1,2].includes(fmt.channels)||fmt.sampleRate<8000||fmt.sampleRate>192000||fmt.blockAlign!==fmt.channels*2||fmt.byteRate!==fmt.sampleRate*fmt.blockAlign||data%fmt.blockAlign)throw Error('PCM 16 bits mono/stéréo valide requis');
 return {channels:fmt.channels,sampleRate:fmt.sampleRate,bits:fmt.bits,duration:data/fmt.byteRate};
 }finally{await f.close();}
}
export async function buildIndex(source,{maxFiles=150000}={}){
 const root=await realpath(source),entries=[],errors=[];let visited=0;
 async function walk(dir,family){for(const d of (await readdir(dir,{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name))){
 if(d.isSymbolicLink())continue;const path=join(dir,d.name);if(d.isDirectory()){await walk(path,family);continue;}if(!d.isFile()||!/\.wav$/i.test(d.name))continue;
 if(++visited>maxFiles)throw Error('Limite inventaire dépassée');
 const rel=relative(root,path);try{const s=await stat(path);const info=await wavInfo(path,s.size);
 entries.push({path:rel,name:basename(path).replace(/\.wav$/i,''),family,bytes:s.size,mtimeMs:s.mtimeMs,bpmHint:bpmHint(rel),...info,license:'unknown'});
 }catch(e){errors.push({path:rel,error:String(e.message).slice(0,200)});}
 }}
 for(const family of FAMILIES){const dir=join(root,family);try{const actual=await realpath(dir);if(actual!==dir)throw Error('Famille redirigée');if(!(await stat(dir)).isDirectory())throw Error('Famille non répertoire');}catch(e){errors.push({path:family,error:String(e.message).slice(0,200)});continue;}await walk(dir,family);}
 return {format:'azoth-index-v1',root,createdAt:new Date().toISOString(),visited,entries,errors};
}
export async function identify(root,entry){root=await realpath(root);const file=await realpath(join(root,entry.path)),rel=relative(root,file);if(!rel||rel==='..'||rel.startsWith('../')||isAbsolute(rel)||!FAMILIES.includes(rel.split('/')[0]))throw Error('Chemin hors stock');const before=await stat(file);if(before.size!==entry.bytes||before.mtimeMs!==entry.mtimeMs)throw Error('Index périmé');const sha256=await hashFile(file);const after=await stat(file);if(after.size!==before.size||after.mtimeMs!==before.mtimeMs)throw Error('Sample modifié');return {id:sampleId(sha256),sha256};}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const [source,out]=process.argv.slice(2);if(!source||!out)throw Error('Usage: node index.mjs SOURCE INDEX.json');
 const root=await realpath(source),target=resolve(out);const outside=p=>{const r=relative(root,p);return r==='..'||r.startsWith('../')||isAbsolute(r);};if(!outside(target))throw Error('Index hors banque obligatoire');
 const {mkdir}=await import('node:fs/promises');await mkdir(dirname(target),{recursive:true,mode:0o700});const parent=await realpath(dirname(target));const actual=join(parent,basename(target));if(!outside(actual))throw Error('Index hors banque obligatoire');
 const c=await buildIndex(root);await writeCatalog(c,actual);console.log(JSON.stringify({visited:c.visited,playablePCM:c.entries.length,errors:c.errors.length,families:Object.fromEntries(FAMILIES.map(f=>[f,c.entries.filter(e=>e.family===f).length])),output:actual},null,2));
}
