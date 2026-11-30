// Audit hors audio du corpus épinglé. Aucun eval du texte importé.
// Interprète uniquement le sous-ensemble validé vers les API natives Strudel.
import {scan} from '../src/track-editor.js';
import {validateGeneratedCode} from '../src/compat.js';
const roots=new Set(['note','n','s','sound','chord','stack']);
const conditional=new Set(['off','every','lastOf','sometimes','rarely']);
export function compileNativePattern(code,{mini,core}){
 validateGeneratedCode(code);
 const ts=scan(code).filter(t=>!['space','comment'].includes(t.type));
 let i=0;
 const peek=()=>ts[i]?.text;
 function take(expected){const t=ts[i++];if(!t||(expected!==undefined&&t.text!==expected))throw Error('Attendu '+expected);return t;}
 function literal(){
  const t=take();if(t.type==='number')return Number(t.text);
  if(t.type==='string'&&!t.text.includes('\\'))return t.text.slice(1,-1);
  if(t.text==='-')return -literal();
  throw Error('Littéral non pris en charge');
 }
 function number(){const n=literal();if(typeof n!=='number'||!Number.isFinite(n))throw Error('Nombre requis');return n;}
 function call(p,name,args){if(!p||typeof p[name]!=='function')throw Error('Méthode native indisponible : '+name);return p[name](...args);}
 function chain(){
  const steps=[];
  while(peek()==='.'){
   take('.');const name=take().text;take('(');let args=[];
   if(conditional.has(name)){
    if(['off','every','lastOf'].includes(name)){let n=number();if(peek()==='/'){take('/');n/=number();}args.push(n);take(',');}
    const param=take().text;take('=');take('>');take(param);
    const cb=chain();args.push(p=>apply(p,cb));
   }else if(peek()!==')'){
    if(['sine','cosine'].includes(peek())){
     const wave=take().text;take('.');take('range');take('(');const lo=number();take(',');const hi=number();take(')');
     let mod=call(core[wave],'range',[lo,hi]);if(peek()==='.'){take('.');const rate=take().text;take('(');mod=call(mod,rate,[number()]);take(')');}args=[mod];
    }else if(name==='add'&&peek()==='{'){take('{');take('note');take(':');args=[{note:number()}];take('}');}
    else if(peek()==='rand'){take('rand');args=[core.rand];}
    else {const v=literal();args=[typeof v==='string'?mini.mini(v):v];}
   }
   take(')');steps.push({name,args});
  }
  return steps;
 }
 function apply(p,steps){for(const {name,args} of steps)p=call(p,name,args);return p;}
 function pattern(){
  const name=take().text;if(!roots.has(name))throw Error('Racine non supportée');take('(');
  let p;if(name==='stack'){const children=[pattern()];while(peek()===','){take(',');children.push(pattern());}p=core.stack(...children);}
  else {const v=literal();p=call(mini.mini(String(v)),name,[]);}
  take(')');return apply(p,chain());
 }
 const p=pattern();if(peek()===';')take(';');if(i!==ts.length)throw Error('Expression restante');return p;
}
