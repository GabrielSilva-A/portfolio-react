const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {createServer}=require('node:http');
const {once}=require('node:events');
const {Pool}=require('pg');
const sharp=require('sharp');
const {createUploadService}=require('../services/documentUploadService');
const {createUploadPersistence}=require('../services/documentUploadPersistence');
const {withDocumentLock}=require('../services/documentLockService');
const {processDocumentImage}=require('../services/imageValidationService');
const {createWriter}=require('../services/documentStorageWriter');
const {createReader}=require('../services/documentStorageReader');
async function main(){
 if(!process.env.PGPASSWORD)throw Error('PGPASSWORD local requerido');
 const pool=new Pool({host:'127.0.0.1',port:5432,database:'portfolio_restore_test',user:'postgres',password:process.env.PGPASSWORD,ssl:false,connectionTimeoutMillis:5000,max:4});
 const p=randomUUID(),e=randomUUID();let id=randomUUID(),mode='ok',stored,uploads=0,server,fixture=false,handlerError;
 try{
  assert.equal((await pool.query('SELECT current_database() AS db')).rows[0].db,'portfolio_restore_test');
  await pool.query("INSERT INTO public.perfiles(id,nombre,titulo_profesional,descripcion,email) VALUES($1,'TEST','TEST','TEST',$2)",[p,p+'@example.invalid']);fixture=true;
  await pool.query("INSERT INTO public.educacion(id,perfil_id,institucion,titulo,fecha_inicio,estado,visible) VALUES($1,$2,'TEST','TEST','2024-01-01','En curso',false)",[e,p]);
  const get=async()=> (await pool.query('SELECT * FROM public.educacion_documentos WHERE id=$1 AND educacion_id=$2',[id,e])).rows[0];
  server=createServer(async(req,res)=>{
   try{
    if(req.method==='POST'){
     uploads++;
     assert.equal(req.url,'/storage/v1/object/portfolio-documentos/'+e+'/'+id+'.png');
     const row=await get();assert.equal(row.estado,'CARGA_PENDIENTE');assert.equal(row.visible,false);
     const chunks=[];for await(const chunk of req)chunks.push(chunk);stored=Buffer.concat(chunks);
     if(mode==='disconnect'){res.destroy();return;}
     res.writeHead(200);res.end('{}');
    }else if(req.method==='GET'){
     assert.equal(req.url,'/storage/v1/object/authenticated/portfolio-documentos/'+e+'/'+id+'.png');
     const data=Buffer.from(stored);if(mode==='corrupt')data[data.length-1]^=1;
     res.writeHead(200,{'Content-Type':'image/png','Content-Length':data.length});res.end(data);
    }else{res.writeHead(405);res.end();}
   }catch(error){handlerError=error;res.destroy();}
  });
  server.listen(0,'127.0.0.1');await once(server,'listening');
  const config={projectUrl:'https://example.supabase.co',apiKey:'fake',getAccessToken:async()=> 'fake',fetchImpl:(url,options)=>fetch(new URL(url.pathname,'http://127.0.0.1:'+server.address().port),options)};
  const persistence=createUploadPersistence();
  const service=createUploadService({...persistence,validateImage:processDocumentImage,writer:createWriter(config),reader:createReader(config),generateId:()=>id,withLock:(key,fn)=>withDocumentLock(pool,key,async lock=>{await lock.client.query('SET ROLE portfolio_admin');try{return await fn(lock);}finally{await lock.client.query('RESET ROLE');}})});
  const buffer=await sharp({create:{width:16,height:16,channels:3,background:'white'}}).png().toBuffer();
  const run=()=>service.upload(p,e,{buffer,mimeType:'image/png',signal:AbortSignal.timeout(10000)});
  const result=await run();assert.equal(result.estado,'DISPONIBLE');assert.equal((await get()).visible,false);assert.equal(uploads,1);
  console.log('OK: reserva confirmada antes de carga y disponibilidad oculta');
  for(const scenario of ['disconnect','corrupt']){
   id=randomUUID();mode=scenario;
   await assert.rejects(run());if(handlerError)throw handlerError;
   const row=await get();assert.equal(row.estado,'ERROR_RECUPERABLE');assert.equal(row.operacion_pendiente,'CARGA');assert.equal(row.visible,false);
   console.log('OK: reserva recuperable ante '+scenario);
  }
  id=randomUUID();const before=uploads;
  await withDocumentLock(pool,id,async()=>{await assert.rejects(run(),{code:'RESOURCE_CONFLICT'});});
  assert.equal(uploads,before);assert.equal(await get(),undefined);
  console.log('OK: bloqueo concurrente sin reserva ni carga');
 }finally{
  try{
   if(server){server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
   if(fixture){
    await pool.query('DELETE FROM public.educacion_documentos WHERE educacion_id=$1',[e]);
    await pool.query('DELETE FROM public.educacion WHERE id=$1 AND perfil_id=$2',[e,p]);
    await pool.query('DELETE FROM public.perfiles WHERE id=$1',[p]);
    assert.equal((await pool.query('SELECT count(*)::int AS n FROM public.perfiles WHERE id=$1',[p])).rows[0].n,0);
    console.log('OK: limpieza de registros ficticios');
   }
  }finally{await pool.end();}
 }
}
main().catch(error=>{console.error('Integracion fallida:',error.code||error.message);process.exitCode=1;});
