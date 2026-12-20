const canonical=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}\/[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}\.(jpg|png|webp)$/;
function createReader({projectUrl,apiKey,getAccessToken,fetchImpl=globalThis.fetch}){
 const origin=new URL(projectUrl);
 if(origin.protocol!=='https:'||origin.username||origin.password||origin.pathname!=='/'||origin.search||origin.hash)throw Error('Invalid storage origin');
 if(typeof apiKey!=='string'||!apiKey||typeof getAccessToken!=='function')throw Error('Invalid storage credentials');
 async function read(path,{maxBytes,signal}){
  if(typeof path!=='string'||!canonical.test(path)||!Number.isInteger(maxBytes)||maxBytes<1||maxBytes>5000000||!signal)throw Error('Invalid storage read');
  signal.throwIfAborted();
  const token=await getAccessToken({signal});
  signal.throwIfAborted();
  if(typeof token!=='string'||!token)throw Error('Missing storage token');
  const response=await fetchImpl(new URL('/storage/v1/object/authenticated/portfolio-documentos/'+path,origin),{headers:{apikey:apiKey,Authorization:'Bearer '+token},redirect:'error',cache:'no-store',signal});
  let reader;
  try{
   if(response.status!==200||!response.body)throw Error('Storage unavailable');
   const mimeType=response.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
   if(!['image/jpeg','image/png','image/webp'].includes(mimeType))throw Error('Invalid storage MIME');
   const length=response.headers.get('content-length');
   if(length!==null&&(!/^\d+$/.test(length)||Number(length)>maxBytes))throw Error('Storage size exceeded');
   reader=response.body.getReader();
   const chunks=[];let total=0;
   while(true){
    signal.throwIfAborted();
    const {done,value}=await reader.read();
    if(done)break;
    total+=value.byteLength;
    if(total>maxBytes)throw Error('Storage size exceeded');
    chunks.push(Buffer.from(value));
   }
   signal.throwIfAborted();
   return {buffer:Buffer.concat(chunks,total),mimeType};
  }finally{
   if(reader){await reader.cancel().catch(()=>{});reader.releaseLock();}
   else if(response.body)await response.body.cancel().catch(()=>{});
  }
 }
 return {read};
}
module.exports={createReader};
