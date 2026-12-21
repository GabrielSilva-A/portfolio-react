import {describe,it,expect,vi} from 'vitest';
import {createDeletionService} from '../services/documentDeletionService.js';
const p='12345678-1234-1234-1234-123456789abc',e='22345678-1234-1234-1234-123456789abc',id='32345678-1234-1234-1234-123456789abc',path=e+'/'+id+'.png';
const available={estado:'DISPONIBLE',operacion_pendiente:null},pending={estado:'ELIMINACION_PENDIENTE',operacion_pendiente:'ELIMINACION'},uncertain={estado:'ERROR_RECUPERABLE',operacion_pendiente:'ELIMINACION'};
function setup(){
 const events=[],lock={assertConnected:vi.fn()},signal=new AbortController().signal;
 const row={id,educacion_id:e,ruta_storage:path,mime_type:'image/png',visible:true,...available};
 const get=vi.fn(async()=>row);
 const transition=vi.fn(async(p,e,id,expected,next)=>{events.push(next.estado);return {...row,...next,visible:false};});
 const writer={remove:vi.fn(async()=>{events.push('remove');return {acknowledged:true};})};
 const verifyAbsence=vi.fn(async()=>{events.push('verify');return {path,absent:true,settled:true};});
 const release=vi.fn(async()=>{events.push('release');return {id};});
 const withLock=vi.fn(async(key,fn)=>fn(lock));
 const service=createDeletionService({get,transition,writer,verifyAbsence,release,withLock});
 return {events,lock,signal,row,get,transition,writer,verifyAbsence,release,withLock,run:()=>service.remove(p,e,id,{signal})};
}
describe('Document deletion',()=>{
 it('hides before storage deletion and releases only after trusted absence',async()=>{
  const s=setup();await s.run();
  expect(s.events).toEqual(['ELIMINACION_PENDIENTE','remove','verify','release']);
  expect(s.transition).toHaveBeenCalledWith(p,e,id,available,pending,s.lock);
  expect(s.writer.remove).toHaveBeenCalledWith(path,{signal:s.signal});
  expect(s.release).toHaveBeenCalledWith(p,e,id,pending,s.lock);
 });
 it('rejects missing scoped document',async()=>{
  const s=setup();s.get.mockResolvedValue(null);
  await expect(s.run()).rejects.toMatchObject({code:'RESOURCE_NOT_FOUND'});
  expect(s.writer.remove).not.toHaveBeenCalled();
 });
 it('rejects pending document without retry',async()=>{
  const s=setup();Object.assign(s.row,pending);
  await expect(s.run()).rejects.toMatchObject({code:'RESOURCE_CONFLICT'});
  expect(s.writer.remove).not.toHaveBeenCalled();
 });
 it('does not delete storage after failed hide CAS',async()=>{
  const s=setup();s.transition.mockResolvedValue(null);
  await expect(s.run()).rejects.toThrow();
  expect(s.writer.remove).not.toHaveBeenCalled();
 });
 it('preserves reservation after storage failure',async()=>{
  const s=setup();s.writer.remove.mockRejectedValue(Error('timeout'));
  await expect(s.run()).rejects.toMatchObject({code:'DOCUMENT_UNAVAILABLE'});
  expect(s.transition).toHaveBeenLastCalledWith(p,e,id,pending,uncertain,s.lock);
  expect(s.release).not.toHaveBeenCalled();
 });
 it.each([{path,absent:false,settled:true},{path,absent:true,settled:false},{path:'other',absent:true,settled:true},null])('does not release on insufficient evidence %j',async evidence=>{
  const s=setup();s.verifyAbsence.mockResolvedValue(evidence);
  await expect(s.run()).rejects.toMatchObject({code:'DOCUMENT_UNAVAILABLE'});
  expect(s.release).not.toHaveBeenCalled();
 });
 it('rejects unsafe storage path before mutation',async()=>{
  const s=setup();s.row.ruta_storage='other';
  await expect(s.run()).rejects.toThrow();
  expect(s.transition).not.toHaveBeenCalled();expect(s.writer.remove).not.toHaveBeenCalled();
 });
 it('does not report success on failed reservation release',async()=>{
  const s=setup();s.release.mockResolvedValue(null);
  await expect(s.run()).rejects.toThrow();
  expect(s.writer.remove).toHaveBeenCalledTimes(1);
 });
});
