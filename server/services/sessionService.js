const { createService } = require('./authService');
const { createAuthClient, revokeProviderSession } = require('./supabaseAuth');
const { createSessionRepository } = require('../repositories/sessionRepository');
const { createSessionId, hashSessionId, createSessionCrypto } = require('./sessionCrypto');
const failure = code => Object.assign(new Error(code), { code });

function createSessionService({
  env = process.env,
  auth = createService({ env }),
  repository = createSessionRepository(),
  clientFactory = () => createAuthClient(env),
  remoteLogout = token => revokeProviderSession(token, env),
  cryptoFactory = () => createSessionCrypto(env)
} = {}) {
  function parseId(id) {
    try { return hashSessionId(id); }
    catch { throw failure('AUTH_REQUIRED'); }
  }
  async function login(email, password) {
    const crypto = cryptoFactory();
    const { userId, session } = await auth.authenticate(email, password);
    const expiry = session.expires_at * 1000;
    if (!Number.isSafeInteger(session.expires_at) || !Number.isFinite(expiry) ||
        expiry <= Date.now() || typeof session.access_token !== 'string' || !session.access_token) {
      throw failure('AUTH_UNAVAILABLE');
    }
    const id = createSessionId(), hash = hashSessionId(id);
    try {
      const row = await repository.create({ hash, userId,
        encryptedToken: crypto.encrypt(session.access_token, hash),
        expiresAt: new Date(Math.min(expiry, Date.now() + 28800000)) });
      return { id, userId: row.user_id, expiresAt: row.expires_at };
    } catch { throw failure('AUTH_UNAVAILABLE'); }
  }
  async function me(id) {
    const hash = parseId(id);
    let row;
    try { row = await repository.findActive(hash); }
    catch { throw failure('AUTH_UNAVAILABLE'); }
    if (!row) throw failure('AUTH_REQUIRED');
    if (row.user_id !== env.ADMIN_USER_ID?.toLowerCase()) throw failure('ACCESS_DENIED');
    let result;
    try {
      const token = cryptoFactory().decrypt(row.encrypted_token, hash);
      result = await clientFactory().auth.getUser(token);
    } catch { throw failure('AUTH_UNAVAILABLE'); }
    if (result.error) {
      if (result.error.status === 401 || result.error.code === 'session_not_found') throw failure('AUTH_REQUIRED');
      throw failure('AUTH_UNAVAILABLE');
    }
    const user = result.data?.user;
    if (!user || user.id !== row.user_id || user.is_anonymous !== false || !user.email_confirmed_at) {
      throw failure('ACCESS_DENIED');
    }
    let updated;
    try { updated = await repository.touch(hash); }
    catch { throw failure('AUTH_UNAVAILABLE'); }
    if (!updated) throw failure('AUTH_REQUIRED');
    return { userId: updated.user_id };
  }
  async function logout(id) {
    let hash;
    try { hash = hashSessionId(id); }
    catch { return; }
    let row;
    try { row = await repository.revokeAndReturn(hash); }
    catch { throw failure('AUTH_UNAVAILABLE'); }
    if (!row) return;
    try {
      await remoteLogout(cryptoFactory().decrypt(row.encrypted_token, hash));
    } catch {
      console.warn('AUTH_REMOTE_LOGOUT_FAILED');
    }
  }
  return { login, me, logout };
}
module.exports = { createSessionService };
