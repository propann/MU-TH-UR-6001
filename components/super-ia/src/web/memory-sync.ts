/** Read-only inventory and three-way sync planning; no transfer or deletion. */
import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { lstat, readdir, realpath } from "node:fs/promises";
import { join } from "node:path";
export interface SyncEntry { path: string; bytes: number; sha256: string }
export interface SyncManifest { schemaVersion: 1; entries: SyncEntry[] }
export type SyncAction = "upload" | "download" | "conflict" | "review-delete-local" | "review-delete-master";
export interface SyncChange { path: string; action: SyncAction; base: string | null; local: string | null; master: string | null }
const MAX_ENTRIES=100000;
const excluded=(n:string)=>n.startsWith(".")||/^(node_modules|credentials|backups)$/i.test(n)||/\.(?:sqlite3?|db)(?:-(?:wal|shm|journal))?$/i.test(n)||/\.(?:key|pem|p12|pfx)$/i.test(n);
function validPath(path:string):boolean {
 return typeof path==="string"&&path.length>0&&path.length<=2048&&!/[\x00-\x1f\\:]/.test(path)&&path.split("/").every(p=>p&&p!==".."&&!excluded(p));
}
function index(m:SyncManifest):Map<string,string>{
 if(!m||m.schemaVersion!==1||!Array.isArray(m.entries)||m.entries.length>MAX_ENTRIES)throw Error("Manifeste invalide");
 const result=new Map<string,string>(), portable=new Set<string>();
 for(const e of m.entries){
  if(!e||!validPath(e.path)||!Number.isSafeInteger(e.bytes)||e.bytes<0||typeof e.sha256!=="string"||!/^[a-f0-9]{64}$/.test(e.sha256))throw Error("Entrée manifeste invalide");
  const folded=e.path.normalize("NFC").toLowerCase();
  if(portable.has(folded))throw Error("Collision de chemins non portable");
  portable.add(folded);result.set(e.path,e.sha256);
 }
 for(const path of portable){const parts=path.split("/");for(let i=1;i<parts.length;i++)if(portable.has(parts.slice(0,i).join("/")))throw Error("Collision fichier/dossier");}
 return result;
}
export async function buildSyncManifest(root:string):Promise<SyncManifest>{
 const initial=await lstat(root);
 if(!initial.isDirectory()||initial.isSymbolicLink())throw Error("Racine invalide");
 const canonical=await realpath(root),entries:SyncEntry[]=[];let visited=0;
 async function walk(dir:string,prefix:string,depth:number):Promise<void>{
  if(depth>64)throw Error("Coffre trop profond");
  for(const name of (await readdir(dir)).sort()){
   if(++visited>MAX_ENTRIES)throw Error("Inventaire trop volumineux");
   if(excluded(name))continue;
   const path=prefix?prefix+"/"+name:name;
   if(!validPath(path))throw Error("Chemin non portable");
   const full=join(dir,name),before=await lstat(full);
   if(before.isSymbolicLink())throw Error("Lien symbolique refusé");
   if(before.isDirectory()){await walk(full,path,depth+1);continue;}
   if(!before.isFile())throw Error("Entrée non régulière");
   const hash=createHash("sha256");
   for await(const chunk of createReadStream(full))hash.update(chunk);
   const after=await lstat(full);
   if(!after.isFile()||after.isSymbolicLink()||before.ino!==after.ino||before.dev!==after.dev||before.size!==after.size||before.mtimeMs!==after.mtimeMs||before.ctimeMs!==after.ctimeMs)throw Error("Fichier modifié pendant inventaire");
   entries.push({path,bytes:after.size,sha256:hash.digest("hex")});
  }
 }
 await walk(canonical,"",0);entries.sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0);
 const result:SyncManifest={schemaVersion:1,entries};index(result);return result;
}
export function planMemorySync(base:SyncManifest,local:SyncManifest,master:SyncManifest):SyncChange[]{
 const b=index(base),l=index(local),m=index(master);
 const paths=[...new Set([...b.keys(),...l.keys(),...m.keys()])].sort(),changes:SyncChange[]=[];
 const portable=new Map<string,string>();
 for(const path of paths){const folded=path.normalize("NFC").toLowerCase();if(portable.has(folded)&&portable.get(folded)!==path)throw Error("Collision entre manifestes");portable.set(folded,path);}
 for(const path of portable.keys()){const parts=path.split("/");for(let i=1;i<parts.length;i++)if(portable.has(parts.slice(0,i).join("/")))throw Error("Collision fichier/dossier entre manifestes");}
 for(const path of paths){
  const old=b.get(path)??null,left=l.get(path)??null,right=m.get(path)??null;
  if(left===right)continue;
  let action:SyncAction;
  if(left===old)action=right===null?"review-delete-local":"download";
  else if(right===old)action=left===null?"review-delete-master":"upload";
  else action="conflict";
  changes.push({path,action,base:old,local:left,master:right});
 }
 return changes;
}
