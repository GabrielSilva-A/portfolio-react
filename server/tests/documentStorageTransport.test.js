import {describe,it,expect} from 'vitest';
import {createServer} from 'node:http';
import {once} from 'node:events';
import readerModule from '../services/documentStorageReader.js';
const path='aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa/bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb.png';
async function scenario(handler,run){
 const server=createServer(handler);
 server.listen(0,'127.0.0.1');
 await once(server,'listening');
 const local='http://127.0.0.1:'+server.address().port;
 const reader=readerModule.createReader({
  projectUrl:'https://example.invalid',apiKey:'test-key',getAccessToken:async()=> 'test-token',
  // Test-only transport rewrites the origin; production HTTPS validation remains unchanged.
  fetchImpl:(url,options)=>fetch(local+url.pathname,options)
 });
 try{await run(reader);}
 finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
}
function read(reader,maxBytes=10,signal=AbortSignal.timeout(2000)){
 return reader.read(path,{maxBytes,signal});
}
describe('Storage real HTTP transport',()=>{
 it('receives exact fragmented bytes and authentication headers',async()=>{
  let received;
  await scenario((req,res)=>{
   received={url:req.url,auth:req.headers.authorization,key:req.headers.apikey};
   res.writeHead(200,{'Content-Type':'image/png'});res.write(Buffer.from([1,2]));
   setImmediate(()=>res.end(Buffer.from([3,4])));
  },async reader=>{
   expect(await read(reader)).toEqual({buffer:Buffer.from([1,2,3,4]),mimeType:'image/png'});
   expect(received).toEqual({url:'/storage/v1/object/authenticated/portfolio-documentos/'+path,auth:'Bearer test-token',key:'test-key'});
  });
 });
 it('rejects chunked body exceeding limit',async()=>{
  await scenario((_req,res)=>{
   res.writeHead(200,{'Content-Type':'image/png'});res.write(Buffer.alloc(6));res.end(Buffer.alloc(6));
  },async reader=>{await expect(read(reader)).rejects.toThrow('Storage size exceeded');});
 });
 it('aborts a stalled body using real fetch',async()=>{
  await scenario((_req,res)=>{
   res.writeHead(200,{'Content-Type':'image/png'});res.write(Buffer.from([1]));
  },async reader=>{
   await expect(read(reader,10,AbortSignal.timeout(300))).rejects.toMatchObject({name:expect.stringMatching(/AbortError|TimeoutError/)});
  });
 });
 it('rejects a truncated connection',async()=>{
  await scenario((_req,res)=>{
   res.writeHead(200,{'Content-Type':'image/png','Content-Length':'10'});res.write(Buffer.from([1]));
   setImmediate(()=>res.destroy());
  },async reader=>{await expect(read(reader)).rejects.toThrow();});
 });
 it('does not follow redirects',async()=>{
  let calls=0;
  await scenario((_req,res)=>{calls++;res.writeHead(302,{Location:'/other'});res.end();},
   async reader=>{await expect(read(reader)).rejects.toThrow();expect(calls).toBe(1);});
 });
});
