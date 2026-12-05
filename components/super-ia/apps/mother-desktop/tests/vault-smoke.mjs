import { writeFile, mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
const OUT = process.env.MOTHER_CAPTURES_DIR || '/tmp/mother-v2-recette/captures';
const BASE = process.env.MOTHER_DESKTOP_URL || 'http://127.0.0.1:3220';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const dir = await mkdtemp(join(tmpdir(), 'v08b-'));
const chrome = spawn('/snap/bin/chromium', ['--headless','--no-sandbox','--disable-dev-shm-usage','--remote-debugging-port=0','--user-data-dir='+join(dir,'p'),'--window-size=1600,950', BASE + '/desktop'], { stdio: ['ignore','ignore','pipe'] });
try {
  const endpoint = await new Promise((res, rej) => { let log=''; const t=setTimeout(()=>rej(new Error(log)),20000); chrome.stderr.on('data',b=>{log+=b; const m=log.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)/); if(m){clearTimeout(t);res('http://127.0.0.1:'+m[1]);}}); });
  const tabs = await (await fetch(endpoint+'/json/list')).json();
  const ws = new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);
  await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
  let id=0; const pend=new Map(); const jsErr=[];
  ws.onmessage=e=>{const m=JSON.parse(e.data); if(m.id&&pend.has(m.id)){const p=pend.get(m.id);pend.delete(m.id);m.error?p.reject(new Error(JSON.stringify(m.error))):p.resolve(m.result);} if(m.method==='Runtime.exceptionThrown')jsErr.push(m.params.exceptionDetails?.text);};
  const call=(m,p={})=>new Promise((res,rej)=>{const n=++id;pend.set(n,{resolve:res,reject:rej});ws.send(JSON.stringify({id:n,method:m,params:p}));});
  const ev=async(x)=>{const r=await call('Runtime.evaluate',{expression:x,returnByValue:true}); if(r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0,200)); return r.result.value;};
  const until=async(x,t=15000)=>{const e=Date.now()+t; while(Date.now()<e){if(await ev(x))return; await wait(150);} throw new Error('Timeout '+x);};
  const shot=async(n)=>{const r=await call('Page.captureScreenshot',{format:'png'}); await writeFile(join(OUT,n+'.png'),Buffer.from(r.data,'base64')); console.log('capture:',n);};
  await call('Page.enable'); await call('Runtime.enable');
  await until(`document.querySelectorAll('nav.nav button').length>=14`,20000);
  await until(`document.body.textContent.includes('EN LIGNE')`);
  await ev(`[...document.querySelectorAll('nav.nav button')].find(b=>b.textContent.includes('Memory'))?.click(); true`);
  await until(`document.body.textContent.includes('Coffre :')`,10000);
  // Monter un coffre synthétique frais via l'API, puis le sélectionner dans l'UI
  const synth = join(dir, 'coffre-synth');
  await mkdir(join(synth, 'Projets'), { recursive: true });
  await mkdir(join(synth, 'Attachments'), { recursive: true });
  await writeFile(join(synth, 'Accueil.md'), '# Accueil\n\nVoir [[Projets/Alpha]].\n');
  await writeFile(join(synth, 'Projets', 'Alpha.md'), '# Alpha\n\nLien [[Accueil]] et image :\n\n![schéma](Attachments/schema.png)\n');
  await writeFile(join(synth, 'Attachments', 'schema.png'), Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  const mounted = await (await fetch(BASE + '/api/vaults/mount', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ path: synth, name: 'Coffre synthétique' }) })).json();
  await fetch(BASE + `/api/vaults/${mounted.vault.id}/scan`, { method: 'POST' });
  // Forcer un aller-retour sur "memory" pour rafraîchir la liste des coffres, puis sélectionner le nouveau.
  const setSel = (v) => ev(`(() => { const s = [...document.querySelectorAll('select')].find(x=>x.parentElement?.textContent.includes('Coffre')); const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value').set; setter.call(s, '${v}'); s.dispatchEvent(new Event('change',{bubbles:true})); return true; })()`);
  if (mounted.vault.id !== 'memory') { await setSel('memory'); await wait(800); }
  await until(`(() => { const s=[...document.querySelectorAll('select')].find(x=>x.parentElement?.textContent.includes('Coffre')); return s && [...s.options].some(o=>o.value==='${mounted.vault.id}'); })()`,10000);
  await setSel(mounted.vault.id);
  await until(`(() => { const s=[...document.querySelectorAll('select')].find(x=>x.parentElement?.textContent.includes('Coffre')); return s && s.value==='${mounted.vault.id}'; })()`,10000);
  console.log('PASS montage synthétique via UI, select =', await ev(`(() => { const s=[...document.querySelectorAll('select')].find(x=>x.parentElement?.textContent.includes('Coffre')); return s?s.value:'none'; })()`));
  await until(`document.body.textContent.includes('lecture seule')`,10000);
  console.log('sel value:', await ev(`(() => { const s = [...document.querySelectorAll('select')].find(x=>x.parentElement?.textContent.includes('Coffre')); return s ? s.value : 'none'; })()`)); await until(`document.body.textContent.includes('Accueil.md')`,10000);
  console.log('PASS sélecteur de coffre : coffre synthétique monté, badge lecture seule, fichiers listés');
  // Ouvrir Alpha.md (dossier Projets à déplier)
  await ev(`[...document.querySelectorAll('button')].find(b=>b.textContent.includes('Projets'))?.click(); true`);
  await until(`document.body.textContent.includes('Alpha.md')`,5000);
  await ev(`[...document.querySelectorAll('button')].find(b=>b.textContent.includes('Alpha.md'))?.click(); true`);
  await until(`document.body.textContent.includes('Backlinks')`,10000);
  await until(`!!document.querySelector('textarea.doc-editor')`,5000);
  const saveDisabled = await ev(`[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Enregistrer')?.disabled`);
  console.log('PASS note du coffre monté : backlinks affichés, bouton Enregistrer désactivé =', saveDisabled);
  // Aperçu : image résolue via attachment
  await ev(`[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Aperçu')?.click(); true`);
  await until(`!!document.querySelector('img[src*="/api/docs/attachment"]')`,5000);
  console.log('PASS aperçu : image relative résolue via /api/docs/attachment');
  await shot('v08b-vault-connect');
  if (jsErr.length) throw new Error('exceptions JS: '+jsErr.join('|'));
  console.log('V08B VAULT SMOKE: ALL PASS');
} finally { chrome.kill('SIGKILL'); await rm(dir,{recursive:true,force:true}); }
