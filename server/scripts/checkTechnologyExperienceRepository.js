const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { Client } = require('pg');
const { createRepository: experiences } = require('../repositories/admin/technologyExperienceRepository');
const { createRepository: relations } = require('../repositories/admin/projectTechnologyRepository');

async function main() {
  if (!process.env.PGPASSWORD) throw new Error('PGPASSWORD local requerido');
  const client = new Client({host:'127.0.0.1',port:5432,database:'portfolio_restore_test',user:'postgres',password:process.env.PGPASSWORD,ssl:false});
  await client.connect();
  try {
    assert.equal((await client.query('SELECT current_database() AS db')).rows[0].db,'portfolio_restore_test');
    await client.query('BEGIN');
    await client.query('SET LOCAL ROLE portfolio_admin');
    const profile=randomUUID(), category=randomUUID(), project=randomUUID(), a=randomUUID(), b=randomUUID(), tag='test-'+randomUUID();
    await client.query("INSERT INTO public.perfiles(id,nombre,titulo_profesional,descripcion,email) VALUES($1,$2,'TEST','TEST','test@example.invalid')",[profile,tag]);
    await client.query('INSERT INTO public.categorias_tecnologias(id,nombre) VALUES($1,$2)',[category,tag]);
    await client.query('INSERT INTO public.tecnologias(id,categoria_id,nombre) VALUES($1,$3,$4),($2,$3,$5)',[a,b,category,tag+'-a',tag+'-b']);
    await client.query('INSERT INTO public.proyectos(id,perfil_id,titulo,slug) VALUES($1,$2,$3,$3)',[project,profile,tag]);
    const e=experiences(()=>client), r=relations(()=>client);
    const replace=ids=>r.replaceTechnologiesInTransaction(client,profile,project,ids);
    const draft={necesidad:null,aprendizaje:null,aplicacion:null,resultado:null,visible:false};
    const published={necesidad:'Necesidad',aprendizaje:'Aprendizaje',aplicacion:'Aplicación',resultado:null,visible:true};
    await replace([a,b]);
    assert.equal(await e.getExperience(profile,project,a),null);
    assert.equal(await e.replaceExperience(profile,project,randomUUID(),draft),null);
    const created=await e.replaceExperience(profile,project,a,draft);
    assert.equal(created.visible,false);
    assert.deepEqual(await e.getExperience(profile,project,a),created);
    console.log('OK: borrador y lectura');
    const updated=await e.replaceExperience(profile,project,a,published);
    for(const [key,value] of Object.entries(published)) assert.equal(updated[key],value);
    assert.deepEqual(updated.created_at,created.created_at);
    assert.equal(await e.getExperience(randomUUID(),project,a),null);
    assert.equal(await e.replaceExperience(randomUUID(),project,a,draft),null);
    assert.equal(await e.deleteExperience(randomUUID(),project,a),null);
    console.log('OK: actualizacion y aislamiento por perfil');
    await replace([b,a]);
    assert.deepEqual((await r.listTechnologies(profile,project)).map(row=>row.tecnologia_id),[b,a]);
    assert.deepEqual(await e.getExperience(profile,project,a),updated);
    console.log('OK: reordenamiento conserva experiencia');
    await client.query('SAVEPOINT protected_link');
    await assert.rejects(replace([b]),error=>['23503','23001'].includes(error.code));
    await client.query('ROLLBACK TO SAVEPOINT protected_link');
    assert.deepEqual((await r.listTechnologies(profile,project)).map(row=>row.tecnologia_id),[b,a]);
    assert.deepEqual(await e.getExperience(profile,project,a),updated);
    console.log('OK: desvinculacion protegida y rollback');
    assert.ok(await e.deleteExperience(profile,project,a));
    assert.equal(await e.getExperience(profile,project,a),null);
    await replace([b]);
    assert.deepEqual((await r.listTechnologies(profile,project)).map(row=>row.tecnologia_id),[b]);
    console.log('OK: borrado explicito y desvinculacion');
  } finally {
    try { await client.query('ROLLBACK'); console.log('ROLLBACK ejecutado'); }
    finally { await client.end(); }
  }
}
main().catch(error=>{console.error('Integracion fallida:',error.code || error.message);process.exitCode=1;});
