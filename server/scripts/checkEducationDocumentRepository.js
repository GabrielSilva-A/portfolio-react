const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {Client}=require('pg');
const {createRepository}=require('../repositories/admin/educationDocumentRepository');
async function main(){
 if(!process.env.PGPASSWORD)throw new Error('PGPASSWORD local requerido');
 const client=new Client({host:'127.0.0.1',port:5432,database:'portfolio_restore_test',user:'postgres',password:process.env.PGPASSWORD,ssl:false,connectionTimeoutMillis:5000});
 const p=randomUUID(),other=randomUUID(),e=randomUUID(),e2=randomUUID();
 const loading={estado:'CARGA_PENDIENTE',operacion_pendiente:'CARGA'};
 const available={estado:'DISPONIBLE',operacion_pendiente:null};
 const deleting={estado:'ELIMINACION_PENDIENTE',operacion_pendiente:'ELIMINACION'};
 const recoverable={estado:'ERROR_RECUPERABLE',operacion_pendiente:'ELIMINACION'};
 const input=()=>({id:randomUUID(),mime_type:'image/png',tamano_bytes:123,hash_sha256:'a'.repeat(64)});
 await client.connect();
 try{
  assert.equal((await client.query('SELECT current_database() AS db')).rows[0].db,'portfolio_restore_test');
  await client.query('BEGIN');
  try{
   await client.query("SET LOCAL statement_timeout='15s'");
   for(const id of [p,other])await client.query("INSERT INTO public.perfiles(id,nombre,titulo_profesional,descripcion,email) VALUES($1,'TEST','TEST','TEST',$2)",[id,id+'@example.invalid']);
   for(const [id,profile] of [[e,p],[e2,other]])await client.query("INSERT INTO public.educacion(id,perfil_id,institucion,titulo,fecha_inicio,estado,visible) VALUES($1,$2,'TEST','TEST','2024-01-01','En curso',false)",[id,profile]);
   await client.query('SET LOCAL ROLE portfolio_admin');
   assert.equal((await client.query('SELECT current_user AS role')).rows[0].role,'portfolio_admin');
   const repo=createRepository(()=>client);
   const rows=[];
   for(let i=1;i<=10;i++){
    const data=input(),row=await repo.reserveDocument(p,e,data);
    assert.equal(row.cupo,i);assert.equal(row.id,data.id);assert.equal(row.ruta_storage,e+'/'+data.id+'.png');assert.equal(row.hash_sha256,data.hash_sha256);assert.equal(row.estado,loading.estado);assert.equal(row.operacion_pendiente,'CARGA');assert.equal(row.visible,false);rows.push(row);
   }
   assert.equal(await repo.reserveDocument(p,e,input()),null);
   assert.equal((await repo.listDocuments(p,e)).length,10);
   console.log('OK: diez reservas ocultas y rechazo del cupo once');
   const id=rows[0].id;
   assert.deepEqual(await repo.listDocuments(other,e),[]);
   assert.equal(await repo.getDocument(other,e,id),null);
   assert.equal(await repo.getDocument(p,e2,id),null);
   assert.equal(await repo.reserveDocument(other,e,input()),null);
   assert.equal(await repo.updateMetadata(other,e,id,{visible:true}),null);
   assert.equal(await repo.transitionDocument(other,e,id,loading,available),null);
   assert.equal(await repo.deleteReservation(other,e,id,loading),null);
   assert.equal((await repo.reserveDocument(other,e2,input())).cupo,1);
   console.log('OK: aislamiento por perfil y formacion');
   assert.equal(await repo.updateMetadata(p,e,id,{visible:true}),null);
   assert.equal((await repo.transitionDocument(p,e,id,loading,available)).estado,'DISPONIBLE');
   assert.equal(await repo.transitionDocument(p,e,id,loading,available),null);
   assert.equal(await repo.deleteReservation(p,e,id,loading),null);
   const edited=await repo.updateMetadata(p,e,id,{nombre:'Certificado TEST',tipo:'Certificado',visible:true,orden:2});
   assert.equal(edited.visible,true);assert.equal(edited.nombre,'Certificado TEST');
   assert.equal((await repo.listDocuments(p,e)).at(-1).id,id);
   const hidden=await repo.transitionDocument(p,e,id,available,deleting);
   assert.equal(hidden.visible,false);assert.equal(hidden.estado,deleting.estado);
   assert.equal((await repo.transitionDocument(p,e,id,deleting,recoverable)).operacion_pendiente,'ELIMINACION');
   assert.equal(await repo.deleteReservation(p,e,id,deleting),null);
   assert.equal((await repo.deleteReservation(p,e,id,recoverable)).id,id);
   assert.equal(await repo.getDocument(p,e,id),null);
   assert.equal((await repo.reserveDocument(p,e,input())).cupo,1);
   assert.equal((await repo.listDocuments(p,e)).length,10);
   console.log('OK: CAS, metadatos, ocultacion y reutilizacion del cupo');
  }finally{await client.query('ROLLBACK');}
  const remaining=await client.query('SELECT count(*)::int AS n FROM public.perfiles WHERE id IN ($1,$2)',[p,other]);
  assert.equal(remaining.rows[0].n,0);
  console.log('OK: rollback y ausencia de perfiles ficticios');
 }finally{await client.end();}
}
main().catch(error=>{console.error('Integracion fallida:',error.code||error.message);process.exitCode=1;});
