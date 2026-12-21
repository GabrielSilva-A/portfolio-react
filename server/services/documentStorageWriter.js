const canonical=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}\/[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}\.(jpg|png|webp)$/;
const mimeByExtension={jpg:'image/jpeg',png:'image/png',webp:'image/webp'};
function createWriter({projectUrl,apiKey,getAccessToken,fetchImpl=globalThis.fetch}){
 const origin=new URL(projectUrl);
 if(origin.protocol!=='https:'||origin.username||origin.password||origin.pathname!=='/'||origin.search||origin.hash)throw Error('Invalid storage origin');
 if(typeof apiKey!=='string'||!apiKey||typeof getAccessToken!=='function'||typeof fetchImpl!=='function')throw Error('Invalid storage credentials');
 const base='/storage/v1/object/portfolio-documentos';
 function validate(path,signal){
  if(typeof path!=='string'||!canonical.test(path)||!signal||typeof signal.throwIfAborted!=='function')throw Error('Invalid storage operation');
  signal.throwIfAborted();
 }
 async function request(url,options,signal){
  try{
   signal.throwIfAborted();
   const token=await getAccessToken({signal});
   signal.throwIfAborted();
   if(typeof token!=='string'||!token)throw Error('Missing storage token');
   const response=await fetchImpl(new URL(url,origin),{...options,headers:{...options.headers,apikey:apiKey,Authorization:'Bearer '+token},redirect:'error',cache:'no-store',signal});
   try{
    signal.throwIfAborted();
    if(response.status!==200&&response.status!==201)throw Error('Storage operation unconfirmed');
    return {acknowledged:true};
   }finally{if(response.body)await response.body.cancel().catch(()=>{});}
  }catch{throw Object.assign(Error('Storage operation unconfirmed'),{code:'DOCUMENT_UNAVAILABLE'});}
 }
 async function upload(path,{buffer,mimeType,signal}){
  validate(path,signal);
  if(!Buffer.isBuffer(buffer)||buffer.length<1||buffer.length>5000000||mimeByExtension[path.split('.').at(-1)]!==mimeType)throw Error('Invalid storage upload');
  return request(base+'/'+path,{method:'POST',headers:{'Content-Type':mimeType,'x-upsert':'false','Cache-Control':'no-store'},body:buffer},signal);
 }
 async function remove(path,{signal}){
  validate(path,signal);
  return request(base,{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({prefixes:[path]})},signal);
 }
 return {upload,remove};
}
module.exports={createWriter};
