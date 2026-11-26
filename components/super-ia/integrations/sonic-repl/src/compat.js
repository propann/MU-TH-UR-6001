// Adaptation des pistes historiques, uniquement au moment de la lecture.
// Le texte original reste dans l'éditeur et dans le coffre.
export function playbackCode(source){
 const lines=source.split(/\r?\n/);
 if(!lines.some(line=>/^\s*\$:\s*/.test(line)))return source;
 const prelude=[],tracks=[];let current=null;
 for(const line of lines){
  const trimmed=line.trim();
  if(!trimmed||trimmed.startsWith('//'))continue;
  const label=line.match(/^\s*\$:\s*(.*)$/);
  if(label){current=label[1];tracks.push(current);continue;}
  if(current!==null&&trimmed.startsWith('.')){current+='\n'+trimmed;tracks[tracks.length-1]=current;continue;}
  if(current===null&&/^(?:setcps|setcpm)\(\s*[\d.]+(?:\s*\/\s*[\d.]+)?\s*\);?$/.test(trimmed)){prelude.push(trimmed.replace(/;?$/,';'));continue;}
  if(current===null&&/^(?:note|n|s|sound)\(/.test(trimmed)){current=trimmed;tracks.push(current);continue;}
  throw Error('Pistes $: complexes : utiliser stack() explicitement');
 }
 if(!tracks.length||tracks.some(t=>!t.trim()))throw Error('Piste vide');
 return prelude.join('\n')+'\nstack(\n'+tracks.map(t=>t.trim().replace(/;$/,'')).join(',\n')+'\n)';
}


// Assembly is performed by the engine for both catalog and vault.
// Only one expression and an optional static tempo are accepted; no evaluation.
import {scan} from './track-editor.js';
function assemblyParts(source){
 if(typeof source!=='string'||!source.trim()||source.length>12000||source.includes('\0'))throw Error('Fragment invalide');
 const normalized=playbackCode(source).trim();
 const tempo=normalized.match(/^setcp[ms]\(\s*\d+(?:\.\d+)?(?:\s*\/\s*\d+(?:\.\d+)?)?\s*\);?[ \t]*\r?\n/);
 const body=(tempo?normalized.slice(tempo[0].length):normalized).trim();
 const tokens=scan(body).filter(t=>!['space','comment'].includes(t.type));
 if(!['note','n','s','sound','stack'].includes(tokens[0]?.text)||tokens[1]?.text!=='(')throw Error('Expression musicale autonome requise');
 let i=1,last=0;
 function call(){
  const brackets=[];const pairs={')':'(',']':'[','}':'{'};
  for(;i<tokens.length;i++){
   const t=tokens[i];if(t.type!=='punct')continue;
   if(['(','[','{'].includes(t.text))brackets.push(t.text);
   else if(Object.hasOwn(pairs,t.text)){
    if(brackets.pop()!==pairs[t.text])throw Error('Délimiteurs incompatibles');
    if(!brackets.length){last=t.end;i++;return;}
   }
  }
  throw Error('Expression musicale incomplète');
 }
 call();
 while(tokens[i]?.text==='.'&&tokens[i+1]?.type==='word'&&tokens[i+2]?.text==='('){i+=2;call();}
 if(tokens[i]?.text===';'&&i===tokens.length-1)i++;
 if(i!==tokens.length)throw Error('Expression musicale complexe : insertion manuelle');
 // Keep comments and literals unchanged; strip only terminal statement separator.
 const semicolon=tokens.at(-1)?.text===';'?tokens.at(-1):null;
 return {tempo:tempo?tempo[0].trim().replace(/;?$/,';'):'',body:semicolon?body.slice(0,semicolon.start)+body.slice(semicolon.end):body};
}
export function assembleTracks(before,fragment){
 const a=assemblyParts(before),b=assemblyParts(fragment);
 if(b.tempo)throw Error('Le fragment contient un tempo global : insertion manuelle');
 // A newline before the comma protects a trailing // comment.
 const result=(a.tempo?a.tempo+'\n':'')+'stack(\n'+a.body+'\n,\n'+b.body+'\n)';
 if(result.length>12000)throw Error('Limite du morceau');
 return result;
}
