const {uuid}=require('../../validators/schemas');
const extensions={'image/jpeg':'jpg','image/png':'png','image/webp':'webp'};
function scope(...ids){if(ids.some(id=>!uuid(id)))throw new Error('Invalid ID');}
function plain(data){return data && Object.getPrototypeOf(data)===Object.prototype;}
const metadata={
 nombre:v=>typeof v==='string' && v.trim().length>0 && !v.includes('\0') && [...v].length<=150,
 tipo:v=>['Titulo','Certificado','Constancia','Otro'].includes(v),
 visible:v=>typeof v==='boolean',
 orden:v=>Number.isInteger(v)&&v>=0&&v<=2147483647
};
function stateKey(data){
 if(!plain(data)||Object.keys(data).length!==2||!Object.hasOwn(data,'estado')||!Object.hasOwn(data,'operacion_pendiente'))throw new Error('Invalid document state');
 const {estado,operacion_pendiente}=data;
 if(estado==='DISPONIBLE'&&operacion_pendiente===null)return 'available';
 if(estado==='CARGA_PENDIENTE'&&operacion_pendiente==='CARGA')return 'loading';
 if(estado==='ELIMINACION_PENDIENTE'&&operacion_pendiente==='ELIMINACION')return 'deleting';
 if(estado==='ERROR_RECUPERABLE'&&operacion_pendiente==='CARGA')return 'loadError';
 if(estado==='ERROR_RECUPERABLE'&&operacion_pendiente==='ELIMINACION')return 'deleteError';
 throw new Error('Invalid document state');
}
const transitions={
 available:['deleting'],
 loading:['available','loadError'],
 loadError:['available','loadError'],
 deleting:['deleteError'],
 deleteError:['deleteError']
};
function createRepository(poolProvider){
 if(typeof poolProvider!=='function')throw new Error('Admin pool provider required');
 const query=(sql,params)=>poolProvider().query(sql,params);
 const one=async(sql,params)=>(await query(sql,params)).rows[0]??null;
 const from=' FROM public.educacion_documentos d JOIN public.educacion e ON e.id=d.educacion_id';
 const scoped=' WHERE e.perfil_id = $1 AND d.educacion_id = $2';
 async function listDocuments(profileId,educationId){
  scope(profileId,educationId);
  return (await query('SELECT d.*'+from+scoped+' ORDER BY d.orden, d.id',[profileId,educationId])).rows;
 }
 async function getDocument(profileId,educationId,id){
  scope(profileId,educationId,id);
  return one('SELECT d.*'+from+scoped+' AND d.id = $3',[profileId,educationId,id]);
 }
 // Caller must serialize reservations for this parent in a short transaction.
 // Unique constraints remain the final protection against competing writers.
 async function reserveDocument(profileId,educationId,data){
  scope(profileId,educationId);
  if(!plain(data)||Object.keys(data).length!==4||Object.keys(data).some(k=>!['id','mime_type','tamano_bytes','hash_sha256'].includes(k)))throw new Error('Invalid reservation');
  const {id,mime_type,tamano_bytes,hash_sha256}=data;
  scope(id);
  if(!Object.hasOwn(extensions,mime_type)||!Number.isInteger(tamano_bytes)||tamano_bytes<1||tamano_bytes>5000000||typeof hash_sha256!=='string'||!/^[0-9a-f]{64}$/.test(hash_sha256))throw new Error('Invalid reservation');
  const path=educationId.toLowerCase()+'/'+id.toLowerCase()+'.'+extensions[mime_type];
  return one(`INSERT INTO public.educacion_documentos
   (id,educacion_id,nombre,tipo,ruta_storage,mime_type,tamano_bytes,hash_sha256,cupo,estado,operacion_pendiente,visible,orden)
   SELECT $3,e.id,'Documento','Otro',$4,$5,$6,$7,slot.n,'CARGA_PENDIENTE','CARGA',false,0
   FROM public.educacion e
   CROSS JOIN LATERAL (
    SELECT n FROM generate_series(1, 10) AS slots(n)
    WHERE NOT EXISTS (SELECT 1 FROM public.educacion_documentos d WHERE d.educacion_id=e.id AND d.cupo=slots.n)
    ORDER BY n LIMIT 1
   ) slot
   WHERE e.perfil_id = $1 AND e.id = $2 RETURNING *`,
   [profileId,educationId,id,path,mime_type,tamano_bytes,hash_sha256]);
 }
 async function updateMetadata(profileId,educationId,id,data){
  scope(profileId,educationId,id);
  if(!plain(data)||!Object.keys(data).length||Object.entries(data).some(([k,v])=>!Object.hasOwn(metadata,k)||!metadata[k](v)))throw new Error('Invalid metadata');
  const pairs=Object.entries(data);
  return one('UPDATE public.educacion_documentos d SET '+pairs.map(([k],i)=>k+' = $'+(i+4)).join(', ')+
   ' FROM public.educacion e WHERE e.id=d.educacion_id AND e.perfil_id = $1 AND d.educacion_id = $2 AND d.id = $3 AND d.estado = \'DISPONIBLE\' RETURNING d.*',
   [profileId,educationId,id,...pairs.map(([,v])=>v)]);
 }
 // The caller must hold the document lock and establish lifecycle evidence.
 const condition=' AND d.id = $3 AND d.estado = $4 AND d.operacion_pendiente IS NOT DISTINCT FROM $5';
 async function transitionDocument(profileId,educationId,id,expected,next){
  scope(profileId,educationId,id);
  if(!transitions[stateKey(expected)].includes(stateKey(next)))throw new Error('Invalid document transition');
  return one('UPDATE public.educacion_documentos d SET estado = $6, operacion_pendiente = $7, visible = false FROM public.educacion e'+scoped+' AND e.id=d.educacion_id'+condition+' RETURNING d.*',
   [profileId,educationId,id,expected.estado,expected.operacion_pendiente,next.estado,next.operacion_pendiente]);
 }
 async function deleteReservation(profileId,educationId,id,expected){
  scope(profileId,educationId,id);
  if(stateKey(expected)==='available')throw new Error('Cannot delete available document');
  return one('DELETE FROM public.educacion_documentos d USING public.educacion e'+scoped+' AND e.id=d.educacion_id'+condition+' AND d.visible = false RETURNING d.*',
   [profileId,educationId,id,expected.estado,expected.operacion_pendiente]);
 }
 return {listDocuments,getDocument,reserveDocument,updateMetadata,transitionDocument,deleteReservation};
}
module.exports={createRepository};
