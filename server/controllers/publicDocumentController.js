const {createService}=require('../services/publicDocumentService');
function createController({documentService=createService()}={}){
 return async function getDocument(req,res){
  res.set('Cache-Control','no-store');
  res.set('X-Content-Type-Options','nosniff');
  try{
   const result=await documentService.getDocument(req.params.id);
   if(!result)return res.status(404).json({success:false,message:'Documento no disponible.'});
   res.status(200).set('Content-Type',result.mimeType).set('Content-Length',String(result.buffer.length));
   // Avoid Express automatic conditional 304 and ETag generation for private proxy bytes.
   return res.end(req.method==='HEAD'?undefined:result.buffer);
  }catch(error){
   const unavailable=error.code==='DOCUMENT_UNAVAILABLE';
   console.error('API error:',unavailable?'DOCUMENT_UNAVAILABLE':'DOCUMENT_READ');
   return res.status(unavailable?503:500).json({success:false,message:unavailable?'Servicio temporalmente no disponible.':'No se pudo cargar el documento.'});
  }
 };
}
module.exports={createController};
