import { describe, it, expect } from 'vitest';
const { createSessionId, hashSessionId, createSessionCrypto } = require('../services/sessionCrypto');
const { buildAuthConfig } = require('../config/authDatabase');
const env = { AUTH_SESSION_ENCRYPTION_KEY: 'ab'.repeat(32) };
describe('session crypto', () => {
  it('generates distinct canonical identifiers and stable hashes', () => {
    const id = createSessionId();
    expect(id).toHaveLength(43);
    expect(createSessionId()).not.toBe(id);
    expect(hashSessionId(id)).toHaveLength(32);
    expect(hashSessionId(id)).toEqual(hashSessionId(id));
  });
  it('rejects malformed identifiers', () => {
    for (const id of [null, '', 'a'.repeat(43), 'a'.repeat(44)]) expect(() => hashSessionId(id)).toThrow();
  });
  it('round trips with unique nonces', () => {
    const c = createSessionCrypto(env), h = hashSessionId(createSessionId());
    const value = c.encrypt('test-token', h);
    expect(c.decrypt(value, h)).toBe('test-token');
    expect(c.encrypt('test-token', h)).not.toEqual(value);
  });
  it('rejects tampering and swapped sessions', () => {
    const c = createSessionCrypto(env), h = hashSessionId(createSessionId());
    const value = c.encrypt('test-token', h);
    expect(() => c.decrypt(value, hashSessionId(createSessionId()))).toThrow();
    value[28] ^= 1;
    expect(() => c.decrypt(value, h)).toThrow();
  });
  it('rejects incorrect keys and invalid configuration', () => {
    const c = createSessionCrypto(env), h = hashSessionId(createSessionId());
    expect(() => createSessionCrypto({})).toThrow();
    expect(() => createSessionCrypto({ AUTH_SESSION_ENCRYPTION_KEY: 'zz'.repeat(32) })).toThrow();
    expect(() => createSessionCrypto({ AUTH_SESSION_ENCRYPTION_KEY: 'cd'.repeat(32) }).decrypt(c.encrypt('test', h), h)).toThrow();
  });
});
describe('auth database config', () => {
  it('requires isolated role and verified TLS', () => {
    const config = buildAuthConfig({ AUTH_DATABASE_URL: 'postgresql://portfolio_auth.example:fake@localhost/postgres' });
    expect(config.max).toBe(2);
    expect(config.ssl.rejectUnauthorized).toBe(true);
  });
  it('rejects other roles and missing credentials', () => {
    expect(() => buildAuthConfig({ AUTH_DATABASE_URL: 'postgresql://portfolio_admin:fake@localhost/postgres' })).toThrow();
    expect(() => buildAuthConfig({})).toThrow();
  });
});
