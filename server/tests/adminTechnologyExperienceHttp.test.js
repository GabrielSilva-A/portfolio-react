import {describe,it,expect,vi,beforeEach} from 'vitest';
import {createRequire} from 'node:module';
import request from 'supertest';
import spec from '../../postman/specs/openapi.json';
const require=createRequire(import.meta.url);
const {createApp}=require('../app');
const {createRouter}=require('../routes/api');
const {createAdminTechnologyExperienceService}=require('../services/adminTechnologyExperienceService');
const {check}=require('../scripts/checkResponseSchema');
const project='43000000-0000-4000-8000-000000000001',profile='43000000-0000-4000-8000-000000000002',tech='43000000-0000-4000-8000-000000000003';
const origin='https://portfolio.example.test',token='a'.repeat(43);
const path='/api/admin/projects/{id}/technologies/{technologyId}/experience';
const data={necesidad:'Necesidad',aprendizaje:'Aprendizaje',aplicacion:'Aplicación',resultado:null,visible:true};
const draft={necesidad:null,aprendizaje:null,aplicacion:null,resultado:null,visible:false};
const row=d=>({proyecto_id:project,tecnologia_id:tech,...d,created_at:'2026-01-01T00:00:00Z',updated_at:'2026-01-01T00:00:00Z'});
const fail=code=>Object.assign(new Error('private'),{code});
describe('Technology experience HTTP and transactions',()=>{
 let query,connect,release,app,profiles,associated,stored,pending,dbError,commitError;
 beforeEach(()=>{
  profiles=[{id:profile}];associated=true;stored=row(draft);pending=null;dbError=null;commitError=null;
  query=vi.fn(async(sql,params)=>{
   if(sql.startsWith('BEGIN'))pending=stored;
   else if(sql==='COMMIT'){if(commitError)throw fail(commitError);stored=pending;}
   else if(sql==='ROLLBACK')pending=null;
   else if(sql.includes('FROM public.perfiles'))return {rows:profiles};
   else if(sql.includes('public.experiencias_tecnologicas')){
    if(dbError)throw fail(dbError);
    if(!associated||params[0]!==profile||params[1]!==project||params[2]!==tech)return {rows:[]};
    if(sql.startsWith('SELECT'))return {rows:pending?[pending]:[]};
    if(sql.startsWith('INSERT')){pending=row(Object.fromEntries(Object.keys(data).map((k,i)=>[k,params[i+3]])));return {rows:[pending]};}
    if(sql.startsWith('DELETE')){const previous=pending;pending=null;return {rows:previous?[previous]:[]};}
   }
   return {rows:[]};
  });
  release=vi.fn();connect=vi.fn(async()=>({query,release}));
  const service={me:async value=>{if(value!==token)throw fail('AUTH_REQUIRED');return {userId:profile};}};
  app=createApp({router:createRouter({env:{NODE_ENV:'production',AUTH_ALLOWED_ORIGIN:origin},service,technologyExperienceService:createAdminTechnologyExperienceService({poolProvider:()=>({connect})})})});
 });
 function req(method,id=project,t=tech,auth=true){
  let call=request(app)[method](path.replace('{id}',id).replace('{technologyId}',t));
  if(auth)call=call.set('Cookie','portfolio_session='+token);
  if(method!=='get')call=call.set('Origin',origin).set('X-Portfolio-CSRF','1').type('json');
  return call;
 }
 function contract(method,status,res){
  expect(res.status).toBe(status);expect(res.headers['cache-control']).toBe('no-store');
  if(status===204){expect(res.text).toBe('');return;}
  check(spec.paths[path][method].responses[status].content['application/json'].schema,res.body);
 }
 function committed(){expect(query).toHaveBeenCalledWith('COMMIT');expect(release).toHaveBeenCalledTimes(1);}
 function rollback(){expect(query).toHaveBeenCalledWith('ROLLBACK');expect(release).toHaveBeenCalledTimes(1);}
 it('reads draft',async()=>{const res=await req('get');contract('get',200,res);expect(res.body).toEqual(row(draft));committed();});
 it('creates experience',async()=>{stored=null;const res=await req('put').send(data);contract('put',200,res);expect(stored).toEqual(row(data));committed();});
 it('replaces experience with draft',async()=>{stored=row(data);contract('put',200,await req('put').send(draft));expect(stored).toEqual(row(draft));committed();});
 it('deletes only experience',async()=>{contract('delete',204,await req('delete').send({}));expect(stored).toBeNull();committed();});
 it.each(['get','delete'])('missing experience %s',async method=>{stored=null;let call=req(method);if(method==='delete')call=call.send({});contract(method,404,await call);rollback();});
 it('missing association',async()=>{associated=false;contract('put',404,await req('put').send(data));rollback();});
 it('missing profile',async()=>{profiles=[];contract('get',404,await req('get'));rollback();});
 it('ambiguous profile',async()=>{profiles.push({id:project});contract('put',409,await req('put').send(data));rollback();});
 it.each(['23503','23001','55P03','40P01','40001'])('maps conflict %s',async code=>{dbError=code;contract('put',409,await req('put').send(data));expect(stored).toEqual(row(draft));rollback();});
 it('rolls back after failed commit',async()=>{commitError='40001';contract('put',409,await req('put').send(data));expect(stored).toEqual(row(draft));rollback();});
 it.each(['get','put','delete'])('blocks anonymous %s',async method=>{let call=req(method,project,tech,false);if(method!=='get')call=call.send(method==='put'?data:{});contract(method,401,await call);expect(connect).not.toHaveBeenCalled();});
 it.each(['put','delete'])('blocks missing CSRF %s',async method=>{contract(method,403,await req(method).unset('X-Portfolio-CSRF').send(method==='put'?data:{}));expect(connect).not.toHaveBeenCalled();});
 it('blocks foreign origin',async()=>{contract('put',403,await req('put').set('Origin','https://foreign.test').send(data));expect(connect).not.toHaveBeenCalled();});
 it.each([['bad',tech],[project,'bad']])('invalid UUID %s %s',async(id,t)=>{contract('get',422,await req('get',id,t));expect(connect).not.toHaveBeenCalled();});
 it.each([{}, {...data,visible:'true'}, {...data,necesidad:null}, {...data,aprendizaje:'  '}, {...data,aplicacion:null}, {...data,resultado:'a'.repeat(20001)}, {...data,resultado:'a\0b'}, {...data,perfil_id:profile}])('rejects invalid body %#',async body=>{contract('put',422,await req('put').send(body));expect(connect).not.toHaveBeenCalled();});
 it('rejects nonempty DELETE body',async()=>{contract('delete',422,await req('delete').send({visible:false}));expect(connect).not.toHaveBeenCalled();});
 it('hides unexpected errors',async()=>{dbError='unexpected';const res=await req('get');contract('get',500,res);expect(res.text).not.toContain('private');rollback();});
});
