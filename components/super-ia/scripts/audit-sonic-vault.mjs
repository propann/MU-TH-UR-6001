// Inventaire local en lecture seule : aucun code musical évalué.
import {readdir,readFile,lstat,realpath} from 'node:fs/promises';
import {resolve,join,relative} from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {decodeProject,compileProject,projectFingerprint} from '../integrations/sonic-repl/src/project.js';
import {validateGeneratedCode,playbackCode} from '../integrations/sonic-repl/src/compat.js';
import {scan} from '../integrations/sonic-repl/src/track-editor.js';
const hash=b=>createHash('sha256').update(b).digest('hex');
const normalize=s=>s.replace(/\r\n/g,'\n');
export function inspectNote(text,{path=''}={}){
 const raw=normalize(text),front=raw.match(/^---\n([\s\S]*?)\n---(?:\n|$)/)?.[1]||'';
 const blocks=[...raw.matchAll(/^\x60\x60\x60strudel[ \t]*\n([\s\S]*?)^\x60\x60\x60[ \t]*$/gm)];
 const projects=[...raw.matchAll(/^\x60\x60\x60sonic-project[ \t]*\n([\s\S]*?)^\x60\x60\x60[ \t]*$/gm)];
 const result={validated:/^valide:\s*true\s*$/m.test(front),status:'document'};
 if(!projects.length&&(/(?:^|[\/])(?:README|CONVENTION|REFERENCE-CODE|GUIDE-AVANCE|PROMPT-COMPOSER|APPRENDRE-STRUDEL-LUDIQUE|ARCHITECTURE-LOGIQUE-STRUDEL|BASE-DONNEES-SONS-STRUDEL(?:-VOL\d+)?|SONIC-LAB-ETAT-ET-ROADMAP-[\d-]+)\.md$/i.test(path)||/^type:\s*(?:reference|documentation|guide)\s*$/im.test(front)))return result;
 if(!blocks.length&&!projects.length)return result;
 if(blocks.length!==1||projects.length>1||(!projects.length&&/^\x60\x60\x60sonic-project\b/m.test(raw)))return {...result,status:'review',reason:'Blocs ambigus ou incomplets'};
 const code=blocks[0][1].trim();if(!code||code.length>12000)return {...result,status:'review',reason:'Code vide ou trop long'};
 const tokens=scan(code).filter(t=>!['comment','space'].includes(t.type));
 const calls=[...new Set(tokens.filter((t,i)=>t.type==='word'&&tokens[i+1]?.text==='(').map(t=>t.text))];
 const known=new Set(['note','n','s','sound','stack','setcps','setcpm','gain','lpf','hpf','room','delay','pan','fast','slow','rev','decay','sustain','attack','release','chord','scale','voicing','arp','dec','cut','ply','range','lpq','hpq','shape','fm','fmh','struct','add','off','every','sometimes','rarely','lastOf']);
 const outsideProfile=calls.filter(name=>!known.has(name));
 const codeHash=hash(code);
 try{
  if(projects.length){
   const project=decodeProject(projects[0][1]);
   if(normalize(compileProject(project))!==code)throw Error('Code compilé et projet divergents');
   return {...result,status:'project-compatible',bpm:project.bpm,partitions:project.scores.filter(s=>s.code.trim()).length,codeHash,projectHash:hash(JSON.stringify({musical:projectFingerprint(project),active:project.active}))};
  }
  validateGeneratedCode(playbackCode(code));
  return {...result,status:'fragment-compatible',codeHash:hash(code),globalTempo:/^\s*setcp[ms]\(/m.test(code)};
 }catch(e){return {...result,status:'review',reason:e.message,codeHash,outsideProfile};}
}
export async function auditVault(vault){
 const root=await realpath(vault),strudel=join(root,'Strudel');
 if(await realpath(strudel)!==strudel)throw Error('Strudel symbolique interdit');
 const notes=[],warnings=[],byHash=new Map(),byName=new Map(),byCode=new Map(),byProject=new Map();
 let visited=0;
 async function walk(dir,depth=0){
  if(depth>12)throw Error('Profondeur excessive');
  for(const entry of (await readdir(dir,{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name))){
   if(++visited>20000)throw Error('Inventaire limité à 20000 entrées');
   const path=join(dir,entry.name),rel=relative(root,path);
   if(entry.isSymbolicLink()){warnings.push({path:rel,reason:'Lien symbolique ignoré'});continue;}
   if(entry.isDirectory()){await walk(path,depth+1);continue;}
   if(!entry.isFile())continue;
   if(/\.gdoc$/i.test(entry.name)){notes.push({path:rel,status:'google-doc-pointer'});continue;}
   if(!/\.md$/i.test(entry.name))continue;
   const st=await lstat(path);if(!st.isFile()||st.size>200000){notes.push({path:rel,status:'review',reason:'Fichier non ordinaire ou trop volumineux'});continue;}
   const b=await readFile(path);if(b.length>200000)throw Error('Fichier modifié pendant lecture');
   const digest=hash(b),row={path:rel,bytes:b.length,sha256:digest,...inspectNote(b.toString('utf8'),{path:rel})};notes.push(row);
   for(const [map,key] of [[byHash,digest],[byName,entry.name.normalize('NFC').toLowerCase()],[byCode,row.codeHash],[byProject,row.projectHash]]){if(!key)continue;const group=map.get(key)||[];group.push(rel);map.set(key,group);}
  }
 }
 await walk(strudel);
 const plugin={};for(const name of ['main.js','styles.css','manifest.json','sonic-engine.html']){
  const path=join(root,'.obsidian','plugins','superia-bridge',name);
  try{const st=await lstat(path);if(!st.isFile()||await realpath(path)!==path||st.size>20*1024*1024)throw Error('Artefact invalide');plugin[name]=hash(await readFile(path));}catch(e){plugin[name]={error:e.code||e.message};}
 }
 const totals={};for(const note of notes)totals[note.status]=(totals[note.status]||0)+1;
 const groups=map=>[...map.values()].filter(g=>g.length>1);
 return {format:'sonic-vault-audit-v1',totals,notes,duplicateContent:groups(byHash),duplicateNames:groups(byName),duplicateCode:groups(byCode),duplicateProjects:groups(byProject),plugin,warnings,limitations:['Compatibilité syntaxique uniquement, aucune écoute','Les Google Docs natifs absents du disque ne sont pas inventoriés','Les hashes ne prouvent pas la provenance']};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{if(process.argv.length!==3)throw Error('Usage : node audit-sonic-vault.mjs COFFRE');console.log(JSON.stringify(await auditVault(process.argv[2]),null,2));}catch(e){console.error(e.message);process.exitCode=1;}
}
