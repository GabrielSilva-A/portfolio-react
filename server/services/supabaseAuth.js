const { createClient } = require('@supabase/supabase-js');

function readAuthConfig(env) {
  const url = env.SUPABASE_URL;
  const key = env.SUPABASE_PUBLISHABLE_KEY;
  if (typeof url !== 'string' || !/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url) ||
      typeof key !== 'string' || !/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) {
    throw Object.assign(new Error('Invalid Auth configuration'), { code: 'AUTH_CONFIGURATION' });
  }
  return { url, key };
}

function createAuthClient(env = process.env, factory = createClient) {
  const { url, key } = readAuthConfig(env);
  return factory(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
  });
}

async function revokeProviderSession(token, env = process.env, request = fetch) {
  const { url, key } = readAuthConfig(env);
  const response = await request(url + '/auth/v1/logout?scope=local', {
    method: 'POST',
    headers: { apikey: key, Authorization: 'Bearer ' + token },
    redirect: 'error',
    signal: AbortSignal.timeout(5000)
  });
  if (response.body) await response.body.cancel();
  if (response.status !== 204) throw new Error('AUTH_REMOTE_LOGOUT_FAILED');
}

module.exports = { createAuthClient, revokeProviderSession };
