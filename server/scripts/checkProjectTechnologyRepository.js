const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { getAdminPool, closeAdminPool } = require('../config/adminDatabase');
const repo = name => require('../repositories/admin/' + name + 'Repository').createRepository(getAdminPool);

async function main() {
  const tag = 'test-' + randomUUID();
  const profile = randomUUID(), category = randomUUID(), project = randomUUID();
  const a = randomUUID(), b = randomUUID();
  let pool, created = false;
  try {
    pool = getAdminPool();
    assert.equal((await pool.query('SELECT current_user AS role')).rows[0].role,'portfolio_admin');
    const client = await pool.connect();
    let discard = false;
    try {
      await client.query('BEGIN');
      await client.query("INSERT INTO public.perfiles (id,nombre,titulo_profesional,descripcion,email) VALUES ($1,$2,'TEST','TEST','test@example.invalid')",[profile,tag]);
      await client.query('INSERT INTO public.categorias_tecnologias (id,nombre) VALUES ($1,$2)',[category,tag]);
      await client.query('INSERT INTO public.tecnologias (id,categoria_id,nombre) VALUES ($1,$3,$4),($2,$3,$5)',[a,b,category,tag+'-a',tag+'-b']);
      await client.query('INSERT INTO public.proyectos (id,perfil_id,titulo,slug) VALUES ($1,$2,$3,$3)',[project,profile,tag]);
      created = true;
      await client.query('COMMIT');
    } catch (e) {
      try { await client.query('ROLLBACK'); } catch { discard = true; throw e; }
      throw e;
    } finally {
      client.release(discard);
    }
    const relations = repo('projectTechnology');
    const ids = async () => (await relations.listTechnologies(profile,project)).map(r=>r.tecnologia_id);
    await relations.replaceTechnologies(profile,project,[a,b]);
    assert.deepEqual(await ids(),[a,b]);
    console.log('OK: asociacion y orden');
    const initial = await relations.listTechnologies(profile,project);
    await relations.replaceTechnologies(profile,project,[b,a]);
    const reordered = await relations.listTechnologies(profile,project);
    assert.deepEqual(reordered.map(r=>r.tecnologia_id),[b,a]);
    for (const link of reordered) {
      const previous = initial.find(r=>r.tecnologia_id===link.tecnologia_id);
      assert.equal(new Date(link.created_at).getTime(),new Date(previous.created_at).getTime());
    }
    console.log('OK: reordenamiento conserva fecha de creación');
    await relations.replaceTechnologies(profile,project,[b]);
    assert.deepEqual(await ids(),[b]);
    console.log('OK: reemplazo');
    await assert.rejects(relations.replaceTechnologies(profile,project,[a,randomUUID()]),{code:'23503'});
    assert.deepEqual(await ids(),[b]);
    console.log('OK: rollback conserva asociaciones anteriores');
    assert.equal(await relations.replaceTechnologies(randomUUID(),project,[a]),null);
    assert.deepEqual(await ids(),[b]);
    console.log('OK: perfil incorrecto no modifica relaciones');
    await relations.replaceTechnologies(profile,project,[]);
    assert.deepEqual(await ids(),[]);
    console.log('OK: eliminar asociaciones');
  } catch (e) {
    console.error('Integracion fallida:',e.code || 'CHECK_FAILED');
    process.exitCode=1;
  } finally {
    if (created) {
      try {
        await pool.query('DELETE FROM public.proyectos WHERE id=$1 AND perfil_id=$2',[project,profile]);
        await pool.query('DELETE FROM public.tecnologias WHERE id IN ($1,$2) AND categoria_id=$3',[a,b,category]);
        await pool.query('DELETE FROM public.categorias_tecnologias WHERE id=$1',[category]);
        await pool.query('DELETE FROM public.perfiles WHERE id=$1',[profile]);
        console.log('OK: fixtures eliminados');
      } catch(e) {
        console.error('Limpieza fallida:',e.code || 'CHECK_FAILED', {profile,category,project,a,b});
        process.exitCode=1;
      }
    }
    await closeAdminPool();
  }
}
main();
