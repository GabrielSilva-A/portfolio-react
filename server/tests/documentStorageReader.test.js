import {describe,it,expect,vi} from 'vitest';
import readerModule from '../services/documentStorageReader.js';
const path='aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa/bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb.png';
function setup(response){
 const fetchImpl=vi.fn().mockResolvedValue(response);
 const getAccessToken=vi.fn().mockResolvedValue('test-token');
 const reader=readerModule.createReader({projectUrl:'https://example.invalid',apiKey:'test-key',getAccessToken,fetchImpl});
 const controller=new AbortController();
 return {fetchImpl,getAccessToken,reader,controller,read:(maxBytes=10)=>reader.read(path,{maxBytes,signal:controller.signal})};
}
function stream(chunks,headers={'content-type':'image/png'}){
 const cancel=vi.fn();let i=0;
 const body=new ReadableStream({pull(c){if(i===chunks.length)c.close();else c.enqueue(Uint8Array.from(chunks[i++]));},cancel});
 return {response:new Response(body,{headers}),cancel};
}
describe('Document storage reader',()=>{
 it('reads chunks and uses authenticated fixed URL without redirects',async()=>{
  const {response}=stream([[1,2],[3,4]]);
  const {read,fetchImpl,controller}=setup(response);
  expect(await read()).toEqual({buffer:Buffer.from([1,2,3,4]),mimeType:'image/png'});
  const [url,options]=fetchImpl.mock.calls[0];
  expect(url.href).toBe('https://example.invalid/storage/v1/object/authenticated/portfolio-documentos/'+path);
  expect(options).toMatchObject({redirect:'error',cache:'no-store',signal:controller.signal,headers:{apikey:'test-key',Authorization:'Bearer test-token'}});
 });
 it('rejects excessive declared length',async()=>{
  const {response}=stream([[1]],{'content-type':'image/png','content-length':'11'});
  await expect(setup(response).read()).rejects.toThrow('Storage size exceeded');
 });
 it('rejects cumulative size without content length',async()=>{
  const {response}=stream([[1,2],[3,4],[5,6]]);
  await expect(setup(response).read(5)).rejects.toThrow('Storage size exceeded');
 });
 it('rejects unexpected MIME',async()=>{
  await expect(setup(new Response('bad',{headers:{'content-type':'text/html'}})).read()).rejects.toThrow('Invalid storage MIME');
 });
 it.each([302,403,404,500])('rejects upstream status %s',async status=>{
  await expect(setup(new Response('error',{status})).read()).rejects.toThrow('Storage unavailable');
 });
 it('rejects noncanonical paths before network access',async()=>{
  const {reader,fetchImpl,controller}=setup(null);
  await expect(reader.read('../secret',{maxBytes:10,signal:controller.signal})).rejects.toThrow('Invalid storage read');
  expect(fetchImpl).not.toHaveBeenCalled();
 });
 it('rejects an already cancelled request',async()=>{
  const {read,controller,fetchImpl}=setup(null);controller.abort();
  await expect(read()).rejects.toMatchObject({name:'AbortError'});expect(fetchImpl).not.toHaveBeenCalled();
 });
 it('propagates cancellation to an active fetch',async()=>{
  const {read,controller,fetchImpl}=setup(null);
  fetchImpl.mockImplementation((_url,{signal})=>new Promise((resolve,reject)=>{
   signal.addEventListener('abort',()=>reject(signal.reason),{once:true});
  }));
  const pending=read();await Promise.resolve();controller.abort();
  await expect(pending).rejects.toMatchObject({name:'AbortError'});
 });
 it('propagates a broken response stream',async()=>{
  const body=new ReadableStream({pull(c){c.error(Error('broken stream'));}});
  await expect(setup(new Response(body,{headers:{'content-type':'image/png'}})).read()).rejects.toThrow('broken stream');
 });
 it('rejects insecure origin',()=>{
  expect(()=>readerModule.createReader({projectUrl:'http://example.invalid',apiKey:'test',getAccessToken:()=>''})).toThrow('Invalid storage origin');
 });
});
