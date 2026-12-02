// NETWORK-05B — test du client LOCAL/DISTANT contre un serveur simulé (mock).
// Usage : ./node_modules/.bin/esbuild tests/bundle-entry.ts --bundle --format=esm --outfile=tests/api.bundle.mjs && node tests/connection-remote.test.mjs
// Aucun service réel contacté : deux serveurs HTTP locaux (loopback) + un port fermé.
import { createServer } from 'node:http';
import assert from 'node:assert/strict';
import { saveConnectionConfig, loadConnectionConfig, normalizeBaseUrl, getBaseUrl, resolveApiPath, testConnection } from './api.bundle.mjs';
import { apiGet, chatStream } from './api.bundle.mjs';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// --- serveur simulé "connecté" ---
const okServer = createServer((req, res) => {
  if (req.url === '/healthz') { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: true, localOnly: false })); return; }
  if (req.url === '/api/chat/models') { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ models: [{ name: 'mock:1b' }] })); return; }
  if (req.url === '/api/chat?stream=1' && req.method === 'POST') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream' });
    res.write('data: {"type":"delta","text":"bon"}\n\n');
    res.write('data: {"type":"delta","text":"jour"}\n\n');
    res.write('data: {"type":"done","model":"mock:1b"}\n\n');
    res.end();
    return;
  }
  res.writeHead(404); res.end();
});
await new Promise((r) => okServer.listen(0, '127.0.0.1', r));
const okPort = okServer.address().port;

// --- serveur simulé "authentification requise" ---
const authServer = createServer((req, res) => { res.writeHead(401, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'unauthorized' })); });
await new Promise((r) => authServer.listen(0, '127.0.0.1', r));
const authPort = authServer.address().port;

// --- port fermé (inaccessible) ---
const deadServer = createServer(() => {});
await new Promise((r) => deadServer.listen(0, '127.0.0.1', r));
const deadPort = deadServer.address().port;
await new Promise((r) => deadServer.close(r));

let passed = 0;
const check = (name, cond) => { assert.ok(cond, name); passed++; console.log('ok -', name); };

// 1. Mode LOCAL par défaut : same-origin, aucun préfixe
saveConnectionConfig({ mode: 'local', baseUrl: '' });
check('LOCAL: baseUrl vide (same-origin)', getBaseUrl() === '');
check('LOCAL: chemin relatif préservé', resolveApiPath('/api/chat') === '/api/chat');

// 2. Validation des URL
check('HTTPS accepté', normalizeBaseUrl('https://mother-gw.tail1234.ts.net:8765/') === 'https://mother-gw.tail1234.ts.net:8765');
assert.throws(() => normalizeBaseUrl('http://example.com'), /HTTPS/); passed++; console.log('ok - HTTP non-loopback refusé');
assert.throws(() => normalizeBaseUrl('https://user:secret@example.com'), /identifiant/); passed++; console.log('ok - identifiants dans l\'URL refusés');
check('loopback HTTP accepté (test)', normalizeBaseUrl(`http://127.0.0.1:${okPort}`) === `http://127.0.0.1:${okPort}`);

// 3. Mode DISTANT contre serveur simulé : test de connexion + API + streaming
saveConnectionConfig({ mode: 'distant', baseUrl: `http://127.0.0.1:${okPort}` });
check('DISTANT: config persistée (mode+URL, sans secret)', loadConnectionConfig().mode === 'distant');
const t1 = await testConnection();
check('DISTANT: état connecté', t1.state === 'connected');
const models = await apiGet('/api/chat/models');
check('DISTANT: apiGet préservé', models.models[0].name === 'mock:1b');
const events = [];
await chatStream({ model: 'mock:1b', messages: [{ role: 'user', content: 'salut' }] }, (ev) => events.push(ev), new AbortController().signal);
check('DISTANT: streaming SSE préservé', events.length === 3 && events[0].text === 'bon' && events[2].type === 'done');

// 4. Authentification requise (401)
saveConnectionConfig({ mode: 'distant', baseUrl: `http://127.0.0.1:${authPort}` });
const t2 = await testConnection();
check('DISTANT: 401 → authentification requise', t2.state === 'auth-required');

// 5. Serveur inaccessible (port fermé)
saveConnectionConfig({ mode: 'distant', baseUrl: `http://127.0.0.1:${deadPort}` });
const t3 = await testConnection();
check('DISTANT: port fermé → inaccessible', t3.state === 'unreachable');

// Le navigateur ne doit jamais envoyer les API ou le Bearer vers le profil distant.
saveConnectionConfig({ mode: 'distant', baseUrl: 'https://other.example' });
globalThis.window = { location: { origin: 'https://current.example' } };
try {
  check('Navigateur : profil distant sans changement d’origine API', resolveApiPath('/api/chat?stream=1') === '/api/chat?stream=1');
  for (const path of ['//other.example/x', '/\\other.example/x', '/\t/other.example/x', 'https://other.example/x']) {
    assert.throws(() => resolveApiPath(path));
    passed++;
  }
  for (const url of ['https://other.example/api', 'https://other.example/?secret=x', 'https://other.example/#fragment']) {
    assert.throws(() => normalizeBaseUrl(url));
    passed++;
  }
} finally { delete globalThis.window; }

okServer.close(); authServer.close();
console.log(`PASS NETWORK-05B — ${passed} vérifications`);
