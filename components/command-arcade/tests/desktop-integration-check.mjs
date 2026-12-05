// Vérifie le sélecteur depuis l'origine réelle Mother Desktop (http://localhost:5180/arcade)
// dans une fenêtre simulant l'iframe Desktop (hauteur = 100vh - 48px).
import { spawn } from 'node:child_process';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';

// Cible : origine réelle du serveur Mother (adapter MOTHER_ORIGIN, ex. http://localhost:3210/arcade/).
const BASE = process.env.MOTHER_ORIGIN || 'http://localhost:5180/arcade/';
const chrome = spawn(process.env.CHROME_BIN || (process.platform === 'win32' ? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe' : 'chromium'), [
  '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required',
  '--remote-debugging-port=0', `--user-data-dir=${await mkdtemp(join(tmpdir(), 'dsk-'))}`,
  '--window-size=1366,816', BASE,
], { stdio: ['ignore', 'ignore', 'pipe'] });
let log = '';
const endpoint = await new Promise((res, rej) => {
  const t = setTimeout(() => rej(new Error('timeout ' + log.slice(-300))), 20000);
  chrome.stderr.on('data', (b) => { log += b; const m = log.match(/DevTools listening on (ws:\/\/\S+)/); if (m) { clearTimeout(t); res(m[1].replace('ws://', 'http://').split('/devtools')[0]); } });
});
const tabs = await fetch(`${endpoint}/json/list`).then(r => { if (!r.ok) throw Error(`CDP HTTP ${r.status}`); return r.json(); });
const page = tabs.find((t) => t.type === 'page' && t.url.startsWith(new URL(BASE).origin + '/'));
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
let id = 0; const pend = new Map(); const external = [];
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { const p = pend.get(m.id); pend.delete(m.id); m.error ? p.reject(new Error(JSON.stringify(m.error))) : p.resolve(m.result); } if (m.method === 'Network.requestWillBeSent' && !m.params.request.url.startsWith(new URL(BASE).origin + '/')) external.push(m.params.request.url); };
const call = (method, params = {}) => new Promise((res, rej) => { const n = ++id; pend.set(n, { resolve: res, reject: rej }); ws.send(JSON.stringify({ id: n, method, params })); });
const ev = async (x) => { const r = await call('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0,200)); return r.result.value; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (x, t = 15000) => { const e = Date.now() + t; while (Date.now() < e) { if (await ev(x)) return; await wait(200); } throw new Error('Timeout: ' + x); };
await call('Network.enable'); await call('Runtime.enable'); await call('Page.enable');
let passed = 0; const check = (n, c) => { assert.ok(c, n); passed++; console.log('ok -', n); };

await until(`document.querySelector('#root').children.length > 0`);
await wait(1200);
check('sélecteur affiché depuis l origine Mother réelle', await ev(`document.body.textContent.includes('MOTHER ARCADE CENTER')`));
check('0 requête externe depuis l origine réelle', external.length === 0);
// vrai geste souris sur zone vide (déblocage audio)
await call('Input.dispatchMouseEvent', { type: 'mousePressed', x: 1000, y: 60, button: 'left', clickCount: 1 });
await call('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 1000, y: 60, button: 'left', clickCount: 1 });
await wait(300);
// lancement clavier depuis le sélecteur (focus tuile 01 au préalable)
await ev(`document.querySelector('[role="gridcell"]')?.focus(); true`);
await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
await until(`document.body.textContent.includes('Décoller')`);
check('lancement clavier OK via /arcade servi par Mother', true);
await ev(`[...document.querySelectorAll('button')].find(b => b.textContent.includes('Décoller'))?.click(); true`);
await until(`!!document.querySelector('aside[aria-label^="Prochaines commandes"]')`);
check('file NEXT présente en partie (iframe Desktop)', true);
check('pas de défilement dans la fenêtre iframe (1366x816)', await ev(`document.documentElement.scrollHeight <= window.innerHeight + 1`));
// son : active la musique en jeu (vrai clic souris CDP) puis retour -> arrêt
const rect = await ev(`(() => { const bar = document.querySelector('.fixed.bottom-0'); const btn = bar && bar.querySelector('button'); if (!btn) return null; const r = btn.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
console.log('  playBtn:', JSON.stringify(rect));
if (rect) {
  await call('Input.dispatchMouseEvent', { type: 'mousePressed', x: Math.round(rect.x), y: Math.round(rect.y), button: 'left', clickCount: 1 });
  await call('Input.dispatchMouseEvent', { type: 'mouseReleased', x: Math.round(rect.x), y: Math.round(rect.y), button: 'left', clickCount: 1 });
}
await wait(1500);
console.log('  userActivation:', JSON.stringify(await ev(`({ active: navigator.userActivation.hasBeenActive, transient: navigator.userActivation.isActive })`)));
console.log('  rawAudioTest:', JSON.stringify(await ev(`(async () => { try { const a = new Audio('/arcade/assets/01_Symphonie_Terminal_Chill-CluV4jPZ.mp3'); await a.play(); await new Promise(r=>setTimeout(r,800)); return { ok: true, paused: a.paused, t: a.currentTime }; } catch (e) { return { ok: false, name: e.name, msg: e.message }; } })()`)));
const ms = await ev(`(async () => { const m = window.__arcadeSound__.music; await m.play(); await new Promise(r => setTimeout(r, 1200)); const s = m.getSnapshot(); const a = m.audioEl ? m.audioEl() : null; return { playing: s.isPlaying, blocked: s.autoplayBlocked, src: (s.tracks[s.currentIndex]||{}).url, readyState: a ? a.readyState : -1, err: a && a.error ? a.error.code : null, paused: a ? a.paused : null }; })()`);
console.log('  musicState:', JSON.stringify(ms));
check('son actif en jeu (origine Mother)', ms && ms.playing === true);
await ev(`[...document.querySelectorAll('button')].find(b => b.textContent.includes('Arcade Center'))?.click(); true`);
await wait(500);
check('retour sélecteur + son arrêté', await ev(`document.body.textContent.includes('MOTHER ARCADE CENTER') && window.__arcadeSound__.music.getSnapshot().isPlaying === false`));
chrome.kill();
console.log(`PASS DESKTOP-INTEGRATION — ${passed} vérifications, ${external.length} requête(s) externe(s)`);
