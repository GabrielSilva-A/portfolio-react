import {describe,it,expect,vi} from 'vitest';
import {createMetadataService} from '../services/documentMetadataService.js';
const p='12345678-1234-1234-1234-123456789abc',e='22345678-1234-1234-1234-123456789abc',id='32345678-1234-1234-1234-123456789abc';
function setup(){
 const lock={assertConnected:vi.fn()};
 const row={id,educacion_id:e,estado:'DISPONIBLE',operacion_pendiente:null,visible:false,nombre:'Documento'};
 const get=vi.fn(async()=>row),update=vi.fn(async()=>({...row,nombre:'Certificado'}));
 const withLock=vi.fn(async(key,fn)=>fn(lock));
 return {lock,row,get,update,withLock,service:createMetadataService({get,update,withLock})};
}
describe('Document metadata service',()=>{
 it('edits scoped available document under lock',async()=>{
  const s=setup(),patch={nombre:'Certificado'};
  expect(await s.service.edit(p,e,id,patch)).toMatchObject({id,nombre:'Certificado'});
  expect(s.withLock).toHaveBeenCalledWith(id,expect.any(Function));
  expect(s.get).toHaveBeenCalledWith(p,e,id,s.lock);
  expect(s.update).toHaveBeenCalledWith(p,e,id,patch,s.lock);
 });
 it.each([{},{ruta_storage:'other'},{hash_sha256:'a'.repeat(64)},{visible:'true'},{orden:-1},{nombre:' '},{tipo:'PDF'}])('rejects invalid patch %j before lock',async patch=>{
  const s=setup();await expect(s.service.edit(p,e,id,patch)).rejects.toMatchObject({code:'VALIDATION_FAILED'});
  expect(s.withLock).not.toHaveBeenCalled();
 });
 it('rejects invalid scope before lock',async()=>{
  const s=setup();await expect(s.service.edit('bad',e,id,{visible:true})).rejects.toMatchObject({code:'VALIDATION_FAILED'});
  expect(s.withLock).not.toHaveBeenCalled();
 });
 it('rejects missing scoped document',async()=>{
  const s=setup();s.get.mockResolvedValue(null);
  await expect(s.service.edit(p,e,id,{visible:true})).rejects.toMatchObject({code:'RESOURCE_NOT_FOUND'});
  expect(s.update).not.toHaveBeenCalled();
 });
 it.each(['CARGA_PENDIENTE','ELIMINACION_PENDIENTE','ERROR_RECUPERABLE'])('rejects editing %s',async estado=>{
  const s=setup();s.row.estado=estado;
  await expect(s.service.edit(p,e,id,{visible:true})).rejects.toMatchObject({code:'RESOURCE_CONFLICT'});
  expect(s.update).not.toHaveBeenCalled();
 });
 it('rejects failed conditional update',async()=>{
  const s=setup();s.update.mockResolvedValue(null);
  await expect(s.service.edit(p,e,id,{visible:true})).rejects.toMatchObject({code:'RESOURCE_CONFLICT'});
 });
 it('does not update after lock loss',async()=>{
  const s=setup();s.get.mockImplementation(async()=>{s.lock.assertConnected.mockImplementation(()=>{throw Error('lost');});return s.row;});
  await expect(s.service.edit(p,e,id,{visible:true})).rejects.toThrow();
  expect(s.update).not.toHaveBeenCalled();
 });
});
