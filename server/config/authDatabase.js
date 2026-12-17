const { Pool } = require('pg');
const { buildConfig } = require('./database');
let pool;

function buildAuthConfig(env = process.env) {
  let url;
  try { url = new URL(env.AUTH_DATABASE_URL); }
  catch { throw new Error('Invalid or missing AUTH_DATABASE_URL'); }
  if (!/^portfolio_auth(?:\.[a-z0-9]+)?$/.test(url.username)) {
    throw new Error('AUTH_DATABASE_URL must use portfolio_auth');
  }
  return buildConfig({
    DATABASE_URL: env.AUTH_DATABASE_URL,
    DATABASE_POOL_MAX: env.AUTH_DATABASE_POOL_MAX ?? 2,
    DATABASE_CONNECTION_TIMEOUT_MS: env.AUTH_DATABASE_CONNECTION_TIMEOUT_MS,
    DATABASE_IDLE_TIMEOUT_MS: env.AUTH_DATABASE_IDLE_TIMEOUT_MS,
    DATABASE_CA_FILE: env.AUTH_DATABASE_CA_FILE
  });
}
function getAuthPool() {
  if (!pool) {
    pool = new Pool(buildAuthConfig());
    pool.on('error', () => console.error('Unexpected idle auth database connection error'));
  }
  return pool;
}
async function closeAuthPool() {
  if (pool) {
    const activePool = pool;
    pool = undefined;
    await activePool.end();
  }
}
module.exports = { buildAuthConfig, getAuthPool, closeAuthPool };
