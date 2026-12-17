const { createAuthClient } = require('./supabaseAuth');

function failure(code) {
  return Object.assign(new Error(code), { code });
}

function createService({ env = process.env, clientFactory = () => createAuthClient(env) } = {}) {
  async function authenticate(email, password) {
    const adminId = env.ADMIN_USER_ID;
    if (typeof adminId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(adminId)) {
      throw failure('AUTH_CONFIGURATION');
    }
    if (typeof email !== 'string' || !email.trim() || email.length > 254 ||
        typeof password !== 'string' || !password.length || password.length > 1024) {
      throw failure('AUTH_REQUIRED');
    }
    const client = clientFactory();
    let result;
    try {
      result = await client.auth.signInWithPassword({ email: email.trim(), password });
    } catch {
      throw failure('AUTH_UNAVAILABLE');
    }
    if (result.error) {
      if (['invalid_credentials', 'email_not_confirmed', 'user_banned'].includes(result.error.code)) {
        throw failure('AUTH_REQUIRED');
      }
      throw failure('AUTH_UNAVAILABLE');
    }
    const { user, session } = result.data || {};
    if (!user || !session || !session.access_token || !session.refresh_token ||
        session.user?.id !== user.id) throw failure('AUTH_UNAVAILABLE');
    if (user.id !== adminId.toLowerCase() || user.is_anonymous !== false || !user.email_confirmed_at) {
      try { await client.auth.signOut({ scope: 'local' }); } catch { /* No application session created. */ }
      throw failure('ACCESS_DENIED');
    }
    return { userId: user.id, session };
  }
  return { authenticate };
}

module.exports = { createService };
