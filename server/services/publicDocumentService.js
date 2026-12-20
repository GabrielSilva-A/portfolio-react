const {createHash}=require('node:crypto');
const {createRepository}=require('../repositories/publicDocumentRepository');
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const formats={'image/jpeg':'jpg','image/png':'png','image/webp':'webp'};
const maxBytes=5000000;
function failure(code){return Object.assign(new Error(code),{code});}
function validMetadata(row,id){
 const ext=formats[row.mime_type];
 return row.id===id.toLowerCase()&&typeof ext==='string'&&
 typeof row.ruta_storage==='string'&&
 row.ruta_storage.split('/').length===2&&uuid.test(row.ruta_storage.split('/')[0])&&
 row.ruta_storage.split('/')[1]===row.id+'.'+ext&&
 Number.isInteger(row.tamano_bytes)&&row.tamano_bytes>0&&row.tamano_bytes<=maxBytes&&
 typeof row.hash_sha256==='string'&&/^[a-f0-9]{64}$/.test(row.hash_sha256);
}
function signature(buffer,mime){
 if(mime==='image/jpeg')return buffer.length>=3&&buffer[0]===255&&buffer[1]===216&&buffer[2]===255;
 if(mime==='image/png')return buffer.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
 return buffer.length>=12&&buffer.toString('ascii',0,4)==='RIFF'&&buffer.toString('ascii',8,12)==='WEBP';
}
function createService({env=process.env,repository=createRepository(),storage}={}){
 let active=0;
 async function getDocument(id){
  const source=env.PORTFOLIO_SOURCE??(env.NODE_ENV==='production'?'postgres':'static');
  if(source==='static'||typeof id!=='string'||!uuid.test(id))return null;
  if(source!=='postgres')throw failure('DOCUMENT_INTEGRITY');
  if(active>=2)throw failure('DOCUMENT_UNAVAILABLE');
  active++;
  try{
   const profile=env.PORTFOLIO_PROFILE_ID;
   const row=await repository.findPublishedDocument(profile,id);
   if(!row)return null;
   if(!validMetadata(row,id))throw failure('DOCUMENT_INTEGRITY');
   if(!storage||typeof storage.read!=='function')throw failure('DOCUMENT_UNAVAILABLE');
   const signal=AbortSignal.timeout(10000);
   let object;
   try{
    // Adapter must enforce maxBytes incrementally and honor cancellation.
    object=await storage.read(row.ruta_storage,{maxBytes,signal});
   }catch{throw failure('DOCUMENT_UNAVAILABLE');}
   if(signal.aborted)throw failure('DOCUMENT_UNAVAILABLE');
   const buffer=object?.buffer;
   if(!Buffer.isBuffer(buffer)||buffer.length!==row.tamano_bytes||
      object.mimeType!==row.mime_type||!signature(buffer,row.mime_type)||
      createHash('sha256').update(buffer).digest('hex')!==row.hash_sha256)
    throw failure('DOCUMENT_INTEGRITY');
   const current=await repository.findPublishedDocument(profile,id);
   if(!current)return null;
   if(!validMetadata(current,id)||['ruta_storage','mime_type','tamano_bytes','hash_sha256'].some(k=>current[k]!==row[k]))
    throw failure('DOCUMENT_INTEGRITY');
   return {buffer,mimeType:row.mime_type};
  }finally{active--;}
 }
 return {getDocument};
}
module.exports={createService};
