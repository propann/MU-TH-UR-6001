import { describe, expect, test } from 'bun:test';

import { applyRuntimeSecretsUpdate, EMPTY_RUNTIME_SECRETS, normalizeRuntimeSecrets } from './runtime-secrets';

describe('runtime secrets', () => {
  test('conserve les identifiants Hyperliquid pendant un changement Telegram', () => {
    const current = { ...EMPTY_RUNTIME_SECRETS, exchange: { ...EMPTY_RUNTIME_SECRETS.exchange, walletAddress: 'adresse-principale-test', privateKey: 'cle-api-test' } };
    const loaded = normalizeRuntimeSecrets(JSON.parse(JSON.stringify(current)));
    expect(applyRuntimeSecretsUpdate(loaded, { telegramAuthorizedUsers: '12345' }).exchange).toEqual(current.exchange);
  });
  test('accepts a complete exchange and Telegram replacement', () => {
    const value = applyRuntimeSecretsUpdate(EMPTY_RUNTIME_SECRETS, {
      exchangeKey: 'exchange-key', exchangeSecret: 'exchange-secret',
      telegramEnabled: true, telegramToken: '12345:abcdefghijklmnopqrstuvwxyz',
      telegramChatId: '12345', telegramAuthorizedUsers: '12345, 67890',
    });
    expect(value.exchange.key).toBe('exchange-key');
    expect(value.telegram.authorized_users).toEqual(['12345', '67890']);
  });

  test('preserves blank secret inputs and rejects partial pairs', () => {
    const current = applyRuntimeSecretsUpdate(EMPTY_RUNTIME_SECRETS, {
      exchangeKey: 'exchange-key', exchangeSecret: 'exchange-secret',
    });
    expect(applyRuntimeSecretsUpdate(current, { exchangeKey: '', exchangeSecret: '' })).toEqual(current);
    expect(() => applyRuntimeSecretsUpdate(EMPTY_RUNTIME_SECRETS, { exchangeKey: 'exchange-key' })).toThrow();
    expect(() => applyRuntimeSecretsUpdate(current, { exchangeKey: 'replacement-key', exchangeSecret: '' })).toThrow();
  });

  test('preserves the hidden Telegram allowlist when the field stays blank', () => {
    const current = applyRuntimeSecretsUpdate(EMPTY_RUNTIME_SECRETS, {
      telegramAuthorizedUsers: '12345,67890',
    });
    expect(applyRuntimeSecretsUpdate(current, { telegramAuthorizedUsers: '' }).telegram.authorized_users)
      .toEqual(['12345', '67890']);
  });

  test('refuses enabling incomplete Telegram configuration', () => {
    expect(() => applyRuntimeSecretsUpdate(EMPTY_RUNTIME_SECRETS, { telegramEnabled: true })).toThrow();
  });
});
