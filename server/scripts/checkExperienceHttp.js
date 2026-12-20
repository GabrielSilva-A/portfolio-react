const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { Pool } = require('pg');
const request = require('supertest');
const { createApp } = require('../app');
const { createRouter } = require('../routes/api');
const { createAdminExperienceService } = require('../services/adminExperienceService');
const { createRepository } = require('../repositories/postgresPortfolioRepository');
const { check } = require('./checkResponseSchema');
const spec = require('../../postman/specs/openapi.json');

async function main() {
  if (!process.env.PGPASSWORD) throw new Error('PGPASSWORD local requerido');
  const config={host:'127.0.0.1',port:5432,database:'portfolio_restore_test',user:'postgres',password:process.env.PGPASSWORD,ssl:false};
  const admin=new Pool({...config,options:'-c role=portfolio_admin'});
  const publicPool=new Pool({...config,options:'-c role=portfolio_app'});
  const tag='http-'+randomUUID();
  console.log('TRACE: fixture',tag);
  let profile, ready=false;
  try {
    for(const [pool,role] of [[admin,'portfolio_admin'],[publicPool,'portfolio_app']]){
      const {rows:[row]}=await pool.query('SELECT current_database() AS db,current_user AS role');
      assert.equal(row.db,'portfolio_restore_test');assert.equal(row.role,role);
    }
    const profiles=(await admin.query('SELECT id FROM public.perfiles LIMIT 2')).rows;
    assert.equal(profiles.length,1,'La restauracion debe contener exactamente un perfil');
    profile=profiles[0].id;
    ready=true;
    const origin='https://portfolio.example.test',token='a'.repeat(43);
    const service={me:async value=>{if(value!==token)throw Object.assign(new Error('AUTH_REQUIRED'),{code:'AUTH_REQUIRED'});return {userId:profile};}};
    const app=createApp({router:createRouter({env:{NODE_ENV:'production',AUTH_ALLOWED_ORIGIN:origin},service,experienceService:createAdminExperienceService({poolProvider:()=>admin})})});
    const base='/api/admin/experiences';
    const req=(method,id,auth=true)=>{
      let call=request(app)[method](base+(id?'/'+id:''));
      if(auth)call=call.set('Cookie','portfolio_session='+token);
      if(method!=='get')call=call.set('Origin',origin).set('X-Portfolio-CSRF','1').type('json');
      return call;
    };
    const verify=(method,status,res)=>{
      assert.equal(res.status,status);assert.equal(res.headers['cache-control'],'no-store');
      const path=base+(['patch','delete'].includes(method)?'/{id}':'');
      if(status===204)assert.equal(res.text,'');
      else check(spec.paths[path][method].responses[status].content['application/json'].schema,res.body);
      return res.body;
    };
    const input={organizacion:tag,puesto:'Desarrollador',fecha_inicio:'2025-01-01'};
    const repo=createRepository(()=>publicPool);
    const publicRows=async()=> (await repo.getPortfolio(profile)).experience.filter(r=>r.company===tag);
    const read=async id=>verify('get',200,await req('get')).find(r=>r.id===id);
    verify('post',401,await req('post',undefined,false).send(input));
    verify('post',403,await req('post').unset('X-Portfolio-CSRF').send(input));
    verify('post',422,await req('post').send({...input,fecha_inicio:'2025-02-29'}));
    assert.equal((await admin.query('SELECT count(*)::int AS n FROM public.experiencias WHERE perfil_id=$1 AND organizacion=$2',[profile,tag])).rows[0].n,0);
    console.log('OK: autenticacion, CSRF y validacion');
    const created=verify('post',201,await req('post').send(input));
    const id=created.id;
    console.log('TRACE: experiencia creada',id);
    assert.equal(created.visible,false);assert.equal(created.orden,0);
    assert.equal(created.fecha_inicio,input.fecha_inicio);assert.equal(created.fecha_finalizacion,null);
    assert.equal(created.precision_inicio,'mes');
    assert.equal(created.precision_finalizacion,null);
    assert.equal(created.visible_trayectoria,true);
    assert.deepEqual(await read(id),created);
    const annual=verify('patch',200,await req('patch',id).send({fecha_inicio:'2025-06-01',precision_inicio:'mes',fecha_finalizacion:'2025-01-01',precision_finalizacion:'anio',visible_trayectoria:false}));
    assert.equal(annual.precision_finalizacion,'anio');
    const preserved=verify('patch',200,await req('patch',id).send({fecha_inicio:'2025-06-01',fecha_finalizacion:'2025-01-01',descripcion:'Legacy'}));
    assert.equal(preserved.precision_finalizacion,'anio');
    assert.equal(preserved.visible_trayectoria,false);
    const independent=verify('patch',200,await req('patch',id).send({visible:true}));
    assert.equal(independent.visible_trayectoria,false);
    const stored=(await admin.query('SELECT fecha_inicio::text,fecha_finalizacion::text,precision_inicio,precision_finalizacion,visible_trayectoria FROM public.experiencias WHERE id=$1',[id])).rows[0];
    assert.deepEqual(stored,{fecha_inicio:'2025-06-01',fecha_finalizacion:'2025-01-01',precision_inicio:'mes',precision_finalizacion:'anio',visible_trayectoria:false});
    verify('patch',422,await req('patch',id).send({fecha_inicio:'2026-01-01',precision_inicio:'anio'}));
    assert.deepEqual(await read(id),independent);
    const legacy=verify('patch',200,await req('patch',id).send({fecha_inicio:'2025-03-15',fecha_finalizacion:null,visible:false,visible_trayectoria:true}));
    assert.equal(legacy.fecha_inicio,'2025-03-15');
    assert.equal(legacy.precision_inicio,'mes');
    assert.equal(legacy.precision_finalizacion,null);
    console.log('OK: precision anual y mensual, fechas legacy y visibilidad independiente');
    assert.deepEqual(await publicRows(),[]);
    const published=verify('patch',200,await req('patch',id).send({visible:true,fecha_finalizacion:'2025-06-30',descripcion:'Resultado'}));
    assert.deepEqual(await publicRows(),[{position:input.puesto,company:tag,period:'2025 - 2025',description:'Resultado'}]);
    verify('patch',422,await req('patch',id).send({fecha_inicio:'2026-01-01'}));
    assert.deepEqual(await read(id),published);
    console.log('OK: persistencia, visibilidad y validacion de fechas combinadas');
    console.log('TRACE: antes de quitar fecha final');
    verify('patch',200,await req('patch',id).send({fecha_finalizacion:null}));
    console.log('TRACE: fecha final quitada');
    console.log('TRACE: antes de lectura publica');
    assert.equal((await publicRows())[0].period,'2025 - Actualidad');
    console.log('TRACE: lectura publica correcta');
    console.log('TRACE: antes de ocultar');
    verify('patch',200,await req('patch',id).send({visible:false}));
    console.log('TRACE: experiencia oculta');
    assert.deepEqual(await publicRows(),[]);
    console.log('TRACE: antes de republicar');
    verify('patch',200,await req('patch',id).send({visible:true}));
    console.log('TRACE: experiencia republicada');
    console.log('TRACE: antes de solicitudes concurrentes');
    const race=await Promise.all([req('patch',id).send({puesto:'Backend'}),req('patch',id).send({descripcion:'Concurrente'})]);
    console.log('TRACE: solicitudes concurrentes respondieron');
    for(const res of race)verify('patch',200,res);
    const final=await read(id);
    assert.equal(final.puesto,'Backend');assert.equal(final.descripcion,'Concurrente');
    assert.equal((await publicRows())[0].position,'Backend');
    assert.equal((await publicRows())[0].description,'Concurrente');
    console.log('OK: cambios concurrentes sin perdida y lectura publica');
    const blocker=await admin.connect();
    try {
      await blocker.query('BEGIN');
      await blocker.query('LOCK TABLE public.experiencias IN SHARE ROW EXCLUSIVE MODE');
      verify('patch',409,await req('patch',id).send({puesto:'No guardar'}));
    } finally {
      try{await blocker.query('ROLLBACK');}finally{blocker.release();}
    }
    assert.deepEqual(await read(id),final);
    console.log('OK: timeout de bloqueo y conservacion de datos');
    verify('delete',204,await req('delete',id).send({}));
    assert.equal(await read(id),undefined);
    assert.deepEqual(await publicRows(),[]);
    verify('delete',404,await req('delete',id).send({}));
    console.log('OK: eliminacion y ausencia publica');
  } finally {
    try {
      if(ready){
        await admin.query('DELETE FROM public.experiencias WHERE perfil_id=$1 AND organizacion=$2',[profile,tag]);
        assert.equal((await admin.query('SELECT count(*)::int AS n FROM public.experiencias WHERE perfil_id=$1 AND organizacion=$2',[profile,tag])).rows[0].n,0);
        console.log('OK: fixtures eliminados');
      }
    }finally{await Promise.all([admin.end(),publicPool.end()]);}
  }
}
main().catch(error=>{console.error('Integracion fallida:',error.code||error.message);process.exitCode=1;});
