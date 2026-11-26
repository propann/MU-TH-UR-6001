import {scan,tracks,parameters,changeEffect} from './track-editor.js';
export function setupTextTools(editor,replace,status){
 const root=editor.parentElement,highlight=document.createElement('pre');highlight.className='code-highlight';highlight.setAttribute('aria-hidden','true');root.insertBefore(highlight,editor);
 const tools=document.createElement('section');tools.className='track-tools';root.after(tools);
 const select=document.createElement('select');select.setAttribute('aria-label','Piste active');
 const label=document.createElement('span');label.textContent='PISTE';const params=document.createElement('div');params.className='track-params';
 tools.append(label,select,params);
 let selected=0,source='',list=[];
 function refresh(){
  const code=editor.value;highlight.replaceChildren();
  for(const t of scan(code)){const span=document.createElement('span');span.className='tok-'+t.type;span.textContent=t.text;highlight.append(span);}
  highlight.append(document.createTextNode('\n'));sync();
  if(source===code)return;source=code;list=tracks(code);selected=Math.min(selected,Math.max(0,list.length-1));render();
 }
 function sync(){highlight.scrollTop=editor.scrollTop;highlight.scrollLeft=editor.scrollLeft;highlight.style.height=editor.offsetHeight+'px';highlight.style.width=editor.offsetWidth+'px';}
 function render(){
  select.replaceChildren();for(const [i,t] of list.entries()){const o=document.createElement('option');o.value=String(i);o.textContent=(i+1)+' · '+t.text.split('\n')[0].slice(0,55);select.append(o);}select.value=String(selected);params.replaceChildren();
  const t=list[selected];if(!t)return;
  for(const [name,range] of Object.entries(parameters)){
   const e=t.effects.find(e=>e.name===name);if(!e?.param)continue;
   const n=Number(e.param.text);if(n<range[0]||n>range[1])continue;
   const wrap=document.createElement('label'),v=document.createElement('span'),slider=document.createElement('input');v.textContent=name+' '+n;slider.type='range';slider.min=range[0];slider.max=range[1];slider.step=range[2];slider.value=n;slider.setAttribute('aria-label',name+' piste '+(selected+1));
   slider.oninput=()=>{v.textContent=name+' '+slider.value;};slider.onchange=()=>{try{const before=editor.value;replace(changeEffect(before,t,name,Number(slider.value)),before);status('Paramètre modifié · UPDATE');refresh();}catch(e){status(e.message);refresh();}};
   wrap.append(v,slider);params.append(wrap);
  }
 }
 select.onchange=()=>{selected=Number(select.value);render();const t=list[selected];if(t){editor.focus();editor.setSelectionRange(t.start,t.end);}};
 function cursor(){const at=editor.selectionStart,i=list.findIndex(t=>at>=t.start&&at<=t.end);if(i>=0&&i!==selected){selected=i;render();}}
 editor.addEventListener('input',refresh);editor.addEventListener('scroll',sync);editor.addEventListener('click',cursor);editor.addEventListener('keyup',cursor);
 const observer=new ResizeObserver(sync);observer.observe(editor);
 const complete=document.createElement('select');complete.setAttribute('aria-label','Compléter le pattern');tools.insertBefore(complete,params);
 const choices=['','gain(.15)','lpf(800)','hpf(180)','room(.3)','delay(.25)','pan(.5)','fast(2)','slow(2)','rev()','decay(.1)','sustain(0)'];
 for(const choice of choices){const o=document.createElement('option');o.value=choice;o.textContent=choice?'.'+choice:'Ajouter effet…';complete.append(o);}
 complete.onchange=()=>{const t=list[selected],choice=complete.value;complete.value='';if(!t||!choice)return;try{const name=choice.split('(')[0];if(t.effects.some(e=>e.name===name))throw Error('Effet déjà présent : régler le slider ou le code');const before=editor.value;replace(before.slice(0,t.end)+'.'+choice+before.slice(t.end),before);refresh();status('Effet ajouté · UPDATE');}catch(e){status(e.message);}};
 refresh();return {refresh,selected:()=>list[selected],dispose(){observer.disconnect();}};
}
