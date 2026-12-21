import {describe,it,expect,vi} from 'vitest';
import {createUploadPersistence} from '../services/documentUploadPersistence.js';
const p='12345678-1234-1234-1234-123456789abc',e='22345678-1234-1234-1234-123456789abc',id='32345678-1234-1234-1234-123456789abc';
const data={id,mime_type:'image/png',tamano_bytes:8,hash_sha256:'a'.repeat(64)};
const pending={estado:'CARGA_PENDIENTE',operacion_pendiente:'CARGA'},available={estado:'DISPONIBLE',operacion_pendiente:null};
function setup(){
 const events=[];
 const client={query:vi.fn(async sql=>{events.push(sql);return {rows:[]};})};
 const lock={client,assertConnected:vi.fn()};
 const repo={reserveDocument:vi.fn(async()=>{events.push('reserve');return {id};}),transitionDocument:vi.fn(async()=>{events.push('transition');return {id};})};
 const repositoryFactory=vi.fn(provider=>{expect(provider()).toBe(client);return repo;});
 const persistence=createUploadPersistence({repositoryFactory});
 return {events,client,lock,repo,persistence};
}
describe('Upload persistence transaction boundaries',()=>{
 it('serializes reservations and commits before returning',async()=>{
  const s=setup();
  expect(await s.persistence.reserve(p,e,data,s.lock)).toEqual({id});
  expect(s.events[0]).toMatch(/^BEGIN/);
  expect(s.events.some(x=>/LOCK TABLE public.educacion_documentos IN SHARE ROW EXCLUSIVE MODE/i.test(x))).toBe(true);
  expect(s.events.slice(-2)).toEqual(['reserve','COMMIT']);
  expect(s.repo.reserveDocument).toHaveBeenCalledWith(p,e,data);
 });
 it('commits conditional confirmation separately',async()=>{
  const s=setup();
  await s.persistence.transition(p,e,id,pending,available,s.lock);
  expect(s.events[0]).toMatch(/^BEGIN/);
  expect(s.events.slice(-2)).toEqual(['transition','COMMIT']);
  expect(s.repo.transitionDocument).toHaveBeenCalledWith(p,e,id,pending,available);
 });
 it('rolls back failed reservation',async()=>{
  const s=setup();s.repo.reserveDocument.mockRejectedValue(Error('failed'));
  await expect(s.persistence.reserve(p,e,data,s.lock)).rejects.toThrow();
  expect(s.events.at(-1)).toBe('ROLLBACK');expect(s.events).not.toContain('COMMIT');
 });
 it('does not return success on ambiguous commit',async()=>{
  const s=setup();s.client.query.mockImplementation(async sql=>{s.events.push(sql);if(sql==='COMMIT')throw Error('connection lost');return {rows:[]};});
  await expect(s.persistence.reserve(p,e,data,s.lock)).rejects.toThrow();
  expect(s.events.at(-1)).toBe('ROLLBACK');
 });
 it('does not start a transaction after lock loss',async()=>{
  const s=setup();s.lock.assertConnected.mockImplementation(()=>{throw Error('lost');});
  await expect(s.persistence.reserve(p,e,data,s.lock)).rejects.toThrow();
  expect(s.client.query).not.toHaveBeenCalled();
 });
});

describe('Metadata persistence',()=>{
 it('reads scoped metadata using the locked connection',async()=>{
  const s=setup();s.repo.getDocument=vi.fn(async()=>({id}));
  expect(await s.persistence.get(p,e,id,s.lock)).toEqual({id});
  expect(s.repo.getDocument).toHaveBeenCalledWith(p,e,id);
  expect(s.events.at(-1)).toBe('COMMIT');
 });
 it('commits metadata update before returning',async()=>{
  const s=setup();s.repo.updateMetadata=vi.fn(async()=>{s.events.push('update');return {id};});
  expect(await s.persistence.update(p,e,id,{visible:true},s.lock)).toEqual({id});
  expect(s.repo.updateMetadata).toHaveBeenCalledWith(p,e,id,{visible:true});
  expect(s.events.slice(-2)).toEqual(['update','COMMIT']);
 });
 it('rolls back failed metadata update',async()=>{
  const s=setup();s.repo.updateMetadata=vi.fn(async()=>{throw Error('failed');});
  await expect(s.persistence.update(p,e,id,{visible:true},s.lock)).rejects.toMatchObject({code:'DATABASE_FAILURE'});
  expect(s.events.at(-1)).toBe('ROLLBACK');
 });
});
