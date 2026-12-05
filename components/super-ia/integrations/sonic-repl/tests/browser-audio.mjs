import {importScoreFragment} from '../src/compat.js';
// Recette navigateur du bundle réel, dans une iframe opaque comme Obsidian.
import {readFile,mkdtemp,rm,writeFile} from 'node:fs/promises';
import {homedir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
import {catalog,appendTrack} from '../src/library.js';
const dir=await mkdtemp(join(homedir(),'sonic-browser-test-'));
const bundle=await readFile('dist/sonic-engine.html','utf8');
const fixture=Buffer.alloc(44+24000*2);fixture.write('RIFF');fixture.writeUInt32LE(fixture.length-8,4);fixture.write('WAVEfmt ',8);fixture.writeUInt32LE(16,16);fixture.writeUInt16LE(1,20);fixture.writeUInt16LE(1,22);fixture.writeUInt32LE(24000,24);fixture.writeUInt32LE(48000,28);fixture.writeUInt16LE(2,32);fixture.writeUInt16LE(16,34);fixture.write('data',36);fixture.writeUInt32LE(fixture.length-44,40);for(let i=0;i<24000;i++)fixture.writeInt16LE(Math.round(10000*Math.sin(i*2*Math.PI*220/24000)*Math.exp(-i/12000)),44+i*2);
const wav=process.env.AZOTH_TEST_WAV?await readFile(process.env.AZOTH_TEST_WAV):fixture;
if(wav.length>8*1024*1024)throw Error('WAV test trop grand');
const sampleId='az_'+createHash('sha256').update(wav).digest('hex');
const probe=String.raw`<script>
window.addEventListener('error',e=>parent.postMessage({probe:'error',message:e.message},'*'));
const connect=AudioNode.prototype.connect, meters=new Map();
window.addEventListener('message',e=>{if(e.source!==parent||e.data?.probe!=='recipe')return;if(e.data.action==='rack-gain'){const panel=document.querySelector('[data-score]:not([hidden])');const checkbox=panel.querySelector('[aria-label^="Activer gain canal"]'),slider=panel.querySelector('input[type=range][aria-label^="gain canal"]');if(!checkbox||!slider)throw Error('Rack gain absent');if(!checkbox.checked)checkbox.click();slider.value=String(e.data.value);slider.dispatchEvent(new Event('input',{bubbles:true}));return;}if(e.data.action==='rack-reset'){const checkbox=document.querySelector('[data-score]:not([hidden]) [aria-label^="Activer gain canal"]');if(checkbox?.checked)checkbox.click();return;}if(e.data.action==='native-replace'){const category=[...document.querySelectorAll('#categories button')].find(b=>b.textContent==='Native V4');if(!category)throw Error('Catalogue V4 absent');category.click();const row=document.querySelector('#drawer .native-card');const editor=document.querySelector('[data-score]:not([hidden]) textarea');if(!row||!editor)throw Error('Carte V4 absente');const button=[...row.querySelectorAll('button')].find(b=>b.textContent.startsWith('Remplacer'));const before=editor.value;if(!before.trim()||!button)throw Error('Précondition remplacement');button.click();if(editor.value!==before||!button.textContent.startsWith('Confirmer'))throw Error('Confirmation manquante');button.click();if(editor.value===before||!editor.value.trim())throw Error('Remplacement non appliqué');return;}if(e.data.action==='catalog-preview'){const category=[...document.querySelectorAll('#categories button')].find(b=>b.textContent==='Sons');category.click();const button=document.querySelector('[data-fragment="bass-sub"]');if(!button)throw Error('Préécoute absente');button.click();return;}if(e.data.action==='samples-open'){document.getElementById('samples').click();return;}if(e.data.action==='samples-folder'){const folder=document.querySelector('.sample-folder');if(!folder)throw Error('Dossier absent');folder.click();return;}if(e.data.action==='samples-preview'||e.data.action==='samples-insert'){const row=document.querySelector('.sample-results>div');if(!row)throw Error('Résultat sample absent');row.querySelectorAll('button')[e.data.action==='samples-preview'?0:1].click();return;}if(e.data.action==='samples-close'){document.querySelector('.sample-overlay').close();return;}if(e.data.action==='sample-clear'){document.querySelector('[data-score]:not([hidden]) textarea').value='';return;}if(e.data.action==='project-tabs'){if(document.getElementById('project-toggle'))throw Error('Sélecteur de mode inattendu');const tabs=[...document.querySelectorAll('[role=tab]')],panels=[...document.querySelectorAll('[data-score]')];if(tabs.length!==3||panels.filter(p=>!p.hidden).length!==1)throw Error('Trois onglets et un panneau attendus');const first=panels[0].querySelector('textarea').value;tabs[1].click();panels[1].querySelector('textarea').value='note("c2").s("sine").gain(.1)';tabs[2].click();if(!panels[0].hidden||!panels[1].hidden||panels[2].hidden)throw Error('Visibilité onglets');tabs[0].click();if(panels[0].querySelector('textarea').value!==first||!panels[1].querySelector('textarea').value.includes('c2'))throw Error('Partition perdue');document.getElementById('update').click();return;}if(e.data.action==='project-return'){document.querySelector('[data-score="02"] textarea').value='';document.querySelector('[role=tab][data-id="01"]').click();return;}if(e.data.action==='diagnostic'){[...document.querySelectorAll('header button')].find(b=>b.textContent==='TEST AUDIO').click();return;}if(e.data.action==='undo'){document.querySelector('.sonic-project-bar button').click();return;}if(e.data.action==='catalog-visual'){const category=[...document.querySelectorAll('#categories button')].find(b=>b.textContent==='Visuels');category.click();const row=[...document.querySelectorAll('#drawer article')].find(a=>a.querySelector('strong')?.textContent===e.data.value);if(!row)throw Error('Carte visuelle absente');row.querySelector('button').click();return;}if(e.data.action==='visual'){document.querySelector('.visual-controls button:nth-child(2)').click();return;}if(e.data.action==='play'||e.data.action==='update'){document.getElementById(e.data.action).click();return;}if(e.data.action==='effect-target'){const category=[...document.querySelectorAll('#categories button')].find(b=>b.textContent==='Effets');category.click();const row=[...document.querySelectorAll('#drawer article')].find(a=>a.querySelector('textarea')?.value==='.lpf(800)');if(!row)throw Error('Carte LPF absente');row.querySelector('button').click();const buttons=row.querySelectorAll('.effect-target');if(buttons.length!==2)throw Error('Deux pistes attendues');buttons[1].click();if(!row.querySelectorAll('.effect-target')[1].disabled)throw Error('Doublon non bloqué');return;}if(e.data.action==='wheel'){const slider=document.querySelector('[data-score]:not([hidden]) .inline-parameter input');if(!slider)throw Error('Slider absent');slider.dispatchEvent(new WheelEvent('wheel',{deltaY:e.data.value,bubbles:true,cancelable:true}));return;}if(e.data.action==='slider'){const slider=document.querySelector('[data-score]:not([hidden]) .inline-parameter input');if(!slider)throw Error('Slider absent');slider.value=String(e.data.value);slider.dispatchEvent(new Event('input',{bubbles:true}));return;}if(e.data.action==='mute'){document.getElementById('master-mute').click();return;}if(e.data.action==='stop'){document.getElementById('stop').click();return;}if(e.data.action==='volume'){const slider=document.getElementById('master-volume');slider.value=String(e.data.value);slider.dispatchEvent(new Event('input'));return;}const editor=(document.querySelector('[data-score]:not([hidden]) textarea')||document.getElementById('live-code'));editor.value=e.data.code;document.getElementById('update').click();});
AudioNode.prototype.connect=function(destination,...args){
 if(destination instanceof AudioDestinationNode){
  let meter=meters.get(this.context);
  if(!meter){meter=this.context.createAnalyser();meter.fftSize=2048;meters.set(this.context,meter);connect.call(meter,destination);}
  return connect.call(this,meter,...args);
 }
 return connect.call(this,destination,...args);
};
setInterval(()=>{
 let peak=0;
 for(const meter of meters.values()){
  const data=new Float32Array(meter.fftSize);meter.getFloatTimeDomainData(data);
  for(const x of data)peak=Math.max(peak,Math.abs(x));
 }
 parent.postMessage({probe:'measure',peak,visualPeak:Number(document.querySelector('.sonic-meter')?.dataset.peak||0),events:Number(document.querySelector('.sonic-events')?.dataset.events||0),code:(document.querySelector('[data-score]:not([hidden]) textarea')||document.getElementById('live-code'))?.value,sampleFolders:document.querySelectorAll('.sample-folder').length,sampleRows:document.querySelectorAll('.sample-results>div').length,sampleOpen:!!document.querySelector('.sample-overlay')?.open,status:document.getElementById('status')?.textContent},'*');
},50);
</script>`;
const html=bundle.replace('</head>',probe+'</head>');
await writeFile(join(dir,'test.html'), '<!doctype html><iframe id="frame" sandbox="allow-scripts" allow="autoplay" style="width:1000px;height:700px"></iframe><script>window.samples=[];window.errors=[];window.ready=false;addEventListener("message",e=>{if(e.source!==document.querySelector("iframe").contentWindow)return;if(e.data.type==="ready")window.ready=true;if(e.data.type==="sample-request"){const m=e.data;const fields={channel:"sonic-v2",type:"sample-response",id:m.id,ok:true};if(m.action==="search"){if(m.folder===""){Object.assign(fields,{total:0,entries:[],folders:[{name:"KICKS",count:1}],folderCount:1});}else{Object.assign(fields,{total:1,entries:[{key:0,stamp:1,name:"Qualification WAV",folder:"KICKS",family:"KICKS",duration:1,bpmHint:null}],folders:[],folderCount:0});}}else if(m.action==="read"||m.action==="resolve"||m.action==="resolve-alias"){fields.soundId=window.testId;if(m.action==="resolve-alias"&&m.alias==="piano")fields.root="c3";fields.bytes=Uint8Array.from(atob(window.testWav),c=>c.charCodeAt(0)).buffer;window.sampleReads=(window.sampleReads||0)+1;}else{fields.ok=false;}e.source.postMessage(fields,"*");}if(e.data.probe==="measure")window.samples.push(e.data);if(e.data.probe==="error")window.errors.push(e.data.message);});window.testId='+JSON.stringify(sampleId)+';window.testWav='+JSON.stringify(wav.toString('base64'))+';document.querySelector("iframe").srcdoc='+JSON.stringify(html).replace(/</g,'\\u003c')+';</script>');
const chrome=spawn(process.env.CHROME_BIN||'google-chrome',['--headless','--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required','--remote-debugging-port=0','--user-data-dir='+join(dir,'profile'),'--window-size=1200,900','file://'+join(dir,'test.html')],{stdio:['ignore','ignore','pipe']});
let ws;
const wait=ms=>new Promise(r=>setTimeout(r,ms));
try{
 const endpoint=await new Promise((resolve,reject)=>{let log='';const timer=setTimeout(()=>reject(Error('Chrome indisponible : '+log)),15000);chrome.on('error',reject);chrome.stderr.on('data',b=>{log+=b;const m=log.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)/);if(m){clearTimeout(timer);resolve('http://127.0.0.1:'+m[1]);}});});
 const tabs=await (await fetch(endpoint+'/json/list')).json();
 ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject;});
 let id=0;const requests=new Map();
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(requests.has(m.id)){const {resolve,reject}=requests.get(m.id);requests.delete(m.id);m.error?reject(Error(JSON.stringify(m.error))):resolve(m.result);}};
 function call(method,params={}){return new Promise((resolve,reject)=>{const n=++id;requests.set(n,{resolve,reject});ws.send(JSON.stringify({id:n,method,params}));});}
 async function evaluate(expression){const r=await call('Runtime.evaluate',{expression,returnByValue:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value;}
 async function until(expr,timeout=15000){const end=Date.now()+timeout;while(Date.now()<end){if(await evaluate(expr))return;await wait(150);}throw Error('Timeout '+expr+' '+JSON.stringify(await evaluate('({errors:window.errors,last:window.samples?.at(-1)})')));}
 await until('window.ready===true');
 await evaluate('document.querySelector("iframe").contentWindow.postMessage({probe:"recipe",action:"play"},"*");true');
 await until('window.samples.some(s=>s.peak>0.001)',12000);
 assert.ok(await evaluate('window.samples.some(s=>s.peak>0.001)'));
 console.log('Signal Strudel non nul mesuré dans iframe isolée');
 await evaluate('document.querySelector("iframe").contentWindow.postMessage({probe:"recipe",action:"visual"},"*");true');
 await until('window.samples.some(s=>s.visualPeak>0.001)',12000);
 await evaluate('window.samples=[];document.querySelector("iframe").contentWindow.postMessage({probe:"recipe",code:'+JSON.stringify('stack(note("c2 g2").s("triangle").gain(.1),note("c4 e4").s("sine").gain(.08))')+'},"*");true');
 await until('window.samples.some(s=>s.events>0&&s.peak>0.001)',12000);
 assert.ok(await evaluate('window.samples.some(s=>s.events>0&&s.peak>0.001)'));
 console.log('Moniteur et événements réels mesurés');
 async function command(action,value){await evaluate('document.querySelector("iframe").contentWindow.postMessage('+JSON.stringify({probe:'recipe',action,value})+',"*");true');}
 async function quiet(){await wait(350);await evaluate('window.samples=[];true');await until('window.samples.length>=15 && window.samples.slice(-15).every(s=>s.peak<0.0001 && s.visualPeak<0.0001)',12000);}
 await command('mute');await quiet();
 await command('mute');await evaluate('window.samples=[];true');await until('window.samples.some(s=>s.peak>0.001&&s.visualPeak>0.001)');
 await command('volume',0);await quiet();
 await command('volume',65);await evaluate('window.samples=[];true');await until('window.samples.some(s=>s.peak>0.001)');
 await command('stop');await quiet();
 assert.ok(await evaluate('window.samples.at(-1).status==="STOP"'));
 assert.deepEqual(await evaluate('window.errors'),[]);
 await command('diagnostic');await command('stop');await quiet();
 console.log('Mute, volume zéro, reprise, diagnostic interrompu et STOP : silence mesuré');
 const beforeAudition=await evaluate('window.samples.at(-1).code');
 await evaluate('window.samples=[];true');await command('catalog-preview');
 await until('window.samples.some(s=>s.status?.startsWith("Préécoute ·")&&s.peak>0.001)');
 assert.ok(await evaluate('window.samples.every(s=>s.code==='+JSON.stringify(beforeAudition)+')'));
 await command('stop');await quiet();
 console.log('PASS préécoute catalogue : signal, partition intacte et STOP');
 await command('native-replace');await until('window.samples.at(-1)?.code!=='+JSON.stringify(beforeAudition));assert.deepEqual(await evaluate('window.errors'),[]);console.log('PASS Native V4 : remplacement confirmé dans iframe opaque');
 await evaluate('document.querySelector("iframe").contentWindow.postMessage('+JSON.stringify({probe:'recipe',code:'note("c2 eb2 g2 c3")\n.s("sawtooth")\n.gain(.15)\n.lpf(800)\n.room(.3)\n.delay(.25)\n.fast(2)'})+',"*");window.samples=[];true');
 await until('window.samples.some(s=>s.status?.includes("code évalué")&&s.peak>0.001)');
 await command('slider',0);await quiet();
 await command('slider',.15);await evaluate('window.samples=[];true');await until('window.samples.some(s=>s.status?.includes("code évalué")&&s.peak>0.001)');
 await command('stop');await quiet();
 console.log('Slider inline : modification réelle du signal sans UPDATE');
 await evaluate('window.samples=[];true');await command('play');await until('window.samples.some(s=>s.peak>0.001)');await command('rack-gain',0);await quiet();await command('rack-gain',.5);await evaluate('window.samples=[];true');await until('window.samples.some(s=>s.peak>0.001)');await command('rack-reset');await command('stop');await quiet();console.log('PASS gain rack : silence et reprise sans UPDATE');
 await evaluate('document.querySelector("iframe").contentWindow.postMessage('+JSON.stringify({probe:'recipe',code:'note("c3*4").s("sine").gain(.15)'})+',"*");window.samples=[];true');
 await until('window.samples.some(s=>s.status?.includes("code évalué")&&s.peak>0.001)');
 await command('wheel',-100);
 await until('window.samples.at(-1)?.code?.includes("gain(0.16)")');
 await command('wheel',100);
 await until('window.samples.at(-1)?.code?.includes("gain(0.15)")');
 await command('wheel',-100);await command('wheel',-100);await command('stop');await quiet();
 assert.ok(await evaluate('window.samples.at(-1).status==="STOP"'));
 await command('wheel',-100);await quiet();
 assert.ok(await evaluate('window.samples.at(-1).status==="STOP"'));
 assert.ok(await evaluate('window.samples.at(-1).code.includes("gain(")'));
 assert.deepEqual(await evaluate('window.errors'),[]);
 console.log('Molette, gestes rapprochés et STOP : aucune relance automatique');
 const source='stack(note("c2").s("sine").gain(.1),note("c4").s("triangle").gain(.08))';
 await evaluate('document.querySelector("iframe").contentWindow.postMessage('+JSON.stringify({probe:'recipe',code:source})+',"*");window.samples=[];true');
 await until('window.samples.some(s=>s.code==='+JSON.stringify(source)+'&&s.status?.includes("code évalué")&&s.peak>0.001)');
 await command('effect-target');
 const expected=source.replace('gain(.08)','gain(.08).lpf(800)');
 await until('window.samples.at(-1)?.code==='+JSON.stringify(expected));
 await command('undo');await until('window.samples.at(-1)?.code==='+JSON.stringify(source));
 await command('stop');await quiet();
 assert.deepEqual(await evaluate('window.errors'),[]);
 console.log('Grille effets : insertion sur la deuxième piste et doublon bloqué');
 const merged=appendTrack('stack(\n note("c4").s("sine").gain(.08),\n note("g4").s("triangle").gain(.08)\n)', '$: note("c2").s("sine").gain(.08)');
 await evaluate('window.samples=[];document.querySelector("iframe").contentWindow.postMessage('+JSON.stringify({probe:'recipe',code:merged})+',"*");true');
 await until('window.samples.some(s=>s.code==='+JSON.stringify(merged)+'&&s.status?.includes("code évalué")&&s.peak>0.001)');
 await command('stop');await quiet();
 console.log('Assemblage moderne et historique : signal mesuré');
 await command('project-tabs');await evaluate('window.samples=[];true');await until('window.samples.some(s=>s.status?.includes("code évalué")&&s.peak>0.001)');await command('stop');await quiet();await command('project-return');assert.deepEqual(await evaluate('window.errors'),[]);console.log('Trois onglets : conservation du code et lecture du projet');
 for(const code of ['n("0 2 4 7").scale("C4:minor").s("triangle").gain(.12)','chord("<Cm7 Fm7 G7>").voicing().s("triangle").gain(.08)','note("[c4,e4,g4]").arp("0 1 2 1").s("triangle").gain(.12)','note("c4").s("sine").ply(4).dec(.1).cut(1).gain(.12)','note("c2*8").s("sawtooth").lpf(sine.range(200,3000).slow(2)).gain(.12)','note("c4*8").s("triangle").pan(cosine.range(0,1).slow(2)).gain(sine.range(.05,.15).slow(2))','note("c3*4").s("sawtooth").lpf(1200).lpq(2).gain(.15)','note("c3*4").s("sawtooth").shape(0).gain(.15)','note("c3*4").s("sawtooth").shape(.3).gain(.15)','note("c3*4").s("sawtooth").shape(.8).gain(.15)','note("c2*8").s("sawtooth").lpf(800).lpq(6).shape(.3).gain(.08)','note("c4*4").s("sine").fm(2).fmh(1.5).gain(.08)','note("c4*4").s("triangle").hpf(400).hpq(2).gain(.08)','s("bd sd hh cp").gain(.15)','note("c3 e3 g3 c4").s("piano").gain(.15)','chord("<Cm7 Fm7>").voicing().s("piano").gain(.1)','note("c3").struct("x(5,8)").s("triangle").gain(.12)','note("c3 e3").add(12).s("sine").gain(.12)','n("0 2 4").add(-2).scale("C4:minor").s("triangle").gain(.12)','note("c3 e3").s("triangle").off(1/8,x=>x.add(7).gain(.08)).gain(.12)','note("c3 e3").s("sine").every(2,x=>x.rev()).gain(.12)','note("c3 e3").s("sine").sometimes(x=>x.add(12)).rarely(x=>x.ply(2)).lastOf(4,x=>x.fast(2)).gain(.12)','note("c3*4").s("triangle").pan(rand).gain(.12)','note("c3*4").s("triangle").pan(sine.range(.2,.8)).gain(.12)','note("c3").s("sine").off(3/16,x=>x.add(7)).gain(.08)']){
  await command('stop');await quiet();
  await evaluate('window.samples=[];document.querySelector("iframe").contentWindow.postMessage('+JSON.stringify({probe:'recipe',code})+', "*");true');
  await until('window.samples.some(s=>s.code==='+JSON.stringify(code)+'&&s.status?.includes("code évalué")&&s.peak>0.001)');
  await command('stop');await quiet();
  console.log('PASS harmonie '+code);
 }
 const failures=[];
 for(const entry of catalog.filter(e=>!e.requires.length)){
  const code=entry.category==='Visuels'?'note("c4 e4 g4 c5").s("triangle").gain(.15)':entry.kind==='modifier'?'note("c4 e4 g4 c5").s("triangle").gain(.15)'+entry.code:importScoreFragment(entry.code);
  try{
   await command('stop');await quiet();
   await evaluate('window.samples=[];true');
   await evaluate('document.querySelector("iframe").contentWindow.postMessage('+JSON.stringify({probe:'recipe',code})+',"*");true');
   if(entry.category==='Visuels')await command('catalog-visual',entry.title);
   await until('window.samples.some(s=>s.status?.includes("code évalué")&&s.peak>0.0001)||window.samples.some(s=>s.status?.startsWith("Audio :"))',10000);
   assert.ok(await evaluate('window.samples.some(s=>s.status?.includes("code évalué")&&s.peak>0.0001)'));
   console.log('PASS '+entry.id);
  }catch(e){failures.push(entry.id+': '+e.message+' '+JSON.stringify(await evaluate('window.samples.at(-1)')));console.error('FAIL '+failures.at(-1));}
 }
 await command('stop');await quiet();
 assert.deepEqual(failures,[],'Catalogue : fragments en échec');
 await command('samples-open');await until('window.samples.some(s=>s.sampleFolders>0)');await command('samples-folder');await until('window.samples.at(-1)?.sampleRows===1');
 await evaluate('window.samples=[];true');await command('samples-preview');await until('window.samples.some(s=>s.peak>0.001)');await command('samples-close');await quiet();
 console.log('PASS Azothwave : overlay, préécoute, fermeture silencieuse');
 await command('sample-clear');await command('samples-open');await until('window.samples.at(-1)?.sampleOpen&&window.samples.at(-1)?.sampleRows===1');await command('samples-insert');
 await until('window.samples.at(-1)?.code?.includes('+JSON.stringify(sampleId)+')&&!window.samples.at(-1)?.sampleOpen');
 await evaluate('window.samples=[];true');await command('play');await until('window.samples.some(s=>s.peak>0.001&&s.visualPeak>0.001&&s.status?.includes("code évalué"))');
 await command('stop');await quiet();
 console.log('PASS Azothwave : insertion, sampler natif, signal et STOP');
 await evaluate('window.ready=false;window.samples=[];const f=document.querySelector("iframe");f.srcdoc=f.srcdoc;true');
 await until('window.ready===true');
 await evaluate('window.samples=[];document.querySelector("iframe").contentWindow.postMessage('+JSON.stringify({probe:'recipe',code:'s("'+sampleId+'").gain(.5).lpf(2000)'})+',"*");true');
 await until('window.samples.some(s=>s.peak>0.001&&s.visualPeak>0.001&&s.status?.includes("code évalué"))');await command('stop');await quiet();
 console.log('PASS Azothwave : résolution après redémarrage, filtre natif et STOP');

}finally{ws?.close();chrome.kill();await wait(500);await rm(dir,{recursive:true,force:true});}
