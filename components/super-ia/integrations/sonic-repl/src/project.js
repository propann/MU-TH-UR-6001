import {validateGeneratedCode,formatGeneratedCode} from './compat.js';
import {scan} from './track-editor.js';

export const SCORE_IDS=Object.freeze(['01','02','03']);
export const PROJECT_FORMAT='sonic-project-v1';
const MAX_SCORE=4000,MAX_TOTAL=10000;
const assert=(condition,message)=>{if(!condition)throw Error(message);};

function scoreCode(code){
 assert(typeof code==='string'&&code.length<=MAX_SCORE&&!code.includes('\0')&&!code.includes('\x60\x60\x60'),'Code de partition invalide');
 if(!code.trim())return '';
 const tokens=scan(code).filter(t=>!['space','comment'].includes(t.type));
 assert(!tokens.some(t=>t.type==='word'&&['setcps','setcpm'].includes(t.text)),'Tempo global uniquement');
 validateGeneratedCode(code);
 return code;
}
export function normalizeProject(p){
 assert(p&&p.format===PROJECT_FORMAT,'Format projet inconnu');
 assert(Number.isFinite(p.bpm)&&p.bpm>=20&&p.bpm<=300,'Tempo invalide');
 assert(SCORE_IDS.includes(p.active),'Partition active invalide');
 assert(Array.isArray(p.scores)&&p.scores.length===3,'Trois partitions requises');
 const scores=SCORE_IDS.map(id=>{
  const matches=p.scores.filter(s=>s?.id===id);
  assert(matches.length===1,'Identifiant de partition invalide');
  const s=matches[0];
  assert(typeof s.name==='string'&&s.name.trim()&&s.name.length<=48&&!/[\r\n\0]/.test(s.name),'Nom invalide');
  return {id,name:s.name,code:scoreCode(s.code)};
 });
 assert(scores.reduce((n,s)=>n+s.code.length,0)<=MAX_TOTAL,'Projet trop long');
 return {format:PROJECT_FORMAT,bpm:p.bpm,active:p.active,scores};
}
export function newProject(code='',bpm=120){
 return normalizeProject({format:PROJECT_FORMAT,bpm,active:'01',scores:SCORE_IDS.map((id,i)=>({id,name:'Partition '+id,code:i===0?code:''}))});
}
export function projectFingerprint(p){
 const n=normalizeProject(p);
 // Active tab is presentation state, not part of the musical revision.
 return JSON.stringify({format:n.format,bpm:n.bpm,scores:n.scores});
}
export function compileProject(p,{muted=[],solo=null}={}){
 const n=normalizeProject(p);
 assert(Array.isArray(muted)&&muted.every(id=>SCORE_IDS.includes(id))&&(solo===null||SCORE_IDS.includes(solo)),'Audition invalide');
 const audible=n.scores.filter(s=>s.code.trim()&&!muted.includes(s.id)&&(solo===null||solo===s.id));
 // Empty audition explicitly yields silence rather than leaving old playback running.
 const expressions=audible.map(s=>{
  const tokens=scan(s.code).filter(t=>!['space','comment'].includes(t.type));
  // The generated profile excludes semicolons internally; strip only a terminal one.
  const t=tokens.at(-1);
  return (t?.text===';'?s.code.slice(0,t.start)+s.code.slice(t.end):s.code).trim();
 });
 return 'setcps('+n.bpm+'/240);\nstack(\n'+(expressions.length?expressions.join('\n,\n'):'note("c4").gain(0)')+'\n)';
}
export function applyProjectChanges(current,expected,changes){
 const p=normalizeProject(current);
 assert(projectFingerprint(p)===expected,'Projet modifié depuis la demande');
 assert(Array.isArray(changes)&&changes.length>=1&&changes.length<=3,'Modifications invalides');
 const seen=new Set();
 const patches=changes.map(change=>{
  assert(change&&SCORE_IDS.includes(change.partitionId)&&!seen.has(change.partitionId),'Partition inconnue ou dupliquée');
  seen.add(change.partitionId);
  assert(typeof change.code==='string'&&change.code.trim(),'Mother ne peut pas vider une partition');
  scoreCode(change.code);
  return {id:change.partitionId,code:formatGeneratedCode(change.code)};
 });
 return normalizeProject({...p,scores:p.scores.map(s=>({...s,...(patches.find(x=>x.id===s.id)||{})}))});
}
export function encodeProject(p){return JSON.stringify(normalizeProject(p));}
export function decodeProject(text){
 assert(typeof text==='string'&&text.length<=30000,'Projet illisible');
 return normalizeProject(JSON.parse(text));
}
