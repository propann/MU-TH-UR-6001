// Local catalog browser: no network or file access inside the sandbox.
export function sampleBrowser({send,context,insert,status,canPreview=()=>true}){
 const button=document.createElement('button');button.id='samples';button.textContent='SAMPLES';button.disabled=true;
 document.querySelector('header').append(button);
 const dialog=document.createElement('dialog');dialog.className='sample-overlay';dialog.setAttribute('aria-label','Azothwave');
 const head=document.createElement('div'),title=document.createElement('strong'),close=document.createElement('button');
 title.textContent='AZOTHWAVE';close.textContent='×';close.setAttribute('aria-label','Fermer');head.append(title,close);
 const search=document.createElement('input');search.placeholder='Rechercher un sample…';search.setAttribute('aria-label','Recherche samples');
 const family=document.createElement('select');family.setAttribute('aria-label','Famille');
 for(const f of ['ALL','BASS','CYMBALS','KICKS','LOOPS','MELODIES','PERC','SFX','SNARES','SYNTHS','VOIX']){const o=document.createElement('option');o.value=f;o.textContent=f;family.append(o);}
 const filters=document.createElement('div');filters.append(search,family);
 const mode=document.createElement('button');mode.textContent='Dossiers';mode.setAttribute('aria-pressed','true');filters.append(mode);
 const breadcrumb=document.createElement('div');breadcrumb.className='sample-breadcrumb';breadcrumb.setAttribute('aria-label','Chemin du dossier');
 const folders=document.createElement('div');folders.className='sample-folders';folders.setAttribute('aria-label','Sous-dossiers');
 const info=document.createElement('small'),list=document.createElement('div');list.className='sample-results';
 const pages=document.createElement('div'),prev=document.createElement('button'),next=document.createElement('button');prev.textContent='‹';next.textContent='›';pages.append(prev,next);
 dialog.append(head,filters,breadcrumb,folders,info,list,pages);document.body.append(dialog);
 let inline=false;
 let seq=0,offset=0,timer=null,source=null,previewTicket=0,folder='',browse=true;const pending=new Map();
 function request(action,fields={}){const id=String(++seq);return new Promise((resolve,reject)=>{const timeout=setTimeout(()=>{pending.delete(id);reject(Error('Banque locale : délai dépassé'));},20000);pending.set(id,{resolve,reject,timeout});send('sample-request',{id,action,...fields});});}
 function receive(m){const p=pending.get(m.id);if(!p)return;pending.delete(m.id);clearTimeout(p.timeout);m.ok?p.resolve(m):p.reject(Error(m.message||'Banque indisponible'));}
 function stop(){previewTicket++;if(source){try{source.stop();}catch{}source.disconnect();source=null;}}
 async function preview(id,stamp){if(!canPreview())throw Error('Arrêter la composition avant la préécoute');stop();const ticket=previewTicket;const ctx=context();await ctx.resume();const r=await request('read',{key:id,stamp});if(ticket!==previewTicket||!dialog.open||!canPreview())return;const buffer=await ctx.decodeAudioData(r.bytes);if(ticket!==previewTicket||!dialog.open||!canPreview())return;const node=ctx.createBufferSource(),gain=ctx.createGain();node.buffer=buffer;gain.gain.value=.35;node.connect(gain);gain.connect(ctx.destination);source=node;node.onended=()=>{node.disconnect();gain.disconnect();if(source===node)source=null;};node.start();}
 let queryTicket=0;
 function navigate(path){stop();folder=path;offset=0;void refresh();}
 function crumbs(){
  breadcrumb.replaceChildren();breadcrumb.hidden=!browse;
  if(!browse)return;
  const root=document.createElement('button');root.textContent='⌂ Banque';root.onclick=()=>navigate('');breadcrumb.append(root);
  let path='';for(const part of folder.split('/').filter(Boolean)){path+=(path?'/':'')+part;const dest=path,b=document.createElement('button');b.textContent='› '+part;b.onclick=()=>navigate(dest);breadcrumb.append(b);}
 }
 async function refresh(){
  const ticket=++queryTicket;info.textContent='Recherche…';crumbs();folders.replaceChildren();list.replaceChildren();prev.disabled=true;next.disabled=true;
  try{
   const r=await request('search',{query:search.value.slice(0,120),family:family.value,offset,...(browse?{folder}:{})});
   if(ticket!==queryTicket||!dialog.open)return;
   for(const d of (r.folders||[])){const b=document.createElement('button');b.className='sample-folder';b.textContent='▸ '+d.name+' ('+d.count+')';b.onclick=()=>navigate(folder?folder+'/'+d.name:d.name);folders.append(b);}
   info.textContent=(r.folderCount?r.folderCount+' dossiers · ':'')+r.total+' sons'+(r.folderCount>500?' · affiner la recherche pour voir les autres dossiers':'');
   prev.disabled=offset===0;next.disabled=offset+40>=r.total;
   for(const e of r.entries){
    const row=document.createElement('div'),play=document.createElement('button'),label=document.createElement('span'),name=document.createElement('strong'),meta=document.createElement('small'),add=document.createElement('button');
    play.textContent='Écouter';play.setAttribute('aria-label','Écouter '+e.name);
    name.textContent=e.name;meta.textContent=(e.folder?e.folder+' · ':'')+e.duration.toFixed(2)+'s'+(e.bpmHint?' · '+e.bpmHint+' BPM':'');label.append(name,meta);
    add.textContent='Ajouter';add.setAttribute('aria-label','Insérer '+e.name);
    const listen=()=>{for(const r of list.children)r.classList.remove('sample-selected');row.classList.add('sample-selected');void preview(e.key,e.stamp).catch(err=>info.textContent=err.message);};
    play.onclick=listen;label.onclick=listen;
    add.onclick=async()=>{try{add.disabled=true;await insert(e,request);if(!inline)dialog.close();else info.textContent='Sample ajouté à la partition active · UPDATE';}catch(err){info.textContent=err.message;}finally{add.disabled=false;}};
    row.append(play,label,add);list.append(row);
   }
  }catch(e){if(ticket===queryTicket)info.textContent=e.message;}
 }
 mode.onclick=()=>{browse=!browse;mode.textContent=browse?'Dossiers':'Tous les sons';mode.setAttribute('aria-pressed',String(browse));offset=0;stop();void refresh();};
 function hideInline(){if(!inline)return;inline=false;stop();queryTicket++;dialog.removeAttribute('open');dialog.classList.remove('sample-inline');document.body.append(dialog);}
 function showInline(container){if(inline&&dialog.parentNode===container&&dialog.open)return;if(dialog.open)dialog.close();inline=true;container.replaceChildren(dialog);dialog.classList.add('sample-inline');dialog.setAttribute('open','');offset=0;void refresh();}
 button.onclick=()=>{if(inline){search.focus();return;}offset=0;dialog.showModal();search.focus();void refresh();};close.onclick=()=>{if(inline){hideInline();}else dialog.close();};dialog.addEventListener('close',()=>{if(inline)return;stop();queryTicket++;button.focus();});
 search.oninput=()=>{offset=0;clearTimeout(timer);timer=setTimeout(refresh,150);};family.onchange=()=>{offset=0;void refresh();};prev.onclick=()=>{offset=Math.max(0,offset-40);void refresh();};next.onclick=()=>{offset+=40;void refresh();};
 return {request,showInline,hideInline,enable(){button.disabled=false;},receive,stop,dispose(){stop();clearTimeout(timer);for(const p of pending.values()){clearTimeout(p.timeout);p.reject(Error('Fermeture'));}pending.clear();dialog.remove();}};
}
