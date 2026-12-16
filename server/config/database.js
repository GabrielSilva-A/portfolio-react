const { Pool } = require('pg');
const { readFileSync } = require('node:fs');

let pool;

function positiveInteger(env, name, fallback) {
  const value = Number(env[name] ?? fallback);
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new Error('Invalid configuration: ' + name);
  }
  return value;
}

function buildConfig(env = process.env) {
  let url;
  try {
    url = new URL(env.DATABASE_URL);
  } catch {
    throw new Error('Invalid or missing DATABASE_URL');
  }
  if (!['postgres:', 'postgresql:'].includes(url.protocol) ||
      !url.hostname || !url.username || !url.password ||
      url.search || url.hash) {
    throw new Error('Invalid DATABASE_URL: use a PostgreSQL URI without query parameters');
  }
  return {
    connectionString: env.DATABASE_URL,
    ssl: {
      rejectUnauthorized: true,
      ...(env.DATABASE_CA_FILE ? { ca: readFileSync(env.DATABASE_CA_FILE, 'utf8') } : {})
    },
    max: positiveInteger(env, 'DATABASE_POOL_MAX', 5),
    connectionTimeoutMillis: positiveInteger(env, 'DATABASE_CONNECTION_TIMEOUT_MS', 5000),
    idleTimeoutMillis: positiveInteger(env, 'DATABASE_IDLE_TIMEOUT_MS', 30000)
  };
}

function getPool() {
  if (!pool) {
    pool = new Pool(buildConfig());
    pool.on('error', () => console.error('Unexpected idle database connection error'));
  }
  return pool;
}

async function closePool() {
  if (pool) {
    const activePool = pool;
    pool = undefined;
    await activePool.end();
  }
}

module.exports = { buildConfig, getPool, closePool };
