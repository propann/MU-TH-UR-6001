import test from 'node:test';
import assert from 'node:assert/strict';
import { optionalVaultContext, VAULT_WARNING } from '../dist/web/optional-vault-context.js';

test('coffre : EIO et démontage permettent une réponse sans sources', async () => {
  for (const code of ['EIO', 'ENOTCONN', 'ESTALE', 'ENOENT']) {
    const result = await optionalVaultContext(async () => { throw Object.assign(new Error('montage'), { code }); });
    assert.deepEqual(result, { sources: [], warnings: [VAULT_WARNING] });
  }
});

test('coffre : un montage bloqué ne bloque pas indéfiniment le chat', async () => {
  const result = await optionalVaultContext(() => new Promise(() => {}), 5);
  assert.deepEqual(result.sources, []);
  assert.deepEqual(result.warnings, [VAULT_WARNING]);
});

test('coffre : conserver les sources disponibles et signaler les erreurs internes', async () => {
  assert.deepEqual(await optionalVaultContext(async () => [{ path: 'Source.md' }]), { sources: [{ path: 'Source.md' }], warnings: [] });
  const failure = new TypeError('index défectueux');
  await assert.rejects(optionalVaultContext(async () => { throw failure; }), error => error === failure);
});
