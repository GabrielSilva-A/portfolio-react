import { describe,it,expect,vi,beforeEach } from 'vitest';
import { createRequire } from 'node:module';
import request from 'supertest';
import spec from '../../postman/specs/openapi.json';
const require = createRequire(import.meta.url);
const {createApp}=require('../app');
const {createRouter}=require('../routes/api');
const {createAdminProjectService}=require('../services/adminProjectService');
const {check}=require('../scripts/checkResponseSchema');
const id='43000000-0000-4000-8000-000000000001';
const profileId='43000000-0000-4000-8000-000000000002';
const origin='https://portfolio.example.test';
const token='a'.repeat(43);
const base='/api/admin/projects';
const input={titulo:'Proyecto',slug:'proyecto'};
const row={id,...input,descripcion_corta:null,descripcion_completa:null,problema_resuelto:null,
 solucion_implementada:null,rol_desempenado:null,github_url:null,demo_url:null,imagen_portada_url:null,
 fecha_inicio:null,fecha_finalizacion:null,estado:'Planificado',publicado:false,destacado:false,orden:0,
 created_at:'2026-01-01T00:00:00Z',updated_at:'2026-01-01T00:00:00Z'};
const fail=code=>Object.assign(new Error('private'),{code});
describe('Project HTTP and transactions',()=>{
 let query,release,connect,app,profiles,current,dbError;
 beforeEach(()=>{
  profiles=[{id:profileId}]; current={...row,perfil_id:profileId}; dbError=null;
  query=vi.fn(async(sql,params)=>{
   if(sql.includes('FROM public.perfiles')) return {rows:profiles};
   if(/^(SELECT|INSERT|UPDATE|DELETE).*public\.proyectos/.test(sql)){
    if(dbError) throw fail(dbError);
    if(sql.startsWith('UPDATE')) return {rows:current?[{...current,titulo:params[2]}]:[]};
    return {rows:current?[current]:[]};
   }
   return {rows:[]};
  });
  release=vi.fn(); connect=vi.fn(async()=>({query,release}));
  const service={me:async value=>{if(value!==token) throw fail('AUTH_REQUIRED');return {userId:id};}};
  app=createApp({router:createRouter({env:{NODE_ENV:'production',AUTH_ALLOWED_ORIGIN:origin},service,
   projectService:createAdminProjectService({poolProvider:()=>({connect})})})});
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
 it('lists only profile projects and excludes internal profile id',async()=>{
  const res=await req('get');contract('get',200,res);expect(res.body).toEqual([row]);
  expect(query).toHaveBeenCalledWith(expect.stringContaining('WHERE perfil_id = $1'),[profileId]);committed();
 });
 it('creates draft with server profile',async()=>{
  const res=await req('post').send(input);contract('post',201,res);expect(res.body).toEqual(row);
  expect(query).toHaveBeenCalledWith(expect.stringContaining('INSERT'),[profileId,input.titulo,input.slug]);committed();
 });
 it('updates scoped project',async()=>{
  const res=await req('patch','/'+id).send({titulo:'Nuevo'});contract('patch',200,res);expect(res.body.titulo).toBe('Nuevo');
  expect(query).toHaveBeenCalledWith(expect.stringContaining('UPDATE'),[profileId,id,'Nuevo']);committed();
 });
 it('deletes scoped project',async()=>{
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
 it('rejects invalid state',async()=>{contract('post',422,await req('post').send({...input,estado:'Otro'}));expect(connect).not.toHaveBeenCalled();});
 it('rejects publication without description on create',async()=>{contract('post',422,await req('post').send({...input,publicado:true}));expect(connect).not.toHaveBeenCalled();});
 it('validates merged publication on patch',async()=>{contract('patch',422,await req('patch','/'+id).send({publicado:true}));rolledBack();});
 it('validates merged dates on patch',async()=>{current.fecha_inicio='2026-06-01';contract('patch',422,await req('patch','/'+id).send({fecha_finalizacion:'2026-05-01'}));rolledBack();});
 it('rejects removing description from published project',async()=>{current.publicado=true;current.descripcion_corta='Descripción';contract('patch',422,await req('patch','/'+id).send({descripcion_corta:null}));rolledBack();});
 it('handles missing profile',async()=>{profiles=[];contract('get',404,await req('get'));rolledBack();});
 it('handles ambiguous profile',async()=>{profiles.push({id});contract('get',409,await req('get'));rolledBack();});
 it('handles missing project',async()=>{current=null;contract('patch',404,await req('patch','/'+id).send({titulo:'Nuevo'}));rolledBack();});
 it('handles duplicate slug',async()=>{dbError='23505';contract('post',409,await req('post').send(input));rolledBack();});
 it.each(['23503','23001'])('rejects protected project deletion: %s',async code=>{dbError=code;const res=await req('delete','/'+id).send({});contract('delete',409,res);expect(res.text).not.toContain('private');expect(query).toHaveBeenCalledWith(expect.stringContaining('DELETE'),[profileId,id]);rolledBack();});
 it('hides database errors',async()=>{dbError='unexpected';const res=await req('get');contract('get',500,res);expect(res.text).not.toContain('private');rolledBack();});
 it('normalizes local SQL date',async()=>{current.fecha_inicio=new Date(2026,5,1);const res=await req('get');contract('get',200,res);expect(res.body[0].fecha_inicio).toBe('2026-06-01');});
 it('rejects invalid response boolean and enum',()=>{const schema=spec.components.schemas.AdminProject;expect(()=>check(schema,{...row,publicado:'false'})).toThrow();expect(()=>check(schema,{...row,estado:'Otro'})).toThrow();});
});
