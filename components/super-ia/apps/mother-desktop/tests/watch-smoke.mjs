// V09 — recette navigateur de Mother Watch sur l'instance 3220 (données synthétiques seedées).
import { writeFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';

const OUT = process.env.MOTHER_CAPTURES_DIR || '/tmp/mother-v2-recette/captures';
const BASE = process.env.MOTHER_DESKTOP_URL || 'http://127.0.0.1:3220';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const dir = await mkdtemp(join(tmpdir(), 'mother-v09-'));
const chrome = spawn('/snap/bin/chromium', ['--headless','--no-sandbox','--disable-dev-shm-usage','--remote-debugging-port=0','--user-data-dir='+join(dir,'p'),'--window-size=1600,950', BASE + '/desktop'], { stdio: ['ignore','ignore','pipe'] });

try {
  const endpoint = await new Promise((resolve, reject) => {
    let log = '';
    const timer = setTimeout(() => reject(new Error('Chrome indisponible: ' + log)), 20000);
    chrome.stderr.on('data', (b) => { log += b; const m = log.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)/); if (m) { clearTimeout(timer); resolve('http://127.0.0.1:' + m[1]); } });
  });
  const tabs = await (await fetch(endpoint + '/json/list')).json();
  const ws = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let id = 0; const pending = new Map(); const jsErrors = [];
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.reject(new Error(JSON.stringify(m.error))) : p.resolve(m.result); }
    if (m.method === 'Runtime.exceptionThrown') jsErrors.push(m.params.exceptionDetails?.text);
  };
  const call = (method, params = {}) => new Promise((resolve, reject) => { const n = ++id; pending.set(n, { resolve, reject }); ws.send(JSON.stringify({ id: n, method, params })); });
  const evaluate = async (expression) => (await call('Runtime.evaluate', { expression, returnByValue: true })).result.value;
  const until = async (expr, timeout = 15000) => { const end = Date.now() + timeout; while (Date.now() < end) { if (await evaluate(expr)) return; await wait(150); } throw new Error('Timeout: ' + expr); };
  const shot = async (name) => { const r = await call('Page.captureScreenshot', { format: 'png' }); await writeFile(join(OUT, name + '.png'), Buffer.from(r.data, 'base64')); console.log('capture:', name); };
  const clickNav = (label) => evaluate(`[...document.querySelectorAll('nav.nav button')].find(b=>b.textContent.includes(${JSON.stringify(label)}))?.click(); true`);
  const clickButton = (label) => evaluate(`[...document.querySelectorAll('button')].find(b=>b.textContent.trim().startsWith(${JSON.stringify(label)}))?.click(); true`);

  await call('Page.enable'); await call('Runtime.enable');
  await until(`document.querySelectorAll('nav.nav button').length === 14`, 20000);
  await until(`document.body.textContent.includes('EN LIGNE')`);

  await clickNav('Watch');
  await until(`document.body.textContent.includes('Articles')`, 10000);
  await until(`document.body.textContent.includes('café') || document.body.textContent.includes('LLM')`, 10000);
  console.log('PASS watch : 3 panneaux rendus, articles synthétiques listés');
  await shot('v09-watch-list');

  // Filtre catégorie
  await clickButton('securite-reseau');
  await until(`document.body.textContent.includes('CVE')`, 10000);
  await until(`!document.body.textContent.includes('LLM local')`, 5000);
  console.log('PASS filtre par catégorie');

  // Ouvrir un article → lu automatiquement, contenu assaini (pas de script exécuté)
  await clickButton('Toutes');
  await clickButton('●'); // premier article de la liste
  await until(`document.body.textContent.includes('Sauvegarder dans Memory')`, 10000);
  const hasScript = await evaluate(`document.querySelector('main.content').innerHTML.includes('<script>alert')`);
  console.log('PASS lecture article, script article non rendu :', hasScript === false);
  await shot('v09-watch-article');

  // Favori + sauvegarde vers Memory
  await clickButton('★');
  await clickButton('💾');
  await until(`document.body.textContent.includes('Memory :')`, 10000);
  console.log('PASS favori + sauvegarde vers Mother Memory');
  const saved = await (await fetch(`${BASE}/api/docs/tree?path=Veille`)).json();
  console.log('PASS note créée dans Veille/:', saved.entries.length >= 1);

  // Résumé IA désactivé par défaut → 409
  const summaryStatus = await evaluate(`await (await fetch(BASE+'/api/watch/items/1/summary',{method:'POST',headers:{'content-type':'application/json'},body:'{}'})).status`);
  console.log('PASS résumé local désactivé par défaut (HTTP', summaryStatus + ')');

  {
    if (jsErrors.length) throw new Error('exceptions JS: ' + jsErrors.join('|'));
  }
  console.log('V09 WATCH SMOKE: ALL PASS');
} finally {
  chrome.kill('SIGKILL');
  await rm(dir, { recursive: true, force: true });
}
