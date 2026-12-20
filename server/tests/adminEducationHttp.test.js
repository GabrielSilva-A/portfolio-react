import {describe,it,expect,vi,beforeEach} from 'vitest';
import {createRequire} from 'node:module';
import request from 'supertest';
import spec from '../../postman/specs/openapi.json';
const require=createRequire(import.meta.url);
const {createApp}=require('../app');
const {createRouter}=require('../routes/api');
const {check}=require('../scripts/checkResponseSchema');
const id='43000000-0000-4000-8000-000000000001';
const origin='https://portfolio.example.test',token='a'.repeat(43),base='/api/admin/education';
const input={institucion:'Instituto',titulo:'Programacion',tipo:'Curso',estado:'En curso',fecha_inicio:'2025-01-01',precision_inicio:'anio'};
const row={id,...input,descripcion:null,fecha_finalizacion:null,precision_finalizacion:null,visible:false,visible_trayectoria:true,orden:0,created_at:'2026-01-01T00:00:00Z',updated_at:'2026-01-01T00:00:00Z'};
const fail=code=>Object.assign(new Error('private'),{code});
describe('Education HTTP contract',()=>{
 let app,educationService;
 beforeEach(()=>{
  educationService={listEducationRecords:vi.fn(async()=>[row]),createEducation:vi.fn(async()=>row),updateEducation:vi.fn(async()=>({...row,visible:true})),deleteEducation:vi.fn(async()=>{})};
  const service={me:async value=>{if(value!==token)throw fail('AUTH_REQUIRED');return {userId:id};}};
  app=createApp({router:createRouter({env:{NODE_ENV:'production',AUTH_ALLOWED_ORIGIN:origin},service,educationService})});
 });
 function req(method,suffix='',auth=true){
  let call=request(app)[method](base+suffix);
  if(auth)call=call.set('Cookie','portfolio_session='+token);
  if(method!=='get')call=call.set('Origin',origin).set('X-Portfolio-CSRF','1').type('json');
  return call;
 }
 function contract(method,status,res){
  expect(res.status).toBe(status);expect(res.headers['cache-control']).toBe('no-store');
  if(status===204){expect(res.text).toBe('');return;}
  const path=base+(['patch','delete'].includes(method)?'/{id}':'');
  check(spec.paths[path][method].responses[status].content['application/json'].schema,res.body);
 }
 function untouched(){for(const fn of Object.values(educationService))expect(fn).not.toHaveBeenCalled();}
 it('lists records',async()=>{const res=await req('get');contract('get',200,res);expect(res.body).toEqual([row]);expect(educationService.listEducationRecords).toHaveBeenCalledTimes(1);});
 it('creates record',async()=>{contract('post',201,await req('post').send(input));expect(educationService.createEducation).toHaveBeenCalledWith(input);});
 it('patches record',async()=>{contract('patch',200,await req('patch','/'+id).send({visible:true}));expect(educationService.updateEducation).toHaveBeenCalledWith(id,{visible:true});});
 it('deletes record',async()=>{contract('delete',204,await req('delete','/'+id).send({}));expect(educationService.deleteEducation).toHaveBeenCalledWith(id);});
 it.each(['get','post','patch','delete'])('blocks anonymous %s',async method=>{let call=req(method,['patch','delete'].includes(method)?'/'+id:'',false);if(method!=='get')call=call.send({});contract(method,401,await call);untouched();});
 it.each(['post','patch','delete'])('blocks foreign origin %s',async method=>{contract(method,403,await req(method,method==='post'?'':'/'+id).set('Origin','https://foreign.test').send({}));untouched();});
 it('requires CSRF header',async()=>{contract('post',403,await req('post').unset('X-Portfolio-CSRF').send(input));untouched();});
 it.each([{perfil_id:id},{tipo:'Invalid'},{fecha_inicio:'2025-02-29'},{precision_inicio:'mes',fecha_inicio:'2025-03-15'},{fecha_finalizacion:'2025-12-01',precision_finalizacion:'mes'}])('rejects invalid create %#',async patch=>{contract('post',422,await req('post').send({...input,...patch}));untouched();});
 it.each([{precision_inicio:'mes'},{fecha_inicio:'2025-01-01'},{fecha_finalizacion:null,precision_finalizacion:'mes'},{}])('rejects invalid patch %#',async patch=>{contract('patch',422,await req('patch','/'+id).send(patch));untouched();});
 it('rejects invalid UUID',async()=>{contract('delete',422,await req('delete','/bad').send({}));untouched();});
 it('rejects nonempty delete',async()=>{contract('delete',422,await req('delete','/'+id).send({id}));untouched();});
 it('maps missing record',async()=>{educationService.updateEducation.mockRejectedValueOnce(fail('RESOURCE_NOT_FOUND'));contract('patch',404,await req('patch','/'+id).send({visible:true}));});
 it('maps document conflict',async()=>{educationService.deleteEducation.mockRejectedValueOnce(fail('RESOURCE_CONFLICT'));contract('delete',409,await req('delete','/'+id).send({}));});
 it('hides database errors',async()=>{educationService.listEducationRecords.mockRejectedValueOnce(fail('DATABASE_FAILURE'));const res=await req('get');contract('get',500,res);expect(res.text).not.toContain('private');});
});
