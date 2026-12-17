import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { createApp } = require('../app');
const { createRouter } = require('../routes/api');
const origin = 'https://portfolio.example.test';
const userId = '48034f1e-1daa-481b-8f7c-5a8ed39f8eb8';
const id = 'a'.repeat(43);
const credentials = { email: 'admin@example.test', password: 'test-password' };
const fail = code => Object.assign(new Error(code), { code });
let app, service, active;
beforeEach(() => {
  active = false;
  service = {
    login: vi.fn(async () => { active = true; return { id, userId, expiresAt: new Date(Date.now()+60000) }; }),
    me: vi.fn(async value => { if (!active || value !== id) throw fail('AUTH_REQUIRED'); return { userId }; }),
    logout: vi.fn(async value => { if (value === id) active = false; })
  };
  app = createApp({ router: createRouter({ env: { NODE_ENV: 'production', AUTH_ALLOWED_ORIGIN: origin }, service }) });
});
const post = path => request(app).post(path).set('Origin', origin).set('X-Portfolio-CSRF', '1');
const cookie = 'portfolio_session=' + id;
describe('HTTP authentication security', () => {
  it.each(['/api/auth/me','/api/admin/session'])('rejects anonymous %s', async path => {
    const res = await request(app).get(path).expect(401);
    expect(res.headers['cache-control']).toBe('no-store');
  });
  it('login returns only identity and secure cookie', async () => {
    const res = await post('/api/auth/login').send(credentials).expect(200);
    expect(res.body).toEqual({ userId });
    expect(res.headers['cache-control']).toBe('no-store');
    const header = res.headers['set-cookie'][0];
    for (const value of ['HttpOnly','Secure','SameSite=Strict','Path=/api']) expect(header).toContain(value);
    expect(header).not.toContain('Domain=');
  });
  it('authorizes then rejects replay after logout', async () => {
    await post('/api/auth/login').send(credentials).expect(200);
    await request(app).get('/api/admin/session').set('Cookie',cookie).expect(200,{userId});
    const res = await post('/api/auth/logout').set('Cookie',cookie).send({}).expect(204);
    expect(res.text).toBe('');
    expect(res.headers['set-cookie'][0]).toContain('portfolio_session=;');
    await request(app).get('/api/admin/session').set('Cookie',cookie).expect(401);
    await post('/api/auth/logout').send({}).expect(204);
  });
  it.each(['/api/auth/login','/api/auth/logout'])('rejects foreign origin %s', async path => {
    await post(path).set('Origin','https://other.example.test').send(credentials).expect(403);
    expect(service.login).not.toHaveBeenCalled();
    expect(service.logout).not.toHaveBeenCalled();
  });
  it('rejects missing CSRF header', async () => {
    await request(app).post('/api/auth/login').set('Origin',origin).send(credentials).expect(403);
    expect(service.login).not.toHaveBeenCalled();
  });
  it('rejects oversized JSON before authentication', async () => {
    const res = await post('/api/auth/login').send({...credentials,password:'x'.repeat(9000)}).expect(413);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(service.login).not.toHaveBeenCalled();
  });
  it('rejects malformed JSON without caching', async () => {
    const res = await post('/api/auth/login').type('json').send('{').expect(400);
    expect(res.headers['cache-control']).toBe('no-store');
  });
  it('limits repeated login attempts', async () => {
    service.login.mockRejectedValue(fail('AUTH_REQUIRED'));
    for(let i=0;i<5;i++) await post('/api/auth/login').send(credentials).expect(401);
    const res = await post('/api/auth/login').send(credentials).expect(429);
    expect(Number(res.headers['retry-after'])).toBeGreaterThan(0);
    expect(service.login).toHaveBeenCalledTimes(5);
  });
  it('rejects duplicate cookies', async () => {
    active = true;
    await request(app).get('/api/admin/session').set('Cookie',cookie+'; '+cookie).expect(401);
  });
  it('rejects unauthorized identity', async () => {
    service.me.mockRejectedValue(fail('ACCESS_DENIED'));
    await request(app).get('/api/admin/session').set('Cookie',cookie).expect(403);
  });
  it('does not expose private dependency errors', async () => {
    service.me.mockRejectedValue(fail('AUTH_UNAVAILABLE'));
    const res = await request(app).get('/api/admin/session').set('Cookie',cookie).expect(503);
    expect(res.body.success).toBe(false);
    expect(res.body).not.toHaveProperty('stack');
  });
});
