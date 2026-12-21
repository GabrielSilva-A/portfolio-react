const {uuid}=require('../validators/schemas');
const fields={
 nombre:v=>typeof v==='string'&&v.trim().length>0&&!v.includes('\0')&&[...v].length<=150,
 tipo:v=>['Titulo','Certificado','Constancia','Otro'].includes(v),
 visible:v=>typeof v==='boolean',
 orden:v=>Number.isInteger(v)&&v>=0&&v<=2147483647
};
const failure=code=>Object.assign(Error(code),{code});
function createMetadataService({get,update,withLock}){
 async function edit(profile,education,id,patch){
  if([profile,education,id].some(v=>typeof v!=='string'||!uuid(v))||
   !patch||Object.getPrototypeOf(patch)!==Object.prototype||
   !Object.keys(patch).length||Object.entries(patch).some(([k,v])=>!Object.hasOwn(fields,k)||!fields[k](v)))
   throw failure('VALIDATION_FAILED');
  const data={...patch};
  return withLock(id,async lock=>{
   lock.assertConnected();
   const row=await get(profile,education,id,lock);
   lock.assertConnected();
   if(!row)throw failure('RESOURCE_NOT_FOUND');
   if(row.id!==id.toLowerCase()||row.educacion_id!==education.toLowerCase()||row.estado!=='DISPONIBLE'||row.operacion_pendiente!==null)throw failure('RESOURCE_CONFLICT');
   const result=await update(profile,education,id,data,lock);
   lock.assertConnected();
   if(!result)throw failure('RESOURCE_CONFLICT');
   return result;
  });
 }
 return {edit};
}
module.exports={createMetadataService};
