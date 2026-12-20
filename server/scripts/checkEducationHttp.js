const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { Pool } = require('pg');
const request = require('supertest');
const { createApp } = require('../app');
const { createRouter } = require('../routes/api');
const { createAdminEducationService } = require('../services/adminEducationService');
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
    const app=createApp({router:createRouter({env:{NODE_ENV:'production',AUTH_ALLOWED_ORIGIN:origin},service,educationService:createAdminEducationService({poolProvider:()=>admin})})});
    const base='/api/admin/education';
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
    const input={institucion:tag,titulo:'Programacion',tipo:'Curso',estado:'En curso',fecha_inicio:'2025-01-01',precision_inicio:'anio'};
    const read=async id=>verify('get',200,await req('get')).find(r=>r.id===id);
    const count=async()=> (await admin.query('SELECT count(*)::int AS n FROM public.educacion WHERE perfil_id=$1 AND institucion=$2',[profile,tag])).rows[0].n;
    verify('post',401,await req('post',undefined,false).send(input));
    verify('post',403,await req('post').unset('X-Portfolio-CSRF').send(input));
    verify('post',422,await req('post').send({...input,fecha_inicio:'2025-02-29'}));
    assert.equal(await count(),0);
    const created=verify('post',201,await req('post').send(input));
    const id=created.id;
    assert.equal(created.visible,false);assert.equal(created.visible_trayectoria,true);
    assert.equal(created.precision_inicio,'anio');assert.equal(created.precision_finalizacion,null);
    assert.deepEqual(await read(id),created);
    const completed=verify('patch',200,await req('patch',id).send({estado:'Finalizado',fecha_inicio:'2025-06-01',precision_inicio:'mes',fecha_finalizacion:'2025-01-01',precision_finalizacion:'anio',visible_trayectoria:false}));
    assert.equal(completed.precision_finalizacion,'anio');
    verify('patch',422,await req('patch',id).send({estado:'En curso'}));
    verify('patch',422,await req('patch',id).send({fecha_inicio:'2026-01-01',precision_inicio:'anio'}));
    assert.deepEqual(await read(id),completed);
    const published=verify('patch',200,await req('patch',id).send({visible:true}));
    assert.equal(published.visible_trayectoria,false);
    const stored=(await admin.query('SELECT fecha_inicio::text,fecha_finalizacion::text,precision_inicio,precision_finalizacion,visible,visible_trayectoria FROM public.educacion WHERE id=$1',[id])).rows[0];
    assert.deepEqual(stored,{fecha_inicio:'2025-06-01',fecha_finalizacion:'2025-01-01',precision_inicio:'mes',precision_finalizacion:'anio',visible:true,visible_trayectoria:false});
    assert.equal((await publicPool.query('SELECT id FROM public.educacion WHERE id=$1',[id])).rowCount,1);
    verify('patch',200,await req('patch',id).send({visible:false,estado:'En curso',fecha_finalizacion:null,precision_finalizacion:null}));
    assert.equal((await publicPool.query('SELECT id FROM public.educacion WHERE id=$1',[id])).rowCount,0);
    console.log('OK: seguridad, persistencia, precision, estado y visibilidad');
    const race=await Promise.all([req('patch',id).send({titulo:'Backend'}),req('patch',id).send({descripcion:'Concurrente'})]);
    for(const res of race)verify('patch',200,res);
    const final=await read(id);
    assert.equal(final.titulo,'Backend');assert.equal(final.descripcion,'Concurrente');
    const blocker=await admin.connect();
    try{
      await blocker.query('BEGIN');
      await blocker.query('LOCK TABLE public.educacion IN SHARE ROW EXCLUSIVE MODE');
      verify('patch',409,await req('patch',id).send({titulo:'No guardar'}));
    }finally{try{await blocker.query('ROLLBACK');}finally{blocker.release();}}
    assert.deepEqual(await read(id),final);
    console.log('OK: concurrencia y timeout sin perdida de datos');
    const doc=randomUUID();
    await admin.query("INSERT INTO public.educacion_documentos (id,educacion_id,nombre,tipo,ruta_storage,mime_type,tamano_bytes,cupo,hash_sha256) VALUES ($1,$2,'Fixture','Otro',$3,'image/png',1,1,$4)",[doc,id,id+'/'+doc+'.png','a'.repeat(64)]);
    verify('delete',409,await req('delete',id).send({}));
    assert.deepEqual(await read(id),final);
    assert.equal((await admin.query('SELECT id FROM public.educacion_documentos WHERE id=$1 AND educacion_id=$2',[doc,id])).rowCount,1);
    await admin.query('DELETE FROM public.educacion_documentos WHERE id=$1 AND educacion_id=$2',[doc,id]);
    verify('delete',204,await req('delete',id).send({}));
    assert.equal(await read(id),undefined);
    verify('delete',404,await req('delete',id).send({}));
    console.log('OK: restriccion de documentos y eliminacion');
  }finally{
    try{
      if(ready){
        await admin.query('DELETE FROM public.educacion_documentos WHERE educacion_id IN (SELECT id FROM public.educacion WHERE perfil_id=$1 AND institucion=$2)',[profile,tag]);
        await admin.query('DELETE FROM public.educacion WHERE perfil_id=$1 AND institucion=$2',[profile,tag]);
        assert.equal((await admin.query('SELECT count(*)::int AS n FROM public.educacion WHERE perfil_id=$1 AND institucion=$2',[profile,tag])).rows[0].n,0);
        console.log('OK: fixtures eliminados');
      }
    }finally{await Promise.all([admin.end(),publicPool.end()]);}
  }
}
main().catch(error=>{console.error('Integracion fallida:',error.code||error.message);process.exitCode=1;});
