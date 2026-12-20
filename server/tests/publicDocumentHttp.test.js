import {describe,it,expect,vi} from 'vitest';
import {createHash} from 'node:crypto';
import request from 'supertest';
import appModule from '../app.js';
import routerModule from '../routes/api.js';
import serviceModule from '../services/publicDocumentService.js';
const id='bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb';
const profile='aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa';
const buffer=Buffer.from([137,80,78,71,13,10,26,10,1,2]);
const row={id,ruta_storage:profile+'/'+id+'.png',mime_type:'image/png',tamano_bytes:buffer.length,hash_sha256:createHash('sha256').update(buffer).digest('hex')};
function setup(source='postgres'){
 const repository={findPublishedDocument:vi.fn().mockResolvedValue({...row})};
 const storage={read:vi.fn().mockResolvedValue({buffer,mimeType:'image/png'})};
 const env={PORTFOLIO_SOURCE:source,PORTFOLIO_PROFILE_ID:profile};
 const service=serviceModule.createService({env,repository,storage});
 const app=appModule.createApp({router:routerModule.createRouter({documentService:service})});
 return {repository,storage,service,app};
}
const url='/api/portfolio/documents/'+id;
describe('Public document proxy',()=>{
 it('delivers exact verified bytes without caching or redirects',async()=>{
  const {app,repository,storage}=setup();
  const res=await request(app).get(url).set('Range','bytes=0-1');
  expect(res.status).toBe(200);expect(res.body).toEqual(buffer);
  expect(res.headers['content-type']).toBe('image/png');
  expect(res.headers['content-length']).toBe(String(buffer.length));
  expect(res.headers['cache-control']).toBe('no-store');
  expect(res.headers['x-content-type-options']).toBe('nosniff');
  expect(res.headers.location).toBeUndefined();
  expect(repository.findPublishedDocument).toHaveBeenCalledTimes(2);
  expect(storage.read.mock.calls[0][1].maxBytes).toBe(5000000);
 });
 it('HEAD checks authorization without returning bytes',async()=>{
  const {app,repository}=setup();const res=await request(app).head(url);
  expect(res.status).toBe(200);expect(res.text).toBeUndefined();
  expect(repository.findPublishedDocument).toHaveBeenCalledTimes(2);
 });
 it('static source never queries dependencies',async()=>{
  const {app,repository,storage}=setup('static');expect((await request(app).get(url)).status).toBe(404);
  expect(repository.findPublishedDocument).not.toHaveBeenCalled();expect(storage.read).not.toHaveBeenCalled();
 });
 it('invalid UUID returns 404',async()=>{
  const {app,repository}=setup();expect((await request(app).get('/api/portfolio/documents/invalid')).status).toBe(404);
  expect(repository.findPublishedDocument).not.toHaveBeenCalled();
 });
 it('hidden document never reads storage',async()=>{
  const {app,repository,storage}=setup();repository.findPublishedDocument.mockResolvedValue(null);
  expect((await request(app).get(url)).status).toBe(404);expect(storage.read).not.toHaveBeenCalled();
 });
 it('revoked visibility during download returns 404',async()=>{
  const {app,repository}=setup();repository.findPublishedDocument.mockResolvedValueOnce(row).mockResolvedValueOnce(null);
  expect((await request(app).get(url)).status).toBe(404);
 });
 it.each(['hash','size','mime','signature'])('rejects inconsistent %s',async kind=>{
  const {app,storage}=setup();
  const altered=Buffer.from(buffer);altered[0]=0;
  storage.read.mockResolvedValue({buffer:kind==='size'?Buffer.alloc(1):kind==='hash'?Buffer.concat([buffer.subarray(0,9),Buffer.from([9])]):kind==='signature'?altered:buffer,mimeType:kind==='mime'?'image/jpeg':'image/png'});
  const res=await request(app).get(url);expect(res.status).toBe(500);expect(res.body).toEqual({success:false,message:'No se pudo cargar el documento.'});
 });
 it('rejects noncanonical path before storage',async()=>{
  const {app,repository,storage}=setup();repository.findPublishedDocument.mockResolvedValue({...row,ruta_storage:'../private.png'});
  expect((await request(app).get(url)).status).toBe(500);expect(storage.read).not.toHaveBeenCalled();
 });
 it('storage failure returns safe 503',async()=>{
  const {app,storage}=setup();storage.read.mockRejectedValue(Error('secret path'));
  const res=await request(app).get(url);expect(res.status).toBe(503);expect(res.body).toEqual({success:false,message:'Servicio temporalmente no disponible.'});
 });
 it('limits active reads and releases slots',async()=>{
  const {service,storage}=setup();let release;
  const pending=new Promise(resolve=>{release=resolve;});
  storage.read.mockReturnValue(pending);
  const a=service.getDocument(id),b=service.getDocument(id);
  try{await expect(service.getDocument(id)).rejects.toMatchObject({code:'DOCUMENT_UNAVAILABLE'});}
  finally{release({buffer,mimeType:'image/png'});await Promise.all([a,b]);}
  expect(await service.getDocument(id)).toEqual({buffer,mimeType:'image/png'});
 });
});
