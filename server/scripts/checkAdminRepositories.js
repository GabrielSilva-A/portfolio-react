const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { getAdminPool, closeAdminPool } = require('../config/adminDatabase');

async function main() {
  let client;
  let stage = 'connection';
  try {
    client = await getAdminPool().connect();
    await client.query('BEGIN');
    assert.equal((await client.query('SELECT current_user AS role')).rows[0].role, 'portfolio_admin');
    const repo = name => require('../repositories/admin/' + name + 'Repository').createRepository(() => client);
    const tag = 'test-' + randomUUID();
    const profiles = repo('profile');
    stage = 'profile';
    const profile = await profiles.createProfile({nombre:tag,titulo_profesional:'TEST',descripcion:'TEST',email:'test@example.invalid'});
    const id = profile.id;
    assert.equal((await profiles.getProfileById(id)).nombre,tag);
    assert.equal((await profiles.updateProfile(id,{ubicacion:'TEST'})).ubicacion,'TEST');
    const categories = repo('category');
    const technologies = repo('technology');
    const cleanup = [];
    async function crud(name, repository, singular, list, args, data, patch) {
      stage = name;
      const row = await repository['create'+singular](...args,data);
      assert.ok(row.id);
      assert.equal((await repository['get'+singular+'ById'](...args,row.id)).id,row.id);
      assert.ok((await repository[list](...args)).some(r=>r.id===row.id));
      const updated = await repository['update'+singular](...args,row.id,patch);
      for (const [key,value] of Object.entries(patch)) assert.equal(updated[key],value);
      cleanup.push(async () => {
        stage = name + ' delete';
        assert.equal((await repository['delete'+singular](...args,row.id)).id,row.id);
        assert.equal(await repository['get'+singular+'ById'](...args,row.id),null);
        console.log('CRUD OK: '+name);
      });
      return row;
    }
    const category = await crud('category',categories,'Category','listCategories',[],{nombre:tag},{orden:2});
    const tech = await crud('technology',technologies,'Technology','listTechnologies',[],{nombre:tag,categoria_id:category.id},{descripcion:'TEST'});
    await crud('project',repo('project'),'Project','listProjects',[id],{titulo:tag,slug:tag,descripcion_corta:'TEST'},{publicado:true});
    await crud('skill',repo('skill'),'Skill','listSkills',[id],{tecnologia_id:tech.id,nivel:'Básico'},{nivel:'Avanzado'});
    await crud('experience',repo('experience'),'Experience','listExperiences',[id],{organizacion:tag,puesto:'TEST',fecha_inicio:'2025-01-01'},{visible:false});
    await crud('education',repo('education'),'Education','listEducationRecords',[id],{institucion:tag,titulo:'TEST',fecha_inicio:'2025-01-01',estado:'En curso'},{estado:'Finalizado'});
    await crud('socialLink',repo('socialLink'),'SocialLink','listSocialLinks',[id],{plataforma:'TEST',url:'https://example.invalid/'+tag},{visible:false});
    for (const remove of cleanup.reverse()) await remove();
    stage = 'profile delete';
    assert.equal((await profiles.deleteProfile(id)).id,id);
    assert.equal(await profiles.getProfileById(id),null);
    console.log('CRUD OK: profile');
    await client.query('ROLLBACK');
    console.log('8 repositorios OK; ROLLBACK ejecutado');
  } catch (error) {
    if (client) {
      try { await client.query('ROLLBACK'); } catch { client.release(true); client = undefined; }
    }
    console.error('Integracion fallida:',stage,error.code || 'CHECK_FAILED');
    process.exitCode = 1;
  } finally {
    if (client) client.release();
    await closeAdminPool();
  }
}
main();
