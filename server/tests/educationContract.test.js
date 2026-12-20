import {describe,it,expect} from 'vitest';
import {createRequire} from 'node:module';
import spec from '../../postman/specs/openapi.json';
const requireCjs=createRequire(import.meta.url);
const {validate}=requireCjs('../validators/schemas.js');
const {check}=requireCjs('../scripts/checkResponseSchema.js');
const base={institucion:'Instituto de prueba',titulo:'Programación',tipo:'Carrera terciaria',estado:'Finalizado',fecha_inicio:'2025-01-01',precision_inicio:'anio'};
describe('Education OpenAPI structure',()=>{
 it('declares four secured operations',()=>{
  const list=spec.paths['/api/admin/education'];
  const item=spec.paths['/api/admin/education/{id}'];
  for(const op of [list.get,list.post,item.patch,item.delete]){
   expect(op.security).toEqual([{sessionCookie:[]}]);
   expect(op.responses['401']).toBeDefined();
   expect(op.responses['403']).toBeDefined();
  }
  for(const op of [list.post,item.patch,item.delete]){
   expect(op.parameters.map(p=>p.name)).toEqual(expect.arrayContaining(['Origin','X-Portfolio-CSRF']));
  }
  expect(item.delete.responses['204'].content).toBeUndefined();
  expect(item.delete.responses['409']).toBeDefined();
 });
 it('checks an administrative response without internal fields',()=>{
  const row={...base,id:'f1000000-0000-4000-8000-000000000001',descripcion:null,fecha_finalizacion:null,precision_finalizacion:null,visible:false,visible_trayectoria:true,orden:0,created_at:'2026-01-01T00:00:00Z',updated_at:'2026-01-01T00:00:00Z'};
  const schema=spec.components.schemas.AdminEducation;
  expect(()=>check(schema,row)).not.toThrow();
  expect(()=>check(schema,{...row,perfil_id:row.id})).toThrow();
 });
});
describe('Education request rules (TDD)',()=>{
 it.each([
 ['annual precision',base],
 ['monthly precision',{...base,fecha_inicio:'2025-03-01',precision_inicio:'mes'}],
 ['ongoing without end',{...base,estado:'En curso'}],
 ['finished with unknown end',{...base,fecha_finalizacion:null,precision_finalizacion:null}],
 ['interrupted with unknown end',{...base,estado:'Interrumpido'}],
 ['overlapping precision intervals',{...base,fecha_inicio:'2025-11-01',precision_inicio:'mes',fecha_finalizacion:'2025-01-01',precision_finalizacion:'anio'}]
 ])('accepts %s',(_name,input)=>expect(validate('education',input)).toEqual([]));
 it.each([
 ['ongoing with end',{...base,estado:'En curso',fecha_finalizacion:'2026-01-01',precision_finalizacion:'anio'}],
 ['invalid calendar',{...base,fecha_inicio:'2025-13-01',precision_inicio:'mes'}],
 ['year zero',{...base,fecha_inicio:'0000-01-01'}],
 ['noncanonical annual',{...base,fecha_inicio:'2025-02-01'}],
 ['noncanonical monthly',{...base,fecha_inicio:'2025-03-02',precision_inicio:'mes'}],
 ['incompatible period',{...base,fecha_finalizacion:'2024-01-01',precision_finalizacion:'anio'}],
 ['end without precision',{...base,fecha_finalizacion:'2026-01-01'}],
 ['null end with precision',{...base,fecha_finalizacion:null,precision_finalizacion:'anio'}],
 ['missing start precision',Object.fromEntries(Object.entries(base).filter(([k])=>k!=='precision_inicio'))],
 ['forbidden profile',{...base,perfil_id:'f1000000-0000-4000-8000-000000000001'}]
 ])('rejects %s',(_name,input)=>expect(validate('education',input).length).toBeGreaterThan(0));
 it.each([{}, {fecha_inicio:'2025-01-01'}, {precision_inicio:'anio'}, {fecha_finalizacion:null}, {precision_finalizacion:null}])('rejects incomplete patch %j',input=>expect(validate('education',input,{partial:true}).length).toBeGreaterThan(0));
 it.each([{visible:false},{visible_trayectoria:true},{fecha_finalizacion:null,precision_finalizacion:null},{fecha_inicio:'2025-03-01',precision_inicio:'mes'}])('accepts valid patch %j',input=>expect(validate('education',input,{partial:true})).toEqual([]));
});
