import {describe,it,expect} from 'vitest';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {createWriter} from '../services/documentStorageWriter.js';
const path='12345678-1234-1234-1234-123456789abc/abcdef12-1234-1234-1234-123456789abc.png';
const bytes=Buffer.from([137,80,78,71,13,10,26,10,0,255,128]);
async function scenario(handler,action){
 const requests=[];
 const server=createServer(async(req,res)=>{
  requests.push(req.url);
  try{
   const chunks=[];for await(const chunk of req)chunks.push(chunk);
   await handler(req,res,Buffer.concat(chunks));
  }catch{res.destroy();}
 });
 server.listen(0,'127.0.0.1');await once(server,'listening');
 const writer=createWriter({projectUrl:'https://example.supabase.co',apiKey:'fake-key',getAccessToken:async()=> 'fake-token',fetchImpl:(url,options)=>fetch(new URL(url.pathname,'http://127.0.0.1:'+server.address().port),options)});
 try{await action(writer,requests);}finally{
  server.closeAllConnections();await new Promise(resolve=>server.close(resolve));
 }
}
const upload=(writer,signal=AbortSignal.timeout(3000))=>writer.upload(path,{buffer:bytes,mimeType:'image/png',signal});
describe('Storage writer loopback HTTP integration',()=>{
 it('transmits exact bytes and headers',async()=>{
  let received;
  await scenario((req,res,body)=>{received={method:req.method,url:req.url,headers:req.headers,body};res.writeHead(200);res.end('{}');},async(writer,requests)=>{
   expect(await upload(writer)).toEqual({acknowledged:true});
   expect(received.body).toEqual(bytes);
   expect(received.method).toBe('POST');
   expect(received.url).toBe('/storage/v1/object/portfolio-documentos/'+path);
   expect(received.headers['x-upsert']).toBe('false');
   expect(received.headers['content-type']).toBe('image/png');
   expect(received.headers.authorization).toBe('Bearer fake-token');
   expect(requests).toHaveLength(1);
  });
 });
 it('transmits single-object deletion JSON',async()=>{
  let received;
  await scenario((req,res,body)=>{received={method:req.method,url:req.url,body};res.writeHead(200);res.end('[]');},async(writer,requests)=>{
   expect(await writer.remove(path,{signal:AbortSignal.timeout(3000)})).toEqual({acknowledged:true});
   expect(received.method).toBe('DELETE');
   expect(received.url).toBe('/storage/v1/object/portfolio-documentos');
   expect(JSON.parse(received.body.toString())).toEqual({prefixes:[path]});
   expect(requests).toHaveLength(1);
  });
 });
 it('treats disconnect after receipt as uncertain without retry',async()=>{
  let received;
  await scenario((req,res,body)=>{received=body;res.destroy();},async(writer,requests)=>{
   await expect(upload(writer)).rejects.toMatchObject({code:'DOCUMENT_UNAVAILABLE'});
   expect(received).toEqual(bytes);expect(requests).toHaveLength(1);
  });
 });
 it('cancels while waiting for acknowledgement after receipt',async()=>{
  const controller=new AbortController();let received;
  await scenario((req,res,body)=>{received=body;controller.abort();},async(writer,requests)=>{
   await expect(upload(writer,AbortSignal.any([controller.signal,AbortSignal.timeout(3000)]))).rejects.toMatchObject({code:'DOCUMENT_UNAVAILABLE'});
   expect(received).toEqual(bytes);expect(requests).toHaveLength(1);
  });
 });
 it('does not follow redirects',async()=>{
  await scenario((req,res)=>{res.writeHead(307,{Location:'/unexpected'});res.end();},async(writer,requests)=>{
   await expect(upload(writer)).rejects.toMatchObject({code:'DOCUMENT_UNAVAILABLE'});
   expect(requests).toHaveLength(1);
  });
 });
 it('does not treat upstream 404 as confirmed absence',async()=>{
  await scenario((req,res)=>{res.writeHead(404);res.end('{}');},async(writer,requests)=>{
   await expect(writer.remove(path,{signal:AbortSignal.timeout(3000)})).rejects.toMatchObject({code:'DOCUMENT_UNAVAILABLE'});
   expect(requests).toHaveLength(1);
  });
 });
});
