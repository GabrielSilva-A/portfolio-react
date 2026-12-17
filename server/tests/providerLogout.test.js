import { describe, it, expect, vi } from 'vitest';
const { revokeProviderSession } = require('../services/supabaseAuth');
const env = { SUPABASE_URL: 'https://example.supabase.co', SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test' };

describe('provider logout HTTP adapter', () => {
  it('sends local logout with user token, publishable key and timeout', async () => {
    const request = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    await revokeProviderSession('synthetic-token', env, request);
    expect(request).toHaveBeenCalledExactlyOnceWith(env.SUPABASE_URL + '/auth/v1/logout?scope=local', {
      method: 'POST',
      headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY, Authorization: 'Bearer synthetic-token' },
      redirect: 'error',
      signal: expect.any(AbortSignal)
    });
  });
  it.each([401, 403, 429, 500])('rejects provider status %i', async status => {
    const request = vi.fn().mockResolvedValue(new Response('private response', { status }));
    await expect(revokeProviderSession('synthetic-token', env, request)).rejects.toThrow('AUTH_REMOTE_LOGOUT_FAILED');
  });
  it('propagates transport failure', async () => {
    const request = vi.fn().mockRejectedValue(new Error('offline'));
    await expect(revokeProviderSession('synthetic-token', env, request)).rejects.toThrow('offline');
  });
  it('rejects invalid configuration before sending credentials', async () => {
    const request = vi.fn();
    await expect(revokeProviderSession('synthetic-token', { ...env, SUPABASE_URL: 'https://example.org' }, request)).rejects.toMatchObject({ code: 'AUTH_CONFIGURATION' });
    expect(request).not.toHaveBeenCalled();
  });
});
