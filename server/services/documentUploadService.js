const {createHash,randomUUID}=require('node:crypto');
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const extensions={'image/png':'png','image/jpeg':'jpg','image/webp':'webp'};
const pending={estado:'CARGA_PENDIENTE',operacion_pendiente:'CARGA'};
const available={estado:'DISPONIBLE',operacion_pendiente:null};
const uncertain={estado:'ERROR_RECUPERABLE',operacion_pendiente:'CARGA'};
const digest=buffer=>createHash('sha256').update(buffer).digest('hex');
const failure=code=>Object.assign(Error(code),{code});
function createUploadService({validateImage,reserve,transition,writer,reader,withLock,generateId=randomUUID}){
 // reserve must serialize parent reservations and resolve only after commit.
 // transition must use a scoped CAS and resolve only after commit.
 async function upload(profile,education,{buffer,mimeType,signal}){
  if(!uuid.test(profile)||!uuid.test(education)||!signal)throw failure('VALIDATION_ERROR');
  signal.throwIfAborted();
  const image=await validateImage(buffer,mimeType);
  signal.throwIfAborted();
  if(!Buffer.isBuffer(image.buffer)||image.buffer.length<1||image.buffer.length>5000000||image.sizeBytes!==image.buffer.length||!Object.hasOwn(extensions,image.mimeType))throw failure('VALIDATION_ERROR');
  const bytes=Buffer.from(image.buffer);
  const id=generateId();
  if(!uuid.test(id))throw failure('DOCUMENT_UNAVAILABLE');
  const hash=digest(bytes);
  const path=education+'/'+id+'.'+extensions[image.mimeType];
  return withLock(id,async lock=>{
   const check=()=>{lock.assertConnected();signal.throwIfAborted();};
   check();
   const row=await reserve(profile,education,{id,mime_type:image.mimeType,tamano_bytes:bytes.length,hash_sha256:hash},lock);
   if(!row)throw failure('RESOURCE_CONFLICT');
   if(row.id!==id||row.educacion_id!==education||row.ruta_storage!==path||row.hash_sha256!==hash||row.tamano_bytes!==bytes.length||row.mime_type!==image.mimeType||row.estado!==pending.estado||row.operacion_pendiente!==pending.operacion_pendiente||row.visible!==false)throw failure('DOCUMENT_UNAVAILABLE');
   try{
    check();
    const ack=await writer.upload(path,{buffer:bytes,mimeType:image.mimeType,signal});
    check();
    if(ack?.acknowledged!==true)throw failure('DOCUMENT_UNAVAILABLE');
    const readback=await reader.read(path,{maxBytes:bytes.length,signal});
    check();
    if(!Buffer.isBuffer(readback?.buffer)||readback.mimeType!==image.mimeType||readback.buffer.length!==bytes.length||digest(readback.buffer)!==hash)throw failure('DOCUMENT_UNAVAILABLE');
   }catch{
    // Best effort only: if the lock or database is lost, retain pending state.
    try{lock.assertConnected();await transition(profile,education,id,pending,uncertain,lock);}catch{}
    throw failure('DOCUMENT_UNAVAILABLE');
   }
   check();
   // A failed or ambiguous confirmation must not trigger another upload.
   const result=await transition(profile,education,id,pending,available,lock);
   lock.assertConnected();
   if(!result||result.id!==id||result.estado!==available.estado||result.operacion_pendiente!==null||result.visible!==false)throw failure('DOCUMENT_UNAVAILABLE');
   return result;
  });
 }
 return {upload};
}
module.exports={createUploadService};
