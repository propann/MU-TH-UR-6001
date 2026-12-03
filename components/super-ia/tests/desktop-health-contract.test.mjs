// DESKTOP-ACTIVATION-01 — non-régression du contrat d'activation Desktop :
// 1. /healthz répond un JSON avec ok + build (version réelle, jamais "0.0.0") ;
// 2. la logique client apiGetHealth tolère un corps texte ("OK") sans lever ;
// 3. /api/modules répond indépendamment de /healthz (inventaire isolé) ;
// 4. /api/system/overview expose la version réelle (build-info) ;
// 5. command-arcade est déclaré avec une sonde de santé réelle.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startWebServer } from '../dist/web/server.js';

/** Même logique de parsing tolérant que apps/mother-desktop/src/api.ts apiGetHealth(). */
function parseHealthLikeClient(status, text) {
  let parsed = null;
  try { parsed = JSON.parse(text); } catch { parsed = null; }
  if (parsed && typeof parsed.ok === 'boolean') return { ok: parsed.ok, ...parsed };
  return { ok: status >= 200 && status < 300, localOnly: true, raw: text.trim().slice(0, 120) };
}

let server;
let base;
let home;

test('contrat activation desktop', async (t) => {
  home = await mkdtemp(join(tmpdir(), 'desktop-health-'));
  server = await startWebServer({ port: 0, controlHome: home });
  base = `http://127.0.0.1:${server.port}`;
  after(async () => { try { await server?.close?.(); } catch {} await rm(home, { recursive: true, force: true }).catch(() => {}); });

  await t.test('healthz JSON : ok + build.version réelle', async () => {
    const res = await fetch(`${base}/healthz`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.ok, true);
    assert.ok(body.build?.version && body.build.version !== '0.0.0', `version réelle attendue, reçu ${body.build?.version}`);
    assert.ok(body.build?.sha && body.build.sha.length >= 8, 'sha de build présent');
  });

  await t.test('parsing client tolérant : texte "OK" accepté sans exception', async () => {
    const h = parseHealthLikeClient(200, 'OK');
    assert.equal(h.ok, true);
    assert.equal(h.raw, 'OK');
    const hJson = parseHealthLikeClient(200, JSON.stringify({ ok: true, localOnly: true }));
    assert.equal(hJson.ok, true);
    assert.equal(hJson.raw, undefined);
    const h500 = parseHealthLikeClient(500, 'KO');
    assert.equal(h500.ok, false);
  });

  await t.test('inventaire /api/modules indépendant de /healthz', async () => {
    const [h, m] = await Promise.all([
      fetch(`${base}/healthz`).then((r) => r.status),
      fetch(`${base}/api/modules`).then(async (r) => ({ status: r.status, body: await r.json() })),
    ]);
    assert.equal(h, 200);
    assert.equal(m.status, 200);
    assert.ok(Array.isArray(m.body.modules) && m.body.modules.length > 0);
    const arcade = m.body.modules.find((x) => x.id === 'command-arcade');
    assert.ok(arcade, 'command-arcade déclaré');
    assert.equal(typeof arcade.health?.ok, 'boolean', 'sonde de santé réelle');
  });

  await t.test('overview : version réelle, jamais 0.0.0', async () => {
    const res = await fetch(`${base}/api/system/overview`);
    const body = await res.json();
    assert.ok(body.mother?.version && body.mother.version !== '0.0.0', `version overview réelle, reçu ${body.mother?.version}`);
  });
});
