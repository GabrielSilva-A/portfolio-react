const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { Pool } = require('pg');
const request = require('supertest');
const { createApp } = require('../app');
const { createRouter } = require('../routes/api');
const { createAdminTechnologyExperienceService } = require('../services/adminTechnologyExperienceService');
const { createAdminProjectTechnologyService } = require('../services/adminProjectTechnologyService');
const { createRepository } = require('../repositories/postgresPortfolioRepository');
const { check } = require('./checkResponseSchema');
const spec = require('../../postman/specs/openapi.json');

async function main() {
  if (!process.env.PGPASSWORD) throw new Error('PGPASSWORD local requerido');
  const config={host:'127.0.0.1',port:5432,database:'portfolio_restore_test',user:'postgres',password:process.env.PGPASSWORD,ssl:false};
  const admin=new Pool({...config,options:'-c role=portfolio_admin'});
  const publicPool=new Pool({...config,options:'-c role=portfolio_app'});
  const category=randomUUID(), project=randomUUID(), a=randomUUID(), b=randomUUID(), tag='http-'+randomUUID();
  let profile, created=false;
  try {
    for(const [pool,role] of [[admin,'portfolio_admin'],[publicPool,'portfolio_app']]){
      const {rows:[row]}=await pool.query('SELECT current_database() AS db,current_user AS role');
      assert.equal(row.db,'portfolio_restore_test');assert.equal(row.role,role);
    }
    const profiles=(await admin.query('SELECT id FROM public.perfiles LIMIT 2')).rows;
    assert.equal(profiles.length,1,'La restauracion debe contener exactamente un perfil');
    profile=profiles[0].id;
    const client=await admin.connect();
    try {
      await client.query('BEGIN');
      await client.query('INSERT INTO public.categorias_tecnologias(id,nombre) VALUES($1,$2)',[category,tag]);
      await client.query('INSERT INTO public.tecnologias(id,categoria_id,nombre) VALUES($1,$3,$4),($2,$3,$5)',[a,b,category,tag+'-a',tag+'-b']);
      await client.query("INSERT INTO public.proyectos(id,perfil_id,titulo,slug,descripcion_corta,publicado) VALUES($1,$2,$3,$3,'TEST',true)",[project,profile,tag]);
      await client.query('INSERT INTO public.proyecto_tecnologia(proyecto_id,tecnologia_id,orden) VALUES($1,$2,0),($1,$3,1)',[project,a,b]);
      await client.query('COMMIT');created=true;
    } catch(error){await client.query('ROLLBACK');throw error;} finally{client.release();}
    const origin='https://portfolio.example.test',token='a'.repeat(43);
    const service={me:async value=>{if(value!==token)throw Object.assign(new Error('AUTH_REQUIRED'),{code:'AUTH_REQUIRED'});return {userId:profile};}};
    const app=createApp({router:createRouter({env:{NODE_ENV:'production',AUTH_ALLOWED_ORIGIN:origin},service,technologyExperienceService:createAdminTechnologyExperienceService({poolProvider:()=>admin}),projectTechnologyService:createAdminProjectTechnologyService({poolProvider:()=>admin})})});
    const contractPath='/api/admin/projects/{id}/technologies/{technologyId}/experience';
    const base='/api/admin/projects/'+project+'/technologies';
    const req=(method,tech=a,auth=true)=>{
      let call=request(app)[method](base+'/'+tech+'/experience');
      if(auth)call=call.set('Cookie','portfolio_session='+token);
      if(method!=='get')call=call.set('Origin',origin).set('X-Portfolio-CSRF','1').type('json');
      return call;
    };
    const verify=(method,status,res)=>{
      assert.equal(res.status,status);assert.equal(res.headers['cache-control'],'no-store');
      if(status===204)assert.equal(res.text,'');
      else check(spec.paths[contractPath][method].responses[status].content['application/json'].schema,res.body);
    };
    const draft={necesidad:null,aprendizaje:null,aplicacion:null,resultado:null,visible:false};
    const visible={necesidad:'Necesidad',aprendizaje:'Aprendizaje',aplicacion:'Aplicacion',resultado:null,visible:true};
    const repo=createRepository(()=>publicPool);
    const publicProject=async()=> (await repo.getPortfolio(profile)).projects.find(p=>p.title===tag);
    verify('get',404,await req('get'));
    verify('put',401,await req('put',a,false).send(visible));
    verify('put',403,await req('put').unset('X-Portfolio-CSRF').send(visible));
    verify('put',422,await req('put').send({...draft,visible:true}));
    verify('get',404,await req('get'));
    console.log('OK: autenticacion, CSRF y validacion');
    verify('put',200,await req('put').send(draft));
    verify('get',200,await req('get'));
    assert.deepEqual((await publicProject()).technologyExperiences,[]);
    verify('put',200,await req('put').send(visible));
    verify('put',200,await req('put',b).send(draft));
    const read=await req('get');verify('get',200,read);
    for(const [key,value] of Object.entries(visible))assert.equal(read.body[key],value);
    assert.deepEqual((await publicProject()).technologyExperiences,[{technology:tag+'-a',necesidad:visible.necesidad,aprendizaje:visible.aprendizaje,aplicacion:visible.aplicacion,resultado:null}]);
    console.log('OK: persistencia HTTP y lectura publica real');
    const replace=ids=>request(app).put(base).set('Cookie','portfolio_session='+token).set('Origin',origin).set('X-Portfolio-CSRF','1').type('json').send({technologyIds:ids});
    assert.equal((await replace([b])).status,409);
    assert.equal((await replace([b,a])).status,200);
    assert.deepEqual((await publicProject()).technologies,[tag+'-b',tag+'-a']);
    assert.deepEqual((await req('get')).body,read.body);
    console.log('OK: conflicto y reordenamiento sin perdida');
    await admin.query('UPDATE public.proyectos SET publicado=false WHERE id=$1',[project]);
    assert.equal(await publicProject(),undefined);
    await admin.query('UPDATE public.proyectos SET publicado=true WHERE id=$1',[project]);
    assert.equal((await publicProject()).technologyExperiences.length,1);
    verify('put',200,await req('put').send({...visible,visible:false}));
    assert.deepEqual((await publicProject()).technologyExperiences,[]);
    verify('put',200,await req('put').send(visible));
    console.log('OK: despublicacion, republicacion y visibilidad individual');

    const first={...visible,resultado:'Primera escritura'};
    const second={...visible,resultado:'Segunda escritura'};
    const responses=await Promise.all([req('put').send(first),req('put').send(second)]);
    for(const response of responses)verify('put',200,response);
    const final=await req('get');verify('get',200,final);
    assert.ok([first.resultado,second.resultado].includes(final.body.resultado));
    for(const key of ['necesidad','aprendizaje','aplicacion','visible'])assert.equal(final.body[key],visible[key]);
    assert.equal((await publicProject()).technologyExperiences[0].resultado,final.body.resultado);
    console.log('OK: escrituras concurrentes y consistencia publica');

    const blocker=await admin.connect();
    try {
      await blocker.query('BEGIN');
      await blocker.query('LOCK TABLE public.proyectos IN SHARE ROW EXCLUSIVE MODE');
      const conflict=await req('put').send({...visible,resultado:'No debe guardarse'});
      verify('put',409,conflict);
    } finally {
      try { await blocker.query('ROLLBACK'); } finally { blocker.release(); }
    }
    const afterConflict=await req('get');verify('get',200,afterConflict);
    assert.deepEqual(afterConflict.body,final.body);
    console.log('OK: timeout de bloqueo y conservacion de datos');

    const race=await Promise.all([req('put').send(visible),replace([b])]);
    verify('put',200,race[0]);assert.equal(race[1].status,409);
    assert.deepEqual((await publicProject()).technologies,[tag+'-b',tag+'-a']);
    console.log('OK: escritura concurrente con desvinculacion protegida');
    verify('delete',204,await req('delete').send({}));
    verify('get',404,await req('get'));
    assert.deepEqual((await publicProject()).technologyExperiences,[]);
    assert.equal((await replace([b])).status,200);
    console.log('OK: borrado y desvinculacion');
  } finally {
    try {
      if(created){
        const client=await admin.connect();
        try{
          await client.query('BEGIN');
          await client.query('DELETE FROM public.experiencias_tecnologicas WHERE proyecto_id=$1',[project]);
          await client.query('DELETE FROM public.proyectos WHERE id=$1 AND perfil_id=$2',[project,profile]);
          await client.query('DELETE FROM public.tecnologias WHERE id IN ($1,$2) AND categoria_id=$3',[a,b,category]);
          await client.query('DELETE FROM public.categorias_tecnologias WHERE id=$1',[category]);
          await client.query('COMMIT');console.log('OK: fixtures eliminados');
        }catch(error){await client.query('ROLLBACK');console.error('Fixtures pendientes:',{project,category,a,b});throw error;}finally{client.release();}
      }
    }finally{await Promise.all([admin.end(),publicPool.end()]);}
  }
}
main().catch(error=>{console.error('Integracion fallida:',error.code||error.message);process.exitCode=1;});
