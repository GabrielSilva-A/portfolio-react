import { describe, it, expect } from 'vitest';
import database from '../config/database.js';

const env = { DATABASE_URL: 'postgresql://portfolio_app:fake@localhost:5432/postgres' };

describe('Database configuration', () => {
  it('uses verified TLS and bounded pool defaults', () => {
    expect(database.buildConfig(env)).toMatchObject({
      ssl: { rejectUnauthorized: true },
      max: 5, connectionTimeoutMillis: 5000, idleTimeoutMillis: 30000
    });
  });
  it('accepts explicit pool settings', () => {
    expect(database.buildConfig({ ...env, DATABASE_POOL_MAX: '2' }).max).toBe(2);
  });
  it('rejects missing credentials', () => {
    expect(() => database.buildConfig({})).toThrow('DATABASE_URL');
  });
  it('rejects URI parameters that could override TLS', () => {
    expect(() => database.buildConfig({ DATABASE_URL: env.DATABASE_URL + '?sslmode=disable' })).toThrow();
  });
  it.each(['0', '-1', 'abc', '1.5'])('rejects invalid pool size %s', (value) => {
    expect(() => database.buildConfig({ ...env, DATABASE_POOL_MAX: value })).toThrow('DATABASE_POOL_MAX');
  });
});
