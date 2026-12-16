const { Pool } = require('pg');
const { buildConfig } = require('./database');
let pool;

function buildAdminConfig(env = process.env) {
  let url;
  try { url = new URL(env.ADMIN_DATABASE_URL); }
  catch { throw new Error('Invalid or missing ADMIN_DATABASE_URL'); }
  if (!/^portfolio_admin(?:\.[a-z0-9]+)?$/.test(url.username)) {
    throw new Error('ADMIN_DATABASE_URL must use portfolio_admin');
  }
  return buildConfig({
    DATABASE_URL: env.ADMIN_DATABASE_URL,
    DATABASE_POOL_MAX: env.ADMIN_DATABASE_POOL_MAX ?? 2,
    DATABASE_CONNECTION_TIMEOUT_MS: env.ADMIN_DATABASE_CONNECTION_TIMEOUT_MS,
    DATABASE_IDLE_TIMEOUT_MS: env.ADMIN_DATABASE_IDLE_TIMEOUT_MS,
    DATABASE_CA_FILE: env.ADMIN_DATABASE_CA_FILE
  });
}

function getAdminPool() {
  if (!pool) {
    pool = new Pool(buildAdminConfig());
    pool.on('error', () => console.error('Unexpected idle admin database connection error'));
  }
  return pool;
}

async function closeAdminPool() {
  if (pool) {
    const activePool = pool;
    pool = undefined;
    await activePool.end();
  }
}

module.exports = { buildAdminConfig, getAdminPool, closeAdminPool };
