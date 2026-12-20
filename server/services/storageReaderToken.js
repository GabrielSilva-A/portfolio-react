const {createAuthClient}=require('./supabaseAuth');
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const failure=()=>Object.assign(Error('Storage authentication unavailable'),{code:'DOCUMENT_UNAVAILABLE'});
function createTokenProvider({env=process.env,clientFactory=()=>createAuthClient(env),now=Date.now}={}){
 let cached,pending;
 function config(){
  const id=env.STORAGE_READER_USER_ID?.toLowerCase();
  if(!uuid.test(id||'')||!uuid.test(env.ADMIN_USER_ID||'')||id===env.ADMIN_USER_ID.toLowerCase()||
   !env.STORAGE_READER_EMAIL||!env.STORAGE_READER_PASSWORD)throw failure();
  return id;
 }
 async function authenticate(id){
  try{
   const client=clientFactory();
   const {data,error}=await client.auth.signInWithPassword({email:env.STORAGE_READER_EMAIL,password:env.STORAGE_READER_PASSWORD});
   const user=data?.user,session=data?.session;
   if(error||user?.id!==id||user.is_anonymous!==false||!user.email_confirmed_at||
    session?.user?.id!==id||typeof session.access_token!=='string'||!session.access_token||
    !Number.isSafeInteger(session.expires_at)||session.expires_at*1000<=now()+60000)throw failure();
   cached={id,token:session.access_token,expires:session.expires_at*1000};
   return cached.token;
  }catch{throw failure();}
 }
 async function getAccessToken({signal}={}){
  signal?.throwIfAborted();
  const id=config();
  if(cached?.id===id&&cached.expires>now()+60000)return cached.token;
  if(!pending){
   pending=authenticate(id).finally(()=>{pending=undefined;});
  }
  const token=await pending;
  signal?.throwIfAborted();
  if(cached?.id!==id)throw failure();
  return token;
 }
 return {getAccessToken};
}
module.exports={createTokenProvider};
