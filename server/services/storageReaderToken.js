const {createAuthClient}=require('./supabaseAuth');
const {createClient}=require('@supabase/supabase-js');
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const failure=()=>Object.assign(Error('Storage authentication unavailable'),{code:'DOCUMENT_UNAVAILABLE'});
function wait(promise,signal){
 if(!signal)return promise;
 return new Promise((resolve,reject)=>{
  const abort=()=>{cleanup();reject(signal.reason);};
  const cleanup=()=>signal.removeEventListener('abort',abort);
  signal.addEventListener('abort',abort,{once:true});
  promise.then(value=>{cleanup();resolve(value);},error=>{cleanup();reject(error);});
  if(signal.aborted)abort();
 });
}
function createTokenProvider({env=process.env,clientFactory=signal=>createAuthClient(env,(url,key,options)=>createClient(url,key,{...options,global:{fetch:(input,init)=>fetch(input,{...init,signal:init?.signal?AbortSignal.any([signal,init.signal]):signal})}})),now=Date.now,timeoutMs=5000}={}){
 let cached,pending;
 function config(){
  const id=env.STORAGE_READER_USER_ID?.toLowerCase();
  if(!uuid.test(id||'')||!uuid.test(env.ADMIN_USER_ID||'')||id===env.ADMIN_USER_ID.toLowerCase()||
   !env.STORAGE_READER_EMAIL||!env.STORAGE_READER_PASSWORD)throw failure();
  return id;
 }
 async function authenticate(id){
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(failure()),timeoutMs);
  try{
   const client=clientFactory(controller.signal);
   const {data,error}=await wait(Promise.resolve(client.auth.signInWithPassword({email:env.STORAGE_READER_EMAIL,password:env.STORAGE_READER_PASSWORD})),controller.signal);
   controller.signal.throwIfAborted();
   const user=data?.user,session=data?.session;
   if(error||user?.id!==id||user.is_anonymous!==false||!user.email_confirmed_at||
    session?.user?.id!==id||typeof session.access_token!=='string'||!session.access_token||
    !Number.isSafeInteger(session.expires_at)||session.expires_at*1000<=now()+60000)throw failure();
   cached={id,token:session.access_token,expires:session.expires_at*1000};
   return cached.token;
  }catch{throw failure();}
  finally{clearTimeout(timer);}
 }
 async function getAccessToken({signal}={}){
  signal?.throwIfAborted();
  const id=config();
  if(cached?.id===id&&cached.expires>now()+60000)return cached.token;
  if(!pending){
   pending=authenticate(id).finally(()=>{pending=undefined;});
  }
  const token=await wait(pending,signal);
  signal?.throwIfAborted();
  if(cached?.id!==id)throw failure();
  return token;
 }
 return {getAccessToken};
}
module.exports={createTokenProvider};
