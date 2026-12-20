const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { Client } = require('pg');
const { setTimeout: delay } = require('node:timers/promises');
async function main() {
 if (!process.env.PGPASSWORD) throw new Error('PGPASSWORD local requerido');
 const config={host:'127.0.0.1',port:5432,database:'portfolio_restore_test',user:'postgres',password:process.env.PGPASSWORD,ssl:false,connectionTimeoutMillis:5000};
 const [owner,a,b]=[new Client(config),new Client(config),new Client(config)];
 const connected=[]; const p=randomUUID(),e=randomUUID();
 let fixture=false, pending;
 const insert=(c,slot)=>{const id=randomUUID();return c.query("INSERT INTO public.educacion_documentos(id,educacion_id,nombre,tipo,ruta_storage,mime_type,tamano_bytes,cupo,hash_sha256) VALUES($1,$2,'TEST','Otro',$3,'image/jpeg',1,$4,repeat('a',64))",[id,e,e+'/'+id+'.jpg',slot]);};
 try {
  for(const c of [owner,a,b]) {
   await c.connect(); connected.push(c);
   assert.equal((await c.query('SELECT current_database() AS db')).rows[0].db,config.database);
   await c.query("SET statement_timeout='15s'");
  }
  await owner.query('BEGIN');
  await owner.query("INSERT INTO public.perfiles(id,nombre,titulo_profesional,descripcion,email) VALUES($1,'TEST','TEST','TEST',$2)",[p,p+'@example.invalid']);
  await owner.query("INSERT INTO public.educacion(id,perfil_id,institucion,titulo,fecha_inicio,estado,visible) VALUES($1,$2,'TEST','TEST','2024-01-01','En curso',false)",[e,p]);
  for(let i=1;i<=9;i++) await insert(owner,i);
  await owner.query('COMMIT'); fixture=true;
  for(const c of [a,b]) {await c.query('BEGIN');await c.query('SET LOCAL ROLE portfolio_admin');}
  await insert(a,10);
  pending=insert(b,10).then(()=>({ok:true}),error=>({ok:false,error}));
  let blocked=false;
  for(let i=0;i<40;i++){
   const result=await owner.query('SELECT $1::int = ANY(pg_blocking_pids($2::int)) AS blocked',[a.processID,b.processID]);
   if(result.rows[0].blocked){blocked=true;break;}
   await delay(50);
  }
  assert.ok(blocked,'La segunda transaccion debe esperar a la primera');
  await a.query('COMMIT');
  const result=await pending;
  assert.equal(result.ok,false);
  assert.equal(result.error.code,'23505');
  await b.query('ROLLBACK');
  assert.equal((await owner.query('SELECT count(*)::int AS n FROM public.educacion_documentos WHERE educacion_id=$1',[e])).rows[0].n,10);
  console.log('OK: bloqueo concurrente, conflicto 23505 y exactamente diez documentos');
 } finally {
  try {
   for(const c of [a,b]) if(connected.includes(c)) await c.query('ROLLBACK');
   if(pending) await pending;
   if(connected.includes(owner)){
    await owner.query('ROLLBACK');
    if(fixture){
     await owner.query('BEGIN');
     try {
      await owner.query('DELETE FROM public.educacion_documentos WHERE educacion_id=$1',[e]);
      await owner.query('DELETE FROM public.educacion WHERE id=$1 AND perfil_id=$2',[e,p]);
      await owner.query('DELETE FROM public.perfiles WHERE id=$1',[p]);
      await owner.query('COMMIT');
      console.log('OK: fixtures eliminados');
     } catch(error){await owner.query('ROLLBACK');console.error('Fixtures:',p,e);throw error;}
    }
   }
  } finally {await Promise.allSettled(connected.map(c=>c.end()));}
 }
}
main().catch(error=>{console.error('Integracion fallida:',error.code||error.message);process.exitCode=1;});
