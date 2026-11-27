// Visualisation des événements transmis au moteur audio, jamais de données simulées.
export function eventNote(value){
 const n=value?.note;
 if(typeof n==='number'&&Number.isFinite(n))return n;
 if(typeof n!=='string')return null;
 const m=n.match(/^([a-g])([#b]?)(-?\d+)$/i);if(!m)return null;
 return (Number(m[3])+1)*12+({c:0,d:2,e:4,f:5,g:7,a:9,b:11}[m[1].toLowerCase()])+(m[2]==='#'?1:m[2]==='b'?-1:0);
}
export function createEventsView(root,clock){
 const panel=document.createElement('section');panel.className='sonic-events';
 const toolbar=document.createElement('div');const label=document.createElement('span');
 const canvas=document.createElement('canvas');canvas.width=640;canvas.height=112;
 const ctx=canvas.getContext('2d');let mode='piano',enabled=false,events=[],frame=0,last=0,recorded=0;panel.dataset.recorded='0';
 const buttons={};
 for(const [id,name] of [['piano','PIANO ROLL'],['grid','PUNCHCARD'],['off','MASQUER']]){
  const b=document.createElement('button');b.textContent=name;b.onclick=()=>select(id);buttons[id]=b;toolbar.append(b);
 }
 toolbar.append(label);toolbar.className='visual-controls';document.querySelector('header').append(toolbar);panel.append(canvas);root.append(panel);
 function select(id){enabled=id!=='off';if(enabled)mode=id;canvas.hidden=!enabled;panel.hidden=!enabled;for(const [key,b] of Object.entries(buttons))b.setAttribute('aria-pressed',String(key===(enabled?mode:'off')));label.textContent=enabled?'Événements du séquenceur':'';if(enabled&&!frame)frame=requestAnimationFrame(paint);if(!enabled&&frame){cancelAnimationFrame(frame);frame=0;}}
 function record(hap,deadline,duration,absolute){
  const now=clock(),start=Number.isFinite(absolute)?absolute:now+(Number.isFinite(deadline)?deadline:0);
  if(!Number.isFinite(start))return;
  const value=hap?.value;const note=eventNote(value);
  const sound=String(value?.s??value?.sound??'note').slice(0,24);
  panel.dataset.recorded=String(++recorded);
  events.push({start,end:start+Math.max(.035,Math.min(8,Number(duration)||.08)),note,sound});
  if(events.length>1024)events.splice(0,events.length-1024);
 }
 function paint(time){
  frame=0;if(!enabled||!ctx)return;frame=requestAnimationFrame(paint);if(document.hidden||time-last<40)return;last=time;
  const now=clock(),from=now-3,to=now+1;events=events.filter(e=>e.end>=from);
  const w=canvas.width,h=canvas.height,x=t=>(t-from)/(to-from)*w;
  ctx.clearRect(0,0,w,h);
  ctx.strokeStyle='#263c2b';for(let i=0;i<=8;i++){ctx.beginPath();ctx.moveTo(i*w/8,0);ctx.lineTo(i*w/8,h);ctx.stroke();}
  const notes=events.map(e=>e.note).filter(n=>n!==null),lo=Math.min(48,...notes),hi=Math.max(72,...notes);
  const sounds=[...new Set(events.map(e=>e.sound))].slice(0,12);
  for(const e of events){if(e.start>to||e.end<from)continue;const active=e.start<=now&&e.end>=now;ctx.fillStyle=active?'#e2b56e':'#78b96b';
   if(mode==='piano'){if(e.note===null)continue;const y=(hi-e.note)/(hi-lo+1)*(h-8);ctx.fillRect(x(e.start),y,Math.max(2,x(e.end)-x(e.start)),Math.max(3,h/(hi-lo+1)-1));}
   else{const lane=sounds.indexOf(e.sound);if(lane<0)continue;const y=(lane+.5)*h/Math.max(1,sounds.length);ctx.beginPath();ctx.arc(x(e.start),y,active?5:3,0,Math.PI*2);ctx.fill();}
  }
  ctx.strokeStyle='#e2b56e';ctx.beginPath();ctx.moveTo(x(now),0);ctx.lineTo(x(now),h);ctx.stroke();
  panel.dataset.events=String(events.length);label.textContent=mode==='piano'?'NOTES · '+notes.length:'IMPULSIONS · '+events.length;
 }
 select('off');
 return {select,record,clear(){events=[];recorded=0;panel.dataset.recorded='0';panel.dataset.events='0';ctx?.clearRect(0,0,canvas.width,canvas.height);},dispose(){enabled=false;cancelAnimationFrame(frame);frame=0;}};
}
