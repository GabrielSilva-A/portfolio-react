const assert = require('node:assert/strict');
const { getAuthPool, closeAuthPool } = require('../config/authDatabase');
const { createSessionRepository } = require('../repositories/sessionRepository');
const { createSessionId, hashSessionId, createSessionCrypto } = require('../services/sessionCrypto');

async function main() {
  const client = await getAuthPool().connect();
  try {
    await client.query('BEGIN');
    const { rows: [identity] } = await client.query('SELECT current_user AS role');
    assert.equal(identity.role, 'portfolio_auth');
    console.log('OK: rol portfolio_auth');
    const repo = createSessionRepository(() => client);
    const crypto = createSessionCrypto();
    const hash = hashSessionId(createSessionId());
    const userId = process.env.ADMIN_USER_ID;
    const encryptedToken = crypto.encrypt('synthetic-test-token', hash);
    const created = await repo.create({ hash, userId, encryptedToken, expiresAt: new Date(Date.now() + 3600000) });
    assert.equal(created.user_id, userId);
    const active = await repo.findActive(hash);
    assert.equal(crypto.decrypt(active.encrypted_token, hash), 'synthetic-test-token');
    assert.equal((await repo.touch(hash)).user_id, userId);
    console.log('OK: crear, recuperar, descifrar y actualizar actividad');
    assert.equal(await repo.revoke(hash), true);
    assert.equal(await repo.findActive(hash), null);
    assert.equal(await repo.touch(hash), null);
    assert.equal(await repo.revoke(hash), false);
    console.log('OK: revocacion e idempotencia');
    const atomicHash = hashSessionId(createSessionId());
    const atomicToken = crypto.encrypt('synthetic-atomic-token', atomicHash);
    await repo.create({ hash: atomicHash, userId, encryptedToken: atomicToken, expiresAt: new Date(Date.now() + 3600000) });
    const revoked = await repo.revokeAndReturn(atomicHash);
    assert.deepEqual(revoked.encrypted_token, atomicToken);
    assert.equal(crypto.decrypt(revoked.encrypted_token, atomicHash), 'synthetic-atomic-token');
    assert.equal(await repo.findActive(atomicHash), null);
    assert.equal(await repo.touch(atomicHash), null);
    assert.equal(await repo.revokeAndReturn(atomicHash), null);
    console.log('OK: revocacion atomica y recuperacion del token cifrado');
    const expired = hashSessionId(createSessionId());
    await client.query(`INSERT INTO portfolio_security.sessions
      (token_hash,user_id,encrypted_token,created_at,last_seen_at,expires_at)
      VALUES ($1,$2,$3,now()-interval '2 hours',now()-interval '2 hours',now()-interval '1 hour')`,
      [expired,userId,crypto.encrypt('synthetic-test-token',expired)]);
    assert.equal(await repo.findActive(expired), null);
    assert.equal(await repo.touch(expired), null);
    const idle = hashSessionId(createSessionId());
    await client.query(`INSERT INTO portfolio_security.sessions
      (token_hash,user_id,encrypted_token,created_at,last_seen_at,expires_at)
      VALUES ($1,$2,$3,now()-interval '1 hour',now()-interval '31 minutes',now()+interval '1 hour')`,
      [idle,userId,crypto.encrypt('synthetic-test-token',idle)]);
    assert.equal(await repo.findActive(idle), null);
    assert.equal(await repo.touch(idle), null);
    console.log('OK: expiracion absoluta e inactividad');
    const { rows: [permissions] } = await client.query(`SELECT
      has_table_privilege(current_user,'public.proyectos','SELECT') AS content_read,
      has_table_privilege(current_user,'portfolio_security.sessions','TRUNCATE') AS truncate_sessions,
      has_column_privilege(current_user,'portfolio_security.sessions','encrypted_token','UPDATE') AS change_token`);
    assert.deepEqual(permissions,{content_read:false,truncate_sessions:false,change_token:false});
    console.log('OK: permisos restringidos');
  } finally {
    try { await client.query('ROLLBACK'); console.log('OK: ROLLBACK EJECUTADO'); }
    finally { client.release(); }
  }
}
main().catch(error => {
  console.error('ERROR: SESSION_DATABASE_CHECK_FAILED', typeof error.code === 'string' && /^[0-9A-Z]{5}$/.test(error.code) ? error.code : '');
  process.exitCode = 1;
}).finally(closeAuthPool);
