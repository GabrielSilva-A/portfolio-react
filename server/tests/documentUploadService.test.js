import {describe,it,expect,vi} from 'vitest';
import {createHash} from 'node:crypto';
import {createUploadService} from '../services/documentUploadService.js';
const profile='12345678-1234-1234-1234-123456789abc';
const education='22345678-1234-1234-1234-123456789abc';
const id='32345678-1234-1234-1234-123456789abc';
const path=education+'/'+id+'.png';
const buffer=Buffer.from([137,80,78,71,13,10,26,10]);
const hash=createHash('sha256').update(buffer).digest('hex');
const pending={id,educacion_id:education,ruta_storage:path,mime_type:'image/png',tamano_bytes:buffer.length,hash_sha256:hash,estado:'CARGA_PENDIENTE',operacion_pendiente:'CARGA',visible:false};
const available={...pending,estado:'DISPONIBLE',operacion_pendiente:null};
function setup(){
 const events=[];
 const validateImage=vi.fn(async()=>{events.push('validate');return {buffer,mimeType:'image/png',sizeBytes:buffer.length};});
 const reserve=vi.fn(async()=>{events.push('reserve');return pending;});
 const transition=vi.fn(async(p,e,d,expected,next)=>{events.push(next.estado);return {...pending,...next};});
 const writer={upload:vi.fn(async()=>{events.push('upload');return {acknowledged:true};})};
 const reader={read:vi.fn(async()=>{events.push('read');return {buffer,mimeType:'image/png'};})};
 const withLock=vi.fn(async(d,fn)=>fn({assertConnected:()=>{}}));
 const service=createUploadService({validateImage,reserve,transition,writer,reader,withLock,generateId:()=>id});
 const run=()=>service.upload(profile,education,{buffer,mimeType:'image/png',signal:AbortSignal.timeout(3000)});
 return {run,events,validateImage,reserve,transition,writer,reader,withLock};
}
describe('Document upload orchestration',()=>{
 it('reserves before uploading and verifies before confirming hidden availability',async()=>{
  const s=setup();const result=await s.run();
  expect(s.events).toEqual(['validate','reserve','upload','read','DISPONIBLE']);
  expect(s.reserve).toHaveBeenCalledWith(profile,education,{id,mime_type:'image/png',tamano_bytes:buffer.length,hash_sha256:hash},expect.anything());
  expect(result).toMatchObject({id,estado:available.estado,visible:false});
  expect(s.withLock).toHaveBeenCalledWith(id,expect.any(Function));
 });
 it('does not reserve or upload invalid images',async()=>{
  const s=setup();s.validateImage.mockRejectedValue(Error('invalid'));
  await expect(s.run()).rejects.toThrow();
  expect(s.reserve).not.toHaveBeenCalled();expect(s.writer.upload).not.toHaveBeenCalled();
 });
 it('does not upload without a committed reservation',async()=>{
  const s=setup();s.reserve.mockRejectedValue(Error('commit uncertain'));
  await expect(s.run()).rejects.toThrow();
  expect(s.writer.upload).not.toHaveBeenCalled();
 });
 it('does not upload when no slot is reserved',async()=>{
  const s=setup();s.reserve.mockResolvedValue(null);
  await expect(s.run()).rejects.toThrow();expect(s.writer.upload).not.toHaveBeenCalled();
 });
 it('retains uncertainty when upload fails',async()=>{
  const s=setup();s.writer.upload.mockRejectedValue(Error('network'));
  await expect(s.run()).rejects.toThrow();
  expect(s.reader.read).not.toHaveBeenCalled();
  expect(s.transition).toHaveBeenCalledWith(profile,education,id,expect.objectContaining({estado:'CARGA_PENDIENTE'}),expect.objectContaining({estado:'ERROR_RECUPERABLE',operacion_pendiente:'CARGA'}),expect.anything());
 });
 it.each([{buffer:Buffer.from([1]),mimeType:'image/png'},{buffer:Buffer.from([137,80,78,71,13,10,26,11]),mimeType:'image/png'},{buffer,mimeType:'image/jpeg'}])('rejects inconsistent verification %#',async readback=>{
  const s=setup();s.reader.read.mockResolvedValue(readback);
  await expect(s.run()).rejects.toThrow();
  expect(s.events).not.toContain('DISPONIBLE');
  expect(s.transition).toHaveBeenCalledWith(profile,education,id,expect.anything(),expect.objectContaining({estado:'ERROR_RECUPERABLE'}),expect.anything());
 });
 it('does not report success when confirmation CAS fails',async()=>{
  const s=setup();s.transition.mockResolvedValue(null);
  await expect(s.run()).rejects.toThrow();
  expect(s.writer.upload).toHaveBeenCalledTimes(1);
 });
 it('does not upload if lock acquisition fails',async()=>{
  const s=setup();s.withLock.mockRejectedValue(Error('locked'));
  await expect(s.run()).rejects.toThrow();
  expect(s.writer.upload).not.toHaveBeenCalled();
 });
});
