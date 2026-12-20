const { getAdminPool, closeAdminPool } = require('../config/adminDatabase');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');

async function main() {
  let client;
  try {
    client = await getAdminPool().connect();
    await client.query('BEGIN');
    const identity = await client.query('SELECT current_user AS role');
    assert.equal(identity.rows[0].role, 'portfolio_admin');
    const tables = ['perfiles','categorias_tecnologias','tecnologias','proyectos','habilidades','experiencias','educacion','redes_sociales','proyecto_tecnologia', 'experiencias_tecnologicas'];
    for (const table of tables) {
      const { rows: [r] } = await client.query("SELECT has_table_privilege(current_user,$1,'SELECT') AS s, has_table_privilege(current_user,$1,'INSERT') AS i, has_table_privilege(current_user,$1,'UPDATE') AS u, has_table_privilege(current_user,$1,'DELETE') AS d, has_table_privilege(current_user,$1,'TRUNCATE,REFERENCES,TRIGGER') AS t, row_security_active($1::regclass) AS rls", ['public.'+table]);
      assert.ok(r.s && r.i && r.u && r.d && !r.t && r.rls);
      console.log('Permisos OK: '+table);
    }
    const id = randomUUID();
    const project = randomUUID();
    await client.query("INSERT INTO public.perfiles (id,nombre,titulo_profesional,descripcion,email) VALUES ($1,'TEST','TEST','TEST','test@example.invalid')",[id]);
    await client.query("INSERT INTO public.proyectos (id,perfil_id,titulo,slug) VALUES ($1,$2,'TEST',$3)",[project,id,'test-'+project]);
    const read = await client.query('SELECT publicado FROM public.proyectos WHERE id=$1',[project]);
    assert.equal(read.rows[0].publicado,false);
    const updated = await client.query("UPDATE public.proyectos SET titulo='TEST actualizado' WHERE id=$1 RETURNING titulo",[project]);
    assert.equal(updated.rows[0].titulo,'TEST actualizado');
    assert.equal((await client.query('DELETE FROM public.proyectos WHERE id=$1',[project])).rowCount,1);
    assert.equal((await client.query('DELETE FROM public.perfiles WHERE id=$1',[id])).rowCount,1);
    await client.query('ROLLBACK');
    console.log('CRUD administrativo OK; ROLLBACK ejecutado');
  } catch (error) {
    if (client) {
      try { await client.query('ROLLBACK'); } catch { client.release(true); client = undefined; }
    }
    console.error('Validacion administrativa fallida:', error.code || 'CHECK_FAILED');
    process.exitCode = 1;
  } finally {
    if (client) client.release();
    await closeAdminPool();
  }
}
main();
