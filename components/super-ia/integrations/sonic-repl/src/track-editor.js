// Analyse conservative des chaînes de patterns : aucune exécution du texte.
export const parameters={gain:[0,.5,.01],lpf:[50,12000,50],hpf:[20,8000,20],room:[0,1,.01],delay:[0,.9,.01],pan:[0,1,.01],fast:[.25,4,.25],slow:[.25,4,.25],decay:[.01,2,.01],sustain:[0,1,.01],attack:[0,4,.01],release:[0,4,.01],lpq:[.1,12,.1],hpq:[.1,12,.1],shape:[0,.8,.01],fm:[0,8,.1],fmh:[.25,8,.25]};
export function scan(source){
 const tokens=[];const re=/(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\x60(?:\\.|[^\x60\\])*\x60)|(\b\d+(?:\.\d+)?|\.\d+)|([a-zA-Z_$][\w$]*)|(\s+)|(.)/gs;
 for(const m of source.matchAll(re))tokens.push({text:m[0],start:m.index,end:m.index+m[0].length,type:m[1]?'comment':m[2]?'string':m[3]?'number':m[4]?'word':m[5]?'space':'punct'});
 return tokens;
}
export function tracks(source){
 const ts=scan(source).filter(t=>!['comment','space'].includes(t.type));const out=[];
 function close(i){let depth=0;for(let j=i;j<ts.length;j++){if(ts[j].type!=='punct')continue;if(ts[j].text==='(')depth++;if(ts[j].text===')'&&--depth===0)return j;}return -1;}
 for(let i=0;i<ts.length;i++){
  if(ts[i].type!=='word'||!['note','n','s','sound','chord'].includes(ts[i].text)||ts[i+1]?.text!=='('||ts[i-1]?.text==='.')continue;
  let j=close(i+1);if(j<0)continue;const effects=[];
  while(ts[j+1]?.text==='.'&&ts[j+2]?.type==='word'&&ts[j+3]?.text==='('){
   const k=close(j+3);if(k<0)break;const name=ts[j+2].text,arg=ts.slice(j+4,k);
   effects.push({name,start:ts[j+1].start,end:ts[k].end,param:arg.length===1&&arg[0].type==='number'?arg[0]:null});j=k;
  }
  const start=ts[i].start,end=ts[j].end;out.push({start,end,text:source.slice(start,end),effects});i=j;
 }
 return out;
}
export function changeEffect(source,target,name,value){
 const t=tracks(source).find(t=>t.start===target.start&&t.text===target.text);if(!t)throw Error('Piste modifiée : sélectionner à nouveau');
 const range=parameters[name];if(!range||!Number.isFinite(value)||value<range[0]||value>range[1])throw Error('Paramètre invalide');
 const found=t.effects.filter(e=>e.name===name);if(found.length>1)throw Error('Effet multiple : édition manuelle');
 const number=String(Number(value.toFixed(3)));
 if(found.length){const p=found[0].param;if(!p)throw Error('Paramètre modulé : édition manuelle');return source.slice(0,p.start)+number+source.slice(p.end);}
 return source.slice(0,t.end)+'.'+name+'('+number+')'+source.slice(t.end);
}
export function addEffect(source,target,modifier){
 const t=tracks(source).find(t=>t.start===target.start&&t.text===target.text);if(!t)throw Error('Piste modifiée');
 if(!/^\.[a-zA-Z_]\w*\([^;\n]*\)$/.test(modifier))throw Error('Effet invalide');
 const name=modifier.slice(1,modifier.indexOf('('));
 if(t.effects.some(e=>e.name===name))throw Error('Effet déjà présent : utiliser le réglage de piste');
 return source.slice(0,t.end)+modifier+source.slice(t.end);
}

/** Annotations visuelles seulement : aucune modification de la partition. */
export function trackAnnotations(source){
 return tracks(source).map((t,i)=>{
  const tokens=scan(t.text).filter(x=>!['space','comment'].includes(x.type));
  const first=tokens[2], instrument=t.effects.find(e=>['s','sound'].includes(e.name));
  const sound=instrument&&scan(source.slice(instrument.start,instrument.end)).find(x=>x.type==='string');
  const name=sound?.text.slice(1,-1)||(first?.type==='string'&&['s','sound'].includes(tokens[0]?.text)?first.text.slice(1,-1):'');
  const effects=t.effects.filter(e=>!['s','sound'].includes(e.name)).map(e=>e.name);
  const label=['Piste '+(i+1),name?name.replace(/\s+/g,' ').slice(0,36):tokens[0]?.text||'pattern',effects.slice(0,5).join(' · ')].filter(Boolean).join(' / ');
  return {start:t.start,label};
 });
}
