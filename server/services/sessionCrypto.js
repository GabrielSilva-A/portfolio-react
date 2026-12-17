const { randomBytes, createHash, createCipheriv, createDecipheriv } = require('node:crypto');

function createSessionId() {
  return randomBytes(32).toString('base64url');
}
function hashSessionId(id) {
  if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(id) ||
      Buffer.from(id, 'base64url').toString('base64url') !== id) {
    throw new Error('Invalid session identifier');
  }
  return createHash('sha256').update(id, 'ascii').digest();
}
function createSessionCrypto(env = process.env) {
  const raw = env.AUTH_SESSION_ENCRYPTION_KEY;
  if (typeof raw !== 'string' || !/^[0-9a-fA-F]{64}$/.test(raw)) {
    throw new Error('Invalid session encryption configuration');
  }
  const key = Buffer.from(raw, 'hex');
  function encrypt(token, hash) {
    if (typeof token !== 'string' || !token.length || !Buffer.isBuffer(hash) || hash.length !== 32) {
      throw new Error('Invalid session encryption input');
    }
    const nonce = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', key, nonce);
    cipher.setAAD(hash);
    const data = Buffer.concat([cipher.update(token, 'utf8'), cipher.final()]);
    return Buffer.concat([nonce, cipher.getAuthTag(), data]);
  }
  function decrypt(value, hash) {
    if (!Buffer.isBuffer(value) || value.length <= 28 || !Buffer.isBuffer(hash) || hash.length !== 32) {
      throw new Error('Invalid encrypted session');
    }
    try {
      const decipher = createDecipheriv('aes-256-gcm', key, value.subarray(0, 12));
      decipher.setAAD(hash);
      decipher.setAuthTag(value.subarray(12, 28));
      return Buffer.concat([decipher.update(value.subarray(28)), decipher.final()]).toString('utf8');
    } catch { throw new Error('Invalid encrypted session'); }
  }
  return { encrypt, decrypt };
}
module.exports = { createSessionId, hashSessionId, createSessionCrypto };
