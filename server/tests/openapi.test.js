import {describe,it,expect,vi,afterEach} from 'vitest';
import {createRequire} from 'node:module';
import request from 'supertest';
import spec from '../../postman/specs/openapi.json';
const requireCjs=createRequire(import.meta.url);
const app=requireCjs('../app.js');
const service=requireCjs('../services/portfolioService.js');
const mailer=requireCjs('nodemailer');
const sendMail=vi.fn();
afterEach(()=>{vi.restoreAllMocks();vi.unstubAllEnvs();sendMail.mockReset();});
// Deliberately limited to response schema keywords used in this contract.
// Unknown keywords fail rather than silently passing.
function check(schema,value){
 const supported=['$ref','type','const','properties','required','items','additionalProperties'];
 for(const key of Object.keys(schema)) expect(supported).toContain(key);
 if(schema.$ref){
   const prefix='#/components/schemas/';
   expect(schema.$ref.startsWith(prefix)).toBe(true);
   const target=spec.components.schemas[schema.$ref.slice(prefix.length)];
   expect(target).toBeDefined();
   return check(target,value);
 }
 if(Object.hasOwn(schema,'const')) expect(value).toBe(schema.const);
 if(schema.type==='string') expect(typeof value).toBe('string');
 else if(schema.type==='array'){
   expect(Array.isArray(value)).toBe(true);
   for(const item of value) check(schema.items,item);
 } else if(schema.type==='object'){
   expect(value).not.toBeNull();
   expect(typeof value).toBe('object');
   expect(Array.isArray(value)).toBe(false);
   for(const key of schema.required??[]) expect(Object.hasOwn(value,key)).toBe(true);
   for(const [key,item] of Object.entries(value)){
     if(Object.hasOwn(schema.properties??{},key)) check(schema.properties[key],item);
     else if(schema.additionalProperties===false) throw new Error('Unexpected response property: '+key);
     else if(typeof schema.additionalProperties==='object') check(schema.additionalProperties,item);
   }
 } else if(schema.type!==undefined) throw new Error('Unsupported schema type');
}
function response(path,method,status,res){
 expect(res.status).toBe(status);
 expect(res.headers['content-type']).toMatch(/application\/json/);
 const schema=spec.paths[path][method].responses[String(status)].content['application/json'].schema;
 check(schema,res.body);
}
const form={name:'Test',email:'test@example.test',subject:'Consulta',message:'Hola'};
function mockMail(){
 for(const [k,v] of Object.entries({SMTP_HOST:'smtp.example.test',SMTP_PORT:'587',SMTP_USER:'test@example.test',SMTP_PASS:'fake',CONTACT_TO_EMAIL:'dest@example.test'})) vi.stubEnv(k,v);
 vi.spyOn(mailer,'createTransport').mockReturnValue({sendMail});
}
describe('OpenAPI response contract',()=>{
 it('checks documented response examples',()=>{
   for(const path of Object.values(spec.paths)) for(const operation of Object.values(path)) for(const res of Object.values(operation.responses)){
     const media=res.content['application/json'];
     if(media.example) check(media.schema,media.example);
   }
 });
 it('GET 200',async()=>{vi.stubEnv('PORTFOLIO_SOURCE','static');response('/api/portfolio','get',200,await request(app).get('/api/portfolio'));});
 it('GET 404',async()=>{vi.spyOn(service,'getPortfolio').mockResolvedValueOnce(null);response('/api/portfolio','get',404,await request(app).get('/api/portfolio'));});
 it('GET 500',async()=>{vi.spyOn(console,'error').mockImplementation(()=>{});vi.spyOn(service,'getPortfolio').mockRejectedValueOnce(new Error('private'));response('/api/portfolio','get',500,await request(app).get('/api/portfolio'));});
 it('POST 400',async()=>response('/api/contact','post',400,await request(app).post('/api/contact').send({})));
 it('POST malformed JSON 400',async()=>response('/api/contact','post',400,await request(app).post('/api/contact').type('json').send('{')));
 it('POST 422',async()=>response('/api/contact','post',422,await request(app).post('/api/contact').send({...form,email:'bad'})));
 it('POST 200',async()=>{mockMail();sendMail.mockResolvedValueOnce({});response('/api/contact','post',200,await request(app).post('/api/contact').send(form));expect(sendMail).toHaveBeenCalledTimes(1);});
 it('POST 500',async()=>{mockMail();vi.spyOn(console,'error').mockImplementation(()=>{});sendMail.mockRejectedValueOnce(new Error('private'));response('/api/contact','post',500,await request(app).post('/api/contact').send(form));expect(sendMail).toHaveBeenCalledTimes(1);});
 it('rejects unexpected private response fields',()=>expect(()=>check(spec.components.schemas.Error,{success:false,message:'error',stack:'private'})).toThrow());
});
