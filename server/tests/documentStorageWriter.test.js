import {describe,it,expect,vi} from 'vitest';
import {createWriter} from '../services/documentStorageWriter.js';
const path='12345678-1234-1234-1234-123456789abc/abcdef12-1234-1234-1234-123456789abc.png';
const signal=()=>new AbortController().signal;
const bytes=Buffer.from([137,80,78,71,13,10,26,10]);
function setup(status=200,body='{}'){
 const fetchImpl=vi.fn(async()=>new Response(body,{status}));
 const getAccessToken=vi.fn(async()=> 'test-token');
 const writer=createWriter({projectUrl:'https://example.supabase.co',apiKey:'test-key',getAccessToken,fetchImpl});
 return {writer,fetchImpl,getAccessToken};
}
describe('Document storage writer',()=>{
 it('uploads one canonical object without upsert',async()=>{
  const {writer,fetchImpl}=setup();
  const s=signal();
  await writer.upload(path,{buffer:bytes,mimeType:'image/png',signal:s});
  expect(fetchImpl).toHaveBeenCalledTimes(1);
  const [url,options]=fetchImpl.mock.calls[0];
  expect(String(url)).toBe('https://example.supabase.co/storage/v1/object/portfolio-documentos/'+path);
  expect(options.method).toBe('POST');
  const headers=new Headers(options.headers);
  expect(headers.get('x-upsert')).toBe('false');
  expect(headers.get('content-type')).toBe('image/png');
  expect(headers.get('authorization')).toBe('Bearer test-token');
  expect(headers.get('apikey')).toBe('test-key');
  expect(options.body).toEqual(bytes);
  expect(options.redirect).toBe('error');
  expect(options.signal).toBe(s);
 });
 it.each([400,402,403,409,429,500,503])('does not retry upload status %i',async status=>{
  const {writer,fetchImpl}=setup(status);
  await expect(writer.upload(path,{buffer:bytes,mimeType:'image/png',signal:signal()})).rejects.toThrow();
  expect(fetchImpl).toHaveBeenCalledTimes(1);
 });
 it.each(['../secret.png',path.toUpperCase(),path+'?x=1'])('rejects invalid path %s',async invalid=>{
  const {writer,fetchImpl,getAccessToken}=setup();
  await expect(writer.upload(invalid,{buffer:bytes,mimeType:'image/png',signal:signal()})).rejects.toThrow();
  expect(fetchImpl).not.toHaveBeenCalled();expect(getAccessToken).not.toHaveBeenCalled();
 });
 it.each([[Buffer.alloc(0),'image/png'],[Buffer.alloc(5000001),'image/png'],[bytes,'image/jpeg'],[bytes,'application/pdf']])('rejects invalid upload before network %#',async(buffer,mimeType)=>{
  const {writer,fetchImpl}=setup();
  await expect(writer.upload(path,{buffer,mimeType,signal:signal()})).rejects.toThrow();
  expect(fetchImpl).not.toHaveBeenCalled();
 });
 it('rejects an aborted request before obtaining token',async()=>{
  const {writer,getAccessToken,fetchImpl}=setup();const c=new AbortController();c.abort();
  await expect(writer.upload(path,{buffer:bytes,mimeType:'image/png',signal:c.signal})).rejects.toThrow();
  expect(getAccessToken).not.toHaveBeenCalled();expect(fetchImpl).not.toHaveBeenCalled();
 });
 it('requests deletion of exactly one object without claiming absence',async()=>{
  const {writer,fetchImpl}=setup(200,'[]');
  const result=await writer.remove(path,{signal:signal()});
  const [url,options]=fetchImpl.mock.calls[0];
  expect(String(url)).toBe('https://example.supabase.co/storage/v1/object/portfolio-documentos');
  expect(options.method).toBe('DELETE');
  expect(JSON.parse(options.body)).toEqual({prefixes:[path]});
  expect(result).toEqual({acknowledged:true});
 });
 it.each([403,404,429,500])('does not infer absence from deletion status %i',async status=>{
  const {writer,fetchImpl}=setup(status);
  await expect(writer.remove(path,{signal:signal()})).rejects.toThrow();
  expect(fetchImpl).toHaveBeenCalledTimes(1);
 });
});
