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
const {check}=requireCjs('../scripts/checkResponseSchema.js');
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
   for(const path of Object.values(spec.paths)) for(const operation of Object.values(path)) for(const [status,res] of Object.entries(operation.responses)){
     if(status === '204') {
       expect(res.content).toBeUndefined();
       continue;
     }
     const media=res.content['application/json'];
     if(media?.example) check(media.schema,media.example);
     if(!media){
       expect(Object.keys(res.content).sort()).toEqual(['image/jpeg','image/png','image/webp']);
       for(const binary of Object.values(res.content)) expect(binary.schema).toEqual({type:'string',format:'binary'});
       expect(res.headers['Cache-Control'].schema.const).toBe('no-store');
       expect(res.headers['X-Content-Type-Options'].schema.const).toBe('nosniff');
     }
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
