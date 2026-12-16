const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {randomUUID}=require('node:crypto');
const request=require('supertest');
const {getPool,closePool}=require('../config/database');
const {getAdminPool,closeAdminPool}=require('../config/adminDatabase');
const {createIds,tag,prepare,cleanup}=require('./integrationFixtures');
const {check}=require('./checkResponseSchema');
const spec=require('../../postman/specs/openapi.json');
const journal=path.resolve(__dirname,'../../.env.integration-fixtures.json');
const project='mprwavghbbdmlxgtmywc';
function verifyTarget(key,role){
 const url=new URL(process.env[key]);
 assert.equal(url.pathname,'/postgres');
 assert.ok(
  (url.hostname==='db.'+project+'.supabase.co' && url.username===role) ||
  (url.hostname.endsWith('.pooler.supabase.com') && url.username===role+'.'+project),
  'Unexpected database target'
 );
}
async function main(){
 let stage='preflight',ids,owned=false;
 try{
  assert.ok(process.argv.length===2 || (process.argv.length===3 && ['--cleanup','--prepare-recovery'].includes(process.argv[2])));
  verifyTarget('DATABASE_URL','portfolio_app');
  verifyTarget('ADMIN_DATABASE_URL','portfolio_admin');
  const admin=getAdminPool();
  assert.equal((await admin.query('SELECT current_user AS role')).rows[0].role,'portfolio_admin');
  if(process.argv[2]==='--cleanup'){
   stage='recovery';
   const saved=JSON.parse(fs.readFileSync(journal,'utf8'));
   assert.equal(saved.project,project);
   await cleanup(admin,saved.ids);
   fs.unlinkSync(journal);
   console.log('OK: recovery cleanup');
   return;
  }
  assert.equal((await getPool().query('SELECT current_user AS role')).rows[0].role,'portfolio_app');
  ids=createIds();
  fs.writeFileSync(journal,JSON.stringify({project,ids},null,2),{flag:'wx',mode:0o600});
  owned=true;
  stage='prepare';
  await prepare(admin,ids);
  if(process.argv[2]==='--prepare-recovery'){
   console.log('OK: recovery fixtures prepared; run --cleanup before another integration run');
   owned=false;
   return;
  }
  process.env.PORTFOLIO_SOURCE='postgres';
  process.env.PORTFOLIO_PROFILE_ID=ids.profile;
  const app=require('../app');
  const t=tag(ids);
  stage='INT-001';
  const res=await request(app).get('/api/portfolio').expect(200).expect('Content-Type',/application\/json/);
  assert.equal(res.body.name,t);
  console.log('OK: INT-001 real HTTP 200');
  stage='INT-003/004/005';
  assert.deepEqual(res.body.projects.map(p=>p.title),[t+'-published']);
  assert.deepEqual(res.body.projects[0].technologies,[t+'-a',t+'-b']);
  console.log('OK: INT-003/004/005 publication and technology order');
  stage='INT-006/007/008/009';
  assert.deepEqual(res.body.skills.map(s=>s.name),[t+'-a']);
  assert.deepEqual(res.body.experience.map(e=>e.position),['Visible']);
  assert.deepEqual(res.body.education.map(e=>e.degree),['Visible']);
  assert.deepEqual(res.body.social_links,{github:'https://example.invalid/visible'});
  console.log('OK: INT-006/007/008/009 visibility');
  stage='INT-011';
  check(spec.paths['/api/portfolio'].get.responses['200'].content['application/json'].schema,res.body);
  console.log('OK: INT-011 real PostgreSQL response contract');
  stage='INT-002';
  process.env.PORTFOLIO_PROFILE_ID=randomUUID();
  const missing=await request(app).get('/api/portfolio').expect(404).expect('Content-Type',/application\/json/);
  assert.deepEqual(missing.body,{success:false,message:'No se encontró el perfil del portfolio.'});
  console.log('OK: INT-002 missing profile');
  stage='INT-010';
  await closePool();
  const original=process.env.DATABASE_URL;
  const timeout=process.env.DATABASE_CONNECTION_TIMEOUT_MS;
  try{
   process.env.DATABASE_URL='postgresql://portfolio_app:invalid@127.0.0.1:1/postgres';
   process.env.DATABASE_CONNECTION_TIMEOUT_MS='1000';
   process.env.PORTFOLIO_PROFILE_ID=ids.profile;
   const failure=await request(app).get('/api/portfolio').expect(500).expect('Content-Type',/application\/json/);
   assert.deepEqual(failure.body,{success:false,message:'No se pudo cargar el portfolio en este momento.'});
   check(spec.paths['/api/portfolio'].get.responses['500'].content['application/json'].schema,failure.body);
   console.log('OK: INT-010 connection failure');
  }finally{
   process.env.DATABASE_URL=original;
   if(timeout===undefined) delete process.env.DATABASE_CONNECTION_TIMEOUT_MS;
   else process.env.DATABASE_CONNECTION_TIMEOUT_MS=timeout;
   await closePool();
  }
 }catch(error){
  console.error('Integration failed:',stage,error.code||'CHECK_FAILED');
  process.exitCode=1;
 }finally{
  if(owned){
   try{
    await cleanup(getAdminPool(),ids);
    fs.unlinkSync(journal);
    console.log('OK: INT-012 fixtures removed');
   }catch(error){
    console.error('Cleanup failed:',error.code||'CHECK_FAILED','Keep journal; run --cleanup after stopping all integration processes.');
    process.exitCode=1;
   }
  }
  const results=await Promise.allSettled([closePool(),closeAdminPool()]);
  if(results.some(r=>r.status==='rejected')) process.exitCode=1;
 }
}
main();
