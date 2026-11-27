import {scan} from './track-editor.js';
const aliases=new Set(['bd','sd','hh','cp','piano']);
// Réécriture uniquement des littéraux sonores, jamais des notes ou commentaires.
function soundTokens(code){
 const ts=scan(code).filter(t=>!['space','comment'].includes(t.type)),out=[];
 for(let i=0;i<ts.length-3;i++){
  const t=ts[i+2];
  if(!['s','sound'].includes(ts[i].text)||ts[i+1].text!=='('||t.type!=='string'||!/^["']/.test(t.text)||ts[i+3].text!==')')continue;
  if(t.text.includes('\\'))continue;
  out.push(t);
 }
 return out;
}
const names=s=>s.match(/[a-zA-Z_][a-zA-Z0-9_-]*/g)||[];
export function requiredAliases(code){return [...new Set(soundTokens(code).flatMap(t=>names(t.text).filter(x=>aliases.has(x))))];}
export function resolveAliases(code,mapping){
 for(const alias of requiredAliases(code))if(!(alias==='piano'?/^az_[a-f0-9]{64}_c3$/:/^az_[a-f0-9]{64}$/).test(mapping[alias]||''))throw Error('Instrument local non configuré : '+alias);
 for(const t of soundTokens(code).reverse()){
  const next=t.text.replace(/[a-zA-Z_][a-zA-Z0-9_-]*/g,x=>aliases.has(x)?mapping[x]:x);
  code=code.slice(0,t.start)+next+code.slice(t.end);
 }
 return code;
}
