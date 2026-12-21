const {createRepository}=require('../repositories/admin/educationDocumentRepository');
function createUploadPersistence({repositoryFactory=createRepository}={}){
 const unusable=new WeakSet();
 async function transaction(lock,operation){
  lock.assertConnected();
  const {client}=lock;
  if(unusable.has(client))throw Object.assign(Error('Document connection unavailable'),{code:'DATABASE_FAILURE'});
  let started=false,committing=false;
  try{
   started=true;
   await client.query('BEGIN ISOLATION LEVEL READ COMMITTED');
   await client.query("SET LOCAL lock_timeout = '5s'");
   await client.query("SET LOCAL statement_timeout = '10s'");
   lock.assertConnected();
   const result=await operation(repositoryFactory(()=>client),client);
   lock.assertConnected();
   committing=true;
   await client.query('COMMIT');
   started=false;
   lock.assertConnected();
   return result;
  }catch(error){
   if(started){
    try{await client.query('ROLLBACK');}
    catch{unusable.add(client);client.emit?.('error',Error('Document rollback failed'));}
   }
   if(committing){unusable.add(client);client.emit?.('error',Error('Document commit uncertain'));}
   if(['55P03','40P01','40001'].includes(error.code))throw Object.assign(Error('Document operation busy'),{code:'RESOURCE_CONFLICT'});
   throw Object.assign(Error('Document persistence failed'),{code:'DATABASE_FAILURE'});
  }
 }
 function reserve(profile,education,data,lock){
  return transaction(lock,async(repo,client)=>{
   await client.query('LOCK TABLE public.educacion_documentos IN SHARE ROW EXCLUSIVE MODE');
   lock.assertConnected();
   return repo.reserveDocument(profile,education,data);
  });
 }
 function transition(profile,education,id,expected,next,lock){
  return transaction(lock,repo=>repo.transitionDocument(profile,education,id,expected,next));
 }
 function get(profile,education,id,lock){
  return transaction(lock,repo=>repo.getDocument(profile,education,id));
 }
 function update(profile,education,id,data,lock){
  return transaction(lock,repo=>repo.updateMetadata(profile,education,id,data));
 }
 return {reserve,transition,get,update};
}
module.exports={createUploadPersistence};
