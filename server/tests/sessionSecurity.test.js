import { describe, it, expect, vi } from 'vitest';
const { readSessionId, setSessionCookie, clearSessionCookie, noStore, createCsrfGuard } = require('../middleware/sessionSecurity');
describe('session HTTP security', () => {
  const env = { AUTH_ALLOWED_ORIGIN: 'http://localhost:5173' };
  function check(headers, json = true, config = env) {
    const next = vi.fn();
    createCsrfGuard(config)({ get: name => headers[name], is: () => json }, {}, next);
    return next.mock.calls[0][0]?.code;
  }
  const headers = { Origin: env.AUTH_ALLOWED_ORIGIN, 'X-Portfolio-CSRF': '1' };
  it('accepts exact origin and custom header with JSON', () => expect(check(headers)).toBeUndefined());
  it('rejects foreign or missing origins', () => {
    expect(check({ ...headers, Origin: 'https://other.example' })).toBe('ACCESS_DENIED');
    expect(check({ 'X-Portfolio-CSRF': '1' })).toBe('ACCESS_DENIED');
  });
  it('rejects missing custom header', () => expect(check({ Origin: env.AUTH_ALLOWED_ORIGIN })).toBe('ACCESS_DENIED'));
  it('rejects non JSON', () => expect(check(headers, false)).toBe('AUTH_INVALID_INPUT'));
  it('fails closed with missing origin or production HTTP', () => {
    expect(check(headers,true,{})).toBe('AUTH_UNAVAILABLE');
    expect(check(headers,true,{ ...env, NODE_ENV:'production' })).toBe('AUTH_UNAVAILABLE');
  });
  it('reads one cookie and rejects duplicates', () => {
    expect(readSessionId({headers:{cookie:'other=x; portfolio_session=abc'}})).toBe('abc');
    expect(readSessionId({headers:{cookie:'portfolio_session=a; portfolio_session=b'}})).toBeUndefined();
    expect(readSessionId({headers:{}})).toBeUndefined();
  });
  it('sets and clears matching secure production cookies', () => {
    const res = {cookie:vi.fn(),clearCookie:vi.fn()};
    const expiresAt = new Date();
    const options = {httpOnly:true,secure:true,sameSite:'strict',path:'/api'};
    setSessionCookie(res,{id:'abc',expiresAt},{NODE_ENV:'production'});
    expect(res.cookie).toHaveBeenCalledWith('portfolio_session','abc',{...options,expires:expiresAt});
    clearSessionCookie(res,{NODE_ENV:'production'});
    expect(res.clearCookie).toHaveBeenCalledWith('portfolio_session',options);
  });
  it('disables caching', () => {
    const res = {set:vi.fn()}, next = vi.fn();
    noStore({},res,next);
    expect(res.set).toHaveBeenCalledWith('Cache-Control','no-store');
    expect(next).toHaveBeenCalledOnce();
  });
});
