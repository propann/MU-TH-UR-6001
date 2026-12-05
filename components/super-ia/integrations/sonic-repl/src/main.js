import * as core from '@strudel/core';
import * as mini from '@strudel/mini';
import * as tonal from '@strudel/tonal';
import * as audio from '@strudel/webaudio';
import {transpiler} from '@strudel/transpiler';
import './style.css';
import {nativeFamilies,searchNative,nativeReferences} from './native-library.js';
import {sampleBrowser} from './sample-browser.js';
import {requiredAliases,resolveAliases} from './instrument-aliases.js';
import {sampleBank,sampleSoundName} from './sample-bank.js';
import {setupTextTools} from './text-tools.js';
import {tracks,addEffect} from './track-editor.js';
import {createProjectUI} from './project-ui.js';
import {projectFingerprint,compileProject,normalizeProject,applyProjectChanges} from './project.js';
import {createMixer} from './mixer.js';
import {createMeter} from './meter.js';
import {createEventsView} from './events-view.js';
import {playbackCode,assembleTracks,formatGeneratedCode,importScoreFragment} from './compat.js';
import {categories,searchCatalog,catalogPage,catalogReferences,appendTrack,simpleTracks,insertModifier} from './library.js';
const $=id=>document.getElementById(id);
const editor=document.createElement('textarea');
editor.id='live-code';editor.spellcheck=false;editor.setAttribute('aria-label','Code Strudel');
editor.value='note("c3 e3 g3 c4").s("sine").gain(.15)';
$('editor').append(editor);
const valid=c=>typeof c==='string'&&c.trim()&&c.length<=12000&&!c.includes('\0');
const read=()=>editor.value;
let engine=null,evalError=null,diagnosticContext=null,diagnosticOscillator=null,diagnosticGeneration=0,meter=null,eventsView=null;
const legacyViews=['_punchcard','_pianoroll','_scope','_spectrum'];
let visualWarnings=new Set();
try{meter=createMeter($('editor'),gain=>send('master-state',{gain}));}catch(e){console.warn('Visualisation indisponible',e);}
try{eventsView=createEventsView($('editor'),()=>audio.getAudioContext().currentTime);}catch(e){console.warn('Vue événements indisponible',e);}
let samplesUI=null,previewContext=null;
let auditionTimer=null,auditionButton=null;
function clearAudition(){clearTimeout(auditionTimer);auditionTimer=null;if(auditionButton){auditionButton.textContent='Écouter';auditionButton.setAttribute('aria-pressed','false');auditionButton=null;}}
const stop=()=>{clearAudition();samplesUI?.stop();for(const h of sampleHandles){try{h.bufferSource.stop();}catch{}}sampleHandles.clear();diagnosticGeneration++;try{diagnosticOscillator?.stop();}catch{}diagnosticOscillator=null;playing=false;cancelLive();meter?.setPlaying(false);eventsView?.clear();return engine?.stop();};
let ready=false, pending=false, generation=0, playing=false, liveTimer=null, liveCode=null, evaluatedCode=null, inFlightCode=null, projectLiveDirty=false;
function cancelLive(){clearTimeout(liveTimer);liveTimer=null;liveCode=null;projectLiveDirty=false;}
function scheduleProjectLive(){if(!playing||explicitlyStopped)return;projectLiveDirty=true;if(liveTimer===null)liveTimer=setTimeout(flushLive,70);}
function liveParameter(before,after){if(projectUI?.enabled)return;if(!playing||before!==(liveCode??inFlightCode??evaluatedCode))return;liveCode=after;if(liveTimer===null)liveTimer=setTimeout(flushLive,70);}
function flushLive(){liveTimer=null;if(!playing||explicitlyStopped)return;if(pending){liveTimer=setTimeout(flushLive,70);return;}if(projectUI?.enabled){if(!projectLiveDirty)return;projectLiveDirty=false;void play(true);return;}if(liveCode===null)return;if(read()!==liveCode){cancelLive();return;}liveCode=null;void play(true);}
function controls(){for(const id of ['play','update'])$(id).disabled=!ready||pending;$('stop').disabled=!ready;$('undo').disabled=!ready||pending||!!projectUI?.enabled;}

let textTools=null,mixer=null,projectUI=null;
function replace(code,expected){const before=read();if(expected!==undefined&&before!==expected)throw Error('Le morceau a changé. Nouvelle proposition requise.');if(!valid(code))throw Error('Code invalide');editor.value=code;textTools?.refresh();mixer?.refresh();}
let explicitlyStopped=false;
function status(s){$('status').textContent=explicitlyStopped&&/^(Projet modifié|Audition|Transaction annulée|Piste ajoutée|Effet ajouté)/.test(s)?'STOP':s;}
try{textTools=setupTextTools(editor,replace,status,liveParameter,()=>mixer?.refresh());}catch(e){console.warn('Outils texte indisponibles',e);}
mixer=createMixer($('editor').parentElement,{read,replace,status});mixer.refresh();
projectUI=createProjectUI($('editor'),{status,legacyRead:read,onMixState:state=>send('mix-state',state),onActiveChange:()=>render(),onLiveChange:scheduleProjectLive,onModeChange:enabled=>{generation++;stop();document.querySelector('#editor > .hybrid-editor').hidden=enabled;document.querySelector('.sonic-mixer').hidden=enabled;$('categories').hidden=false;$('drawer').hidden=false;$('undo').disabled=enabled;status(enabled?'Projet 3 partitions · UPDATE':'Monopartition · UPDATE');}});
function action(fn){return async()=>{try{await fn();}catch(e){status(e.message);}};}
// Audition du fragment original uniquement, jamais du code édité dans la carte.
// Transport exclusif : ne pas remplacer un morceau en cours de lecture.
async function resolveInstruments(code,ticket){
 const mapping=Object.create(null);
 for(const alias of requiredAliases(code)){
  if(ticket!==generation)return null;
  const result=await samplesUI.request('resolve-alias',{alias});
  if(ticket!==generation)return null;
  mapping[alias]=await registerLocal(result);
 }
 return ticket===generation?resolveAliases(code,mapping):null;
}
async function audition(entry,button){
 if(auditionButton===button&&!pending){generation++;await stop();status('STOP');return;}
 if(!ready||pending||playing)throw Error('Arrêter la composition avant la préécoute');
 if(auditionButton){generation++;await stop();}
 const ticket=++generation;explicitlyStopped=false;pending=true;controls();
 auditionButton=button;button.textContent='Arrêter';button.setAttribute('aria-pressed','true');
 try{
  samplesUI?.stop();
  const ctx=audio.getAudioContext();
  if(ctx.state!=='running')await ctx.resume();
  if(ticket!==generation)return;
  if(ctx.state!=='running')throw Error('Audio bloqué : '+ctx.state);
  const code=importScoreFragment(entry.code);
  evalError=null;
  const expression=await resolveInstruments(code,ticket);if(expression===null)return;
  const result=await engine.evaluate(expression);
  if(ticket!==generation){stop();return;}
  if(evalError||!result)throw Error(evalError?.message||'Aucun pattern produit');
  meter?.setPlaying(true);
  status('Préécoute · '+entry.title);
  auditionTimer=setTimeout(()=>{if(ticket===generation){generation++;stop();status('STOP');}},6000);
 }catch(e){if(ticket===generation){generation++;stop();status('Préécoute : '+e.message);}}
 finally{pending=false;controls();}
}
async function play(live=false){
 if(!ready||pending||(live===true&&explicitlyStopped))return;
 if(live!==true){if(auditionButton){generation++;stop();}explicitlyStopped=false;cancelLive();}
 const ticket=live===true?generation:++generation;pending=true;controls();
 try{
  const ctx=audio.getAudioContext();
  // Reprendre le contexte dans le geste utilisateur, avant toute autre attente.
  if(ctx.state!=='running')await ctx.resume();
  if(ticket!==generation)return;
  if(ctx.state!=='running')throw Error('Audio bloqué : '+ctx.state);
  const code=projectUI?.enabled?projectUI.playback():read();inFlightCode=code;
  const ids=[...new Set(code.match(/\baz_[a-f0-9]{64}\b/g)||[])];for(const id of ids){if(!azothBuffers.has(id))await registerLocal(await samplesUI.request('resolve',{soundId:id}));if(ticket!==generation)return;}
if(!valid(code))throw Error('Code vide ou invalide');
  evalError=null;visualWarnings.clear();if(live!==true)eventsView?.clear();
  let expression=projectUI?.enabled?code:playbackCode(mixer.codeForPlayback(code));
  if(projectUI?.enabled){const bpm=projectUI.snapshot().bpm;const setCps=typeof engine.setCps==='function'?engine.setCps.bind(engine):engine.scheduler?.setCps?.bind(engine.scheduler);if(!setCps)throw Error('API tempo indisponible');setCps(bpm/240);expression=expression.replace(/^setcps\([^\n]+\);\n/,'');}
  expression=await resolveInstruments(expression,ticket);if(expression===null)return;
  const result=await engine.evaluate(expression);
  if(ticket!==generation){stop();return;}
  if(evalError)throw Error(evalError.message||String(evalError));
  if(!result)throw Error('Aucun pattern produit');
  meter?.setPlaying(true);playing=true;evaluatedCode=code;
  status('Audio '+ctx.state+' · code évalué'+(visualWarnings.size?' · visuels anciens non rendus : '+[...visualWarnings].join(', '):''));
 }catch(e){if(ticket===generation){cancelLive();status('Audio : '+(e.message||e));}}
 finally{inFlightCode=null;pending=false;controls();}
}
$('play').onclick=play;$('play').title='Démarrer la composition';$('update').title='Appliquer les modifications de code · Ctrl+Entrée';$('stop').title='Arrêt immédiat · Ctrl+.';
$('update').onclick=play;
$('stop').onclick=action(async()=>{explicitlyStopped=true;generation++;await stop();status('STOP');});
controls();
$('undo').onclick=action(()=>{cancelLive();if(textTools?.undo())status('Modification annulée · UPDATE pour jouer');else status('Aucune modification à annuler');});
let category='Boucles',catalogIndex=0,searchTimer=null;
const nav=$('categories'),drawer=$('drawer');
const search=document.createElement('input');search.placeholder='Rechercher…';search.setAttribute('aria-label','Recherche bibliothèque');nav.append(search);
const buttons=[];
for(const name of ['Tout','Native V4',...categories]){
 const b=document.createElement('button');b.textContent=name;b.onclick=()=>{category=name;catalogIndex=0;render();};nav.append(b);buttons.push([name,b]);
}
let nativeFamily='Toutes';const familyBar=document.createElement('div');familyBar.className='native-family-pills';const familyButtons=[];
for(const name of ['Toutes',...nativeFamilies]){const b=document.createElement('button');b.type='button';b.textContent=({ 'Arpèges et mélodies':'Mélodies' })[name]||name;b.onclick=()=>{nativeFamily=name;catalogIndex=0;render();};familyButtons.push([name,b]);familyBar.append(b);}
const nearTempo=document.createElement('button');nearTempo.textContent='BPM proche';nearTempo.setAttribute('aria-pressed','false');nearTempo.onclick=()=>{nearTempo.setAttribute('aria-pressed',String(nearTempo.getAttribute('aria-pressed')!=='true'));catalogIndex=0;render();};familyBar.append(nearTempo);nav.append(familyBar);
const count=document.createElement('span'),previous=document.createElement('button'),next=document.createElement('button');previous.type=next.type='button';previous.textContent='‹';next.textContent='›';previous.setAttribute('aria-label','Page précédente');next.setAttribute('aria-label','Page suivante');previous.onclick=()=>{catalogIndex--;render();};next.onclick=()=>{catalogIndex++;render();};nav.append(previous,count,next);
function render(){
 if(auditionButton){generation++;stop();status('STOP');}
 for(const [name,b] of buttons)b.setAttribute('aria-pressed',String(category===name));
 familyBar.hidden=category!=='Native V4';for(const [name,b] of familyButtons)b.setAttribute('aria-pressed',String(nativeFamily===name));search.hidden=category==='Samples';previous.hidden=next.hidden=count.hidden=category==='Samples';
 if(category==='Samples'&&samplesUI){samplesUI.showInline(drawer);return;}samplesUI?.hideInline();
 drawer.replaceChildren();const entries=category==='Native V4'?searchNative(nativeFamily,search.value,nearTempo.getAttribute('aria-pressed')==='true'?projectUI.snapshot().bpm:null):searchCatalog(category,search.value);const page=catalogPage(entries,catalogIndex);catalogIndex=page.page;count.textContent=page.total+' fragments · '+(page.page+1)+'/'+page.pages;previous.disabled=page.page===0;next.disabled=page.page+1>=page.pages;
 for(const entry of page.entries){
  const row=document.createElement('article'),title=document.createElement('strong'),desc=document.createElement('small'),input=document.createElement('textarea'),add=document.createElement('button');
  title.textContent=entry.title;desc.textContent=entry.description;input.value=entry.code;input.setAttribute('aria-label',entry.title+' : code');
  add.textContent=entry.kind==='modifier'?'Choisir une piste':'Ajouter';add.setAttribute('aria-label',entry.kind==='modifier'?'Choisir une piste pour '+entry.title:'Ajouter '+entry.title);
  if(entry.category==='Visuels'){
   input.remove();add.textContent='Non disponible';add.disabled=true;
   if(['scope','spectrum'].includes(entry.id)){add.textContent='Afficher le moniteur';add.disabled=!meter;add.onclick=()=>projectUI.focusActive();desc.textContent='Analyse du signal réel, sans modifier le code.';row.append(title,desc,add);drawer.append(row);continue;}
   add.textContent='Afficher';add.disabled=!eventsView;add.onclick=()=>{eventsView?.select(entry.id);projectUI.focusActive();};desc.textContent='Événements du séquenceur en temps réel.';row.append(title,desc,add);drawer.append(row);continue;
  }
  if(entry.requires.length){add.disabled=true;desc.textContent+=' Banque non installée : insertion désactivée.';}
  if(entry.kind==='modifier'){
   const targets=document.createElement('div');targets.className='effect-targets';targets.hidden=true;
   add.textContent='Afficher les pistes';add.setAttribute('aria-expanded','false');
   function populate(){
    targets.replaceChildren();const id=projectUI.activeId,before=projectUI.activeCode(),list=tracks(before),name=entry.code.slice(1,entry.code.indexOf('('));
    if(!list.length){targets.textContent='Aucune piste compatible';return;}
    for(const [i,target] of list.entries()){
     const b=document.createElement('button');b.type='button';b.className='effect-target';const line=before.slice(0,target.start).split('\n').length;
     const existing=target.effects.some(e=>e.name===name);
     b.textContent='L'+line+' · '+target.text.replace(/\s+/g,' ');b.title=target.text;
     if(existing){b.disabled=true;b.textContent+=' · déjà présent';}
     b.onclick=action(()=>{if(!ready||pending)throw Error('Moteur occupé');if(projectUI.activeId!==id||projectUI.activeCode()!==before){populate();throw Error('Code modifié : choisir la piste actualisée');}if(input.value!==entry.code)throw Error('Fragment modifié : insertion manuelle');const next=addEffect(before,target,entry.code);projectUI.replaceActive(next,before,id);populate();status('Effet ajouté à L'+line+' · UPDATE');});
     targets.append(b);
    }
   }
   add.onclick=()=>{targets.hidden=!targets.hidden;add.setAttribute('aria-expanded',String(!targets.hidden));add.textContent=targets.hidden?'Afficher les pistes':'Masquer les pistes';if(!targets.hidden)populate();};
   row.append(title,desc,input,add,targets);drawer.append(row);continue;
  }
  add.onclick=action(()=>{if(!ready||pending)throw Error('Moteur indisponible');const before=projectUI.activeCode(),fragment=importScoreFragment(input.value);projectUI.replaceActive(before.trim()?appendTrack(before,fragment):fragment,before);status('Piste ajoutée · Update pour jouer');});
  row.append(title,desc,input,add);
  if(category==='Native V4'){row.classList.add('native-card');input.readOnly=true;const replaceButton=document.createElement('button');replaceButton.textContent='Remplacer P'+projectUI.activeId;let confirmation=null;replaceButton.onclick=action(()=>{if(!ready||pending)throw Error('Moteur occupé');const id=projectUI.activeId,before=projectUI.activeCode();if(before.trim()&&(!confirmation||confirmation.id!==id||confirmation.code!==before||Date.now()>confirmation.expires)){confirmation={id,code:before,expires:Date.now()+8000};replaceButton.textContent='Confirmer P'+id;status('Recliquer sous 8 secondes pour remplacer uniquement P'+id);return;}confirmation=null;replaceButton.textContent='Remplacer P'+id;projectUI.replaceActive(importScoreFragment(entry.code),before,id);status('Partition '+id+' remplacée · UPDATE');});row.append(replaceButton);}
  if(entry.kind==='track'&&!entry.requires.length){const listen=document.createElement('button');listen.type='button';listen.className='catalog-preview';listen.dataset.fragment=entry.id;listen.textContent='Écouter';listen.setAttribute('aria-label','Préécouter '+entry.title);listen.setAttribute('aria-pressed','false');listen.onclick=action(()=>audition(entry,listen));row.append(listen);}
  drawer.append(row);
 }
}
search.oninput=()=>{catalogIndex=0;clearTimeout(searchTimer);searchTimer=setTimeout(render,100);};render();
const diagnostic=document.createElement('button');diagnostic.id='diagnostic-audio';diagnostic.textContent='TEST AUDIO';diagnostic.title='Diagnostic du périphérique audio : signal 440 Hz';$('stop').after(diagnostic);
diagnostic.onclick=action(async()=>{
 const AudioContextClass=window.AudioContext||window.webkitAudioContext;
 if(!AudioContextClass)throw Error('Web Audio indisponible');
 const ticket=++diagnosticGeneration;try{diagnosticOscillator?.stop();}catch{}
 diagnosticContext ||= new AudioContextClass();
 await diagnosticContext.resume();if(ticket!==diagnosticGeneration)return;
 if(diagnosticContext.state!=='running')throw Error('Test audio : contexte '+diagnosticContext.state);
 const oscillator=diagnosticContext.createOscillator(),gain=diagnosticContext.createGain(),now=diagnosticContext.currentTime;
 oscillator.frequency.value=440;gain.gain.setValueAtTime(0,now);gain.gain.linearRampToValueAtTime(.035,now+.02);gain.gain.linearRampToValueAtTime(0,now+.35);
 diagnosticOscillator=oscillator;oscillator.connect(gain).connect(diagnosticContext.destination);oscillator.start(now);oscillator.stop(now+.36);
 oscillator.onended=()=>{if(diagnosticOscillator===oscillator)diagnosticOscillator=null;oscillator.disconnect();gain.disconnect();};
 status('TEST AUDIO : 440 Hz · '+diagnosticContext.state);
});
const send=(type,fields={})=>parent.postMessage({channel:'sonic-v2',type,...fields},'*');
const azothBuffers=new Map(),sampleHandles=new Set();globalThis.__azothBuffers=azothBuffers;
let sampleBytes=0;
async function registerLocal(r){
 if(!/^az_[a-f0-9]{64}$/.test(r.soundId)||!(r.bytes instanceof ArrayBuffer)||r.bytes.byteLength>8*1024*1024)throw Error('Sample invalide');
 const id=r.soundId,bank=sampleBank(id,r.root),name=sampleSoundName(id,r.root);
 if(!azothBuffers.has(id)){
 if(typeof audio.registerSound!=='function'||typeof audio.onTriggerSample!=='function')throw Error('API sampler indisponible');
 const buffer=await audio.getAudioContext().decodeAudioData(r.bytes);const bytes=buffer.length*buffer.numberOfChannels*4;
 if(sampleBytes+bytes>128*1024*1024||azothBuffers.size>=128)throw Error('Cache audio plein · rouvrir Sonic Lab');
 if(!azothBuffers.has(id)){azothBuffers.set(id,buffer);sampleBytes+=bytes;}
 }
 audio.registerSound(name,async(t,value,onended)=>{
 const ticket=generation;let handle;
 handle=await audio.onTriggerSample(t,value,()=>{sampleHandles.delete(handle);onended();},bank);
 if(handle){if(ticket!==generation||explicitlyStopped){try{handle.bufferSource.stop();}catch{}return;}sampleHandles.add(handle);}
 return handle;
 },{type:'sample',samples:bank,tag:'Azothwave'});
 return name;
}
samplesUI=sampleBrowser({send,canPreview:()=>!playing&&!pending&&!auditionButton,context:()=>previewContext ||= new AudioContext(),status,insert:async(e,request)=>{
 if(!ready||pending)throw Error('Moteur occupé');
 const before=projectUI.activeCode(),partition=projectUI.activeId;
 const id=await registerLocal(await request('read',{key:e.key,stamp:e.stamp}));
 if(projectUI.activeId!==partition||projectUI.activeCode()!==before)throw Error('Partition modifiée');
 const fragment='s("'+id+'").gain(.8)';
 projectUI.replaceActive(before.trim()?appendTrack(before,fragment):fragment,before,partition);
 status('Sample ajouté · UPDATE');
}});
if(category==='Samples')render();
window.addEventListener('message',e=>{
 if(e.source!==parent||!e.data||e.data.channel!=='sonic-v2')return;
 const m=e.data;if(m.type==='sample-response'){samplesUI.receive(m);return;}if(typeof m.id!=='string'||!/^\d{1,12}$/.test(m.id))return;
 try{
  if(m.type==='snapshot'&&['compose','save','export','import'].includes(m.purpose)){
   const examples=m.purpose==='compose'&&typeof m.query==='string'?catalogReferences(m.query,1500):[];
   const privateExamples=m.purpose==='compose'&&m.privateReferences===true&&typeof m.query==='string'?nativeReferences(m.query,projectUI.enabled?projectUI.snapshot().bpm:null,1500):[];
   if(projectUI.enabled){const project=projectUI.snapshot();send('result',{id:m.id,ok:true,code:compileProject(project),project,revision:projectFingerprint(project),validationVersion:1,examples:[...privateExamples,...examples]});}
   else send('result',{id:m.id,ok:true,code:read(),examples:[...privateExamples,...examples]});
  }
  else if(m.type==='master-gain'){if(!meter)throw Error('Master indisponible');meter.setVolume(m.gain);send('result',{id:m.id,ok:true});}
  else if(m.type==='project-gain'){projectUI.setGain(m.partitionId,m.gain);send('result',{id:m.id,ok:true});}
  else if(m.type==='project-load'){const next=normalizeProject(m.project);if(compileProject(next)!==m.code)throw Error('Projet et code Strudel incohérents');if(projectFingerprint(projectUI.snapshot())!==m.expected)throw Error('Projet modifié');generation++;explicitlyStopped=true;stop();projectUI.load(next,m.expected);render();status('STOP');send('result',{id:m.id,ok:true});}
  else if(m.type==='project-check'){if(!projectUI.enabled)throw Error('Mode projet fermé');const current=projectUI.snapshot();if(projectFingerprint(current)!==m.expected){send('result',{id:m.id,ok:true,valid:false,conflict:true,message:'Projet modifié depuis la demande'});}else{try{applyProjectChanges(current,m.expected,m.changes);send('result',{id:m.id,ok:true,valid:true});}catch(e){send('result',{id:m.id,ok:true,valid:false,message:String(e.message).slice(0,300)});}}}
  else if(m.type==='project-change'){projectUI.apply(m.expected,m.changes);send('result',{id:m.id,ok:true});}
  else if(projectUI.enabled&&['append','replace'].includes(m.type)){const p=projectUI.snapshot();if(compileProject(p)!==m.expected||p.active!==m.partitionId)throw Error('Projet ou partition active modifié');const before=projectUI.activeCode();const fragment=importScoreFragment(m.type==='append'?m.fragment:m.code);const code=m.type==='append'&&before.trim()?assembleTracks(before,fragment):fragment;projectUI.replaceActive(code,before,p.active);send('result',{id:m.id,ok:true});}
  else if(projectUI.enabled)throw Error('Commande indisponible en mode projet');
  else if(m.type==='append'&&typeof m.expected==='string'&&typeof m.fragment==='string'){if(read()!==m.expected)throw Error('Le morceau a changé. Nouvelle proposition requise.');replace(assembleTracks(read(),m.fragment),m.expected);send('result',{id:m.id,ok:true});}
  else if(m.type==='generated'&&typeof m.expected==='string'){if(read()!==m.expected)throw Error('Le morceau a changé. Nouvelle proposition requise.');replace(formatGeneratedCode(m.code),m.expected);send('result',{id:m.id,ok:true});}
  else if(m.type==='replace'&&typeof m.expected==='string'){replace(m.code,m.expected);send('result',{id:m.id,ok:true});}
  else throw Error('Commande inconnue');
 }catch(error){send('result',{id:m.id,ok:false,message:String(error.message).slice(0,300)});}
});
async function init(){
 try{
  await core.evalScope(core,mini,tonal,audio);
  // Les contrôles de cette version sont également exposés dans core.controls.
  for(const [name,value] of Object.entries(core.controls||{}))if(typeof value==='function')globalThis[name]=value;
  if(typeof globalThis.note!=='function'&&typeof core.Pattern.prototype.note==='function')globalThis.note=value=>core.pure(value).note();
  if(typeof globalThis.note!=='function'||typeof globalThis.stack!=='function')throw Error('API musicale absente : note/stack');
  if(!meter)throw Error('Bus master indisponible');
  meter.attach(audio.getAudioContext());
  await audio.registerSynthSounds();
  // Les anciens widgets REPL ne sont pas nécessaires au son. Ne pas prétendre les afficher.
  for(const name of legacyViews){if(typeof core.Pattern.prototype[name]!=='function')Object.defineProperty(core.Pattern.prototype,name,{configurable:true,writable:true,value:function(){try{if(name==='_punchcard'&&eventsView)eventsView.select('grid');else if(name==='_pianoroll'&&eventsView)eventsView.select('piano');else if((name==='_scope'||name==='_spectrum')&&meter)document.querySelector('.sonic-meter')?.scrollIntoView({block:'nearest'});else visualWarnings.add(name);}catch{visualWarnings.add(name);}return this;}});}
  engine=core.repl({defaultOutput:(...args)=>{try{eventsView?.record(args[0],args[1],args[2],args[4]);}catch{}return audio.webaudioOutput(...args);},getTime:()=>audio.getAudioContext().currentTime,transpiler,onEvalError:error=>{evalError=error;status('Strudel : '+error.message);},onUpdateState:state=>{if(state.error)status('Strudel : '+(state.error.message||state.error));}});
  if(typeof engine.evaluate!=='function'||typeof engine.stop!=='function')throw Error('API du moteur incompatible');
  ready=true;samplesUI.enable();controls();status('Prêt · PLAY');send('ready');projectUI.enable();controls();send('master-state',{gain:meter.getVolume()});
 }catch(e){status('Initialisation : '+(e.message||e));}
}
window.addEventListener('pagehide',()=>{clearTimeout(searchTimer);generation++;try{stop();samplesUI?.dispose();previewContext?.close();diagnosticContext?.close();meter?.dispose();eventsView?.dispose();textTools?.dispose();projectUI?.dispose();}catch{}});
window.addEventListener('unhandledrejection',e=>status('Strudel : '+String(e.reason?.message||e.reason).slice(0,200)));
editor.addEventListener('keydown',e=>{if((e.ctrlKey||e.altKey)&&e.key==='Enter'){e.preventDefault();void play();}else if((e.ctrlKey||e.altKey)&&e.key==='.'){e.preventDefault();$('stop').click();}});
void init();
