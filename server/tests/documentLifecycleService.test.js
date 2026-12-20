import {describe,it,expect} from 'vitest';
import service from '../services/documentLifecycleService.js';
const {planTransition}=service;
const doc={estado:'CARGA_PENDIENTE',operacion_pendiente:'CARGA',hash_sha256:'a'.repeat(64),tamano_bytes:10,mime_type:'image/png',ruta_storage:'test.png',visible:false};
const proof={sha256:doc.hash_sha256,sizeBytes:10,mimeType:'image/png',path:'test.png',settled:true};
const absence={absent:true,settled:true,path:'test.png'};
const reject=(d,event,evidence)=>expect(()=>planTransition(d,event,evidence)).toThrow('Invalid document transition');
describe('Document lifecycle',()=>{
 it.each(['CARGA_PENDIENTE','ERROR_RECUPERABLE'])('verifies upload from %s',estado=>{
  expect(planTransition({...doc,estado},'VERIFY_UPLOAD',proof)).toEqual({action:'update',patch:{estado:'DISPONIBLE',operacion_pendiente:null,visible:false}});
 });
 it.each([{sha256:'b'.repeat(64)},{sizeBytes:11},{mimeType:'image/jpeg'},{path:'other.png'},{settled:false}])('rejects mismatched upload evidence %j',bad=>reject(doc,'VERIFY_UPLOAD',{...proof,...bad}));
 it('hides available document before deletion',()=>{
  expect(planTransition({...doc,estado:'DISPONIBLE',operacion_pendiente:null,visible:true},'REQUEST_DELETE')).toEqual({action:'update',patch:{estado:'ELIMINACION_PENDIENTE',operacion_pendiente:'ELIMINACION',visible:false}});
 });
 it.each(['CARGA','ELIMINACION'])('preserves uncertain intention %s',op=>{
  expect(planTransition({...doc,estado:op==='CARGA'?'CARGA_PENDIENTE':'ELIMINACION_PENDIENTE',operacion_pendiente:op},'MARK_UNCERTAIN')).toEqual({action:'update',patch:{estado:'ERROR_RECUPERABLE',operacion_pendiente:op,visible:false}});
 });
 it.each(['CARGA','ELIMINACION'])('releases recoverable reservation only after confirmed absence %s',op=>{
  expect(planTransition({...doc,estado:'ERROR_RECUPERABLE',operacion_pendiente:op},'CONFIRM_ABSENCE',absence)).toEqual({action:'delete'});
 });
 it.each([{absent:false},{settled:false},{path:'other.png'}])('rejects insufficient absence evidence %j',bad=>reject(doc,'CONFIRM_ABSENCE',{...absence,...bad}));
 it('rejects publication during deletion recovery',()=>reject({...doc,estado:'ERROR_RECUPERABLE',operacion_pendiente:'ELIMINACION'},'VERIFY_UPLOAD',proof));
 it('rejects direct removal of available document',()=>reject({...doc,estado:'DISPONIBLE',operacion_pendiente:null},'CONFIRM_ABSENCE',absence));
 it('rejects unknown event',()=>reject(doc,'UNKNOWN'));
 it('rejects deletion request during upload',()=>reject(doc,'REQUEST_DELETE'));
 it('does not mutate the input',()=>{
  const frozen=Object.freeze({...doc});
  planTransition(frozen,'VERIFY_UPLOAD',proof);
  expect(frozen.estado).toBe('CARGA_PENDIENTE');
 });
});
