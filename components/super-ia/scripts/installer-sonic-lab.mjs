import {readFile,writeFile,lstat,mkdir,rename,rm,realpath} from 'node:fs/promises';
import {createHash,randomUUID} from 'node:crypto';
import {resolve,join,dirname,relative,isAbsolute,sep} from 'node:path';
import {homedir} from 'node:os';
import {fileURLToPath} from 'node:url';
const project=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const names=['main.js','styles.css','manifest.json','sonic-engine.html'];
const hash=b=>createHash('sha256').update(b).digest('hex');
async function ordinary(path,optional=false){
 try{const s=await lstat(path);if(!s.isFile()||s.isSymbolicLink())throw Error('Fichier ordinaire requis : '+path);return await readFile(path);}
 catch(e){if(optional&&e.code==='ENOENT')return null;throw e;}
}
const digest=b=>b===null?null:hash(b);
async function current(target,name){return ordinary(join(target,name),name==='sonic-engine.html');}
function inside(parent,child){const rel=relative(parent,child);return !rel||(!isAbsolute(rel)&&rel!=='..'&&!rel.startsWith('..'+sep));}
export async function installSonic({vault,backupRoot=join(homedir(),'.superia','sonic-backups'),expected,sourceRoot=join(project,'integrations','obsidian','superia-bridge'),engine=join(project,'integrations','sonic-repl','dist','sonic-engine.html'),apply=false}){
 const root=await realpath(vault), target=join(root,'.obsidian','plugins','superia-bridge');
 if(await realpath(target)!==target)throw Error('Chemin plugin symbolique interdit');
 const files=[];
 for(const name of names){
  const old=await current(target,name),next=await ordinary(name==='sonic-engine.html'?engine:join(sourceRoot,name));
  if(!next.length)throw Error('Source vide : '+name);
  files.push({name,old,next,before:digest(old),after:hash(next)});
 }
 if(!files[3].next.includes(Buffer.from('sonic-v2')))throw Error('Moteur incompatible : construire la version sonic-v2');
 const plan=Object.fromEntries(files.map(f=>[f.name,{before:f.before,after:f.after}]));
 if(!apply)return {target,plan};
 if(!expected||names.some(n=>!Object.hasOwn(expected,n)||expected[n]?.before!==plan[n].before||expected[n]?.after!==plan[n].after))throw Error('Empreintes source/cible non confirmées : examiner le plan avant installation');
 if(files.every(f=>f.before===f.after))return {target,plan,changed:false};
 await mkdir(backupRoot,{recursive:true,mode:0o700});
 const backupBase=await realpath(backupRoot);
 if(inside(root,backupBase))throw Error('Sauvegarde hors coffre obligatoire');
 const backup=join(backupBase,randomUUID());
 await mkdir(backup,{mode:0o700});
 for(const f of files)if(f.old!==null)await writeFile(join(backup,f.name),f.old,{flag:'wx',mode:0o600});
 await writeFile(join(backup,'plan.json'),JSON.stringify({target,plan},null,2),{flag:'wx',mode:0o600});
 const changed=[],staged=[];
 try{
  for(const f of files){f.tmp=join(target,'.sonic-'+randomUUID());await writeFile(f.tmp,f.next,{flag:'wx',mode:0o600});staged.push(f.tmp);}
  for(const f of files)if(digest(await current(target,f.name))!==f.before)throw Error('Conflit avant installation : '+f.name);
  for(const f of files){
   if(digest(await current(target,f.name))!==f.before)throw Error('Conflit : '+f.name);
   await rename(f.tmp,join(target,f.name));changed.push(f);
   if(digest(await current(target,f.name))!==f.after)throw Error('Vérification : '+f.name);
  }
 }catch(error){
  const failures=[];
  for(const f of changed.reverse())try{
   if(digest(await current(target,f.name))!==f.after)throw Error('Modification concurrente : '+f.name);
   if(f.old===null)await rm(join(target,f.name));
   else{const tmp=join(target,'.rollback-'+randomUUID());staged.push(tmp);await writeFile(tmp,f.old,{flag:'wx',mode:0o600});await rename(tmp,join(target,f.name));}
  }catch(e){failures.push(e.message);}
  throw Error(error.message+' ; sauvegarde : '+backup+(failures.length?' ; restauration incomplète : '+failures.join('; '):' ; modifications restaurées'));
 }finally{for(const tmp of staged)await rm(tmp,{force:true});}
 return {target,plan,backup,changed:true};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{
  const [vault,flag,confirmation]=process.argv.slice(2);
  if(!vault|| (flag&&flag!=='--apply') || (flag&&!confirmation))throw Error('Usage : node installer-sonic-lab.mjs COFFRE [--apply EMPREINTES.json]');
  const expected=confirmation?JSON.parse(await readFile(confirmation,'utf8')):undefined;
  console.log(JSON.stringify(await installSonic({vault,apply:flag==='--apply',expected}),null,2));
 }catch(e){console.error(e.message);process.exitCode=1;}
}
