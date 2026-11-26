// Local catalog browser: no network or file access inside the sandbox.
export function sampleBrowser({send,context,insert,status}){
 const button=document.createElement('button');button.id='samples';button.textContent='SAMPLES';button.disabled=true;
 document.querySelector('header').append(button);
 const dialog=document.createElement('dialog');dialog.className='sample-overlay';dialog.setAttribute('aria-label','Azothwave');
 const head=document.createElement('div'),title=document.createElement('strong'),close=document.createElement('button');
 title.textContent='AZOTHWAVE';close.textContent='×';close.setAttribute('aria-label','Fermer');head.append(title,close);
 const search=document.createElement('input');search.placeholder='Rechercher un sample…';search.setAttribute('aria-label','Recherche samples');
 const family=document.createElement('select');family.setAttribute('aria-label','Famille');
 for(const f of ['ALL','BASS','CYMBALS','KICKS','LOOPS','MELODIES','PERC','SFX','SNARES','SYNTHS','VOIX']){const o=document.createElement('option');o.value=f;o.textContent=f;family.append(o);}
 const filters=document.createElement('div');filters.append(search,family);
 const info=document.createElement('small'),list=document.createElement('div');list.className='sample-results';
 const pages=document.createElement('div'),prev=document.createElement('button'),next=document.createElement('button');prev.textContent='‹';next.textContent='›';pages.append(prev,next);
 dialog.append(head,filters,info,list,pages);document.body.append(dialog);
 let seq=0,offset=0,timer=null,source=null,previewTicket=0;const pending=new Map();
 function request(action,fields={}){const id=String(++seq);return new Promise((resolve,reject)=>{const timeout=setTimeout(()=>{pending.delete(id);reject(Error('Banque locale : délai dépassé'));},20000);pending.set(id,{resolve,reject,timeout});send('sample-request',{id,action,...fields});});}
 function receive(m){const p=pending.get(m.id);if(!p)return;pending.delete(m.id);clearTimeout(p.timeout);m.ok?p.resolve(m):p.reject(Error(m.message||'Banque indisponible'));}
 function stop(){previewTicket++;if(source){try{source.stop();}catch{}source.disconnect();source=null;}}
 async function preview(id,stamp){stop();const ticket=previewTicket;const ctx=context();await ctx.resume();const r=await request('read',{key:id,stamp});if(ticket!==previewTicket||!dialog.open)return;const buffer=await ctx.decodeAudioData(r.bytes);if(ticket!==previewTicket||!dialog.open)return;const node=ctx.createBufferSource(),gain=ctx.createGain();node.buffer=buffer;gain.gain.value=.35;node.connect(gain);gain.connect(ctx.destination);source=node;node.onended=()=>{node.disconnect();gain.disconnect();if(source===node)source=null;};node.start();}
 let queryTicket=0;
 async function refresh(){const ticket=++queryTicket;info.textContent='Recherche…';try{const r=await request('search',{query:search.value.slice(0,120),family:family.value,offset});if(ticket!==queryTicket||!dialog.open)return;list.replaceChildren();info.textContent=r.total+' sons';prev.disabled=offset===0;next.disabled=offset+40>=r.total;for(const e of r.entries){const row=document.createElement('div'),play=document.createElement('button'),label=document.createElement('span'),add=document.createElement('button');play.textContent='▶';play.setAttribute('aria-label','Écouter '+e.name);label.textContent=e.name+' · '+e.duration.toFixed(2)+'s'+(e.bpmHint?' · '+e.bpmHint+' BPM':'');add.textContent='+';add.setAttribute('aria-label','Insérer '+e.name);play.onclick=()=>preview(e.key,e.stamp).catch(err=>info.textContent=err.message);add.onclick=async()=>{try{add.disabled=true;await insert(e,request);dialog.close();}catch(err){info.textContent=err.message;}finally{add.disabled=false;}};row.append(play,label,add);list.append(row);}}catch(e){if(ticket===queryTicket)info.textContent=e.message;}}
 button.onclick=()=>{offset=0;dialog.showModal();search.focus();void refresh();};close.onclick=()=>dialog.close();dialog.addEventListener('close',()=>{stop();queryTicket++;button.focus();});
 search.oninput=()=>{offset=0;clearTimeout(timer);timer=setTimeout(refresh,150);};family.onchange=()=>{offset=0;void refresh();};prev.onclick=()=>{offset=Math.max(0,offset-40);void refresh();};next.onclick=()=>{offset+=40;void refresh();};
 return {request,enable(){button.disabled=false;},receive,stop,dispose(){stop();clearTimeout(timer);for(const p of pending.values()){clearTimeout(p.timeout);p.reject(Error('Fermeture'));}pending.clear();dialog.remove();}};
}
