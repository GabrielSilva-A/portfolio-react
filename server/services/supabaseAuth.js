const { createClient } = require('@supabase/supabase-js');

function createAuthClient(env = process.env, factory = createClient) {
  const url = env.SUPABASE_URL;
  const key = env.SUPABASE_PUBLISHABLE_KEY;
  if (typeof url !== 'string' || !/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url) ||
      typeof key !== 'string' || !/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) {
    throw Object.assign(new Error('Invalid Auth configuration'), { code: 'AUTH_CONFIGURATION' });
  }
  return factory(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
  });
}

module.exports = { createAuthClient };
