const { getAuthPool } = require('../config/authDatabase');

function createSessionRepository(poolProvider = getAuthPool) {
  async function create({ hash, userId, encryptedToken, expiresAt }) {
    if (!(expiresAt instanceof Date) || !Number.isFinite(expiresAt.getTime())) throw new TypeError('Invalid session expiry');
    const result = await poolProvider().query(
      `INSERT INTO portfolio_security.sessions (token_hash, user_id, encrypted_token, expires_at)
       VALUES ($1, $2, $3, LEAST($4::timestamptz, now() + interval '8 hours'))
       RETURNING user_id, expires_at`, [hash, userId, encryptedToken, expiresAt]);
    return result.rows[0];
  }
  async function findActive(hash) {
    const result = await poolProvider().query(
      `SELECT user_id, encrypted_token, expires_at FROM portfolio_security.sessions
       WHERE token_hash = $1 AND expires_at > clock_timestamp()
       AND last_seen_at > clock_timestamp() - interval '30 minutes'`, [hash]);
    return result.rows[0] ?? null;
  }
  async function touch(hash) {
    const result = await poolProvider().query(
      `UPDATE portfolio_security.sessions SET last_seen_at = GREATEST(last_seen_at, statement_timestamp())
       WHERE token_hash = $1 AND expires_at > clock_timestamp()
       AND last_seen_at > clock_timestamp() - interval '30 minutes'
       RETURNING user_id, expires_at`, [hash]);
    return result.rows[0] ?? null;
  }
  async function revoke(hash) {
    const result = await poolProvider().query(
      'DELETE FROM portfolio_security.sessions WHERE token_hash = $1', [hash]);
    return result.rowCount > 0;
  }
  async function revokeAndReturn(hash) {
    const result = await poolProvider().query(
      'DELETE FROM portfolio_security.sessions WHERE token_hash = $1 RETURNING encrypted_token', [hash]);
    return result.rows[0] ?? null;
  }
  async function cleanup() {
    const result = await poolProvider().query(
      `DELETE FROM portfolio_security.sessions WHERE expires_at <= clock_timestamp()
       OR last_seen_at <= clock_timestamp() - interval '30 minutes'`);
    return result.rowCount;
  }
  return { create, findActive, touch, revoke, revokeAndReturn, cleanup };
}
module.exports = { createSessionRepository };
