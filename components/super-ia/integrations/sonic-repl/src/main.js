import '@strudel/repl';
import './style.css';
import {categories,searchCatalog,appendTrack,simpleTracks,insertModifier} from './library.js';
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
let category='Boucles';
const nav=$('categories'),drawer=$('drawer');
const search=document.createElement('input');search.placeholder='Chercher un son, une boucle, un effet…';search.setAttribute('aria-label','Recherche bibliothèque');nav.append(search);
const buttons=[];
for(const name of ['Tout',...categories]){
 const b=document.createElement('button');b.textContent=name;b.onclick=()=>{category=name;render();};nav.append(b);buttons.push([name,b]);
}
const count=document.createElement('span');nav.append(count);
function render(){
 for(const [name,b] of buttons)b.setAttribute('aria-pressed',String(category===name));
 drawer.replaceChildren();const entries=searchCatalog(category,search.value);count.textContent=entries.length+' fragments';
 for(const entry of entries){
  const row=document.createElement('article'),title=document.createElement('strong'),desc=document.createElement('small'),input=document.createElement('textarea'),add=document.createElement('button');
  title.textContent=entry.title;desc.textContent=entry.description;input.value=entry.code;input.setAttribute('aria-label',entry.title+' : code');
  add.textContent=entry.kind==='modifier'?'Choisir une piste':'Ajouter au morceau';
  if(entry.requires.length){add.disabled=true;desc.textContent+=' Banque non installée : insertion désactivée.';}
  add.onclick=action(()=>{if(entry.kind==='modifier'){const before=read(),targets=simpleTracks(before);if(!targets.length||input.value!==entry.code){input.focus();input.select();status('Insertion manuelle : aucune piste simple ou fragment modifié.');return;}const select=document.createElement('select');select.setAttribute('aria-label','Piste cible');for(const target of targets){const option=document.createElement('option');option.value=String(target.line);option.textContent=(target.line+1)+' : '+target.text.slice(0,90);select.append(option);}const confirm=document.createElement('button');confirm.textContent='Appliquer à la piste';confirm.onclick=action(()=>{const target=targets.find(t=>String(t.line)===select.value);replace(insertModifier(read(),target,input.value),before);status('Effet ajouté · Update pour jouer');select.remove();confirm.remove();add.disabled=false;});row.append(select,confirm);add.disabled=true;return;}const before=read();replace(appendTrack(before,input.value),before);status('Piste ajoutée · Update pour jouer');});
  row.append(title,desc,input,add);drawer.append(row);
 }
}
search.oninput=render;render();
const send=(type,fields={})=>parent.postMessage({channel:'sonic-v1',type,...fields},'*');
window.addEventListener('message',e=>{if(e.source!==parent||!e.data||e.data.channel!=='sonic-v1')return;const m=e.data;try{
 if(m.type==='snapshot'&&['compose','save'].includes(m.purpose))send('snapshot',{purpose:m.purpose,code:read()});
 if(m.type==='replace'){replace(m.code,m.expected);send('result',{ok:true,message:'Proposition appliquée · lecture manuelle'});}
}catch(error){send('result',{ok:false,message:error.message});}});
let attempts=0;const timer=setInterval(()=>{if(repl.editor&&typeof repl.editor.evaluate==='function'&&typeof repl.editor.setCode==='function'){clearInterval(timer);status('Moteur prêt');send('ready');}else if(++attempts>=100){clearInterval(timer);status('Échec initialisation Strudel');}},100);
window.addEventListener('pagehide',()=>{clearInterval(timer);try{stop();}catch{}});
