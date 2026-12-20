const assert=require('node:assert/strict');
const {randomUUID,createHash}=require('node:crypto');
const {createServer}=require('node:http');
const {once}=require('node:events');
const {Client}=require('pg');
const sharp=require('sharp');
const request=require('supertest');
const {createApp}=require('../app');
const {createRouter}=require('../routes/api');
const {createRepository}=require('../repositories/publicDocumentRepository');
const {createService}=require('../services/publicDocumentService');
const {createReader}=require('../services/documentStorageReader');
async function main(){
 if(!process.env.PGPASSWORD)throw Error('PGPASSWORD local requerido');
 const client=new Client({host:'127.0.0.1',port:5432,database:'portfolio_restore_test',user:'postgres',password:process.env.PGPASSWORD,ssl:false,connectionTimeoutMillis:5000,statement_timeout:5000});
 await client.connect();
 let server;
 try{
  assert.equal((await client.query('SELECT current_database() AS db')).rows[0].db,'portfolio_restore_test');
  await client.query('BEGIN');
  await client.query('SET LOCAL ROLE portfolio_admin');
  const p=randomUUID(),e=randomUUID(),d=randomUUID(),path=e+'/'+d+'.png';
  const buffer=await sharp({create:{width:16,height:16,channels:3,background:'white'}}).png().toBuffer();
  const hash=createHash('sha256').update(buffer).digest('hex');
  await client.query("INSERT INTO public.perfiles(id,nombre,titulo_profesional,descripcion,email) VALUES($1,'TEST','TEST','TEST','test@example.invalid')",[p]);
  await client.query("INSERT INTO public.educacion(id,perfil_id,institucion,titulo,fecha_inicio,estado,visible,visible_trayectoria) VALUES($1,$2,'TEST','TEST','2024-01-01','En curso',true,true)",[e,p]);
  await client.query("INSERT INTO public.educacion_documentos(id,educacion_id,nombre,tipo,ruta_storage,mime_type,tamano_bytes,cupo,hash_sha256,estado,operacion_pendiente,visible) VALUES($1,$2,'TEST','Certificado',$3,'image/png',$4,1,$5,'DISPONIBLE',NULL,true)",[d,e,path,buffer.length,hash]);
  let calls=0,mode='valid';
  server=createServer((req,res)=>{
   calls++;
   if(req.url!=='/storage/v1/object/authenticated/portfolio-documentos/'+path||req.headers.authorization!=='Bearer test-token'||req.headers.apikey!=='test-key'){res.writeHead(403);return res.end();}
   if(mode==='failure'){res.writeHead(503);return res.end();}
   const bytes=Buffer.from(buffer);
   if(mode==='corrupt')bytes[bytes.length-1]^=1;
   res.writeHead(200,{'Content-Type':'image/png'});
   res.write(bytes.subarray(0,8));res.end(bytes.subarray(8));
  });
  server.listen(0,'127.0.0.1');await once(server,'listening');
  const local='http://127.0.0.1:'+server.address().port;
  const storage=createReader({projectUrl:'https://example.invalid',apiKey:'test-key',getAccessToken:async()=> 'test-token',fetchImpl:(url,options)=>fetch(local+url.pathname,options)});
  const env={PORTFOLIO_SOURCE:'postgres',PORTFOLIO_PROFILE_ID:p};
  const service=createService({env,repository:createRepository(()=>client),storage});
  const app=createApp({router:createRouter({documentService:service})});
  const url='/api/portfolio/documents/'+d;
  await client.query('SET LOCAL ROLE portfolio_app');
  const response=await request(app).get(url);
  assert.equal(response.status,200);assert.deepEqual(response.body,buffer);
  assert.equal(response.headers['cache-control'],'no-store');
  assert.equal(response.headers['content-length'],String(buffer.length));
  assert.equal(calls,1);
  mode='corrupt';assert.equal((await request(app).get(url)).status,500);
  mode='failure';assert.equal((await request(app).get(url)).status,503);
  await client.query('SET LOCAL ROLE portfolio_admin');
  await client.query('UPDATE public.educacion SET visible_trayectoria=false WHERE id=$1',[e]);
  await client.query('SET LOCAL ROLE portfolio_app');
  assert.equal((await request(app).get(url)).status,404);assert.equal(calls,3);
  env.PORTFOLIO_SOURCE='static';assert.equal((await request(app).get(url)).status,404);assert.equal(calls,3);
  console.log('OK: Express, PostgreSQL, Storage simulado, integridad y visibilidad');
 }finally{
  try{if(server){server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}}
  finally{try{await client.query('ROLLBACK');console.log('OK: rollback ejecutado');}finally{await client.end();}}
 }
}
main().catch(error=>{console.error('Integracion fallida:',error.code||error.message);process.exitCode=1;});
