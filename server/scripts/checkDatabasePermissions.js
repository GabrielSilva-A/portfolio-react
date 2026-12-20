const assert = require('node:assert/strict');
const { getPool, closePool } = require('../config/database');

const tables = ['perfiles', 'categorias_tecnologias', 'tecnologias',
  'proyectos', 'habilidades', 'experiencias', 'educacion',
  'redes_sociales', 'proyecto_tecnologia', 'experiencias_tecnologicas'];

async function main() {
  const client = await getPool().connect();
  try {
    await client.query('BEGIN READ ONLY');
    const identity = await client.query('SELECT current_user AS role');
    assert.equal(identity.rows[0].role, 'portfolio_app');
    for (const table of tables) {
      const name = 'public.' + table;
      const { rows: [permissions] } = await client.query(
        "SELECT row_security_active($1::regclass) AS rls, has_table_privilege(current_user, $1, 'SELECT') AS lectura, has_table_privilege(current_user, $1, 'INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') AS otros", [name]);
      assert.equal(permissions.rls, true, name + ': RLS');
      assert.equal(permissions.lectura, true, name + ': SELECT');
      assert.equal(permissions.otros, false, name + ': otros permisos');
      await client.query('SELECT * FROM ' + name + ' LIMIT 1');
      console.log('OK:', name);
    }
    await client.query('ROLLBACK');
    // Read-write transaction: verify permission denial, not read-only denial.
    await client.query('BEGIN');
    for (const sql of [
      'INSERT INTO public.proyectos DEFAULT VALUES',
      'UPDATE public.proyectos SET titulo = titulo WHERE false',
      'DELETE FROM public.proyectos WHERE false',
      'TRUNCATE public.proyectos',
      'INSERT INTO public.experiencias_tecnologicas DEFAULT VALUES',
      'UPDATE public.experiencias_tecnologicas SET visible = visible WHERE false',
      'DELETE FROM public.experiencias_tecnologicas WHERE false',
      'TRUNCATE public.experiencias_tecnologicas'
    ]) {
      await client.query('SAVEPOINT permission_test');
      try {
        await assert.rejects(client.query(sql), { code: '42501' });
      } finally {
        await client.query('ROLLBACK TO SAVEPOINT permission_test');
        await client.query('RELEASE SAVEPOINT permission_test');
      }
      console.log('OK: bloqueado', sql);
    }
    console.log('OK: permisos efectivos de portfolio_app');
  } finally {
    try { await client.query('ROLLBACK'); } finally { client.release(); }
  }
}
main().catch(error => {
  console.error('Prueba fallida:', error.code || 'ASSERTION_OR_CONNECTION');
  process.exitCode = 1;
}).finally(() => closePool());
