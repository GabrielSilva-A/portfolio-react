const {createReader}=require('./documentStorageReader');
const {createTokenProvider}=require('./storageReaderToken');
function createConfiguredStorage({env=process.env,readerFactory=createReader,tokenFactory=createTokenProvider}={}){
 if(env.STORAGE_ENABLED!=='SI')return undefined;
 let reader;
 return {async read(path,options){
  if(!reader){
   if(!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(env.SUPABASE_URL||'')||
    !/^sb_publishable_[A-Za-z0-9_-]+$/.test(env.SUPABASE_PUBLISHABLE_KEY||''))throw Error('Invalid storage configuration');
   const {getAccessToken}=tokenFactory({env});
   reader=readerFactory({projectUrl:env.SUPABASE_URL,apiKey:env.SUPABASE_PUBLISHABLE_KEY,getAccessToken});
  }
  return reader.read(path,options);
 }};
}
module.exports={createConfiguredStorage};
