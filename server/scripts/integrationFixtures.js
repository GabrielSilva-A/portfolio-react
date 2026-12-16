const assert = require('node:assert/strict');
const {randomUUID} = require('node:crypto');

const tables = {
 perfiles: ['profile'],
 categorias_tecnologias: ['category'],
 tecnologias: ['techA','techB'],
 proyectos: ['published','draft'],
 habilidades: ['skillVisible','skillHidden'],
 experiencias: ['experienceVisible','experienceHidden'],
 educacion: ['educationVisible','educationHidden'],
 redes_sociales: ['socialVisible','socialHidden']
};
function createIds(){
 return Object.fromEntries(Object.values(tables).flat().map(key=>[key,randomUUID()]));
}
function validateIds(ids){
 const keys=Object.values(tables).flat();
 assert.deepEqual(Object.keys(ids).sort(),keys.sort());
 assert.equal(new Set(Object.values(ids)).size,keys.length);
 for(const id of Object.values(ids)) assert.match(id,/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
}
function tag(ids){return 'integration-'+ids.profile;}
async function transaction(pool,operation){
 const client=await pool.connect();
 let discard=false;
 try{
  await client.query('BEGIN');
  assert.equal((await client.query('SELECT current_user AS role')).rows[0].role,'portfolio_admin');
  const result=await operation(client);
  await client.query('COMMIT');
  return result;
 }catch(error){
  try{await client.query('ROLLBACK');}catch{discard=true;}
  throw error;
 }finally{client.release(discard);}
}
async function prepare(pool,i){
 validateIds(i);
 const t=tag(i);
 await transaction(pool,async c=>{
  await c.query("INSERT INTO public.perfiles(id,nombre,titulo_profesional,descripcion,email) VALUES($1,$2,'TEST','TEST','integration@example.invalid')",[i.profile,t]);
  await c.query('INSERT INTO public.categorias_tecnologias(id,nombre) VALUES($1,$2)',[i.category,t]);
  await c.query('INSERT INTO public.tecnologias(id,categoria_id,nombre) VALUES($1,$3,$4),($2,$3,$5)',[i.techA,i.techB,i.category,t+'-a',t+'-b']);
  await c.query("INSERT INTO public.proyectos(id,perfil_id,titulo,slug,descripcion_corta,publicado) VALUES($1,$3,$4,$4,'TEST',true),($2,$3,$5,$5,'TEST',false)",[i.published,i.draft,i.profile,t+'-published',t+'-draft']);
  await c.query('INSERT INTO public.proyecto_tecnologia(proyecto_id,tecnologia_id,orden) VALUES($1,$2,0),($1,$3,1),($4,$3,0)',[i.published,i.techA,i.techB,i.draft]);
  await c.query("INSERT INTO public.habilidades(id,perfil_id,tecnologia_id,nivel,visible) VALUES($1,$3,$4,'Básico',true),($2,$3,$5,'Intermedio',false)",[i.skillVisible,i.skillHidden,i.profile,i.techA,i.techB]);
  await c.query("INSERT INTO public.experiencias(id,perfil_id,organizacion,puesto,fecha_inicio,visible) VALUES($1,$3,$4,'Visible','2025-01-01',true),($2,$3,$4,'Oculto','2025-01-01',false)",[i.experienceVisible,i.experienceHidden,i.profile,t]);
  await c.query("INSERT INTO public.educacion(id,perfil_id,institucion,titulo,fecha_inicio,estado,visible) VALUES($1,$3,$4,'Visible','2025-01-01','En curso',true),($2,$3,$4,'Oculto','2025-01-01','En curso',false)",[i.educationVisible,i.educationHidden,i.profile,t]);
  await c.query("INSERT INTO public.redes_sociales(id,perfil_id,plataforma,url,visible) VALUES($1,$3,'github','https://example.invalid/visible',true),($2,$3,'linkedin','https://example.invalid/hidden',false)",[i.socialVisible,i.socialHidden,i.profile]);
 });
}
async function cleanup(pool,i){
 validateIds(i);
 await transaction(pool,async c=>{
  const profile=await c.query('SELECT nombre FROM public.perfiles WHERE id=$1 FOR UPDATE',[i.profile]);
  if(profile.rowCount) assert.equal(profile.rows[0].nombre,tag(i));
  const category=await c.query('SELECT nombre FROM public.categorias_tecnologias WHERE id=$1 FOR UPDATE',[i.category]);
  if(category.rowCount) assert.equal(category.rows[0].nombre,tag(i));
  for(const table of ['redes_sociales','educacion','experiencias','habilidades','proyectos']){
   await c.query('DELETE FROM public.'+table+' WHERE id=ANY($1::uuid[]) AND perfil_id=$2',[tables[table].map(k=>i[k]),i.profile]);
  }
  await c.query('DELETE FROM public.tecnologias WHERE id=ANY($1::uuid[]) AND categoria_id=$2',[[i.techA,i.techB],i.category]);
  await c.query('DELETE FROM public.categorias_tecnologias WHERE id=$1 AND nombre=$2',[i.category,tag(i)]);
  await c.query('DELETE FROM public.perfiles WHERE id=$1 AND nombre=$2',[i.profile,tag(i)]);
  for(const [table,keys] of Object.entries(tables)){
   const result=await c.query('SELECT count(*)::int AS n FROM public.'+table+' WHERE id=ANY($1::uuid[])',[keys.map(k=>i[k])]);
   assert.equal(result.rows[0].n,0,'Residual fixture: '+table);
  }
  const relations=await c.query('SELECT count(*)::int AS n FROM public.proyecto_tecnologia WHERE proyecto_id=ANY($1::uuid[])',[[i.published,i.draft]]);
  assert.equal(relations.rows[0].n,0);
 });
}
module.exports={createIds,tag,prepare,cleanup};
