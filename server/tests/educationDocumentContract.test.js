import {describe,it,expect} from 'vitest';
import {createRequire} from 'node:module';
import spec from '../../postman/specs/openapi.json';
const {check}=createRequire(import.meta.url)('../scripts/checkResponseSchema.js');
const base='/api/admin/education/{educationId}/documents';
const item=base+'/{documentId}';
const {AdminEducationDocument:rowSchema,EducationDocumentPatch:patchSchema,DocumentReconciliation:reconcileSchema}=spec.components.schemas;
const id='f1000000-0000-4000-8000-000000000001';
const row={id,educacion_id:'d1000000-0000-4000-8000-000000000001',nombre:'Documento',tipo:'Otro',visible:false,orden:0,mime_type:'image/png',tamano_bytes:5000000,estado:'DISPONIBLE',operacion_pendiente:null,created_at:'2026-01-01T00:00:00Z',updated_at:'2026-01-01T00:00:00Z'};
const operations=[spec.paths[base].get,spec.paths[base].post,spec.paths[item].patch,spec.paths[item].delete,spec.paths[item+'/reconcile'].post];
describe('Education document OpenAPI contract',()=>{
 it.each(operations.map(o=>[o.operationId,o]))('secures %s',(_name,o)=>{
  expect(o.security).toEqual([{sessionCookie:[]}]);
  for(const status of ['401','403','404'])expect(o.responses[status]).toBeDefined();
  for(const response of Object.values(o.responses))expect(response.headers['Cache-Control'].schema.const).toBe('no-store');
 });
 it.each(operations.slice(1).map(o=>[o.operationId,o]))('requires CSRF for %s',(_name,o)=>{
  expect(o.parameters).toEqual(expect.arrayContaining([
   expect.objectContaining({name:'Origin',in:'header',required:true}),
   expect.objectContaining({name:'X-Portfolio-CSRF',in:'header',required:true,schema:{type:'string',const:'1'}})
  ]));
 });
 it('declares only raw image uploads',()=>{
  const o=operations[1];
  expect(Object.keys(o.requestBody.content).sort()).toEqual(['image/jpeg','image/png','image/webp']);
  for(const media of Object.values(o.requestBody.content))expect(media.schema).toEqual({type:'string',format:'binary'});
  for(const status of ['201','409','413','422','503'])expect(o.responses[status]).toBeDefined();
 });
 it('requires empty JSON for delete and reconcile',()=>{
  for(const o of operations.slice(3)){
   const schema=o.requestBody.content['application/json'].schema;
   expect(()=>check(schema,{})).not.toThrow();
   expect(()=>check(schema,{force:true})).toThrow();
  }
  expect(operations[3].responses['204'].content).toBeUndefined();
 });
 it.each(['image/jpeg','image/png','image/webp'])('accepts metadata for %s',mime_type=>expect(()=>check(rowSchema,{...row,mime_type})).not.toThrow());
 it.each([1,5000000])('accepts byte boundary %i',tamano_bytes=>expect(()=>check(rowSchema,{...row,tamano_bytes})).not.toThrow());
 it.each([0,5000001,1.5])('rejects invalid byte count %i',tamano_bytes=>expect(()=>check(rowSchema,{...row,tamano_bytes})).toThrow());
 it.each(['ruta_storage','hash_sha256','cupo','perfil_id','token'])('rejects private response field %s',field=>expect(()=>check(rowSchema,{...row,[field]:'private'})).toThrow());
 it.each([{nombre:'Título'},{tipo:'Certificado'},{visible:true},{orden:0}])('accepts patch %j',patch=>expect(()=>check(patchSchema,patch)).not.toThrow());
 it.each([{}, {nombre:' '},{nombre:'x'.repeat(151)},{tipo:'PDF'},{visible:'true'},{orden:-1},{estado:'DISPONIBLE'},{ruta_storage:'x'},{hash_sha256:'x'},{educacion_id:id},{id},{mime_type:'image/png'},{tamano_bytes:1},{operacion_pendiente:null}])('rejects patch %j',patch=>expect(()=>check(patchSchema,patch)).toThrow());
 it.each(['DISPONIBLE','ELIMINADO','PENDIENTE'])('accepts reconciliation %s',resultado=>expect(()=>check(reconcileSchema,{id,resultado})).not.toThrow());
 it('rejects unknown reconciliation result',()=>expect(()=>check(reconcileSchema,{id,resultado:'OK'})).toThrow());
});
