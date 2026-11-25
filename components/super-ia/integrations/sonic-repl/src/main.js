import '@strudel/repl';
import './style.css';
const $=id=>document.getElementById(id);
const repl=document.createElement('strudel-editor');
repl.setAttribute('code','setcps(110/240)\n\n$: note("c2 ~ eb2 g2").s("triangle").gain(.2)\n$: note("c4 eb4 g4 bb4").s("sine").gain(.1)');
$('editor').append(repl);
const valid=c=>typeof c==='string'&&c.trim()&&c.length<=12000&&!c.includes('\0');
const read=()=>{const c=repl.editor?.code;if(typeof c!=='string')throw Error('Éditeur indisponible');return c;};
const stop=()=>repl.editor?.stop();
const history=[];
function replace(code,expected){const before=read();if(expected!==undefined&&before!==expected)throw Error('Le morceau a changé. Nouvelle proposition requise.');if(!valid(code))throw Error('Code invalide');stop();repl.editor.setCode(code);history.push(before);if(history.length>30)history.shift();}
function status(s){$('status').textContent=s;}
function action(fn){return async()=>{try{await fn();}catch(e){status(e.message);}};}
$('play').onclick=action(async()=>{await repl.editor.evaluate();status('Évaluation demandée');});
$('stop').onclick=action(()=>{stop();status('Arrêt demandé');});
$('undo').onclick=action(()=>{if(history.length){stop();repl.editor.setCode(history.pop());status('Insertion annulée');}});
const groups={
  Sons:[['Basse','$: note("c2 ~ eb2 g2").s("triangle").gain(.2)'],['Mélodie',' $: note("c4 eb4 g4 bb4").s("sine").gain(.15)'],['Kick (sample local requis)','$: s("bd*4").gain(.3)']],
  Rythmes:[['Euclidien','$: note("c2(3,8)").s("sine").gain(.2)'],['Alternance','$: note("<c3 eb3 g3>").s("triangle").gain(.2)']],
  Effets:[['Filtre','.lpf(800)'],['Écho','.delay(.25)'],['Réverbération','.room(.3)']],
  Visuels:[['Grille','._punchcard({cycles:4})'],['Scope','._scope()'],['Spectre','._spectrum()'],['Piano roll','._pianoroll()']]
};
for(const [name,entries] of Object.entries(groups)){
  const button=document.createElement('button');button.textContent=name;$('categories').append(button);
  button.onclick=()=>{const drawer=$('drawer');drawer.replaceChildren();for(const [label,code] of entries){
    const row=document.createElement('div'),title=document.createElement('strong'),input=document.createElement('textarea'),add=document.createElement('button');
    title.textContent=label;input.value=code;add.textContent=name==='Effets'||name==='Visuels'?'Copier le fragment':'Ajouter une piste';
    add.onclick=action(async()=>{if(name==='Effets'||name==='Visuels'){input.focus();input.select();status('Fragment sélectionné : Ctrl+C puis coller sur un pattern.');return;}const before=read();replace(before+'\n'+input.value.trim(),before);status('Piste ajoutée · Update pour jouer');});row.append(title,input,add);drawer.append(row);
  }};
}
const send=(type,fields={})=>parent.postMessage({channel:'sonic-v1',type,...fields},'*');
window.addEventListener('message',e=>{if(e.source!==parent||!e.data||e.data.channel!=='sonic-v1')return;const m=e.data;try{
 if(m.type==='snapshot'&&['compose','save'].includes(m.purpose))send('snapshot',{purpose:m.purpose,code:read()});
 if(m.type==='replace'){replace(m.code,m.expected);send('result',{ok:true,message:'Proposition appliquée · lecture manuelle'});}
}catch(error){send('result',{ok:false,message:error.message});}});
let attempts=0;const timer=setInterval(()=>{if(repl.editor&&typeof repl.editor.evaluate==='function'&&typeof repl.editor.setCode==='function'){clearInterval(timer);status('Moteur prêt');send('ready');}else if(++attempts>=100){clearInterval(timer);status('Échec initialisation Strudel');}},100);
window.addEventListener('pagehide',()=>{clearInterval(timer);try{stop();}catch{}});
