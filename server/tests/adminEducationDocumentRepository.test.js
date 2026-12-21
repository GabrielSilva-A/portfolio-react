import {describe,it,expect,vi} from 'vitest';
import {createRequire} from 'node:module';
const {createRepository}=createRequire(import.meta.url)('../repositories/admin/educationDocumentRepository');
const profile='43000000-0000-4000-8000-000000000001';
const education='43000000-0000-4000-8000-000000000002';
const id='43000000-0000-4000-8000-000000000003';
const reservation={id,mime_type:'image/png',tamano_bytes:123,hash_sha256:'a'.repeat(64)};
const row={...reservation,educacion_id:education,estado:'CARGA_PENDIENTE',operacion_pendiente:'CARGA',visible:false};
function setup(rows=[row]){
 const query=vi.fn().mockResolvedValue({rows});
 return {query,repo:createRepository(()=>({query}))};
}
describe('Education document repository',()=>{
 it('requires explicit pool',()=>expect(()=>createRepository()).toThrow());
 it('lists scoped records including pending and hidden',async()=>{
  const {repo,query}=setup();expect(await repo.listDocuments(profile,education)).toEqual([row]);
  const [sql,params]=query.mock.calls[0];expect(params).toEqual([profile,education]);expect(sql).toMatch(/perfil_id\s*=\s*\$1/i);expect(sql).toMatch(/educacion_id\s*=\s*\$2/i);expect(sql).toMatch(/ORDER BY d\.orden, d\.id/i);expect(sql).not.toMatch(/visible\s*=|estado\s*=/i);
 });
 it('reads by profile, parent and document',async()=>{
  const {repo,query}=setup();expect(await repo.getDocument(profile,education,id)).toEqual(row);
  expect(query.mock.calls[0][1]).toEqual([profile,education,id]);expect(query.mock.calls[0][0]).toMatch(/perfil_id\s*=\s*\$1/i);expect(query.mock.calls[0][0]).toMatch(/educacion_id\s*=\s*\$2/i);expect(query.mock.calls[0][0]).toMatch(/d\.id\s*=\s*\$3/i);
 });
 it('reserves hidden document with canonical path and lowest free slot',async()=>{
  const {repo,query}=setup();expect(await repo.reserveDocument(profile,education,reservation)).toEqual(row);
  const [sql,params]=query.mock.calls[0];expect(params).toContain(profile);expect(params).toContain(education);expect(params).toContain(id);expect(params).toContain(education+'/'+id+'.png');expect(params).toContain(reservation.hash_sha256);expect(sql).toMatch(/generate_series\(1,\s*10\)/i);expect(sql).toMatch(/CARGA_PENDIENTE/);expect(sql).toMatch(/false/i);expect(sql).toMatch(/perfil_id\s*=\s*\$1/i);
 });
 it('returns null when reservation cannot be made',async()=>{const {repo}=setup([]);expect(await repo.reserveDocument(profile,education,reservation)).toBeNull();});
 it.each([{id:'bad'},{mime_type:'application/pdf'},{tamano_bytes:0},{tamano_bytes:5000001},{hash_sha256:'bad'},{ruta_storage:'other'},{visible:true},{cupo:1}])('rejects invalid reservation %#',async patch=>{
  const {repo,query}=setup();await expect(repo.reserveDocument(profile,education,{...reservation,...patch})).rejects.toThrow();expect(query).not.toHaveBeenCalled();
 });
 it('updates metadata only for available scoped documents',async()=>{
  const {repo,query}=setup();await repo.updateMetadata(profile,education,id,{nombre:'Certificado',visible:true});
  const [sql,params]=query.mock.calls[0];expect(params).toEqual([profile,education,id,'Certificado',true]);expect(sql).toMatch(/estado\s*=\s*'DISPONIBLE'/);expect(sql).toMatch(/perfil_id\s*=\s*\$1/i);expect(sql).toMatch(/educacion_id\s*=\s*\$2/i);
 });
 it.each([{estado:'DISPONIBLE'},{ruta_storage:'x'},{cupo:2},{hash_sha256:'a'.repeat(64)},{nombre:' '},{tipo:'PDF'},{orden:-1},{visible:'true'},{}])('rejects invalid metadata %#',async patch=>{
  const {repo,query}=setup();await expect(repo.updateMetadata(profile,education,id,patch)).rejects.toThrow();expect(query).not.toHaveBeenCalled();
 });
 it('returns null for missing scoped record',async()=>{const {repo}=setup([]);expect(await repo.getDocument(profile,education,id)).toBeNull();expect(await repo.listDocuments(profile,education)).toEqual([]);expect(await repo.updateMetadata(profile,education,id,{visible:false})).toBeNull();});
 it('rejects invalid scope before SQL',async()=>{const {repo,query}=setup();await expect(repo.listDocuments('bad',education)).rejects.toThrow();await expect(repo.getDocument(profile,'bad',id)).rejects.toThrow();await expect(repo.getDocument(profile,education,'bad')).rejects.toThrow();expect(query).not.toHaveBeenCalled();});
 it('propagates unique conflicts without retry',async()=>{const {repo,query}=setup();const error=Object.assign(new Error('conflict'),{code:'23505'});query.mockRejectedValueOnce(error);await expect(repo.reserveDocument(profile,education,reservation)).rejects.toBe(error);expect(query).toHaveBeenCalledTimes(1);});
});

describe('Conditional document lifecycle persistence',()=>{
 const loading={estado:'CARGA_PENDIENTE',operacion_pendiente:'CARGA'};
 const available={estado:'DISPONIBLE',operacion_pendiente:null};
 it('compares state and nullable intent when confirming upload',async()=>{
  const {repo,query}=setup();
  expect(await repo.transitionDocument(profile,education,id,loading,available)).toEqual(row);
  const [sql,params]=query.mock.calls[0];
  expect(params).toEqual([profile,education,id,loading.estado,loading.operacion_pendiente,available.estado,null]);
  expect(sql).toMatch(/perfil_id\s*=\s*\$1/i);
  expect(sql).toMatch(/educacion_id\s*=\s*\$2/i);
  expect(sql).toMatch(/d\.id\s*=\s*\$3/i);
  expect(sql).toMatch(/d\.estado\s*=\s*\$4/i);
  expect(sql).toMatch(/operacion_pendiente IS NOT DISTINCT FROM \$5/i);
  expect(sql).toMatch(/visible\s*=\s*false/i);
 });
 it('hides available document before deletion',async()=>{
  const {repo,query}=setup();
  await repo.transitionDocument(profile,education,id,available,{estado:'ELIMINACION_PENDIENTE',operacion_pendiente:'ELIMINACION'});
  expect(query.mock.calls[0][1]).toEqual([profile,education,id,'DISPONIBLE',null,'ELIMINACION_PENDIENTE','ELIMINACION']);
 });
 it('returns null on stale transition',async()=>{const {repo}=setup([]);expect(await repo.transitionDocument(profile,education,id,loading,available)).toBeNull();});
 it.each([
  [loading,{estado:'ELIMINACION_PENDIENTE',operacion_pendiente:'ELIMINACION'}],
  [available,loading],
  [loading,{...available,visible:true}],
  [loading,{estado:'DISPONIBLE',operacion_pendiente:'CARGA'}],
  [{estado:'ERROR_RECUPERABLE',operacion_pendiente:null},available]
 ])('rejects invalid transition %# before SQL',async(from,to)=>{
  const {repo,query}=setup();await expect(repo.transitionDocument(profile,education,id,from,to)).rejects.toThrow();expect(query).not.toHaveBeenCalled();
 });
 it('deletes only a matching pending reservation',async()=>{
  const {repo,query}=setup();expect(await repo.deleteReservation(profile,education,id,loading)).toEqual(row);
  const [sql,params]=query.mock.calls[0];expect(params).toEqual([profile,education,id,loading.estado,loading.operacion_pendiente]);
  expect(sql).toMatch(/DELETE FROM public\.educacion_documentos/i);
  expect(sql).toMatch(/perfil_id\s*=\s*\$1/i);expect(sql).toMatch(/educacion_id\s*=\s*\$2/i);expect(sql).toMatch(/d\.id\s*=\s*\$3/i);
  expect(sql).toMatch(/d\.estado\s*=\s*\$4/i);expect(sql).toMatch(/operacion_pendiente IS NOT DISTINCT FROM \$5/i);
 });
 it('never directly deletes available documents',async()=>{const {repo,query}=setup();await expect(repo.deleteReservation(profile,education,id,available)).rejects.toThrow();expect(query).not.toHaveBeenCalled();});
 it('returns null on stale deletion',async()=>{const {repo}=setup([]);expect(await repo.deleteReservation(profile,education,id,loading)).toBeNull();});
});
