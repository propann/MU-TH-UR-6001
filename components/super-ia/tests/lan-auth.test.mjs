import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { memoryHttp } from './http-memory.mjs';
import { startWebServer } from '../dist/web/server.js';
import {
  extractBearerToken, generateLanToken, loadLanToken, loadOrCreateLanToken,
  revokeLanToken, rotateLanToken, saveLanToken, tokenEquals, LAN_TOKEN_FILE,
} from '../dist/web/lan-auth.js';

test('génération, persistance 0600, rotation et révocation du jeton', async () => {
  const home = await mkdtemp(join(tmpdir(), 'lan-auth-'));
  try {
    const token = await loadOrCreateLanToken(home);
    assert.match(token, /^[a-f0-9]{64}$/);
    assert.equal(await loadLanToken(home), token); // persistant
    const info = await stat(join(home, LAN_TOKEN_FILE));
    assert.equal(info.mode & 0o777, 0o600); // jamais lisible par les autres
    assert.equal(await loadOrCreateLanToken(home), token); // pas de double création
    const rotated = await rotateLanToken(home);
    assert.notEqual(rotated, token);
    assert.equal(await loadLanToken(home), rotated);
    assert.ok(tokenEquals(rotated, rotated));
    assert.ok(!tokenEquals(token, rotated));
    assert.ok(!tokenEquals('x'.repeat(64), rotated));
    await revokeLanToken(home);
    assert.equal(await loadLanToken(home), null);
    await saveLanToken(home, generateLanToken());
    assert.match(await loadLanToken(home), /^[a-f0-9]{64}$/);
  } finally { await rm(home, { recursive: true, force: true }); }
});

test('extractBearerToken : format strict, aucun jeton dans les erreurs', () => {
  const req = (authorization) => ({ headers: { authorization } });
  const token = generateLanToken();
  assert.equal(extractBearerToken(req(`Bearer ${token}`)), token);
  assert.equal(extractBearerToken(req(`bearer ${token.toUpperCase()}`)), token);
  assert.equal(extractBearerToken(req('Basic abc')), null);
  assert.equal(extractBearerToken(req(`Bearer ${token} extra`)), null);
  assert.equal(extractBearerToken(req('')), null);
  assert.equal(extractBearerToken({ headers: {} }), null);
});

