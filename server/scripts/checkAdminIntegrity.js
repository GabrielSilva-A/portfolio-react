const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { getAdminPool, closeAdminPool } = require('../config/adminDatabase');

async function main() {
  let client;
  let stage = 'connection';
  try {
    client = await getAdminPool().connect();
    await client.query('BEGIN');
    assert.equal((await client.query('SELECT current_user AS role')).rows[0].role,'portfolio_admin');
    const repo = name => require('../repositories/admin/'+name+'Repository').createRepository(()=>client);
    const tag = 'test-'+randomUUID();
    const p = await repo('profile').createProfile({nombre:tag,titulo_profesional:'TEST',descripcion:'TEST',email:'test@example.invalid'});
    const categories = repo('category'), technologies = repo('technology'), projects = repo('project'), skills = repo('skill');
    const c = await categories.createCategory({nombre:tag});
    const t = await technologies.createTechnology({nombre:tag,categoria_id:c.id});
    const project = await projects.createProject(p.id,{titulo:tag,slug:tag});
    await skills.createSkill(p.id,{tecnologia_id:t.id,nivel:'Básico'});
    async function reject(label,code,operation) {
      stage = label;
      await client.query('SAVEPOINT negative_case');
      try { await assert.rejects(operation,{code}); }
      finally { await client.query('ROLLBACK TO SAVEPOINT negative_case'); await client.query('RELEASE SAVEPOINT negative_case'); }
      console.log('OK: '+label);
    }
    await reject('categoria duplicada','23505',()=>categories.createCategory({nombre:tag.toUpperCase()}));
    await reject('tecnologia duplicada','23505',()=>technologies.createTechnology({nombre:tag,categoria_id:c.id}));
    await reject('categoria inexistente','23503',()=>technologies.createTechnology({nombre:tag+'-other',categoria_id:randomUUID()}));
    await reject('categoria en uso','23503',()=>categories.deleteCategory(c.id));
    await reject('tecnologia en uso','23503',()=>technologies.deleteTechnology(t.id));
    await reject('slug duplicado','23505',()=>projects.createProject(p.id,{titulo:tag,slug:tag}));
    await reject('publicacion sin descripcion','23514',()=>projects.updateProject(p.id,project.id,{publicado:true}));
    await reject('habilidad duplicada','23505',()=>skills.createSkill(p.id,{tecnologia_id:t.id,nivel:'Experto'}));
    await reject('fechas invertidas','23514',()=>repo('experience').createExperience(p.id,{organizacion:tag,puesto:'TEST',fecha_inicio:'2025-02-01',fecha_finalizacion:'2025-01-01'}));
    await reject('perfil en uso','23503',()=>repo('profile').deleteProfile(p.id));
    assert.equal((await projects.getProjectById(p.id,project.id)).publicado,false);
    await client.query('ROLLBACK');
    console.log('10 restricciones OK; ROLLBACK ejecutado');
  } catch(e) {
    if(client) { try { await client.query('ROLLBACK'); } catch { client.release(true); client=undefined; } }
    console.error('Integridad fallida:',stage,e.code || 'CHECK_FAILED');
    process.exitCode=1;
  } finally {
    if(client) client.release();
    await closeAdminPool();
  }
}
main();
