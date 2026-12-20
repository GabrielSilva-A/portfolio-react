import {describe,it,expect,vi} from 'vitest';
import schemas from '../validators/schemas.js';
import middleware from '../middlewares/validate.js';
import dbErrors from '../services/databaseErrors.js';
import errorHandler from '../middlewares/errorHandler.js';
const {validate}=schemas;
const id='43000000-0000-4000-8000-000000000001';
describe('Validation schemas',()=>{
 it.each([
 ['profile',{nombre:'Test',titulo_profesional:'Dev',descripcion:'Test',email:'test@example.invalid'}],
 ['category',{nombre:'Test'}],
 ['technology',{nombre:'Test',categoria_id:id}],
 ['project',{titulo:'Test',slug:'test'}],
 ['skill',{tecnologia_id:id,nivel:'Básico'}],
 ['experience',{organizacion:'Test',puesto:'Dev',fecha_inicio:'2024-02-29'}],
 ['education',{tipo:'Otro',precision_inicio:'mes',institucion:'Test',titulo:'Test',fecha_inicio:'2025-01-01',estado:'En curso'}],
 ['socialLink',{plataforma:'Test',url:'https://example.invalid'}],
 ['projectTechnology',{technologyIds:[id]}]
 ])('accepts %s',(entity,data)=>expect(validate(entity,data)).toEqual([]));
 it.each([
 ['profile',{email:'invalid'}],
 ['category',{nombre:'x'.repeat(101)}],
 ['technology',{categoria_id:'bad'}],
 ['project',{publicado:true,descripcion_corta:null}],
 ['project',{orden:-1}],
 ['project',{perfil_id:id}],
 ['project',{publicado:'true'}],
 ['skill',{nivel:'bad'}],
 ['experience',{fecha_inicio:'2025-02-29'}],
 ['experience',{fecha_inicio:'2025-02-01',fecha_finalizacion:'2025-01-01'}],
 ['education',{estado:'bad'}],
 ['socialLink',{url:'javascript:alert(1)'}],
 ['socialLink',{url:'https://user:pass@example.invalid'}],
 ['projectTechnology',{technologyIds:[id,id]}],
 ['category',{}],
 ['category',[]]
 ])('rejects invalid %s',(entity,data)=>expect(validate(entity,data,{partial:true}).length).toBeGreaterThan(0));
 it('requires create fields',()=>expect(validate('project',{titulo:'Test'})).toContainEqual({field:'slug',message:'Campo obligatorio.'}));
 it('allows partial update',()=>expect(validate('project',{publicado:true},{partial:true})).toEqual([]));
 it('allows clearing relations',()=>expect(validate('projectTechnology',{technologyIds:[]})).toEqual([]));
 it('rejects unknown schema',()=>expect(()=>validate('unknown',{})).toThrow());
});
describe('Middleware and errors',()=>{
 it('passes valid body',()=>{const next=vi.fn();middleware.validateBody('category')({body:{nombre:'Test'}},{},next);expect(next).toHaveBeenCalledWith();});
 it('returns validation error',()=>{const next=vi.fn();middleware.validateBody('category')({body:{}},{},next);expect(next.mock.calls[0][0].code).toBe('VALIDATION_FAILED');});
 it.each([['23505','RESOURCE_CONFLICT'],['23503','RESOURCE_CONFLICT'],['23514','VALIDATION_FAILED'],['22001','VALIDATION_FAILED'],['42501','DATABASE_FAILURE']])('maps %s safely',(code,expected)=>{const e=dbErrors.translateDatabaseError({code,detail:'secret'});expect(e.code).toBe(expected);expect(e.detail).toBeUndefined();});
 it.each([['VALIDATION_FAILED',422],['RESOURCE_CONFLICT',409],['RESOURCE_NOT_FOUND',404],['AUTH_REQUIRED',401],['ACCESS_DENIED',403]])('returns %s',(code,status)=>{const res={status:vi.fn().mockReturnThis(),json:vi.fn()};errorHandler({code},null,res,vi.fn());expect(res.status).toHaveBeenCalledWith(status);expect(res.json.mock.calls[0][0].success).toBe(false);});
});

describe('UUID route parameter',()=>{
 it('accepts UUID',()=>{const next=vi.fn();middleware.validateUuidParam('id')({params:{id}},{},next);expect(next).toHaveBeenCalledWith();});
 it('rejects invalid UUID',()=>{const next=vi.fn();middleware.validateUuidParam('id')({params:{id:'bad'}},{},next);expect(next.mock.calls[0][0].code).toBe('VALIDATION_FAILED');});
});
