import {describe,it,expect,vi} from 'vitest';
import module from '../services/configuredDocumentStorage.js';
const {createConfiguredStorage}=module;
function setup(){
 const env={STORAGE_ENABLED:'SI',SUPABASE_URL:'https://example.supabase.co',SUPABASE_PUBLISHABLE_KEY:'sb_publishable_test'};
 const getAccessToken=vi.fn(),read=vi.fn().mockResolvedValue({buffer:Buffer.from('test'),mimeType:'image/png'});
 const readerFactory=vi.fn(()=>({read})),tokenFactory=vi.fn(()=>({getAccessToken}));
 return {env,getAccessToken,read,readerFactory,tokenFactory,create:()=>createConfiguredStorage({env,readerFactory,tokenFactory})};
}
describe('Configured document storage',()=>{
 it.each([undefined,'NO','yes','si'])('disabled for %s',flag=>{const s=setup();s.env.STORAGE_ENABLED=flag;expect(s.create()).toBeUndefined();expect(s.tokenFactory).not.toHaveBeenCalled();});
 it('initializes lazily and reuses reader',async()=>{const s=setup(),storage=s.create(),options={maxBytes:10,signal:new AbortController().signal};expect(s.readerFactory).not.toHaveBeenCalled();await storage.read('path',options);await storage.read('path',options);expect(s.readerFactory).toHaveBeenCalledTimes(1);expect(s.tokenFactory).toHaveBeenCalledWith({env:s.env});expect(s.readerFactory).toHaveBeenCalledWith({projectUrl:s.env.SUPABASE_URL,apiKey:s.env.SUPABASE_PUBLISHABLE_KEY,getAccessToken:s.getAccessToken});expect(s.read).toHaveBeenCalledWith('path',options);});
 it.each([{SUPABASE_URL:'http://example.supabase.co'},{SUPABASE_PUBLISHABLE_KEY:'sb_secret_test'},{SUPABASE_PUBLISHABLE_KEY:''}])('rejects invalid configuration %j',async change=>{const s=setup();Object.assign(s.env,change);await expect(s.create().read('path',{})).rejects.toThrow('Invalid storage configuration');expect(s.tokenFactory).not.toHaveBeenCalled();});
});
