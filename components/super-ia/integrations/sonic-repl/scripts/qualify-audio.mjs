// Qualification locale : aucune écriture du coffre, aucun envoi réseau volontaire.
import {readFile,writeFile,appendFile,mkdtemp,rm,realpath,stat} from 'node:fs/promises';
import {homedir,tmpdir} from 'node:os';
import {join,resolve,relative,isAbsolute} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {spawn} from 'node:child_process';
import {validateGeneratedCode} from '../src/compat.js';
import {requiredAliases} from '../src/instrument-aliases.js';
import {summarize} from './qualification-metrics.mjs';
import {selectRecipes} from './qualification-selection.mjs';
import {semanticCandidate} from './semantic-candidates.mjs';
import {nativeRecipe} from './native-recipe.mjs';
import {exceptionCandidates} from './exception-candidates.mjs';
const arg=(name,def)=>{const i=process.argv.indexOf(name);return i<0?def:process.argv[i+1];};
const integer=(name,def,min,max)=>{const v=Number(arg(name,def));if(!Number.isInteger(v)||v<min||v>max)throw Error('Option invalide : '+name);return v;};
if(process.argv.includes('--help')){console.log('Usage: node scripts/qualify-audio.mjs [--start 1] [--limit 500] [--cycles 4] [--quick] [--listen] [--native | --semantic-candidates] [--changed | --scales | --exceptions] [--retry rapport.jsonl | --ids id1,id2] [--out rapport.jsonl]');process.exit(0);}
const start=integer('--start',1,1,500),limit=integer('--limit',500,1,500),cycles=integer('--cycles',4,2,16);
const quick=process.argv.includes('--quick'),listen=process.argv.includes('--listen');
const output=resolve(arg('--out','/tmp/sonic-qualification-'+Date.now()+'.jsonl'));
const data=JSON.parse(await readFile(new URL('../strudel/imports/drive-candidates.json',import.meta.url),'utf8'));
const native=process.argv.includes('--native'),changedOnly=process.argv.includes('--changed'),scalesOnly=process.argv.includes('--scales');
if(scalesOnly&&(!native||changedOnly||process.argv.includes('--retry')||process.argv.includes('--ids')||process.argv.includes('--start')))throw Error('--scales exige --native et une sélection exclusive');
if(changedOnly&&!native)throw Error('--changed exige --native');
const semantic=process.argv.includes('--semantic-candidates');
if(semantic&&['--native','--changed','--scales','--exceptions','--retry','--ids','--start'].some(x=>process.argv.includes(x)))throw Error('--semantic-candidates exige une sélection exclusive');
const semanticIds=[];
if(semantic){for(const row of data.rows){const candidate=semanticCandidate(row);if(candidate){semanticIds.push(row.id);row.code=candidate.after;}else row.code=nativeRecipe(row.code).code;}if(semanticIds.length!==22)throw Error('Nombre de candidats inattendu');}
const changedIds=[];
if(native){for(const row of data.rows){const next=nativeRecipe(row.code);if(next.changes.length){if(!scalesOnly||next.changes.some(x=>x.kind==='scale'))changedIds.push(row.id);row.code=next.code;}}}
const exceptions=process.argv.includes('--exceptions');
if(exceptions&&(!native||changedOnly||scalesOnly||['--retry','--ids','--start'].some(x=>process.argv.includes(x))))throw Error('--exceptions exige --native et une sélection exclusive');
const sha=b=>createHash('sha256').update(b).digest('hex');
const retryPath=arg('--retry',null),idList=arg('--ids',null);
if((retryPath||idList)&&process.argv.includes('--start'))throw Error('--start incompatible avec une sélection ciblée');
const retry=retryPath? (await readFile(retryPath,'utf8')).trim().split(/\r?\n/).map(x=>JSON.parse(x)):null;
if(retry&&retry[0]?.corpusSha256!==sha(JSON.stringify(data.rows)))throw Error('Le corpus a changé depuis le rapport source');
if(changedOnly&&(retryPath||idList||process.argv.includes('--start')))throw Error('--changed incompatible avec --retry, --ids et --start');
const rows=selectRecipes(data.rows,{start,limit,ids:semantic?semanticIds:exceptions?exceptionCandidates.map(x=>x.id):(changedOnly||scalesOnly)?changedIds:idList?idList.split(',').map(x=>x.trim()):null,retry});
if(!rows.length){console.log('Aucune recette à retester');process.exit(0);}
const bundle=await readFile(new URL('../dist/sonic-engine.html',import.meta.url),'utf8');
const base=join(homedir(),'.superia','sonic-lab'),instruments={},instrumentErrors={};
try{
 const root=await realpath(join(base,'samples')),manifest=JSON.parse(await readFile(join(base,'instrument-aliases.json'),'utf8'));
 if(manifest.format!=='sonic-instruments-v1')throw Error('Registre invalide');
 for(const alias of ['bd','sd','hh','cp','piano']){
  try{const e=manifest.aliases?.[alias];if(!e||!/^az_[a-f0-9]{64}$/.test(e.id)||typeof e.path!=='string'||(alias==='piano'&&e.root!=='c3'))throw Error('Alias non configuré');
   const full=resolve(root,e.path),rel=relative(root,full);if(!rel||rel==='..'||rel.startsWith('../')||isAbsolute(rel)||await realpath(full)!==full||!full.toLowerCase().endsWith('.wav'))throw Error('Chemin interdit');
   const st=await stat(full);if(!st.isFile()||st.size>8*1024*1024)throw Error('WAV invalide');
   const bytes=await readFile(full);if('az_'+sha(bytes)!==e.id)throw Error('SHA-256 différent');
   instruments[alias]={id:e.id,root:alias==='piano'?'c3':undefined,b64:bytes.toString('base64')};
  }catch(e){instrumentErrors[alias]=e.message;}
 }
}catch(e){for(const alias of ['bd','sd','hh','cp','piano'])instrumentErrors[alias]=e.message;}
const header={type:'run',format:'sonic-audio-qualification-v1',date:new Date().toISOString(),bundleSha256:sha(bundle),corpusSha256:sha(JSON.stringify(data.rows)),start,limit,edition:semantic?'native-v4-candidates':native?'native-v3':'historical',selected:rows.map(x=>x.row.id),retrySource:retryPath?{path:retryPath,bundleSha256:retry[0].bundleSha256}:null,cycles:quick?null:cycles,mode:quick?'quick':'deep',listen,instruments:Object.fromEntries(Object.entries(instruments).map(([k,v])=>[k,{id:v.id,root:v.root}])),instrumentErrors};
try{await writeFile(output,JSON.stringify(header)+'\n',{flag:'wx',mode:0o600});}catch(e){if(e.code==='EEXIST')throw Error('Rapport existant : choisir un autre --out (aucun écrasement)');throw e;}
const record=async row=>{await appendFile(output,JSON.stringify(row)+'\n');console.log(row.index+'/'+data.rows.length,row.id,row.status,row.peak??'',row.reason??'');};
const probe="<script>\nconst send=m=>parent.postMessage(m,'*');\naddEventListener('error',e=>send({probe:'error',message:e.message}));\naddEventListener('unhandledrejection',e=>send({probe:'error',message:String(e.reason)}));\nconst connect=AudioNode.prototype.connect,meters=new Map();\nAudioNode.prototype.connect=function(destination,...args){\n if(destination instanceof AudioDestinationNode){let m=meters.get(this.context);if(!m){const a=this.context.createAnalyser();a.fftSize=2048;m={a,data:new Float32Array(a.fftSize)};meters.set(this.context,m);connect.call(a,destination);}return connect.call(this,m.a,...args);}\n return connect.call(this,destination,...args);\n};\naddEventListener('message',e=>{if(e.source!==parent||e.data?.probe!=='recipe')return;\n if(e.data.action==='stop'){document.getElementById('stop').click();return;}\n const editor=document.querySelector('[data-score]:not([hidden]) textarea'),bpm=document.querySelector('[aria-label=\"Tempo global\"]');\n if(!editor||!bpm)throw Error('Interface moteur absente');\n bpm.value=String(e.data.bpm);editor.value=e.data.code;document.getElementById('update').click();\n});\nsetInterval(()=>{let peak=0,rms=0,finite=true;\n for(const {a,data} of meters.values()){a.getFloatTimeDomainData(data);let sum=0;for(const x of data){if(!Number.isFinite(x)){finite=false;continue;}peak=Math.max(peak,Math.abs(x));sum+=x*x;}rms=Math.max(rms,Math.sqrt(sum/data.length));}\n send({probe:'measure',peak,rms,finite,events:Number(document.querySelector('.sonic-events')?.dataset.recorded||0),status:document.getElementById('status')?.textContent});\n},25);\n</script>";
const html=bundle.replace('</head>',probe+'</head>');
const page="<!doctype html><meta charset=\"utf-8\"><iframe sandbox=\"allow-scripts\" allow=\"autoplay\" width=\"1000\" height=\"700\"></iframe><script>const config=CONFIG;let frame=document.querySelector(\"iframe\");window.reset=()=>{const next=frame.cloneNode(false);next.removeAttribute(\"srcdoc\");window.ready=false;window.samples=[];window.errors=[];next.srcdoc=config.html;frame.replaceWith(next);frame=next;};window.send=m=>frame.contentWindow.postMessage(m,\"*\");addEventListener(\"message\",e=>{if(e.source!==frame.contentWindow)return;const m=e.data;if(m.type===\"ready\")window.ready=true;if(m.probe===\"measure\"){window.samples.push(m);if(window.samples.length>5000)window.samples.shift();}if(m.probe===\"error\"&&window.errors.length<100)window.errors.push(String(m.message));if(m.type===\"sample-request\"){const a=m.action===\"resolve-alias\"&&Object.hasOwn(config.instruments,m.alias)&&config.instruments[m.alias];const fields={channel:\"sonic-v2\",type:\"sample-response\",id:m.id,ok:!!a};if(a){fields.soundId=a.id;fields.root=a.root;fields.bytes=Uint8Array.from(atob(a.b64),c=>c.charCodeAt(0)).buffer;}else fields.message=\"Instrument local absent\";e.source.postMessage(fields,\"*\");}});reset();</script>".replace('CONFIG',()=>JSON.stringify({html,instruments}).replace(/</g,'\\u003c'));
const dir=await mkdtemp(join(tmpdir(),'sonic-qualification-'));
await writeFile(join(dir,'test.html'),page,{mode:0o600});
const counts={};
const chrome=spawn(process.env.CHROME_BIN||'google-chrome',['--headless','--disable-dev-shm-usage',...(listen?[]:['--mute-audio']),'--disable-background-networking','--autoplay-policy=no-user-gesture-required','--remote-debugging-port=0','--user-data-dir='+join(dir,'profile'),'--window-size=1200,900',pathToFileURL(join(dir,'test.html')).href],{stdio:['ignore','ignore','pipe']});
let ws;
const wait=ms=>new Promise(r=>setTimeout(r,ms));
try{
 const endpoint=await new Promise((resolve,reject)=>{let log='';const timer=setTimeout(()=>reject(Error('Chrome indisponible : '+log)),15000);chrome.once('error',e=>{clearTimeout(timer);reject(e);});chrome.once('exit',code=>{clearTimeout(timer);reject(Error('Chromium arrêté : '+code));});chrome.stderr.on('data',b=>{log=(log+b).slice(-16000);const m=log.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)/);if(m){clearTimeout(timer);resolve('http://127.0.0.1:'+m[1]);}});});
 const tabs=await (await fetch(endpoint+'/json/list')).json();
 ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject;});
 let id=0;const requests=new Map();
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(requests.has(m.id)){const {resolve,reject}=requests.get(m.id);clearTimeout(requests.get(m.id).timer);requests.delete(m.id);m.error?reject(Error(JSON.stringify(m.error))):resolve(m.result);}};
 function call(method,params={}){return new Promise((resolve,reject)=>{const n=++id;const timer=setTimeout(()=>{requests.delete(n);reject(Error('CDP timeout '+method));},10000);requests.set(n,{resolve,reject,timer});ws.send(JSON.stringify({id:n,method,params}));});}
 async function evaluate(expression){const r=await call('Runtime.evaluate',{expression,returnByValue:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value;}
 async function until(expr,timeout=15000){const end=Date.now()+timeout;while(Date.now()<end){if(await evaluate(expr))return;await wait(quick?50:150);}throw Error('Timeout '+expr+' '+JSON.stringify(await evaluate('({errors:window.errors,last:window.samples?.at(-1)})')));}
 await call('Network.enable');await call('Network.setBlockedURLs',{urls:['http://*','https://*']});
 await until('window.ready===true');
 let reuse=false,used=0;
 for(let i=0;i<rows.length;i++){
  const {row,index}=rows[i],result={type:'recipe',index,id:row.id,title:row.title,bpm:row.bpm,codeSha256:sha(row.code)};
  try{validateGeneratedCode(row.code);}catch(e){result.status='syntax-review';result.reason=e.message;}
  if(!result.status){const missing=requiredAliases(row.code).filter(a=>!instruments[a]);if(missing.length){result.status='instrument-review';result.reason=missing.map(a=>a+': '+instrumentErrors[a]).join('; ');}}
  if(!result.status){
   try{
    if(!Number.isFinite(row.bpm)||row.bpm<20||row.bpm>300)throw Error('Tempo hors profil');
    if(!quick||!reuse||used>=20){await evaluate('window.reset();true');await until('window.ready===true');used=0;}
    reuse=false;used++;
    await evaluate('window.samples=[];window.errors=[];true');
    await evaluate('window.samples=[];window.errors=[];window.send('+JSON.stringify({probe:'recipe',code:row.code,bpm:row.bpm})+');true');
    await until('window.samples.some(s=>s.status?.includes("code évalué")||s.status?.startsWith("Audio :"))');
    if(quick){
     // Dépistage seulement : au moins 600 ms, maximum un cycle (borné à 3 s).
     const deadline=Date.now()+Math.min(3000,Math.ceil(240000/row.bpm));
     await wait(600);
     while(Date.now()<deadline&&!await evaluate('window.samples.some(s=>s.status?.includes("code évalué")&&s.peak>.0001&&s.events>0)'))await wait(100);
    }else await wait(Math.ceil(cycles*240000/row.bpm));
    const played=await evaluate('window.samples');
    await evaluate('window.samples=[];window.send({probe:"recipe",action:"stop"});true');
    await wait(quick?450:1500);
    const stopped=await evaluate(quick?'window.samples.slice(-10)':'window.samples.slice(-30)'),errors=await evaluate('window.errors');
    Object.assign(result,summarize(played,stopped,errors));
    reuse=quick&&result.status==='signal-pass';
    if(quick&&result.status==='signal-pass')result.status='quick-pass';
   }catch(e){result.status='runtime-review';result.reason=e.message;try{await evaluate('window.send({probe:"recipe",action:"stop"});true');}catch{}}
  }
  counts[result.status]=(counts[result.status]||0)+1;await record(result);
 }
 await appendFile(output,JSON.stringify({type:'summary',counts,total:rows.length})+'\n');
 console.log(JSON.stringify({output,counts},null,2));
 if(Object.keys(counts).some(k=>k!==(quick?'quick-pass':'signal-pass')))process.exitCode=2;
}finally{ws?.close();chrome.kill();await wait(500);await rm(dir,{recursive:true,force:true});}
