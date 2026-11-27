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
 if(!['note','n','s','sound','stack','chord'].includes(tokens[0]?.text)||tokens[1]?.text!=='(')throw Error('Expression musicale autonome requise');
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
// Flatten only a bare stack, never a stack carrying a transformation or comment outside it.
function bareStackChildren(body){
 const ts=scan(body).filter(t=>!['space','comment'].includes(t.type));
 if(ts[0]?.text!=='stack'||ts[1]?.text!=='('||body.slice(0,ts[0].start).trim())return [body];
 let depth=0,start=ts[1].end;const args=[];
 for(let i=1;i<ts.length;i++){
  const t=ts[i];if(t.type!=='punct')continue;
  if(['(','[','{'].includes(t.text))depth++;
  else if([')',']','}'].includes(t.text)){
   depth--;if(depth===0){if(i!==ts.length-1||body.slice(t.end).trim())return [body];args.push(body.slice(start,t.start).trim());return args.every(Boolean)?args.flatMap(bareStackChildren):[body];}
  }else if(t.text===','&&depth===1){args.push(body.slice(start,t.start).trim());start=t.end;}
 }
 return [body];
}
export function assembleTracks(before,fragment){
 const a=assemblyParts(before),b=assemblyParts(fragment);
 if(b.tempo)throw Error('Le fragment contient un tempo global : insertion manuelle');
 // A newline before the comma protects a trailing // comment.
 const result=(a.tempo?a.tempo+'\n':'')+'stack(\n'+[...bareStackChildren(a.body),...bareStackChildren(b.body)].join('\n,\n')+'\n)';
 if(result.length>12000)throw Error('Limite du morceau');
 return result;
}


// Grammar restricted to the documented Mother profile; no evaluation.
export const motherRoots=Object.freeze(['note','n','s','sound','stack','chord']);
export const motherMethods=Object.freeze(['s','sound','gain','lpf','hpf','room','delay','pan','fast','slow','rev','decay','sustain','attack','release','scale','dict','voicing','arp','dec','cut','ply','lpq','hpq','shape','fm','fmh','struct','add','off','every','sometimes','rarely','lastOf']);
export function validateGeneratedCode(source){
 const {body}=assemblyParts(source);
 if(/^\s*\$:/m.test(source))throw Error('Mother : utiliser stack, pas les labels historiques');
 const ts=scan(body).filter(t=>!['space','comment'].includes(t.type));
 const roots=new Set(motherRoots);
 const methods=new Set(motherMethods);
 let i=0;
 function take(s){if(ts[i]?.text!==s)throw Error('Mother : attendu '+s);i++;}
 function literal(){
  const t=ts[i++];
  if(t?.type==='string'&&/^["']/.test(t.text)&&!t.text.includes('\n')&&!t.text.includes('\r'))return;
  if(t?.type==='number'&&Number.isFinite(Number(t.text)))return;
  throw Error('Mother : argument littéral requis');
 }
 // Sous-grammaire LFO : ni callback, ni accès aux objets, ni expression JavaScript libre.
 const synthesisRanges={lpq:[.1,12],hpq:[.1,12],shape:[0,.8],fm:[0,8],fmh:[.25,8]};
 const modulationRanges={gain:[0,1],pan:[0,1],lpf:[50,12000],hpf:[20,8000],room:[0,1],delay:[0,.9],...synthesisRanges};
 function numeric(min,max){const t=ts[i];if(t?.type!=='number'||!Number.isFinite(Number(t.text))||Number(t.text)<min||Number(t.text)>max)throw Error('Mother : modulation hors limites');i++;return Number(t.text);}
 function modulation(method){
  const [min,max]=modulationRanges[method];
  const wave=ts[i++]?.text;if(!['sine','cosine'].includes(wave))throw Error('Mother : oscillateur non autorisé');
  take('.');take('range');take('(');const lo=numeric(min,max);take(',');const hi=numeric(min,max);if(lo>hi)throw Error('Mother : plage inversée');take(')');
  if(ts[i]?.text==='.') {take('.');const rate=ts[i++]?.text;if(!['slow','fast'].includes(rate))throw Error('Mother : vitesse LFO invalide');take('(');numeric(.125,32);take(')');}
 }
 function pattern(depth=0){
  if(depth>24)throw Error('Mother : profondeur excessive');
  const root=ts[i++]?.text;if(!roots.has(root))throw Error('Mother : pattern inconnu');
  take('(');
  if(root==='stack'){pattern(depth+1);while(ts[i]?.text===','){i++;pattern(depth+1);}}
  else literal();
  take(')');
  chain(0,false);
 }
 // Les callbacks sont des chaînes de méthodes sur leur unique paramètre.
 // Aucun bloc, appel libre, accès indexé ou capture de variable.
 const conditional=new Set(['off','every','sometimes','rarely','lastOf']);
 const callbackMethods=new Set(['add','s','sound','gain','lpf','rev','fast','slow','ply']);
 function callback(depth){
  const name=ts[i++]?.text;
  if(!['x','y','p'].includes(name))throw Error('Mother : paramètre de transformation interdit');
  take('=');take('>');take(name);
  if(ts[i]?.text!=='.')throw Error('Mother : transformation musicale requise');
  chain(depth,true);
 }
 function chain(depth,inCallback){
  if(depth>2)throw Error('Mother : transformations trop imbriquées');
  let count=0;
  while(ts[i]?.text==='.'){
   if(++count>(inCallback?6:32))throw Error('Mother : trop de transformations');
   i++;const method=ts[i++]?.text;
   if(!methods.has(method)||(inCallback&&!callbackMethods.has(method)&&!conditional.has(method)))throw Error('Mother : effet non autorisé');
   take('(');
   if(conditional.has(method)){
    if(method==='off'){
     const numerator=numeric(.001,64);let offset=numerator;
     if(ts[i]?.text==='/'){i++;const den=numeric(1,64);if(!Number.isInteger(den)||!Number.isInteger(numerator))throw Error('Mother : division invalide');offset/=den;}
     if(offset<1/64||offset>1)throw Error('Mother : décalage hors limites');take(',');
    }else if(method==='every'||method==='lastOf'){const period=numeric(2,32);if(!Number.isInteger(period))throw Error('Mother : cycle entier requis');take(',');}
    callback(depth+1);
   }else if(inCallback&&['gain','lpf','fast','slow'].includes(method)){
    const range={gain:[0,1.5],lpf:[50,12000],fast:[.125,4],slow:[.125,4]}[method];numeric(...range);
   }else {if(method==='struct'){const t=ts[i];if(t?.type!=='string'||!/^['"]/.test(t.text)||t.text.length>256||!/^[x~0-9. ?*!,<>()[\]{}\s%/]+$/.test(t.text.slice(1,-1)))throw Error('Mother : structure rythmique littérale requise');literal();}else if(method==='add'){const object=ts[i]?.text==='{';if(object){take('{');take('note');take(':');}let sign=1;if(ts[i]?.text==='-'){i++;sign=-1;}const value=numeric(0,24)*sign;if(!Number.isFinite(value))throw Error('Mother : transposition invalide');if(object)take('}');}else if(method==='dict'){if(!['"ireal"',"'ireal'"].includes(ts[i]?.text))throw Error('Mother : dictionnaire non autorisé');literal();}else if(method==='scale'||method==='arp'){if(ts[i]?.type!=='string'||!/^['"]/.test(ts[i].text))throw Error('Mother : gamme littérale requise');literal();}else if(['cut','ply'].includes(method)){const v=ts[i];if(v?.type!=='number'||!Number.isInteger(Number(v.text))||Number(v.text)<1||Number(v.text)>(method==='ply'?16:128))throw Error('Mother : entier borné requis');literal();}else if(method==='pan'&&ts[i]?.text==='rand'){i++;}else if(Object.hasOwn(modulationRanges,method)&&['sine','cosine'].includes(ts[i]?.text))modulation(method);else if(Object.hasOwn(synthesisRanges,method))numeric(...synthesisRanges[method]);else if(!['rev','voicing'].includes(method))literal();}
   take(')');
  }
 }

 pattern();if(i!==ts.length)throw Error('Mother : expression supplémentaire');
 return source;
}

// Reflow only top-level stack arguments. Keep every original literal and comment.
export function formatGeneratedCode(source){
 validateGeneratedCode(source);
 const {tempo,body}=assemblyParts(source);
 const ts=scan(body).filter(t=>!['space','comment'].includes(t.type));
 if(ts[0]?.text!=='stack')return source;
 let depth=0, start=ts[1].end, end=-1;const args=[];
 for(let i=1;i<ts.length;i++){
  const t=ts[i];if(t.type!=='punct')continue;
  if(t.text==='(')depth++;
  else if(t.text===')'){depth--;if(depth===0){end=t.start;args.push(body.slice(start,end).trim());break;}}
  else if(t.text===','&&depth===1){args.push(body.slice(start,t.start).trim());start=t.end;}
 }
 if(end<0||args.length<2||body.slice(0,ts[0].start).trim()||body.includes('//'))return source;
 const result=(tempo?tempo+'\n\n':'')+'stack(\n'+args.map(a=>'  '+a).join(',\n\n')+'\n'+body.slice(end);
 validateGeneratedCode(result);return result.length<=12000?result:source;
}

// Import explicit de fragments historiques vers une partition native, sans toucher au tempo.
export function importScoreFragment(source){const {tempo,body}=assemblyParts(source);if(tempo)throw Error('Tempo global uniquement');validateGeneratedCode(body);return body;}
