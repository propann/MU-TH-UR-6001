import {readFile,realpath,stat,lstat,mkdir,link,unlink,open} from 'node:fs/promises';
import {resolve,dirname,join,relative,isAbsolute} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {plan} from './tri.mjs';
import {identify} from './index.mjs';
import {writeCatalog} from './scan.mjs';
export function cleanupPlan(index,audit){
 plan(index,audit);
 if(index.errors?.length||audit.errors?.length)throw Error('Examiner les erreurs avant nettoyage');
 const map=new Map(index.entries.map(e=>[e.path,e])),moves=new Map();
 for(const e of index.entries)if(e.duration>60)moves.set(e.path,{entry:e,reason:'long'});
 for(const g of audit.duplicates){
  const members=g.paths.map(p=>map.get(p)).filter(e=>!moves.has(e.path));
  members.sort((a,b)=>Number(a.family==='LOOPS')-Number(b.family==='LOOPS')||a.path.length-b.path.length||a.path.localeCompare(b.path));
  for(const e of members.slice(1))moves.set(e.path,{entry:e,reason:'duplicate',keep:members[0],sha256:g.sha256});
 }
 return {format:'azoth-cleanup-v1',source:index.root,moves:[...moves.values()].sort((a,b)=>a.entry.path.localeCompare(b.entry.path))};
}
const outside=(root,p)=>{const r=relative(root,p);return r==='..'||r.startsWith('../')||isAbsolute(r);};
const exists=async p=>{try{return await lstat(p);}catch(e){if(e.code==='ENOENT')return null;throw e;}};
async function safeFile(root,e){
 const p=join(root,e.path);if(await realpath(p)!==p||outside(root,p))throw Error('Chemin redirigé : '+e.path);
 const s=await lstat(p);if(!s.isFile()||s.size!==e.bytes||s.mtimeMs!==e.mtimeMs)throw Error('Fichier modifié : '+e.path);
 return p;
}
async function moveNoClobber(src,dst){await link(src,dst);try{await unlink(src);}catch(e){throw Error('Lien créé mais original conservé : '+e.message);}}
async function directory(root,p){const parts=relative(root,p).split('/').filter(Boolean);let current=root;for(const part of parts){if(part==='..')throw Error('Chemin hors quarantaine');current=join(current,part);await mkdir(current,{mode:0o700}).catch(e=>{if(e.code!=='EEXIST')throw e;});const s=await lstat(current);if(!s.isDirectory()||s.isSymbolicLink()||await realpath(current)!==current)throw Error('Répertoire redirigé');}}
export async function applyCleanup(p,quarantine){
 const root=await realpath(p.source),q=resolve(quarantine);
 if(!outside(root,q)||await realpath(dirname(q))!==dirname(q))throw Error('Quarantaine hors banque, parent réel requis');
 if(await exists(q))throw Error('Quarantaine déjà existante : choisir un autre dossier');
 if((await stat(root)).dev!==(await stat(dirname(q))).dev)throw Error('Quarantaine sur le même système de fichiers requise');
 // Verify all entries and retained twins before any mutation.
 const verified=new Map();
 for(const m of p.moves){await safeFile(root,m.entry);const id=await identify(root,m.entry);verified.set(m.entry.path,id.sha256);
 if(m.reason==='duplicate'){await safeFile(root,m.keep);const k=verified.get(m.keep.path)|| (await identify(root,m.keep)).sha256;verified.set(m.keep.path,k);if(k!==m.sha256||id.sha256!==k)throw Error('Doublon non confirmé');}}
 await mkdir(q,{mode:0o700});const log=await open(join(q,'journal.jsonl'),'wx',0o600);
 try{for(const m of p.moves){const src=await safeFile(root,m.entry),dst=join(q,m.entry.path);await directory(q,dirname(dst));if((await identify(root,m.entry)).sha256!==verified.get(m.entry.path))throw Error('Source changée');
 if(m.keep){await safeFile(root,m.keep);if((await identify(root,m.keep)).sha256!==m.sha256)throw Error('Exemplaire conservé changé');}
 await log.appendFile(JSON.stringify({state:'intent',path:m.entry.path,sha256:verified.get(m.entry.path),reason:m.reason})+'\n');await log.sync();await moveNoClobber(src,dst);await log.appendFile(JSON.stringify({state:'moved',path:m.entry.path})+'\n');await log.sync();}
 }finally{await log.close();}
 return {moved:p.moves.length,quarantine:q};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const [i,a,q,...flags]=process.argv.slice(2);if(!i||!a||!q||flags.length>1)throw Error('Usage: node cleanup.mjs INDEX AUDIT QUARANTAINE [--apply=SHA256]');
 const index=JSON.parse(await readFile(i,'utf8')),audit=JSON.parse(await readFile(a,'utf8')),p=cleanupPlan(index,audit);
 const digest=createHash('sha256').update(JSON.stringify(p)).digest('hex');
 console.log(JSON.stringify({moves:p.moves.length,long:p.moves.filter(m=>m.reason==='long').length,duplicates:p.moves.filter(m=>m.reason==='duplicate').length,logicalBytes:p.moves.reduce((n,m)=>n+m.entry.bytes,0),quarantine:resolve(q),approval:digest},null,2));
 if(flags.length){if(flags[0]!=='--apply='+digest)throw Error('Plan non approuvé');console.log(await applyCleanup(p,q));}
}
