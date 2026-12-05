import {tracks,changeEffect,trackAnnotations} from './track-editor.js';
import {validateGeneratedCode} from './compat.js';

// Audition is applied to a transient copy, never the stored score.
export function mixPlayback(source,muted,solo){
 if(!muted.size&&solo===null)return source;
 validateGeneratedCode(source);
 let result=source;const list=tracks(source);
 if([...muted].some(i=>!list[i])||(solo!==null&&!list[solo]))throw Error('Sélection mixeur périmée');
 for(let i=list.length-1;i>=0;i--){
  if(muted.has(i)||(solo!==null&&solo!==i)){
   const target=tracks(result)[i];result=changeEffect(result,target,'gain',0);
  }
 }
 if(result.length>12000)throw Error('Limite du mixeur');
 return result;
}
export function createMixer(root,{read,replace,status}){
 const details=document.createElement('details');details.className='sonic-mixer';
 const title=document.createElement('summary');title.textContent='MIXEUR / PISTES';
 const panel=document.createElement('div');panel.className='sonic-mixer-grid';details.append(title,panel);root.append(details);
 let source=null,muted=new Set(),solo=null;
 function refresh(){
  const next=read();if(source!==next){source=next;muted.clear();solo=null;}
  panel.replaceChildren();if(!details.open)return;
  const list=tracks(source),labels=trackAnnotations(source);
  try{validateGeneratedCode(source);}catch{panel.textContent='Mixeur : partition native simple requise (stack / note / s).';return;}
  for(const [i,t] of list.entries()){
   const row=document.createElement('section'),label=document.createElement('strong');label.textContent=labels[i]?.label||'Piste '+(i+1);row.append(label);
   for(const [name,max,initial] of [['gain',.5,null],['pan',1,.5]]){
    const matches=t.effects.filter(e=>e.name===name),value=matches[0]?.param?Number(matches[0].param.text):initial;
    const l=document.createElement('label'),input=document.createElement('input'),caption=document.createElement('span');
    caption.textContent=name.toUpperCase()+' '+(value===null?'défaut':value);
    input.type='range';input.min='0';input.max=String(max);input.step='.01';input.value=String(value??.15);input.setAttribute('aria-label',name+' piste '+(i+1));
    input.disabled=matches.length>1||(matches.length===1&&!matches[0].param)||(value!==null&&(value<0||value>max));
    input.oninput=()=>caption.textContent=name.toUpperCase()+' '+input.value;
    input.onchange=()=>{try{if(read()!==source)throw Error('Piste modifiée');const before=source;replace(changeEffect(before,t,name,Number(input.value)),before);refresh();status('Mixage modifié · UPDATE pour jouer');}catch(e){status(e.message);refresh();}};
    l.append(caption,input);row.append(l);
   }
   for(const mode of ['MUTE','SOLO']){
    const button=document.createElement('button');button.textContent=mode;button.setAttribute('aria-label',mode+' piste '+(i+1));button.setAttribute('aria-pressed',String(mode==='MUTE'?muted.has(i):solo===i));
    button.onclick=()=>{const oldMuted=new Set(muted),oldSolo=solo;try{if(read()!==source)throw Error('Piste modifiée');if(mode==='MUTE'){muted.has(i)?muted.delete(i):muted.add(i);}else solo=solo===i?null:i;mixPlayback(source,muted,solo);refresh();status('Audition temporaire · UPDATE pour jouer');}catch(e){muted=oldMuted;solo=oldSolo;status(e.message);refresh();}};row.append(button);
   }
   panel.append(row);
  }
  const clear=document.createElement('button');clear.textContent='RESET M/S';clear.onclick=()=>{muted.clear();solo=null;refresh();status('Audition normale · UPDATE pour jouer');};panel.append(clear);
 }
 details.ontoggle=refresh;
 return {refresh,codeForPlayback(code){return code===source?mixPlayback(code,muted,solo):code;}};
}
