const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { Client } = require('pg');
const { createRepository } = require('../repositories/admin/experienceRepository');

async function main() {
  if (!process.env.PGPASSWORD) throw new Error('PGPASSWORD local requerido');
  const client = new Client({host:'127.0.0.1',port:5432,database:'portfolio_restore_test',user:'postgres',password:process.env.PGPASSWORD,ssl:false});
  await client.connect();
  let begun = false;
  try {
    assert.equal((await client.query('SELECT current_database() AS db')).rows[0].db,'portfolio_restore_test');
    await client.query('BEGIN');
    begun = true;
    await client.query('SET LOCAL ROLE portfolio_admin');
    assert.equal((await client.query('SELECT current_user AS role')).rows[0].role,'portfolio_admin');
    const profile = randomUUID(), other = randomUUID();
    for (const id of [profile,other]) {
      await client.query("INSERT INTO public.perfiles(id,nombre,titulo_profesional,descripcion,email) VALUES($1,$2,'TEST','TEST',$3)",[id,'test-'+id,id+'@example.invalid']);
    }
    const repo = createRepository(()=>client);
    const input = {organizacion:'Empresa de prueba',puesto:'Desarrollador',descripcion:null,fecha_inicio:'2025-01-01',fecha_finalizacion:null,visible:false,orden:2};
    assert.deepEqual(await repo.listExperiences(profile),[]);
    const a = await repo.createExperience(profile,input);
    assert.equal(a.perfil_id,profile);
    assert.equal(a.visible,false);
    assert.equal(a.fecha_finalizacion,null);
    assert.deepEqual(await repo.getExperienceById(profile,a.id),a);
    const b = await repo.createExperience(profile,{...input,orden:0});
    const c = await repo.createExperience(profile,{...input,orden:0});
    assert.deepEqual((await repo.listExperiences(profile)).map(r=>r.id),[...[b.id,c.id].sort(),a.id]);
    console.log('OK: creacion, lectura y orden determinista');
    const updated = await repo.updateExperience(profile,a.id,{fecha_finalizacion:'2025-06-30',descripcion:'Resultado',visible:true,orden:1});
    assert.equal(updated.descripcion,'Resultado');
    assert.equal(updated.visible,true);
    assert.equal(updated.orden,1);
    assert.deepEqual(updated.created_at,a.created_at);
    assert.equal((await client.query('SELECT fecha_finalizacion::text AS fecha FROM public.experiencias WHERE id=$1',[a.id])).rows[0].fecha,'2025-06-30');
    assert.equal((await repo.updateExperience(profile,a.id,{fecha_finalizacion:null})).fecha_finalizacion,null);
    console.log('OK: modificacion y fecha final opcional');
    assert.deepEqual(await repo.listExperiences(other),[]);
    assert.equal(await repo.getExperienceById(other,a.id),null);
    assert.equal(await repo.updateExperience(other,a.id,{puesto:'No permitido'}),null);
    assert.equal(await repo.deleteExperience(other,a.id),null);
    assert.equal((await repo.getExperienceById(profile,a.id)).puesto,input.puesto);
    console.log('OK: aislamiento por perfil en el repositorio');
    await assert.rejects(repo.createExperience(profile,{...input,fecha_inicio:'2025-02-29'}),/Invalid experience data/);
    await client.query('SAVEPOINT invalid_dates');
    await assert.rejects(repo.updateExperience(profile,a.id,{fecha_finalizacion:'2024-12-31'}),error=>error.code==='23514');
    await client.query('ROLLBACK TO SAVEPOINT invalid_dates');
    assert.equal((await repo.getExperienceById(profile,a.id)).fecha_finalizacion,null);
    await client.query('SAVEPOINT invalid_order');
    await assert.rejects(client.query('UPDATE public.experiencias SET orden=-1 WHERE id=$1',[a.id]),error=>error.code==='23514');
    await client.query('ROLLBACK TO SAVEPOINT invalid_order');
    assert.equal((await repo.getExperienceById(profile,a.id)).orden,1);
    console.log('OK: validacion y restricciones SQL con rollback parcial');
    for (const row of [a,b,c]) {
      assert.equal((await repo.deleteExperience(profile,row.id)).id,row.id);
      assert.equal(await repo.getExperienceById(profile,row.id),null);
    }
    assert.deepEqual(await repo.listExperiences(profile),[]);
    assert.equal(await repo.deleteExperience(profile,a.id),null);
    console.log('OK: eliminacion y ausencia de registros');
  } finally {
    try { if (begun) { await client.query('ROLLBACK'); console.log('ROLLBACK ejecutado'); } }
    finally { await client.end(); }
  }
}
main().catch(error=>{console.error('Integracion fallida:',error.code || error.message);process.exitCode=1;});
