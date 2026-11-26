import {newProject,normalizeProject,compileProject,projectFingerprint,applyProjectChanges} from './project.js';
import {setupTextTools} from './text-tools.js';

export function createProjectUI(root,{status,legacyRead,onModeChange}){
 const panel=document.createElement('section');panel.className='sonic-project';panel.hidden=true;
 const toggle=document.createElement('button');toggle.type='button';toggle.textContent='3 PARTITIONS';document.querySelector('header').append(toggle);
 const bar=document.createElement('div');bar.className='sonic-project-bar';
 const bpm=document.createElement('input');bpm.type='number';bpm.min='20';bpm.max='300';bpm.value='120';bpm.setAttribute('aria-label','Tempo global');
 const undo=document.createElement('button');undo.textContent='UNDO PROJET';
 bar.append('BPM ',bpm,undo);panel.append(bar);root.insertBefore(panel,root.firstChild);
 const editors=[],tools=[],names=[],muted=new Set(),history=[];let solo=null,active='01',enabled=false,initialized=false,writing=false;
 const read=()=>({format:'sonic-project-v1',bpm:Number(bpm.value),active,scores:editors.map((e,i)=>({id:String(i+1).padStart(2,'0'),name:names[i].value,code:e.value}))});
 function clearAudition(){muted.clear();solo=null;for(const b of panel.querySelectorAll('[data-audition]'))b.setAttribute('aria-pressed','false');}
 function set(p){const n=normalizeProject(p);writing=true;try{bpm.value=String(n.bpm);active=n.active;n.scores.forEach((s,i)=>{names[i].value=s.name;editors[i].value=s.code;});clearAudition();}finally{writing=false;}paintActive();}
 function paintActive(){for(const s of panel.querySelectorAll('[data-score]'))s.classList.toggle('active',s.dataset.score===active);}
 function changed(){if(!writing){clearAudition();status('Projet modifié · UPDATE pour jouer');}}
 for(let i=0;i<3;i++){
  const id=String(i+1).padStart(2,'0'),box=document.createElement('section');box.className='sonic-score';box.dataset.score=id;
  const heading=document.createElement('div');heading.className='sonic-score-heading';
  const name=document.createElement('input');name.value='Partition '+id;name.maxLength=48;name.setAttribute('aria-label','Nom partition '+id);name.onchange=changed;names.push(name);heading.append(id,name);
  for(const mode of ['MUTE','SOLO']){
   const btn=document.createElement('button');btn.textContent=mode;btn.dataset.audition=mode;btn.dataset.id=id;btn.setAttribute('aria-pressed','false');
   btn.onclick=()=>{if(mode==='MUTE'){muted.has(id)?muted.delete(id):muted.add(id);}else solo=solo===id?null:id;for(const b of panel.querySelectorAll('[data-audition]'))b.setAttribute('aria-pressed',String(b.dataset.audition==='MUTE'?muted.has(b.dataset.id):solo===b.dataset.id));status('Audition · UPDATE pour jouer');};heading.append(btn);
  }
  const editor=document.createElement('textarea');editor.setAttribute('aria-label','Code partition '+id);editor.spellcheck=false;editors.push(editor);box.append(heading,editor);panel.append(box);
  box.addEventListener('focusin',()=>{active=id;paintActive();});
  tools.push(setupTextTools(editor,()=>{},status,()=>{},changed));
 }
 bpm.onchange=changed;
 undo.onclick=()=>{try{const last=history.at(-1);if(!last)throw Error('Aucune transaction projet');if(projectFingerprint(read())!==last.after)throw Error('Projet modifié : utiliser Undo dans les éditeurs');set(last.before);history.pop();status('Transaction annulée · UPDATE pour jouer');}catch(e){status(e.message);}};
 function enable(){enabled=true;panel.hidden=false;toggle.textContent='MONOPARTITION';onModeChange(true);paintActive();}
 toggle.onclick=()=>{try{if(enabled){enabled=false;panel.hidden=true;toggle.textContent='3 PARTITIONS';onModeChange(false);return;}if(!initialized){set(newProject(legacyRead()));initialized=true;}enable();}catch(e){status('Multipartition : '+e.message);}};
 return {get enabled(){return enabled;},snapshot:()=>normalizeProject(read()),playback:()=>compileProject(read(),{muted:[...muted],solo}),apply(expected,changes){if(!enabled)throw Error('Mode multipartition fermé');const before=normalizeProject(read()),next=applyProjectChanges(before,expected,changes);set(next);history.push({before,after:projectFingerprint(next)});if(history.length>30)history.shift();},load(p,expected){if(!enabled||projectFingerprint(read())!==expected)throw Error('Projet modifié');const before=normalizeProject(read());set(p);history.push({before,after:projectFingerprint(read())});},dispose(){for(const t of tools)t.dispose();}};
}
