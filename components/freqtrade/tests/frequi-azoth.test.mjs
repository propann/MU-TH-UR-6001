import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, cp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { applyTheme } from '../ui/frequi-azoth/apply.mjs';

const reference = process.env.FREQUI_TEST_SOURCE;

test('habillage sur les sources officielles : français, consultation et API préservée', { skip: !reference }, async () => {
  const root = await mkdtemp(join(tmpdir(), 'frequi-azoth-'));
  try {
    await cp(reference, join(root, 'source'), { recursive: true });
    const source = join(root, 'source');
    const before = await readFile(join(source, 'src/stores/ftbot.ts'), 'utf8');
    const result = await applyTheme(source);
    assert.equal(result.commit, 'ba9f272efe8cf42ed8bff33d382a2c26d015af2c');
    assert.match(await readFile(join(source, 'src/components/layout/NavBar.vue'), 'utf8'), /Tableau de bord/);
    const trade = await readFile(join(source, 'src/pages/trade.vue'), 'utf8');
    assert.match(trade, /Positions ouvertes/);
    assert.match(trade, /<CandleChartContainer/);
    assert.match(trade, /botStore.activeBot.openTrades/);
    const login = await readFile(join(source, 'src/components/BotLogin.vue'), 'utf8');
    assert.match(login, /id="url-input" readonly/);
    assert.match(login, /await login\(auth.value\)/);
    const after = await readFile(join(source, 'src/stores/ftbot.ts'), 'utf8');
    assert.equal(after, before.replace('        startWebSocket();', '        // Relais de consultation : actualisation REST native uniquement.'));
    for (const name of ['BotControls.vue', 'TradeActions.vue', 'TradeActionsPopover.vue']) {
      const template = (await readFile(join(source, 'src/components/ftbot', name), 'utf8')).split('<template>')[1];
      assert.match(template, /Consultation uniquement/);
      assert.doesNotMatch(template, /@click|UButton/);
    }
  } finally { await rm(root, { recursive: true, force: true }); }
});

test('source modifiée : refus avant toute écriture, sans écraser la personnalisation', { skip: !reference }, async () => {
  const root = await mkdtemp(join(tmpdir(), 'frequi-conflict-'));
  try {
    await cp(reference, join(root, 'source'), { recursive: true });
    const source = join(root, 'source');
    const main = await readFile(join(source, 'src/main.ts'), 'utf8');
    const modified = join(source, 'src/components/layout/NavFooter.vue');
    await writeFile(modified, '// modification utilisateur');
    await assert.rejects(applyTheme(source), /Source FreqUI différente/);
    assert.equal(await readFile(join(source, 'src/main.ts'), 'utf8'), main);
    assert.equal(await readFile(modified, 'utf8'), '// modification utilisateur');
  } finally { await rm(root, { recursive: true, force: true }); }
});

test('relais : lectures natives autorisées et actions refusées, même via GET', async () => {
  const config = await readFile(new URL('../ui/frequi-azoth/nginx.conf', import.meta.url), 'utf8');
  const locations = [...config.matchAll(/location ~ (\S+) \{\n\s+if \(\$request_method (!=|!~) (\S+)\) \{ return 405; \}/g)]
    .map(([, path, operator, methods]) => ({ path: new RegExp(path), accepts: method => operator === '!=' ? method === methods : new RegExp(methods).test(method) }));
  assert.equal(locations.length, 3);
  const allowed = (method, path) => locations.some(location => location.path.test(path) && location.accepts(method));
  for (const path of ['/profit_all', '/historic_balance', '/trades/123/custom-data', '/status', '/show_config', '/strategy/TestStrategy']) {
    assert.ok(allowed('GET', '/api/v1' + path), path);
  }
  assert.ok(allowed('POST', '/api/v1/token/login'));
  assert.ok(allowed('POST', '/api/v1/pair_candles'));
  for (const method of ['GET', 'POST', 'PUT', 'DELETE']) {
    for (const path of ['/forcebuy', '/forceenter', '/forcesell', '/forceexit', '/start', '/stop', '/reload_config', '/backtest/abort', '/trades/1/reload', '/trades/1/open-order']) {
      assert.equal(allowed(method, '/api/v1' + path), false, method + ' ' + path);
    }
  }
  assert.equal(allowed('DELETE', '/api/v1/trades/1'), false);
  assert.equal(allowed('POST', '/api/v1/blacklist'), false);
  assert.match(config, /location \/api\/.*return 403/);
});
