import {validateGeneratedCode,formatGeneratedCode} from './compat.js';
import {scan} from './track-editor.js';

export const SCORE_IDS=Object.freeze(['01','02','03']);
export const PROJECT_FORMAT='sonic-project-v1';
const MAX_SCORE=4000,MAX_TOTAL=10000;
const assert=(condition,message)=>{if(!condition)throw Error(message);};

export const FX_RANGES=Object.freeze({gain:[0,1],pan:[0,1],lpf:[50,12000],hpf:[20,8000],room:[0,1],delay:[0,.9]});
export function normalizeFX(fx={}){
 assert(fx&&typeof fx==='object'&&!Array.isArray(fx),'Rack FX invalide');
 assert(Object.keys(fx).every(k=>Object.hasOwn(FX_RANGES,k)),'Effet inconnu');
 const result={};
 for(const [name,[min,max]] of Object.entries(FX_RANGES)){
  const value=fx[name];if(value===undefined||value===null)continue;
  assert(typeof value==='number'&&Number.isFinite(value)&&value>=min&&value<=max,'Paramètre FX invalide : '+name);
  result[name]=value;
 }
 return result;
}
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
  return {id,name:s.name,code:scoreCode(s.code),fx:normalizeFX(s.fx)};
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
  const body=(t?.text===';'?s.code.slice(0,t.start)+s.code.slice(t.end):s.code).trim();
  return 'stack(\n'+body+'\n).orbit('+Number(s.id)+')'+Object.entries(s.fx).map(([k,v])=>'.'+k+'('+v+')').join('');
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
  assert(Object.keys(change).every(k=>['partitionId','code','fx'].includes(k)),'Champ de modification inconnu');
  assert(change.code!==undefined||change.fx!==undefined,'Modification vide');
  const patch={id:change.partitionId};
  if(change.code!==undefined){assert(typeof change.code==='string'&&change.code.trim(),'Mother ne peut pas vider une partition');scoreCode(change.code);patch.code=formatGeneratedCode(change.code);}
  if(change.fx!==undefined){normalizeFX(change.fx);patch.fx=normalizeFX({...p.scores.find(s=>s.id===change.partitionId).fx,...change.fx});}
  return patch;
 });
 return normalizeProject({...p,scores:p.scores.map(s=>({...s,...(patches.find(x=>x.id===s.id)||{})}))});
}
export function encodeProject(p){return JSON.stringify(normalizeProject(p));}
export function decodeProject(text){
 assert(typeof text==='string'&&text.length<=30000,'Projet illisible');
 return normalizeProject(JSON.parse(text));
}
