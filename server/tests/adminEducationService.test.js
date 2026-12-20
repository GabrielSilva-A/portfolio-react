import {describe,it,expect,vi,beforeEach} from 'vitest';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {createAdminEducationService}=require('../services/adminEducationService');
const id='43000000-0000-4000-8000-000000000001';
const profile='43000000-0000-4000-8000-000000000002';
const input={institucion:'Instituto',titulo:'Programacion',tipo:'Curso',estado:'En curso',fecha_inicio:'2025-01-01',precision_inicio:'anio'};
const row={id,...input,descripcion:null,fecha_finalizacion:null,precision_finalizacion:null,visible:false,visible_trayectoria:true,orden:0,created_at:'2026-01-01T00:00:00Z',updated_at:'2026-01-01T00:00:00Z'};
describe('Education service transactions',()=>{
 let query,release,connect,service,current,profiles,dbError;
 beforeEach(()=>{
  current={...row,perfil_id:profile};profiles=[{id:profile}];dbError=null;
  query=vi.fn(async(sql,params)=>{
   if(sql.includes('FROM public.perfiles'))return {rows:profiles};
   if(/^(SELECT|INSERT|UPDATE|DELETE).*public\.educacion\b/.test(sql)){
    if(dbError)throw Object.assign(new Error('private'),{code:dbError});
    if(sql.startsWith('INSERT')){
     const keys=sql.match(/\(([^)]+)\) VALUES/)[1].split(', ');
     return {rows:[{...current,...Object.fromEntries(keys.map((k,i)=>[k,params[i]]))}]};
    }
    if(sql.startsWith('UPDATE')){
     const keys=sql.split(' SET ')[1].split(' WHERE ')[0].split(', ').map(p=>p.split(' = ')[0]);
     return {rows:current?[{...current,...Object.fromEntries(keys.map((k,i)=>[k,params[i+2]]))}]:[]};
    }
    return {rows:current?[current]:[]};
   }
   return {rows:[]};
  });
  release=vi.fn();connect=vi.fn(async()=>({query,release}));
  service=createAdminEducationService({poolProvider:()=>({connect})});
 });
 function committed(){expect(query).toHaveBeenCalledWith('COMMIT');expect(release).toHaveBeenCalledTimes(1);}
 function rolledBack(){expect(query).toHaveBeenCalledWith('ROLLBACK');expect(query).not.toHaveBeenCalledWith('COMMIT');expect(release).toHaveBeenCalledTimes(1);}
 it('lists scoped records without internal profile id',async()=>{expect(await service.listEducationRecords()).toEqual([row]);committed();});
 it('creates draft with defaults',async()=>{expect(await service.createEducation(input)).toEqual(row);expect(query).toHaveBeenCalledWith(expect.stringContaining('INSERT'),expect.arrayContaining([profile,false,true,0,null]));committed();});
 it('rejects invalid create before connecting',async()=>{await expect(service.createEducation({...input,perfil_id:profile})).rejects.toMatchObject({code:'VALIDATION_FAILED'});expect(connect).not.toHaveBeenCalled();});
 it('rejects invalid id before connecting',async()=>{await expect(service.updateEducation('bad',{visible:true})).rejects.toMatchObject({code:'VALIDATION_FAILED'});expect(connect).not.toHaveBeenCalled();});
 it('locks before reading and preserves historical dates',async()=>{
  current.fecha_inicio='2025-03-15';current.precision_inicio='mes';
  expect(await service.updateEducation(id,{titulo:'Nuevo'})).toMatchObject({titulo:'Nuevo',fecha_inicio:'2025-03-15'});
  const sql=query.mock.calls.map(([q])=>q);
  const lock=sql.indexOf('LOCK TABLE public.educacion IN SHARE ROW EXCLUSIVE MODE');
  expect(lock).toBeGreaterThan(-1);expect(lock).toBeLessThan(sql.findIndex(q=>q.startsWith('SELECT')&&q.includes('public.educacion')));committed();
 });
 it('rejects merged ongoing education with end date',async()=>{await expect(service.updateEducation(id,{fecha_finalizacion:'2025-12-01',precision_finalizacion:'mes'})).rejects.toMatchObject({code:'VALIDATION_FAILED'});expect(query.mock.calls.some(([q])=>q.startsWith('UPDATE'))).toBe(false);rolledBack();});
 it('rejects merged incompatible interval',async()=>{current.estado='Finalizado';current.fecha_finalizacion='2025-12-01';current.precision_finalizacion='mes';await expect(service.updateEducation(id,{fecha_inicio:'2026-01-01',precision_inicio:'anio'})).rejects.toMatchObject({code:'VALIDATION_FAILED'});rolledBack();});
 it('allows simultaneous state and end change',async()=>{expect(await service.updateEducation(id,{estado:'Finalizado',fecha_finalizacion:'2025-12-01',precision_finalizacion:'mes'})).toMatchObject({estado:'Finalizado',precision_finalizacion:'mes'});committed();});
 it('preserves independent visibility',async()=>{current.visible_trayectoria=false;expect(await service.updateEducation(id,{visible:true})).toMatchObject({visible:true,visible_trayectoria:false});committed();});
 it('deletes scoped record',async()=>{await service.deleteEducation(id);expect(query).toHaveBeenCalledWith(expect.stringContaining('DELETE'),[profile,id]);committed();});
 it.each(['23503','23001','55P03','40P01','40001'])('maps deletion conflict %s',async code=>{dbError=code;await expect(service.deleteEducation(id)).rejects.toMatchObject({code:'RESOURCE_CONFLICT'});rolledBack();});
 it('rejects missing record',async()=>{current=null;await expect(service.updateEducation(id,{visible:true})).rejects.toMatchObject({code:'RESOURCE_NOT_FOUND'});rolledBack();});
 it('rejects ambiguous profile',async()=>{profiles.push({id});await expect(service.listEducationRecords()).rejects.toMatchObject({code:'RESOURCE_CONFLICT'});rolledBack();});
 it('maps unexpected database failure',async()=>{dbError='unexpected';await expect(service.listEducationRecords()).rejects.toMatchObject({code:'DATABASE_FAILURE'});rolledBack();});
});
