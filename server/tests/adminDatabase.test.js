import { describe, it, expect } from 'vitest';
import admin from '../config/adminDatabase.js';
const env = { ADMIN_DATABASE_URL: 'postgresql://portfolio_admin:fake@localhost:5432/postgres' };
describe('Admin database configuration', () => {
  it('uses verified TLS and independent defaults', () => {
    expect(admin.buildAdminConfig(env)).toMatchObject({connectionString:env.ADMIN_DATABASE_URL,ssl:{rejectUnauthorized:true},max:2,connectionTimeoutMillis:5000,idleTimeoutMillis:30000});
  });
  it('accepts pooler username', () => {
    expect(admin.buildAdminConfig({ADMIN_DATABASE_URL:'postgresql://portfolio_admin.project123:fake@localhost/postgres'}).max).toBe(2);
  });
  it('uses independent pool settings', () => {
    expect(admin.buildAdminConfig({...env,DATABASE_POOL_MAX:'99',ADMIN_DATABASE_POOL_MAX:'3'}).max).toBe(3);
  });
  it('never falls back to public credentials', () => {
    expect(()=>admin.buildAdminConfig({DATABASE_URL:env.ADMIN_DATABASE_URL})).toThrow('ADMIN_DATABASE_URL');
  });
  it.each(['postgres','portfolio_app'])('rejects role %s', role => {
    expect(()=>admin.buildAdminConfig({ADMIN_DATABASE_URL:env.ADMIN_DATABASE_URL.replace('portfolio_admin',role)})).toThrow('portfolio_admin');
  });
  it('rejects TLS overrides', () => {
    expect(()=>admin.buildAdminConfig({ADMIN_DATABASE_URL:env.ADMIN_DATABASE_URL+'?sslmode=disable'})).toThrow();
  });
  it('rejects invalid pool size', () => {
    expect(()=>admin.buildAdminConfig({...env,ADMIN_DATABASE_POOL_MAX:'0'})).toThrow();
  });
});
