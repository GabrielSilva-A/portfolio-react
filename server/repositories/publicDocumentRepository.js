const {getPool}=require('../config/database');
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const query=`SELECT d.id, d.ruta_storage, d.mime_type, d.tamano_bytes, d.hash_sha256
 FROM public.educacion_documentos d
 JOIN public.educacion e ON e.id = d.educacion_id
 WHERE d.id = $1 AND e.perfil_id = $2
 AND d.estado = 'DISPONIBLE' AND d.visible
 AND e.visible AND e.visible_trayectoria`;
function createRepository(poolProvider=getPool){
 async function findPublishedDocument(profileId,id){
  if(typeof profileId!=='string'||!uuid.test(profileId)) throw new Error('Invalid profile ID');
  if(typeof id!=='string'||!uuid.test(id)) return null;
  const {rows}=await poolProvider().query(query,[id,profileId]);
  return rows[0]??null;
 }
 return {findPublishedDocument};
}
module.exports={createRepository};
