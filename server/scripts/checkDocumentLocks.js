const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {Pool,Client}=require('pg');
const {lockKey,withDocumentLock}=require('../services/documentLockService');
async function main(){
 if(!process.env.PGPASSWORD) throw Error('PGPASSWORD local requerido');
 const config={host:'127.0.0.1',port:5432,database:'portfolio_restore_test',user:'postgres',password:process.env.PGPASSWORD,ssl:false,connectionTimeoutMillis:5000,statement_timeout:5000};
 const a=new Pool({...config,max:1}),b=new Pool({...config,max:1});
 const direct=new Client(config);
 const id=randomUUID(),other=randomUUID();
 let connected=false;
 try {
  for(const pool of [a,b]){
   assert.equal((await pool.query('SELECT current_database() AS db')).rows[0].db,config.database);
  }
  await withDocumentLock(a,id,async({client})=>{
   assert.equal((await client.query('SELECT pg_backend_pid() AS pid')).rows[0].pid,client.processID);
   await assert.rejects(withDocumentLock(b,id,async()=>assert.fail('Concurrent operation executed')),{code:'RESOURCE_CONFLICT'});
   assert.equal(await withDocumentLock(b,other,async()=>42),42);
  });
  assert.equal(await withDocumentLock(b,id,async()=>42),42);
  console.log('OK: exclusion entre sesiones, documentos independientes y liberacion normal');
  await assert.rejects(withDocumentLock(a,id,async()=>{throw Error('fixture failure');}),/fixture failure/);
  assert.equal(await withDocumentLock(b,id,async()=>42),42);
  console.log('OK: liberacion ante excepcion');
  await direct.connect();connected=true;
  assert.equal((await direct.query('SELECT current_database() AS db')).rows[0].db,config.database);
  assert.equal((await direct.query('SELECT pg_try_advisory_lock($1::bigint) AS acquired',[lockKey(id)])).rows[0].acquired,true);
  await assert.rejects(withDocumentLock(b,id,async()=>assert.fail('Concurrent operation executed')),{code:'RESOURCE_CONFLICT'});
  await direct.end();connected=false;
  let released=false;
  for(let i=0;i<40;i++){
   try{await withDocumentLock(b,id,async()=>{});released=true;break;}
   catch(error){if(error.code!=='RESOURCE_CONFLICT')throw error;}
   await new Promise(resolve=>setTimeout(resolve,50));
  }
  assert.ok(released,'Session lock not released');
  console.log('OK: liberacion tras cierre de sesion');
 }finally{
  if(connected)await direct.end();
  await Promise.all([a.end(),b.end()]);
 }
}
main().catch(error=>{console.error('Integracion fallida:',error.code||error.message);process.exitCode=1;});
