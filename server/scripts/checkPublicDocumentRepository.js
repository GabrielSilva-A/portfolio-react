const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {Client}=require('pg');
const {createRepository}=require('../repositories/publicDocumentRepository');
async function main(){
 if(!process.env.PGPASSWORD)throw Error('PGPASSWORD local requerido');
 const client=new Client({host:'127.0.0.1',port:5432,database:'portfolio_restore_test',user:'postgres',password:process.env.PGPASSWORD,ssl:false,connectionTimeoutMillis:5000,statement_timeout:5000});
 await client.connect();
 try{
  assert.equal((await client.query('SELECT current_database() AS db')).rows[0].db,'portfolio_restore_test');
  await client.query('BEGIN');
  await client.query('SET LOCAL ROLE portfolio_admin');
  const p=randomUUID(),other=randomUUID(),e=randomUUID(),d=randomUUID();
  for(const id of [p,other])await client.query("INSERT INTO public.perfiles(id,nombre,titulo_profesional,descripcion,email) VALUES($1,'TEST','TEST','TEST','test@example.invalid')",[id]);
  await client.query("INSERT INTO public.educacion(id,perfil_id,institucion,titulo,fecha_inicio,estado,visible,visible_trayectoria) VALUES($1,$2,'TEST','TEST','2024-01-01','En curso',true,true)",[e,p]);
  const path=e+'/'+d+'.png',hash='a'.repeat(64);
  await client.query("INSERT INTO public.educacion_documentos(id,educacion_id,nombre,tipo,ruta_storage,mime_type,tamano_bytes,cupo,hash_sha256,estado,operacion_pendiente,visible) VALUES($1,$2,'TEST','Certificado',$3,'image/png',10,1,$4,'DISPONIBLE',NULL,true)",[d,e,path,hash]);
  const repo=createRepository(()=>client);
  async function read(profile=p,id=d){
   await client.query('SET LOCAL ROLE portfolio_app');
   assert.equal((await client.query('SELECT current_user AS role')).rows[0].role,'portfolio_app');
   try{return await repo.findPublishedDocument(profile,id);}
   finally{await client.query('SET LOCAL ROLE portfolio_admin');}
  }
  assert.deepEqual(await read(),{id:d,ruta_storage:path,mime_type:'image/png',tamano_bytes:10,hash_sha256:hash});
  assert.equal(await read(other),null);
  assert.equal(await read(p,randomUUID()),null);
  await client.query('UPDATE public.educacion_documentos SET visible=false WHERE id=$1',[d]);
  assert.equal(await read(),null);
  await client.query('UPDATE public.educacion_documentos SET visible=true WHERE id=$1',[d]);
  for(const field of ['visible','visible_trayectoria']){
   await client.query('UPDATE public.educacion SET '+field+'=false WHERE id=$1',[e]);
   assert.equal(await read(),null);
   await client.query('UPDATE public.educacion SET '+field+'=true WHERE id=$1',[e]);
  }
  for(const [state,intent] of [['CARGA_PENDIENTE','CARGA'],['ELIMINACION_PENDIENTE','ELIMINACION'],['ERROR_RECUPERABLE','CARGA'],['ERROR_RECUPERABLE','ELIMINACION']]){
   await client.query('UPDATE public.educacion_documentos SET estado=$2,operacion_pendiente=$3,visible=false WHERE id=$1',[d,state,intent]);
   assert.equal(await read(),null);
  }
  console.log('OK: documento publicado, aislamiento por perfil, visibilidad y estados');
 }finally{
  try{await client.query('ROLLBACK');console.log('OK: rollback ejecutado');}
  finally{await client.end();}
 }
}
main().catch(error=>{console.error('Integracion fallida:',error.code||error.message);process.exitCode=1;});
