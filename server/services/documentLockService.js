const {createHash}=require('node:crypto');
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function lockKey(id) {
 if(typeof id!=='string'||!uuid.test(id)) throw Object.assign(new Error('Invalid document ID'),{code:'VALIDATION_FAILED'});
 return createHash('sha256').update('portfolio:document:'+id.toLowerCase()).digest().readBigInt64BE().toString();
}
async function withDocumentLock(pool,id,operation) {
 const key=lockKey(id);
 const client=await pool.connect();
 let acquired=false,discard=false,connectionLost=false;
 const onError=()=>{connectionLost=true;discard=true;};
 client.on('error',onError);
 const assertConnected=()=>{if(connectionLost) throw Object.assign(new Error('Document lock connection lost'),{code:'DATABASE_FAILURE'});};
 try {
  let result;
  try {result=await client.query('SELECT pg_try_advisory_lock($1::bigint) AS acquired',[key]);}
  catch(error){discard=true;throw error;}
  acquired=result.rows[0]?.acquired===true;
  if(!acquired) throw Object.assign(new Error('Document operation busy'),{code:'RESOURCE_CONFLICT'});
  assertConnected();
  const value=await operation({client,assertConnected});
  assertConnected();
  return value;
 } finally {
  try {
   if(acquired&&!connectionLost){
    const result=await client.query('SELECT pg_advisory_unlock($1::bigint) AS released',[key]);
    if(result.rows[0]?.released!==true) discard=true;
   }
  } catch {discard=true;}
  finally {client.removeListener('error',onError);client.release(discard);}
 }
}
module.exports={lockKey,withDocumentLock};
