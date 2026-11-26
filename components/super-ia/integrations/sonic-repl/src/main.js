import '@strudel/repl';
import { getAudioContext } from '@strudel/webaudio';
import './style.css';
import {categories,searchCatalog,appendTrack,simpleTracks,insertModifier} from './library.js';
const $=id=>document.getElementById(id);
const repl=document.createElement('strudel-editor');
repl.setAttribute('code','setcps(110/240)\n\n$: note("c2 ~ eb2 g2").s("triangle").gain(.2)\n$: note("c4 eb4 g4 bb4").s("sine").gain(.1)');
$('editor').append(repl);
const valid=c=>typeof c==='string'&&c.trim()&&c.length<=12000&&!c.includes('\0');
const read=()=>{const c=repl.editor?.code;if(typeof c!=='string')throw Error('Éditeur indisponible');return c;};
const stop=()=>repl.editor?.stop();
let ready=false, pending=false, generation=0;
function controls(){for(const id of ['play','update'])$(id).disabled=!ready||pending;$('stop').disabled=!ready;$('undo').disabled=!ready||pending;}
const history=[];
function replace(code,expected){const before=read();if(expected!==undefined&&before!==expected)throw Error('Le morceau a changé. Nouvelle proposition requise.');if(!valid(code))throw Error('Code invalide');repl.editor.setCode(code);history.push({before,after:code});if(history.length>30)history.shift();}
function status(s){$('status').textContent=s;}
function action(fn){return async()=>{try{await fn();}catch(e){status(e.message);}};}
async function play(){
 if(!ready||pending)return;
 const ticket=++generation;pending=true;controls();
 try{
  const ctx=getAudioContext();
  // Reprendre le contexte dans le geste utilisateur, avant toute autre attente.
  if(ctx.state!=='running')await ctx.resume();
  if(ticket!==generation)return;
  if(ctx.state!=='running')throw Error('Audio bloqué : '+ctx.state);
  const code=read();if(!valid(code))throw Error('Code vide ou invalide');
  const result=await repl.editor.evaluate();
  if(ticket!==generation){stop();return;}
  if(result===false)throw Error('Évaluation refusée');
  status('Audio '+ctx.state+' · code évalué');
 }catch(e){if(ticket===generation)status('Audio : '+(e.message||e));}
 finally{pending=false;controls();}
}
$('play').onclick=play;
$('update').onclick=play;
$('stop').onclick=action(async()=>{generation++;await stop();status('STOP');});
controls();
$('undo').onclick=action(()=>{if(history.length){const last=history[history.length-1];if(read()!==last.after)throw Error('Éditions manuelles détectées : utiliser Undo natif.');repl.editor.setCode(last.before);history.pop();status('Insertion annulée · Update pour jouer');}});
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
  add.onclick=action(()=>{if(!ready||pending)throw Error('Moteur indisponible');if(entry.kind==='modifier'){const before=read(),targets=simpleTracks(before);if(!targets.length||input.value!==entry.code){input.focus();input.select();status('Insertion manuelle : aucune piste simple ou fragment modifié.');return;}const select=document.createElement('select');select.setAttribute('aria-label','Piste cible');for(const target of targets){const option=document.createElement('option');option.value=String(target.line);option.textContent=(target.line+1)+' : '+target.text.slice(0,90);select.append(option);}const confirm=document.createElement('button');confirm.textContent='Appliquer à la piste';confirm.onclick=action(()=>{const target=targets.find(t=>String(t.line)===select.value);replace(insertModifier(read(),target,input.value),before);status('Effet ajouté · Update pour jouer');select.remove();confirm.remove();add.disabled=false;});row.append(select,confirm);add.disabled=true;return;}const before=read();replace(appendTrack(before,input.value),before);status('Piste ajoutée · Update pour jouer');});
  row.append(title,desc,input,add);drawer.append(row);
 }
}
search.oninput=render;render();
const send=(type,fields={})=>parent.postMessage({channel:'sonic-v2',type,...fields},'*');
window.addEventListener('message',e=>{
 if(e.source!==parent||!e.data||e.data.channel!=='sonic-v2')return;
 const m=e.data;if(typeof m.id!=='string'||!/^\d{1,12}$/.test(m.id))return;
 try{
  if(m.type==='snapshot'&&['compose','save','export','import'].includes(m.purpose))send('result',{id:m.id,ok:true,code:read()});
  else if(m.type==='replace'&&typeof m.expected==='string'){replace(m.code,m.expected);send('result',{id:m.id,ok:true});}
  else throw Error('Commande inconnue');
 }catch(error){send('result',{id:m.id,ok:false,message:String(error.message).slice(0,300)});}
});
let attempts=0;const timer=setInterval(()=>{if(repl.editor&&typeof repl.editor.evaluate==='function'&&typeof repl.editor.setCode==='function'&&typeof repl.editor.stop==='function'&&typeof repl.editor.code==='string'){clearInterval(timer);ready=true;controls();status('Prêt · PLAY');send('ready');}else if(++attempts>=100){clearInterval(timer);status('Échec initialisation Strudel');}},100);
window.addEventListener('pagehide',()=>{generation++;clearInterval(timer);try{stop();}catch{}});
window.addEventListener('unhandledrejection',e=>status('Strudel : '+String(e.reason?.message||e.reason).slice(0,200)));
