import {newProject,normalizeProject,compileProject,projectFingerprint,applyProjectChanges,FX_RANGES,normalizeFX} from './project.js';
import {setupTextTools} from './text-tools.js';

export function createProjectUI(root,{status,legacyRead,onModeChange,onMixState=()=>{},onActiveChange=()=>{},onLiveChange=()=>{}}){
 const panel=document.createElement('section');panel.className='sonic-project';panel.hidden=true;
 const bar=document.createElement('div');bar.className='sonic-project-bar';bar.hidden=true;
 const bpm=document.createElement('input');bpm.type='number';bpm.min='20';bpm.max='300';bpm.value='120';bpm.setAttribute('aria-label','Tempo global');
 const undo=document.createElement('button');undo.textContent='UNDO PROJET';
 bar.append('BPM ',bpm,undo);document.querySelector('header').append(bar);
 const tabs=document.createElement('div');tabs.className='sonic-score-tabs';tabs.setAttribute('role','tablist');tabs.setAttribute('aria-orientation','vertical');tabs.setAttribute('aria-label','Partitions');panel.append(tabs);
 const tabButtons=[];root.insertBefore(panel,root.firstChild);
 const editors=[],tools=[],names=[],racks=[],muted=new Set(),history=[];let solo=null,active='01',enabled=false,initialized=false,writing=false;
 const read=()=>({format:'sonic-project-v1',bpm:Number(bpm.value),active,scores:editors.map((e,i)=>({id:String(i+1).padStart(2,'0'),name:names[i].value,code:e.value,fx:normalizeFX(Object.fromEntries(Object.entries(racks[i]).filter(([,r])=>r.enabled.checked).map(([k,r])=>[k,Number(r.input.value)])))}))});
 function publish(){if(!enabled)return;onMixState({enabled:true,channels:names.map((name,i)=>({id:String(i+1).padStart(2,'0'),name:name.value.slice(0,48),gain:racks[i].gain.enabled.checked?Number(racks[i].gain.input.value):null}))});}
 function clearAudition(){muted.clear();solo=null;for(const b of panel.querySelectorAll('[data-audition]'))b.setAttribute('aria-pressed','false');}
 function set(p,{preserveAudition=false}={}){const n=normalizeProject(p);writing=true;try{bpm.value=String(n.bpm);active=n.active;n.scores.forEach((s,i)=>{names[i].value=s.name;editors[i].value=s.code;for(const [key,r] of Object.entries(racks[i])){r.enabled.checked=Object.hasOwn(s.fx,key);r.input.disabled=!r.enabled.checked;r.input.value=String(s.fx[key]??r.defaultValue);r.input.parentElement?.querySelector('output')&&(r.input.parentElement.querySelector('output').textContent=r.input.value);}});if(!preserveAudition)clearAudition();}finally{writing=false;}paintActive();publish();}
 function paintActive(){for(const s of panel.querySelectorAll('[data-score]')){const selected=s.dataset.score===active;s.classList.toggle('active',selected);s.hidden=!selected;}for(const [i,tab] of tabButtons.entries()){const selected=tab.dataset.id===active;tab.setAttribute('aria-selected',String(selected));tab.tabIndex=selected?0:-1;tab.textContent='PISTE '+Number(tab.dataset.id);tab.title=names[i]?.value.trim()||'Partition';tab.setAttribute('aria-label',tab.textContent+' : '+tab.title);if(selected&&enabled)tools[i]?.refresh();}}
 function changed(){if(!writing){paintActive();publish();status('Projet modifié · UPDATE pour jouer');}}
 for(let i=0;i<3;i++){
  const id=String(i+1).padStart(2,'0'),box=document.createElement('section');box.className='sonic-score';box.dataset.score=id;box.id='score-panel-'+id;box.setAttribute('role','tabpanel');box.setAttribute('aria-labelledby','score-tab-'+id);
  const tab=document.createElement('button');tab.type='button';tab.id='score-tab-'+id;tab.dataset.id=id;tab.setAttribute('role','tab');tab.setAttribute('aria-controls',box.id);tabs.append(tab);tabButtons.push(tab);tab.onclick=()=>{active=id;paintActive();onActiveChange();};tab.onkeydown=e=>{let next;if(e.key==='ArrowRight'||e.key==='ArrowDown')next=(i+1)%3;else if(e.key==='ArrowLeft'||e.key==='ArrowUp')next=(i+2)%3;else if(e.key==='Home')next=0;else if(e.key==='End')next=2;else return;e.preventDefault();active=String(next+1).padStart(2,'0');paintActive();onActiveChange();tabButtons[next].focus();};
  const heading=document.createElement('div');heading.className='sonic-score-heading';
  const name=document.createElement('input');name.value='Partition '+id;name.maxLength=48;name.setAttribute('aria-label','Nom partition '+id);name.onchange=changed;names.push(name);heading.append(id,name);
  for(const mode of ['MUTE','SOLO']){
   const btn=document.createElement('button');btn.textContent=mode;btn.dataset.audition=mode;btn.dataset.id=id;btn.setAttribute('aria-pressed','false');
   btn.onclick=()=>{if(mode==='MUTE'){muted.has(id)?muted.delete(id):muted.add(id);}else solo=solo===id?null:id;for(const b of panel.querySelectorAll('[data-audition]'))b.setAttribute('aria-pressed',String(b.dataset.audition==='MUTE'?muted.has(b.dataset.id):solo===b.dataset.id));status('Audition');onLiveChange();};heading.append(btn);
  }
  const editor=document.createElement('textarea');editor.setAttribute('aria-label','Code partition '+id);editor.spellcheck=false;editors.push(editor);box.append(heading,editor);
  const rack=document.createElement('div');rack.className='sonic-voice-rack';rack.hidden=true;rack.id='fx-rack-'+id;rack.setAttribute('role','region');rack.setAttribute('aria-label','Effets canal '+id);
  const fxButton=document.createElement('button');fxButton.type='button';fxButton.textContent='FX';fxButton.setAttribute('aria-controls',rack.id);fxButton.setAttribute('aria-expanded','false');heading.append(fxButton);
  const close=document.createElement('button');close.type='button';close.textContent='×';close.setAttribute('aria-label','Fermer les effets');const title=document.createElement('div');title.className='sonic-rack-title';title.append('FX / CANAL '+id,close);rack.append(title);
  const show=visible=>{rack.hidden=!visible;fxButton.setAttribute('aria-expanded',String(visible));if(visible)close.focus();else fxButton.focus();};
  fxButton.onclick=()=>show(rack.hidden);close.onclick=()=>show(false);rack.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();show(false);}});
  const controls=document.createElement('div');controls.className='sonic-rack-controls';rack.append(controls);
  const entries={};racks.push(entries);
  for(const [key,[min,max]] of Object.entries(FX_RANGES)){
   const label=document.createElement('label'),enabled=document.createElement('input'),input=document.createElement('input');enabled.type='checkbox';enabled.setAttribute('aria-label','Activer '+key+' canal '+id);input.type='range';input.min=String(min);input.max=String(max);input.step=max>1?'1':'.01';const defaultValue=({gain:.15,pan:.5,lpf:12000,hpf:20,room:.2,delay:.15})[key];input.value=String(defaultValue);input.disabled=true;input.setAttribute('aria-label',key+' canal '+id);
   const valueLabel=document.createElement('output');valueLabel.textContent=input.value;input.addEventListener('input',()=>{valueLabel.textContent=input.value;changed();onLiveChange();});enabled.onchange=()=>{input.disabled=!enabled.checked;changed();onLiveChange();};label.append(enabled,key.toUpperCase(),input,valueLabel);controls.append(label);entries[key]={enabled,input,defaultValue};
  }
  box.append(rack);panel.append(box);
  box.addEventListener('focusin',()=>{active=id;paintActive();});
  tools.push(setupTextTools(editor,()=>{},status,onLiveChange,changed));
 }
 paintActive();bpm.onchange=()=>{changed();onLiveChange();};
 undo.onclick=()=>{try{const last=history.at(-1);if(!last)throw Error('Aucune transaction projet');if(projectFingerprint(read())!==last.after)throw Error('Projet modifié : utiliser Undo dans les éditeurs');set(last.before);history.pop();status('Transaction annulée · UPDATE pour jouer');}catch(e){status(e.message);}};
 function enable(){if(enabled)return;set(newProject(legacyRead()));initialized=true;enabled=true;panel.hidden=false;bar.hidden=false;onModeChange(true);paintActive();publish();}
 return {enable,get enabled(){return enabled;},get activeId(){return active;},activeCode:()=>editors[Number(active)-1].value,focusActive(){panel.querySelector('[data-score="'+active+'"] .cm-content')?.focus();},replaceActive(code,expected,id=active){if(id!==active||editors[Number(active)-1].value!==expected)throw Error('Partition active modifiée');const before=normalizeProject(read());const next=normalizeProject({...before,scores:before.scores.map(s=>s.id===active?{...s,code}:s)});set(next,{preserveAudition:true});history.push({before,after:projectFingerprint(next)});if(history.length>30)history.shift();},undoActive(){return tools[Number(active)-1]?.undo();},snapshot:()=>normalizeProject(read()),setGain(id,value){if(!enabled||!['01','02','03'].includes(id)||!(value===null||(typeof value==='number'&&Number.isFinite(value)&&value>=0&&value<=1)))throw Error('Volume invalide');const r=racks[Number(id)-1].gain;r.enabled.checked=value!==null;r.input.disabled=value===null;if(value!==null)r.input.value=String(value);r.input.dispatchEvent(new Event('input'));},playback:()=>compileProject(read(),{muted:[...muted],solo}),apply(expected,changes){if(!enabled)throw Error('Mode multipartition fermé');const before=normalizeProject(read()),next=applyProjectChanges(before,expected,changes);set(next,{preserveAudition:true});history.push({before,after:projectFingerprint(next)});if(history.length>30)history.shift();},load(p,expected){if(!enabled||projectFingerprint(read())!==expected)throw Error('Projet modifié');const before=normalizeProject(read());set(p);history.push({before,after:projectFingerprint(read())});},dispose(){for(const t of tools)t.dispose();}};
}
