// GAMMA-02 LOT 07 — Recette Chromium headless contre le build dist/ (Mother Arcade Center V2).
// Vérifie : sélecteur 2x2, lancement/fermeture de Command Arcade, file NEXT,
// pause, retour au sélecteur sans son résiduel, 0 requête externe (hors ligne).
// Usage : node tests/arcade-recette.mjs  (CHROME_BIN=/snap/bin/chromium)
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';

const DIST = fileURLToPath(new URL('../dist/', import.meta.url));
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

const chrome = spawn(process.env.CHROME_BIN || (process.platform === 'win32' ? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe' : '/snap/bin/chromium'), [
  '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required',
  '--remote-debugging-port=0', `--user-data-dir=${await mkdtemp(join(tmpdir(), 'arcade-recette-'))}`,
  `--window-size=${process.env.WINDOW_SIZE || '1366,768'}`, base,
], { stdio: ['ignore', 'ignore', 'pipe'] });

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const endpoint = await new Promise((res, rej) => {
  let log = ''; const t = setTimeout(() => rej(new Error('chrome: ' + log)), 20000);
  chrome.stderr.on('data', (b) => { log += b; const m = log.match(/DevTools listening on (ws:\/\/\S+)/); if (m) { clearTimeout(t); res(m[1].replace('ws://', 'http://').split('/devtools')[0]); } });
});


const tabs = await fetch(`${endpoint}/json/list`).then(r => { if (!r.ok) throw Error(`CDP HTTP ${r.status}`); return r.json(); });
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

// 2. Mother Arcade Center : sélecteur 2x2 avec 4 systèmes
check('sélecteur : titre MOTHER ARCADE CENTER', await ev(`document.body.textContent.includes('MOTHER ARCADE CENTER')`));
for (const name of ['Command Arcade', 'Network Rescue', 'Game Boy / Color', 'Game Boy Advance']) {
  check(`tuile présente : ${name}`, await ev(`document.body.textContent.includes(${JSON.stringify(name)})`));
}
check('3 systèmes planifiés clairement signalés', await ev(`document.body.textContent.split('PLANIFIÉ').length - 1 >= 3`));
check('1 seul système disponible', await ev(`document.body.textContent.split('DISPONIBLE').length - 1 >= 1`));

// 3. Navigation clavier au sélecteur (flèches + Entrée lance Command Arcade)
await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
await until(`document.body.textContent.includes('Vaisseau TR9') || document.body.textContent.includes('Décoller')`);
check('lancement clavier de Command Arcade depuis le sélecteur', true);

// 4. Lancement du jeu et file NEXT visible (5 commandes par défaut)
await ev(`[...document.querySelectorAll('button')].find(b => b.textContent.includes('Décoller'))?.click(); true`);
await until(`!!document.querySelector('aside[aria-label^="Prochaines commandes"]')`);
const nextCount = await ev(`document.querySelectorAll('aside[aria-label^="Prochaines commandes"] li').length`);
check('file NEXT affichée avec 5 commandes par défaut', nextCount === 5);
check('NEXT : commande + description visibles', await ev(`(() => { const li = document.querySelector('aside[aria-label^="Prochaines commandes"] li'); return !!(li && li.querySelector('code') && li.querySelector('p')); })()`));

// 5. Pas de défilement pendant le combat à 1366x768
const tree = await ev(`(() => { const game = document.querySelector('main') && document.querySelector('main').firstElementChild; if (!game) return null; return [...game.children].map(c => ({cls: String(c.className).slice(0,70), h: Math.round(c.getBoundingClientRect().height), flex: getComputedStyle(c).flex, minh: getComputedStyle(c).minHeight, kids: [...c.children].map(k => String(k.className).slice(0,40) + '=' + Math.round(k.getBoundingClientRect().height))})); })()`);
console.log('  tree:', JSON.stringify(tree));
const scrollInfo = await ev(`(() => { try { const root = document.querySelector('#root > div'); const main = document.querySelector('main'); const game = main && main.firstElementChild; const cs = game ? getComputedStyle(game) : null; const cms = main ? getComputedStyle(main) : null; return {sh: document.documentElement.scrollHeight, ih: window.innerHeight, vh100: (function(){const d=document.createElement('div');d.style.cssText='height:100vh';document.body.appendChild(d);const h=d.getBoundingClientRect().height;d.remove();return h;})(), rootH: root && Math.round(root.getBoundingClientRect().height), mainH: main && Math.round(main.getBoundingClientRect().height), mainMinH: cms && cms.minHeight, mainDisplay: cms && cms.display, gameH: game && Math.round(game.getBoundingClientRect().height), gameMinH: cs && cs.minHeight, gameFlex: cs && cs.flex, kids: root ? [...root.children].map(c => c.tagName + ':' + Math.round(c.getBoundingClientRect().height) + ':' + getComputedStyle(c).position) : null}; } catch(e) { return {err: String(e)}; } })()`);
console.log('  scrollInfo:', JSON.stringify(scrollInfo));
check('pas de défilement en partie (hauteur page == viewport)', scrollInfo.sh <= scrollInfo.ih + 1);

// 6. Saisie clavier réelle : une frappe ne fait pas planter le moteur
await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'l', code: 'KeyL', windowsVirtualKeyCode: 76 });
await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'l', code: 'KeyL', windowsVirtualKeyCode: 76 });
await wait(400);
check('frappe clavier en partie sans erreur', await ev(`!document.querySelector('.error, [role="alert"]')`));

// 7. Pause via Échap puis reprise
await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
await wait(300);
check('pause affichée (overlay Pause)', await ev(`document.body.textContent.includes('Pause')`));

// 8. Retour au sélecteur via le bouton HUD : le jeu se démonte proprement
await ev(`[...document.querySelectorAll('button')].find(b => b.textContent.includes('Arcade Center'))?.click(); true`);
await wait(600);
check('retour au sélecteur', await ev(`document.body.textContent.includes('MOTHER ARCADE CENTER')`));
check('plus de panneau NEXT après retour', await ev(`!document.querySelector('aside[aria-label^="Prochaines commandes"]')`));
check('lecteur musical arrêté au retour (pas de lecture en cours)', await ev(`window.__arcadeSound__ && window.__arcadeSound__.music.getSnapshot().isPlaying === false`));

// 9. Relance depuis le sélecteur avec la souris (un seul jeu actif à la fois)
await ev(`[...document.querySelectorAll('button')].find(b => b.textContent.includes('Lancer'))?.click(); true`);
await until(`document.body.textContent.includes('Vaisseau TR9') || document.body.textContent.includes('Décoller')`);
check('relance souris de Command Arcade', true);

// 9b. Son : lecture musicale lancée EN JEU, puis arrêt propre au retour au sélecteur
await ev(`(() => { const bar = document.querySelector('.fixed.bottom-0'); if (bar) { const btn = bar.querySelector('button'); btn && btn.click(); } return true; })()`);
await wait(700);
const soundOn = await ev(`window.__arcadeSound__ ? window.__arcadeSound__.music.getSnapshot().isPlaying : null`);
check('son : lecture musicale active après gesture (isPlaying=true)', soundOn === true);
await ev(`[...document.querySelectorAll('header button')].find(b => b.textContent.includes('Mother Arcade'))?.click(); true`);
await wait(500);
check('son : musique arrêtée au retour au sélecteur', await ev(`window.__arcadeSound__.music.getSnapshot().isPlaying === false`));
// retour en jeu pour la suite des vérifications
await ev(`[...document.querySelectorAll('button')].find(b => b.textContent.includes('Lancer'))?.click(); true`);
await wait(500);

// 10. Navigation : Bibliothèque puis Arcade sans lien Entraînement/Missions/Logs
await ev(`[...document.querySelectorAll('header nav button')].find(b => b.textContent.trim() === 'Bibliothèque')?.click(); true`);
await wait(500);
check('Bibliothèque atteinte', await ev(`document.body.textContent.includes('Fiche Joueur')`));
for (const gone of ['Missions TSSR', 'Entraîner Commandes', 'Entraîner Raccourcis']) {
  check(`navigation retirée : ${gone}`, await ev(`!document.body.textContent.includes(${JSON.stringify(gone)})`));
}

server.close(); chrome.kill();
console.log(`PASS GAMMA-02 RECETTE V2 — ${passed} vérifications, ${external.length} requête(s) externe(s)`);
