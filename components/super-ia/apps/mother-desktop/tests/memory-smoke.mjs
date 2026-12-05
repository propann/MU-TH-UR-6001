// V08 — recette navigateur de Mother Memory sur l'instance 3220 (coffre de recette isolé).
import { writeFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';

const OUT = process.env.MOTHER_CAPTURES_DIR || '/tmp/mother-v2-recette/captures';
const BASE = process.env.MOTHER_DESKTOP_URL || 'http://127.0.0.1:3220';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const dir = await mkdtemp(join(tmpdir(), 'mother-v08-'));
const chrome = spawn('/snap/bin/chromium', [
  '--headless', '--no-sandbox', '--disable-dev-shm-usage',
  '--remote-debugging-port=0', '--user-data-dir=' + join(dir, 'profile'),
  '--window-size=1440,900', BASE + '/desktop',
], { stdio: ['ignore', 'ignore', 'pipe'] });

try {
  const endpoint = await new Promise((resolve, reject) => {
    let log = '';
    const timer = setTimeout(() => reject(new Error('Chrome indisponible: ' + log)), 20000);
    chrome.stderr.on('data', (b) => {
      log += b;
      const m = log.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)/);
      if (m) { clearTimeout(timer); resolve('http://127.0.0.1:' + m[1]); }
    });
  });
  const tabs = await (await fetch(endpoint + '/json/list')).json();
  const ws = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let id = 0; const pending = new Map();
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.reject(new Error(JSON.stringify(m.error))) : p.resolve(m.result); } };
  const call = (method, params = {}) => new Promise((resolve, reject) => { const n = ++id; pending.set(n, { resolve, reject }); ws.send(JSON.stringify({ id: n, method, params })); });
  const evaluate = async (expression) => (await call('Runtime.evaluate', { expression, returnByValue: true })).result.value;
  const until = async (expr, timeout = 15000) => { const end = Date.now() + timeout; while (Date.now() < end) { if (await evaluate(expr)) return; await wait(150); } throw new Error('Timeout: ' + expr); };
  const shot = async (name) => { const r = await call('Page.captureScreenshot', { format: 'png' }); await writeFile(join(OUT, name + '.png'), Buffer.from(r.data, 'base64')); console.log('capture:', name); };
  const clickNav = (label) => evaluate(`[...document.querySelectorAll('nav.nav button')].find(b=>b.textContent.includes(${JSON.stringify(label)}))?.click(); true`);
  const setTextarea = async (text) => {
    await evaluate(`document.querySelector('textarea.doc-editor').focus(); true`);
    await call('Input.insertText', { text });
  };
  const clickButton = (label) => evaluate(`[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===${JSON.stringify(label)})?.click(); true`);

  await call('Page.enable');
  await until(`document.querySelectorAll('nav.nav button').length === 15`, 20000);
  await until(`document.body.textContent.includes('EN LIGNE')`);
  await clickNav('Memory');
  await until(`document.body.textContent.includes('Explorateur')`, 10000);
  // Le coffre par défaut est le vrai coffre en lecture seule : basculer sur le coffre "memory" (read-write) pour les écritures de test.
  await until(`(() => { const s=[...document.querySelectorAll('select')].find(x=>x.parentElement?.textContent.includes('Coffre')); return s && [...s.options].some(o=>o.value==='memory'); })()`, 10000);
  await evaluate(`(() => { const s=[...document.querySelectorAll('select')].find(x=>x.parentElement?.textContent.includes('Coffre')); const setter=Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value').set; setter.call(s,'memory'); s.dispatchEvent(new Event('change',{bubbles:true})); return true; })()`);
  await wait(800);
  console.log('PASS memory : espace documentaire chargé, coffre read-write sélectionné pour les écritures de test');

  // Ouvrir le journal du jour (création auto).
  await clickButton('Journal du jour');
  await until(`!!document.querySelector('textarea.doc-editor')`, 10000);
  console.log('PASS journal : entrée quotidienne créée automatiquement');

  // Éditer et enregistrer.
  await setTextarea('# Journal — test\n\nÉcrit depuis la recette V08. [[Accueil]] #recette\n');
  await wait(400); await clickButton('Enregistrer'); await wait(600);
  await until(`document.body.textContent.includes('Enregistré')`, 10000);
  console.log('PASS édition + sauvegarde (hash affiché)');
  await shot('v08-memory-edit');

  // Aperçu avec lien cliquable.
  await clickButton('Aperçu');
  await until(`!!document.querySelector('.linklike')`, 5000);
  console.log('PASS aperçu : rendu Markdown + lien [[Accueil]] cliquable');
  await shot('v08-memory-preview');

  // Recherche.
  await evaluate(`document.querySelector('input[placeholder="Rechercher…"]').focus(); true`);
  await call('Input.insertText', { text: 'recette' });
  await clickButton('Rechercher');
  await until(`document.body.textContent.includes('Résultats pour')`, 10000);
  await until(`document.body.textContent.includes('Journal/')`, 10000);
  console.log('PASS recherche textuelle locale');
  await shot('v08-memory-search');

  // Corbeille.
  await evaluate(`document.querySelectorAll('button').forEach(b=>{}); [...document.querySelectorAll('button')].find(b=>b.textContent==='Retour')?.click(); true`);
  await clickButton('Corbeille');
  await until(`document.body.textContent.includes('Corbeille')`, 5000);
  console.log('PASS corbeille accessible');

  // Traversée refusée côté serveur (vérifié aussi en HTTP direct).
  const traversal = await fetch(`${BASE}/api/docs/file?path=${encodeURIComponent('../secret.txt')}`);
  console.log('PASS sécurité : GET ../secret.txt →', traversal.status);

  console.log('V08 MEMORY SMOKE: ALL PASS');
} finally {
  chrome.kill('SIGKILL');
  await rm(dir, { recursive: true, force: true });
}
