import { describe,it,expect,vi,beforeEach } from 'vitest';
import { createRequire } from 'node:module';
import request from 'supertest';
import spec from '../../postman/specs/openapi.json';
const require=createRequire(import.meta.url);
const {createApp}=require('../app');
const {createRouter}=require('../routes/api');
const {createAdminProjectTechnologyService}=require('../services/adminProjectTechnologyService');
const {check}=require('../scripts/checkResponseSchema');
const project='43000000-0000-4000-8000-000000000001';
const profile='43000000-0000-4000-8000-000000000002';
const a='aaaaaaaa-0000-4000-8000-000000000003';
const b='bbbbbbbb-0000-4000-8000-000000000004';
const origin='https://portfolio.example.test',token='a'.repeat(43);
const path='/api/admin/projects/{id}/technologies';
const fail=code=>Object.assign(new Error('private'),{code});
const row=(id,orden)=>({proyecto_id:project,tecnologia_id:id,orden,created_at:'2026-01-01T00:00:00Z',updated_at:'2026-01-01T00:00:00Z'});
describe('Project technology HTTP and transaction boundaries',()=>{
 let query,connect,release,app,profiles,exists,stored,pending,insertFailure,lockFailure,deleteFailure;
 beforeEach(()=>{
  profiles=[{id:profile}];exists=true;stored=[row(a,0)];pending=null;insertFailure=null;lockFailure=null;deleteFailure=null;
  query=vi.fn(async(sql,params)=>{
   if(sql.startsWith('BEGIN'))pending=[...stored];
   else if(sql==='COMMIT'){stored=pending;pending=null;}
   else if(sql==='ROLLBACK')pending=null;
   else if(sql.startsWith('LOCK TABLE public.proyectos')&&lockFailure)throw fail(lockFailure);
   else if(sql.includes('FROM public.perfiles'))return {rows:profiles};
   else if(sql.startsWith('SELECT')&&sql.includes('FROM public.proyecto_tecnologia'))return {rows:[...pending].sort((x,y)=>x.orden-y.orden)};
   else if(sql.startsWith('SELECT')&&sql.includes('FROM public.proyectos'))return {rows:exists?[{id:project}]:[]};
   else if(sql.startsWith('DELETE FROM public.proyecto_tecnologia')){if(deleteFailure)throw fail(deleteFailure);pending=pending.filter(link=>params[1].includes(link.tecnologia_id));}
   else if(sql.startsWith('INSERT INTO public.proyecto_tecnologia')){
    if(params[1]===insertFailure)throw fail('23503');
    const previous=pending.find(link=>link.tecnologia_id===params[1]);
    const link=previous?{...previous,orden:params[2]}:row(params[1],params[2]);
    pending=pending.filter(item=>item.tecnologia_id!==params[1]);pending.push(link);return {rows:[link]};
   }
   return {rows:[]};
  });
  release=vi.fn();connect=vi.fn(async()=>({query,release}));
  const service={me:async value=>{if(value!==token)throw fail('AUTH_REQUIRED');return {userId:profile};}};
  app=createApp({router:createRouter({env:{NODE_ENV:'production',AUTH_ALLOWED_ORIGIN:origin},service,
   projectTechnologyService:createAdminProjectTechnologyService({poolProvider:()=>({connect})})})});
 });
 function req(method,id=project,auth=true){
  let call=request(app)[method](path.replace('{id}',id));
  if(auth)call=call.set('Cookie','portfolio_session='+token);
  if(method==='put')call=call.set('Origin',origin).set('X-Portfolio-CSRF','1').type('json');
  return call;
 }
 function contract(method,status,res){
  expect(res.status).toBe(status);expect(res.headers['cache-control']).toBe('no-store');
  check(spec.paths[path][method].responses[status].content['application/json'].schema,res.body);
 }
 function committed(){expect(query).toHaveBeenCalledWith('COMMIT');expect(release).toHaveBeenCalledTimes(1);expect(connect).toHaveBeenCalledTimes(1);}
 function rollback(){expect(query).toHaveBeenCalledWith('ROLLBACK');expect(query).not.toHaveBeenCalledWith('COMMIT');expect(release).toHaveBeenCalledTimes(1);}
 it('lists scoped associations',async()=>{const res=await req('get');contract('get',200,res);expect(res.body).toEqual(stored);expect(query).toHaveBeenCalledWith(expect.stringContaining('p.perfil_id = $1'),[profile,project]);committed();});
 it('returns empty list for existing project',async()=>{stored=[];const res=await req('get');contract('get',200,res);expect(res.body).toEqual([]);});
 it('replaces in requested order with one transaction',async()=>{const res=await req('put').send({technologyIds:[b,a.toUpperCase()]});contract('put',200,res);expect(res.body).toEqual([row(b,0),row(a,1)]);expect(stored).toEqual(res.body);expect(query).toHaveBeenCalledWith(expect.stringContaining('FOR UPDATE'),[profile,project]);committed();});
 it('preserves existing association metadata when reordering and adding',async()=>{stored=[{...row(a,0),created_at:'2025-01-01T00:00:00Z',future_evidence:'original'}];const res=await req('put').send({technologyIds:[b,a]});contract('put',200,res);expect(res.body[1].created_at).toBe('2025-01-01T00:00:00Z');expect(stored.find(link=>link.tecnologia_id===a).future_evidence).toBe('original');expect(query).toHaveBeenCalledWith(expect.stringContaining('NOT (tecnologia_id = ANY($2::uuid[]))'),[project,[b,a]]);expect(query).toHaveBeenCalledWith(expect.stringContaining('DO UPDATE SET orden = EXCLUDED.orden'),[project,a,1]);});
 it('clears links without deleting catalog',async()=>{const res=await req('put').send({technologyIds:[]});contract('put',200,res);expect(stored).toEqual([]);expect(query.mock.calls.some(([sql])=>sql.startsWith('DELETE FROM public.tecnologias'))).toBe(false);committed();});
 it.each(['23503','23001'])('rejects protected association removal: %s',async code=>{deleteFailure=code;const res=await req('put').send({technologyIds:[]});contract('put',409,res);expect(res.text).not.toContain('private');expect(stored).toEqual([row(a,0)]);expect(query).toHaveBeenCalledWith(expect.stringContaining('DELETE FROM public.proyecto_tecnologia'),[project,[]]);rollback();});
 it('repeated PUT preserves logical set',async()=>{for(let i=0;i<2;i++)contract('put',200,await req('put').send({technologyIds:[b,a]}));expect(stored).toEqual([row(b,0),row(a,1)]);});
 it('rolls back after a successful insert followed by FK failure',async()=>{insertFailure=b;contract('put',409,await req('put').send({technologyIds:[a,b]}));expect(stored).toEqual([row(a,0)]);expect(query).toHaveBeenCalledWith(expect.stringContaining('INSERT'),[project,a,0]);rollback();});
 it.each(['get','put'])('rejects missing or foreign project: %s',async method=>{exists=false;let call=req(method);if(method==='put')call=call.send({technologyIds:[b]});contract(method,404,await call);rollback();expect(stored).toEqual([row(a,0)]);});
 it('rejects missing profile',async()=>{profiles=[];contract('get',404,await req('get'));rollback();});
 it('rejects ambiguous profile',async()=>{profiles.push({id:project});contract('put',409,await req('put').send({technologyIds:[b]}));rollback();});
 it('maps lock timeout to conflict',async()=>{lockFailure='55P03';contract('put',409,await req('put').send({technologyIds:[b]}));rollback();});
 it.each(['get','put'])('blocks anonymous %s',async method=>{let call=req(method,project,false);if(method==='put')call=call.send({technologyIds:[]});contract(method,401,await call);expect(connect).not.toHaveBeenCalled();});
 it('blocks foreign origin',async()=>{contract('put',403,await req('put').set('Origin','https://foreign.test').send({technologyIds:[]}));expect(connect).not.toHaveBeenCalled();});
 it('blocks missing CSRF header',async()=>{contract('put',403,await req('put').unset('X-Portfolio-CSRF').send({technologyIds:[]}));expect(connect).not.toHaveBeenCalled();});
 it.each(['get','put'])('rejects invalid project UUID: %s',async method=>{let call=req(method,'bad');if(method==='put')call=call.send({technologyIds:[]});contract(method,422,await call);expect(connect).not.toHaveBeenCalled();});
 it.each([{}, {technologyIds:[a,a.toUpperCase()]},{technologyIds:['bad']},{technologyIds:'bad'},{technologyIds:[],perfil_id:profile},{technologyIds:Array.from({length:101},(_,i)=>'43000000-0000-4000-8000-'+String(i).padStart(12,'0'))}])('rejects invalid body %#',async body=>{contract('put',422,await req('put').send(body));expect(connect).not.toHaveBeenCalled();});
 it('hides unexpected errors',async()=>{lockFailure='unexpected';const res=await req('get');contract('get',500,res);expect(res.text).not.toContain('private');rollback();});
});
