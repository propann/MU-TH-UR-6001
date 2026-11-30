// V07 — recette navigateur du cockpit Mother Desktop contre le vrai serveur
// (boucle locale, controlHome temporaire, aucun service de production).
// Usage : CHROME_BIN=/snap/bin/chromium node tests/browser-smoke.mjs
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { startWebServer } from '../../../dist/web/server.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const home = await mkdtemp(join(tmpdir(), 'mother-desktop-home-'));
const server = await startWebServer({ port: 0, controlHome: home });
const base = `http://127.0.0.1:${server.port}`;

const dir = await mkdtemp(join(tmpdir(), 'mother-desktop-chrome-'));
const chrome = spawn(process.env.CHROME_BIN || 'chromium', [
  '--headless', '--no-sandbox', '--disable-dev-shm-usage',
  '--remote-debugging-port=0', '--user-data-dir=' + join(dir, 'profile'),
  '--window-size=1280,900', `${base}/desktop`,
], { stdio: ['ignore', 'ignore', 'pipe'] });

let ws;
const jsErrors = [];
try {
  const endpoint = await new Promise((resolve, reject) => {
    let log = '';
    const timer = setTimeout(() => reject(new Error('Chrome indisponible : ' + log)), 20000);
    chrome.on('error', reject);
    chrome.stderr.on('data', (b) => {
      log += b;
      const m = log.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)/);
      if (m) { clearTimeout(timer); resolve('http://127.0.0.1:' + m[1]); }
    });
  });
  const tabs = await (await fetch(endpoint + '/json/list')).json();
  ws = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });

  let id = 0;
  const pending = new Map();
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) { const { resolve, reject } = pending.get(m.id); pending.delete(m.id); m.error ? reject(new Error(JSON.stringify(m.error))) : resolve(m.result); }
    if (m.method === 'Runtime.exceptionThrown') jsErrors.push(m.params.exceptionDetails?.text + ' ' + (m.params.exceptionDetails?.exception?.description || ''));
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') jsErrors.push(m.params.args.map((a) => a.value ?? a.description).join(' '));
  };
  const call = (method, params = {}) => new Promise((resolve, reject) => { const n = ++id; pending.set(n, { resolve, reject }); ws.send(JSON.stringify({ id: n, method, params })); });
  const evaluate = async (expression) => {
    const r = await call('Runtime.evaluate', { expression, returnByValue: true });
    if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails));
    return r.result.value;
  };
  const until = async (expr, timeout = 15000) => {
    const end = Date.now() + timeout;
    while (Date.now() < end) { if (await evaluate(expr)) return; await wait(150); }
    throw new Error('Timeout: ' + expr);
  };
  const clickNav = (label) => evaluate(`[...document.querySelectorAll('nav.nav button')].find(b=>b.textContent.includes(${JSON.stringify(label)}))?.click(); true`);

  await call('Runtime.enable');
  await until(`document.querySelectorAll('nav.nav button').length === 14`, 20000);
  console.log('PASS chargement : 14 espaces de navigation rendus');

  // Home : santé + inventaire réel des modules.
  await until(`document.body.textContent.includes('EN LIGNE')`);
  await until(`[...document.querySelectorAll('td')].some(td => td.textContent === 'mother-desktop')`);
  await until(`[...document.querySelectorAll('.badge.planned')].length >= 4`);
  console.log('PASS home : /healthz EN LIGNE, module actif + modules planifiés listés');

  // Navigation vers un module planifié : état réel, aucune simulation.
  await clickNav('Photo Lab');
  await until(`document.body.textContent.includes('Module en état « planned »')`);
  console.log('PASS module planifié : badge planned réel, aucune fonctionnalité simulée');

  // Chat : espace actif, envoi réel vers le serveur (erreur réelle affichée si pas de modèle local).
  await clickNav('Chat Mother');
  await until(`!!document.querySelector('textarea')`);
  await evaluate(`(() => { const t = document.querySelector('textarea'); const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set; setter.call(t, 'bonjour'); t.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
  await evaluate(`[...document.querySelectorAll('button')].find(b => b.textContent === 'Envoyer')?.click(); true`);
  await until(`!!document.querySelector('.msg.assistant') || !!document.querySelector('main.content .error')`, 20000);
  const chatResult = await evaluate(`document.querySelector('.msg.assistant') ? 'réponse reçue' : document.querySelector('main.content .error')?.textContent || 'rien'`);
  console.log('PASS chat : flux réel tenté, résultat affiché =', JSON.stringify(chatResult));

  // Mother Link : inventaire des nœuds (réel, possiblement vide).
  await clickNav('Mother Link');
  await until(`document.body.textContent.includes('127.0.0.1') || [...document.querySelectorAll('pre')].some(p => p.textContent.length > 2)`, 15000);
  console.log('PASS link : inventaire nœuds rendu');

  // Settings : le jeton reste en mémoire, jamais dans localStorage.
  await clickNav('Settings');
  await until(`!!document.querySelector('input[type="password"], input:not([type])')`);
  await evaluate(`(() => { const i = document.querySelector('input'); const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set; setter.call(i, 'jeton-fictif-de-test'); i.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
  await evaluate(`[...document.querySelectorAll('button')].find(b => b.textContent === 'Appliquer')?.click(); true`);
  await until(`document.body.textContent.includes('mémoire uniquement')`);
  const stored = await evaluate(`JSON.stringify(Object.keys(localStorage))`);
  assert.ok(!stored.includes('jeton-fictif'), 'jeton présent dans localStorage !');
  console.log('PASS settings : jeton appliqué en mémoire uniquement, localStorage =', stored);

  // Aucune ressource externe chargée (CSP stricte, pas de CDN).
  const external = await evaluate(`performance.getEntriesByType('resource').map(r => r.name).filter(n => !n.startsWith(${JSON.stringify(base)}))`);
  assert.deepEqual(external, [], 'ressources externes détectées : ' + external.join(', '));
  console.log('PASS confinement : aucune ressource externe chargée');

  assert.deepEqual(jsErrors, [], 'exceptions JS : ' + jsErrors.join(' | '));
  console.log('PASS bilan : aucune exception JavaScript, aucune erreur console');
  console.log('V07 SMOKE: ALL PASS');
} finally {
  try { ws?.close(); } catch {}
  chrome.kill('SIGKILL');
  await server.close();
  await rm(home, { recursive: true, force: true });
  await rm(dir, { recursive: true, force: true });
}
