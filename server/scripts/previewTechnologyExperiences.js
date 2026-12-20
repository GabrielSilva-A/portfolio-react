const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const path=require('node:path');
const express=require('express');
const {Client}=require('pg');
const {createRepository}=require('../repositories/postgresPortfolioRepository');
const {createService}=require('../services/portfolioService');
const {check}=require('./checkResponseSchema');
const spec=require('../../postman/specs/openapi.json');

async function main(){
  if(!process.env.PGPASSWORD)throw new Error('PGPASSWORD local requerido');
  const client=new Client({host:'127.0.0.1',port:5432,database:'portfolio_restore_test',user:'postgres',password:process.env.PGPASSWORD,ssl:false});
  await client.connect();
  let server;
  try{
    assert.equal((await client.query('SELECT current_database() AS db')).rows[0].db,'portfolio_restore_test');
    await client.query('BEGIN');
    await client.query('SET LOCAL ROLE portfolio_admin');
    const profile=randomUUID(),category=randomUUID(),project=randomUUID(),tag='preview-'+randomUUID();
    const ids=[randomUUID(),randomUUID(),randomUUID()];
    await client.query("INSERT INTO public.perfiles(id,nombre,titulo_profesional,descripcion,email) VALUES($1,'Portfolio de prueba','Desarrollador','Escenario ficticio de validación','test@example.invalid')",[profile]);
    await client.query('INSERT INTO public.categorias_tecnologias(id,nombre) VALUES($1,$2)',[category,tag]);
    const names=['React','PostgreSQL','Express'].map(name=>name+' (prueba '+tag.slice(-8)+')');
    for(let i=0;i<ids.length;i++)await client.query('INSERT INTO public.tecnologias(id,categoria_id,nombre) VALUES($1,$2,$3)',[ids[i],category,names[i]]);
    await client.query("INSERT INTO public.proyectos(id,perfil_id,titulo,slug,descripcion_corta,publicado,github_url,demo_url) VALUES($1,$2,'Proyecto de prueba',$3,'Escenario ficticio para comprobar experiencias tecnológicas',true,'https://example.invalid','#')",[project,profile,tag]);
    for(let i=0;i<ids.length;i++)await client.query('INSERT INTO public.proyecto_tecnologia(proyecto_id,tecnologia_id,orden) VALUES($1,$2,$3)',[project,ids[i],i]);
    await client.query("INSERT INTO public.experiencias_tecnologicas(proyecto_id,tecnologia_id,necesidad,aprendizaje,aplicacion,resultado,visible) VALUES($1,$2,'Necesitábamos una interfaz interactiva.','Estudiamos componentes y estado.','Construimos tarjetas con relatos desplegables.','Interfaz reutilizable.',true),($1,$3,'Necesitábamos conservar datos relacionados.','Estudiamos SQL y transacciones.','Implementamos relaciones y restricciones.',NULL,true),($1,$4,'BORRADOR PRIVADO',NULL,NULL,NULL,false)",[project,ids[0],ids[1],ids[2]]);
    await client.query('SET LOCAL ROLE portfolio_app');
    // The outer transaction owns fixtures; the repository's read transaction
    // boundaries are adapted to this isolated snapshot, never committed.
    const adapter={query:(sql,params)=>/^(BEGIN|COMMIT|ROLLBACK)\b/.test(sql)?Promise.resolve({rows:[]}):client.query(sql,params),release(){}};
    const service=createService({env:{PORTFOLIO_SOURCE:'postgres',PORTFOLIO_PROFILE_ID:profile},postgresRepo:createRepository(()=>({connect:async()=>adapter}))});
    const data=await service.getPortfolio();
    assert.equal(data.projects.length,1);
    assert.equal(data.projects[0].technologyExperiences.length,2);
    assert.ok(!JSON.stringify(data).includes('BORRADOR PRIVADO'));
    check(spec.paths['/api/portfolio'].get.responses['200'].content['application/json'].schema,data);
    const app=express();
    app.get('/api/portfolio',(_req,res)=>res.set('Cache-Control','no-store').json(data));
    app.use('/api',(_req,res)=>res.status(404).json({success:false,message:'Deshabilitado en vista de prueba'}));
    const dist=path.resolve(__dirname,'../../client/dist');
    app.use(express.static(dist));
    app.get('*',(_req,res)=>res.sendFile(path.join(dist,'index.html')));
    await new Promise((resolve,reject)=>{server=app.listen(4174,'127.0.0.1',resolve);server.once('error',reject);});
    console.log('Vista aislada: http://127.0.0.1:4174');
    console.log('Ctrl+C para finalizar y revertir fixtures');
    await new Promise(resolve=>{process.once('SIGINT',resolve);process.once('SIGTERM',resolve);});
  }finally{
    try{if(server)await new Promise(resolve=>server.close(resolve));}
    finally{try{await client.query('ROLLBACK');console.log('ROLLBACK ejecutado');}finally{await client.end();}}
  }
}
main().catch(error=>{console.error('Vista fallida:',error.code||error.message);process.exitCode=1;});
