import { describe,it,expect,vi,beforeEach } from 'vitest';
import { createRequire } from 'node:module';
import request from 'supertest';
import spec from '../../postman/specs/openapi.json';
const require = createRequire(import.meta.url);
const {createApp}=require('../app');
const {createRouter}=require('../routes/api');
const {createAdminExperienceService}=require('../services/adminExperienceService');
const {check}=require('../scripts/checkResponseSchema');
const id='43000000-0000-4000-8000-000000000001';
const profileId='43000000-0000-4000-8000-000000000002';
const origin='https://portfolio.example.test';
const token='a'.repeat(43);
const base='/api/admin/experiences';
const input={organizacion:'Empresa',puesto:'Dev',fecha_inicio:'2025-01-01'};
const row={id,...input,descripcion:null,fecha_finalizacion:null,visible:false,orden:0,
 created_at:'2026-01-01T00:00:00Z',updated_at:'2026-01-01T00:00:00Z'};
const fail=code=>Object.assign(new Error('private'),{code});
describe('Experience HTTP and transactions',()=>{
 let query,release,connect,app,profiles,current,dbError;
 beforeEach(()=>{
  profiles=[{id:profileId}]; current={...row,perfil_id:profileId}; dbError=null;
  query=vi.fn(async(sql,params)=>{
   if(sql.includes('FROM public.perfiles')) return {rows:profiles};
   if(/^(SELECT|INSERT|UPDATE|DELETE).*public\.experiencias/.test(sql)){
    if(dbError) throw fail(dbError);
    if(sql.startsWith('INSERT')){
     const keys=sql.match(/\(([^)]+)\) VALUES/)[1].split(', ');
     return {rows:[{...row,...Object.fromEntries(keys.map((key,i)=>[key,params[i]]))}]};
    }
    if(sql.startsWith('UPDATE')){
     const keys=sql.split(' SET ')[1].split(' WHERE ')[0].split(', ').map(part=>part.split(' = ')[0]);
     return {rows:current?[{...current,...Object.fromEntries(keys.map((key,i)=>[key,params[i+2]]))}]:[]};
    }
    return {rows:current?[current]:[]};
   }
   return {rows:[]};
  });
  release=vi.fn(); connect=vi.fn(async()=>({query,release}));
  const service={me:async value=>{if(value!==token) throw fail('AUTH_REQUIRED');return {userId:id};}};
  app=createApp({router:createRouter({env:{NODE_ENV:'production',AUTH_ALLOWED_ORIGIN:origin},service,
   experienceService:createAdminExperienceService({poolProvider:()=>({connect})})})});
 });
 function req(method,suffix='',auth=true){
  let call=request(app)[method](base+suffix);
  if(auth) call=call.set('Cookie','portfolio_session='+token);
  if(method!=='get') call=call.set('Origin',origin).set('X-Portfolio-CSRF','1').type('json');
  return call;
 }
 function contract(method,status,res){
  expect(res.status).toBe(status);expect(res.headers['cache-control']).toBe('no-store');
  if(status===204){expect(res.text).toBe('');return;}
  const path=base+(['patch','delete'].includes(method)?'/{id}':'');
  check(spec.paths[path][method].responses[status].content['application/json'].schema,res.body);
 }
 function committed(){expect(query).toHaveBeenCalledWith('COMMIT');expect(release).toHaveBeenCalledTimes(1);}
 function rolledBack(){expect(query).toHaveBeenCalledWith('ROLLBACK');expect(query).not.toHaveBeenCalledWith('COMMIT');expect(release).toHaveBeenCalledTimes(1);}
 it('lists only profile experiences and excludes internal profile id',async()=>{
  const res=await req('get');contract('get',200,res);expect(res.body).toEqual([row]);
  expect(query).toHaveBeenCalledWith(expect.stringContaining('WHERE perfil_id = $1'),[profileId]);committed();
 });
 it('creates draft with server profile',async()=>{
  const res=await req('post').send(input);contract('post',201,res);expect(res.body).toEqual({...row,precision_inicio:'mes',precision_finalizacion:null,visible_trayectoria:true});
  expect(query).toHaveBeenCalledWith(expect.stringContaining('INSERT'),[profileId,false,0,...Object.values(input),null,'mes',null,true]);committed();
 });
 it('updates scoped experience',async()=>{
  const res=await req('patch','/'+id).send({puesto:'Nuevo'});contract('patch',200,res);expect(res.body.puesto).toBe('Nuevo');
  expect(query).toHaveBeenCalledWith(expect.stringContaining('UPDATE'),[profileId,id,'Nuevo']);committed();
 });
 it('deletes scoped experience',async()=>{
  contract('delete',204,await req('delete','/'+id).send({}));
  expect(query).toHaveBeenCalledWith(expect.stringContaining('DELETE'),[profileId,id]);committed();
 });
 it.each(['get','post','patch','delete'])('blocks anonymous %s',async method=>{
  let call=req(method,['patch','delete'].includes(method)?'/'+id:'',false);
  if(method!=='get')call=call.send(method==='delete'?{}:input);
  contract(method,401,await call);expect(connect).not.toHaveBeenCalled();
 });
 it.each(['post','patch','delete'])('blocks foreign origin %s',async method=>{
  contract(method,403,await req(method,method==='post'?'':'/'+id).set('Origin','https://foreign.test').send(method==='delete'?{}:input));
  expect(connect).not.toHaveBeenCalled();
 });
 it('rejects supplied profile id',async()=>{contract('post',422,await req('post').send({...input,perfil_id:profileId}));expect(connect).not.toHaveBeenCalled();});
 it('rejects invalid uuid',async()=>{contract('delete',422,await req('delete','/bad').send({}));expect(connect).not.toHaveBeenCalled();});
 it('rejects nonempty delete body',async()=>{contract('delete',422,await req('delete','/'+id).send({id}));expect(connect).not.toHaveBeenCalled();});
 it.each([
  {organizacion:' '},{puesto:'x'.repeat(151)},{fecha_inicio:'2025-02-29'},
  {fecha_finalizacion:'2024-12-31'},{visible:'false'},{orden:-1},{descripcion:'x'.repeat(20001)}
 ])('rejects invalid create %#',async invalid=>{
  contract('post',422,await req('post').send({...input,...invalid}));expect(connect).not.toHaveBeenCalled();
 });
 it('allows explicit visibility and order',async()=>{
  const res=await req('post').send({...input,visible:true,orden:3});contract('post',201,res);
  expect(res.body).toMatchObject({visible:true,orden:3});committed();
 });
 it('validates merged final date on patch',async()=>{
  contract('patch',422,await req('patch','/'+id).send({fecha_finalizacion:'2024-12-31'}));rolledBack();
  expect(query.mock.calls.some(([sql])=>sql.startsWith('UPDATE'))).toBe(false);
 });
 it('validates merged start date on patch',async()=>{
  current.fecha_finalizacion='2025-12-31';
  contract('patch',422,await req('patch','/'+id).send({fecha_inicio:'2026-01-01'}));rolledBack();
 });
 it('allows clearing final date',async()=>{
  current.fecha_finalizacion='2025-12-31';
  const res=await req('patch','/'+id).send({fecha_finalizacion:null});contract('patch',200,res);
  expect(res.body.fecha_finalizacion).toBeNull();committed();
 });
 it('locks before reading state for patch',async()=>{
  contract('patch',200,await req('patch','/'+id).send({puesto:'Nuevo'}));
  const sql=query.mock.calls.map(([sql])=>sql);
  expect(sql.indexOf('LOCK TABLE public.experiencias IN SHARE ROW EXCLUSIVE MODE')).toBeGreaterThan(-1);
  expect(sql.indexOf('LOCK TABLE public.experiencias IN SHARE ROW EXCLUSIVE MODE')).toBeLessThan(sql.findIndex(q=>q.startsWith('SELECT')&&q.includes('public.experiencias')));
 });
 it('rejects missing CSRF header',async()=>{
  contract('post',403,await req('post').unset('X-Portfolio-CSRF').send(input));expect(connect).not.toHaveBeenCalled();
 });
 it('handles missing profile',async()=>{profiles=[];contract('get',404,await req('get'));rolledBack();});
 it('handles ambiguous profile',async()=>{profiles.push({id});contract('get',409,await req('get'));rolledBack();});
 it('handles missing experience',async()=>{current=null;contract('patch',404,await req('patch','/'+id).send({puesto:'Nuevo'}));rolledBack();});
 it('handles database conflict',async()=>{dbError='23505';contract('post',409,await req('post').send(input));rolledBack();});
 it.each(['23503','23001','55P03','40P01','40001'])('maps database conflicts during deletion: %s',async code=>{dbError=code;const res=await req('delete','/'+id).send({});contract('delete',409,res);expect(res.text).not.toContain('private');expect(query).toHaveBeenCalledWith(expect.stringContaining('DELETE'),[profileId,id]);rolledBack();});
 it('hides database errors',async()=>{dbError='unexpected';const res=await req('get');contract('get',500,res);expect(res.text).not.toContain('private');rolledBack();});
 it('normalizes local SQL date',async()=>{current.fecha_inicio=new Date(2026,5,1);const res=await req('get');contract('get',200,res);expect(res.body[0].fecha_inicio).toBe('2026-06-01');});
 it('rejects invalid response boolean and private profile id',()=>{const schema=spec.components.schemas.AdminExperience;expect(()=>check(schema,{...row,visible:'false'})).toThrow();expect(()=>check(schema,{...row,perfil_id:profileId})).toThrow();});

 it('accepts explicit annual precision',async()=>{
  const res=await req('post').send({...input,precision_inicio:'anio',visible_trayectoria:false});
  contract('post',201,res);expect(res.body).toMatchObject({precision_inicio:'anio',visible_trayectoria:false});committed();
 });
 it('defaults legacy creation to monthly precision',async()=>{
  const res=await req('post').send({...input,fecha_inicio:'2025-03-15'});
  contract('post',201,res);expect(res.body).toMatchObject({fecha_inicio:'2025-03-15',precision_inicio:'mes',precision_finalizacion:null,visible_trayectoria:true});committed();
 });
 it.each([{precision_inicio:'anio'},{fecha_inicio:'2025-03-15',precision_inicio:'mes'},{fecha_inicio:'2025-03-01',precision_inicio:'anio'},{fecha_finalizacion:null,precision_finalizacion:'mes'},{fecha_finalizacion:'2025-12-01',precision_finalizacion:null}])('rejects incompatible explicit precision %#',async patch=>{
  contract('patch',422,await req('patch','/'+id).send(patch));expect(query.mock.calls.some(([sql])=>sql.startsWith('UPDATE'))).toBe(false);
 });
 it.each([{descripcion:'Nueva'},{...input,fecha_finalizacion:null,visible:false,orden:0}])('preserves existing precision on legacy patch %#',async patch=>{
  Object.assign(current,{precision_inicio:'anio',precision_finalizacion:null,visible_trayectoria:false});
  const res=await req('patch','/'+id).send(patch);contract('patch',200,res);
  expect(res.body).toMatchObject({precision_inicio:'anio',visible_trayectoria:false});committed();
 });
 it('assigns monthly precision to changed legacy date',async()=>{
  Object.assign(current,{precision_inicio:'anio',precision_finalizacion:null,visible_trayectoria:true});
  const res=await req('patch','/'+id).send({fecha_inicio:'2025-03-15'});
  contract('patch',200,res);expect(res.body).toMatchObject({fecha_inicio:'2025-03-15',precision_inicio:'mes'});committed();
 });
 it('clears end precision with legacy end date',async()=>{
  Object.assign(current,{precision_inicio:'mes',fecha_finalizacion:'2025-12-01',precision_finalizacion:'mes',visible_trayectoria:true});
  const res=await req('patch','/'+id).send({fecha_finalizacion:null});
  contract('patch',200,res);expect(res.body).toMatchObject({fecha_finalizacion:null,precision_finalizacion:null});committed();
 });
 it('changes general visibility independently',async()=>{
  Object.assign(current,{precision_inicio:'mes',precision_finalizacion:null,visible_trayectoria:false});
  const res=await req('patch','/'+id).send({visible:true});
  contract('patch',200,res);expect(res.body).toMatchObject({visible:true,visible_trayectoria:false});committed();
 });
 it('rejects disjoint merged intervals',async()=>{
  Object.assign(current,{precision_inicio:'anio',fecha_finalizacion:'2025-12-01',precision_finalizacion:'mes',visible_trayectoria:true});
  contract('patch',422,await req('patch','/'+id).send({fecha_inicio:'2026-01-01',precision_inicio:'anio'}));
  expect(query.mock.calls.some(([sql])=>sql.startsWith('UPDATE'))).toBe(false);
 });

 it('preserves overlapping annual interval when legacy editor resends both dates',async()=>{
  Object.assign(current,{fecha_inicio:'2025-06-01',precision_inicio:'mes',fecha_finalizacion:'2025-01-01',precision_finalizacion:'anio',visible_trayectoria:true});
  const res=await req('patch','/'+id).send({...input,fecha_inicio:current.fecha_inicio,fecha_finalizacion:current.fecha_finalizacion,descripcion:'Nueva'});
  contract('patch',200,res);expect(res.body).toMatchObject({precision_inicio:'mes',precision_finalizacion:'anio',fecha_finalizacion:'2025-01-01'});committed();
 });
 it('rejects reversed exact dates when legacy client changes both',async()=>{
  Object.assign(current,{precision_inicio:'mes',precision_finalizacion:null,visible_trayectoria:true});
  contract('patch',422,await req('patch','/'+id).send({fecha_inicio:'2025-06-20',fecha_finalizacion:'2025-06-10'}));rolledBack();
  expect(query.mock.calls.some(([sql])=>sql.startsWith('UPDATE'))).toBe(false);
 });
});
