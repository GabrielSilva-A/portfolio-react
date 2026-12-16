const { getPool, closePool } = require('../config/database');

async function main() {
  try {
    const result = await getPool().query('SELECT 1 AS ok, current_user AS role');
    if (result.rows[0]?.ok !== 1 || result.rows[0]?.role !== 'portfolio_app') {
      throw new Error('Unexpected database identity');
    }
    console.log('PostgreSQL OK: portfolio_app');
  } catch (error) {
    console.error('Database connection failed:', /^[A-Z0-9_]+$/.test(error.code || '') ? error.code : 'CONFIG_OR_CONNECTION');
    process.exitCode = 1;
  } finally {
    await closePool();
  }
}

main().catch(() => {
  console.error('Database check failed');
  process.exitCode = 1;
});
