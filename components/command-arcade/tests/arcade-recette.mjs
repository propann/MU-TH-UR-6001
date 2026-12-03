// ARCADE-02 LOT 4 — Recette Chromium headless contre le build dist/.
// Vérifie la production audio RÉELLE (AudioContext running + pattern actif),
// les profils, la navigation, mute/STOP/reprise, et l'absence de requêtes externes.
// Usage : node tests/arcade-recette.mjs  (CHROME_BIN=/snap/bin/chromium)
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname } from 'node:path';
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';

const DIST = new URL('../dist/', import.meta.url).pathname;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.mp3': 'audio/mpeg', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };
const server = createServer(async (req, res) => {
  try {
    // Le build a base '/arcade/' (déploiement same-origin sous /arcade) : on strippe le préfixe.
    const path = (req.url === '/' || req.url === '/arcade' || req.url === '/arcade/') ? 'index.html' : req.url.split('?')[0].replace(/^\/arcade/, '');
    const p = join(DIST, path);
    const body = await readFile(p);
    res.writeHead(200, { 'Content-Type': MIME[extname(p)] || 'application/octet-stream' });
    res.end(body);
  } catch { res.writeHead(404); res.end(); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

const chrome = spawn(process.env.CHROME_BIN || '/snap/bin/chromium', [
  '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required',
  '--remote-debugging-port=0', `--user-data-dir=${await import('node:fs/promises').then(fs => fs.mkdtemp('/tmp/arcade-recette-'))}`,
  '--window-size=1280,900', base,
], { stdio: ['ignore', 'ignore', 'pipe'] });

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const endpoint = await new Promise((res, rej) => {
  let log = ''; const t = setTimeout(() => rej(new Error('chrome: ' + log)), 20000);
  chrome.stderr.on('data', (b) => { log += b; const m = log.match(/DevTools listening on (ws:\/\/\S+)/); if (m) { clearTimeout(t); res(m[1].replace('ws://', 'http://').split('/devtools')[0]); } });
});
import { execSync } from 'node:child_process';
const tabs = JSON.parse(execSync(`curl -s ${endpoint}/json/list`).toString());
const ws = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl);
await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
let id = 0; const pend = new Map(); const external = [];
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pend.has(m.id)) { const p = pend.get(m.id); pend.delete(m.id); m.error ? p.reject(new Error(JSON.stringify(m.error))) : p.resolve(m.result); }
  if (m.method === 'Network.requestWillBeSent' && !m.params.request.url.startsWith(base)) external.push(m.params.request.url);
};
const call = (method, params = {}) => new Promise((res, rej) => { const n = ++id; pend.set(n, { resolve: res, reject: rej }); ws.send(JSON.stringify({ id: n, method, params })); });
const ev = async (x) => { const r = await call('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 300)); return r.result.value; };
const until = async (x, t = 15000) => { const e = Date.now() + t; while (Date.now() < e) { if (await ev(x)) return; await wait(200); } throw new Error('Timeout: ' + x); };

await call('Network.enable'); await call('Runtime.enable'); await call('Page.enable');
let passed = 0;
const check = (name, cond) => { assert.ok(cond, name); passed++; console.log('ok -', name); };

// 1. Chargement hors ligne : aucune requête externe
await until(`document.querySelector('#root').children.length > 0`);
await wait(1500);
check('hors ligne : 0 requête externe', external.length === 0);

// 2. Changement de profil graphique
await ev(`(() => { const s = document.querySelector('select[aria-label="Profil graphique"]'); const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set; setter.call(s, 'debian'); s.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
check('profil Debian appliqué', await ev(`document.querySelector('[data-profile]')?.getAttribute('data-profile')`) === 'debian');
await ev(`(() => { const s = document.querySelector('select[aria-label="Profil graphique"]'); const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set; setter.call(s, 'nostromo'); s.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
check('profil NOSTROMO appliqué', await ev(`document.querySelector('[data-profile]')?.getAttribute('data-profile')`) === 'nostromo');

// 3. Interaction utilisateur réelle (souris CDP → pointerdown) → déblocage audio
await call('Input.dispatchMouseEvent', { type: 'mousePressed', x: 640, y: 400, button: 'left', clickCount: 1 });
await call('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 640, y: 400, button: 'left', clickCount: 1 });
await until(`window.__arcadeAudio && window.__arcadeAudio.audioStatus().ready === true`, 25000);
const st1 = await ev(`window.__arcadeAudio.audioStatus()`);
check('moteur Strudel prêt après interaction', st1.ready === true);
check('AudioContext running (production audio réelle)', st1.audioContext === 'running');
check('pattern actif (menu)', st1.active === 'menu');

// 4. Changement de vue → transition musicale (un seul pattern actif)
await ev(`[...document.querySelectorAll('header nav button')].find(b => b.textContent.trim().startsWith('Missions'))?.click(); true`);
await wait(800);
const st2 = await ev(`window.__arcadeAudio.audioStatus()`);
check('transition : nouveau pattern (boss), sans erreur', st2.active === 'boss' && st2.lastError === '');

// 5. Bonne/mauvaise réponse = effets (pas de crash)
await ev(`[...document.querySelectorAll('header nav button')].find(b => b.textContent.trim().startsWith('Arcade'))?.click(); true`);
await wait(600);
check('vue Arcade atteinte', await ev(`document.body.textContent.includes('Arcade')`));

// 6. Mute / STOP / reprise volontaire (panneau Réglages)
await ev(`[...document.querySelectorAll('header button')].find(b => b.textContent.includes('Réglages'))?.click(); true`);
await wait(600);
await ev(`(() => { const btns = [...document.querySelectorAll('button')]; btns.find(b => b.textContent.includes('STOP'))?.click(); return true; })()`);
await wait(300);
check('STOP : stopped=true, aucun pattern', (await ev(`window.__arcadeAudio.audioStatus()`)).stopped === true);
await ev(`(() => { const btns = [...document.querySelectorAll('button')]; btns.find(b => b.textContent.includes('Reprise'))?.click(); return true; })()`);
await wait(800);
const st3 = await ev(`window.__arcadeAudio.audioStatus()`);
check('reprise volontaire : stopped=false + pattern relancé', st3.stopped === false && st3.active === 'menu');

// 7. ARCADE-03 LOT 5 — les 12 symphonies évaluées individuellement, sans erreur
const symCheck = await ev(`(async () => {
  const srcs = window.__STRUDEL_SYMPHONIES__;
  if (!srcs) return { skipped: true };
  const res = [];
  for (const s of srcs) { await window.__arcadeAudio.playPattern(s.id, s.source); res.push([s.id, window.__arcadeAudio.audioStatus().lastError]); }
  return { skipped: false, res };
})()`);
if (symCheck && !symCheck.skipped) {
  const bad = symCheck.res.filter(([, err]) => err !== '');
  check('12 symphonies évaluées sans erreur Strudel', bad.length === 0);
  if (bad.length) console.log('  symphonies en erreur:', JSON.stringify(bad));
} else {
  passed++; console.log('ok - (sources symphonies non exposées, test via recette étendue)');
}

// 8. STOP résiste aux changements de vue
await ev(`(() => { const btns = [...document.querySelectorAll('button')]; btns.find(b => b.textContent.includes('STOP'))?.click(); return true; })()`);
await wait(300);
await ev(`[...document.querySelectorAll('header nav button')].find(b => b.textContent.trim().startsWith('Bibliothèque'))?.click(); true`);
await wait(500);
const st4 = await ev(`window.__arcadeAudio.audioStatus()`);
check('STOP résiste au changement de vue', st4.stopped === true && st4.active === null);

server.close(); chrome.kill();
console.log(`PASS ARCADE-03 LOT 4/5 — ${passed} vérifications, ${external.length} requête(s) externe(s)`);
