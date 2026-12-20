import {describe,it,expect,vi} from 'vitest';
import tokenModule from '../services/storageReaderToken.js';
const id='aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa';
const admin='bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb';
function setup(){
 let time=1000000;
 const env={STORAGE_READER_USER_ID:id,ADMIN_USER_ID:admin,STORAGE_READER_EMAIL:'reader@example.invalid',STORAGE_READER_PASSWORD:'fake'};
 const user={id,is_anonymous:false,email_confirmed_at:'2026-01-01'};
 const result=()=>({data:{user,session:{user,access_token:'fake-token',expires_at:Math.floor(time/1000)+3600}}});
 const signInWithPassword=vi.fn(async()=>result());
 const provider=tokenModule.createTokenProvider({env,now:()=>time,clientFactory:()=>({auth:{signInWithPassword}})});
 return {env,user,result,signInWithPassword,get:provider.getAccessToken,advance:ms=>{time+=ms;}};
}
describe('Storage reader token',()=>{
 it('caches valid token',async()=>{const s=setup();expect(await s.get()).toBe('fake-token');expect(await s.get()).toBe('fake-token');expect(s.signInWithPassword).toHaveBeenCalledTimes(1);});
 it('shares concurrent authentication',async()=>{const s=setup();expect(await Promise.all([s.get(),s.get()])).toEqual(['fake-token','fake-token']);expect(s.signInWithPassword).toHaveBeenCalledTimes(1);});
 it('renews before expiry',async()=>{const s=setup();await s.get();s.advance(3541000);await s.get();expect(s.signInWithPassword).toHaveBeenCalledTimes(2);});
 it('rejects admin identity',async()=>{const s=setup();s.env.STORAGE_READER_USER_ID=admin;await expect(s.get()).rejects.toMatchObject({code:'DOCUMENT_UNAVAILABLE'});expect(s.signInWithPassword).not.toHaveBeenCalled();});
 it('rejects missing password',async()=>{const s=setup();delete s.env.STORAGE_READER_PASSWORD;await expect(s.get()).rejects.toMatchObject({code:'DOCUMENT_UNAVAILABLE'});});
 it('rejects unexpected user',async()=>{const s=setup();s.user.id=admin;await expect(s.get()).rejects.toMatchObject({code:'DOCUMENT_UNAVAILABLE'});});
 it('rejects anonymous user',async()=>{const s=setup();s.user.is_anonymous=true;await expect(s.get()).rejects.toMatchObject({code:'DOCUMENT_UNAVAILABLE'});});
 it('rejects unconfirmed user',async()=>{const s=setup();delete s.user.email_confirmed_at;await expect(s.get()).rejects.toMatchObject({code:'DOCUMENT_UNAVAILABLE'});});
 it('hides provider error and allows later request',async()=>{const s=setup();s.signInWithPassword.mockRejectedValueOnce(Error('private'));await expect(s.get()).rejects.toThrow('Storage authentication unavailable');expect(await s.get()).toBe('fake-token');});
 it('rejects pre-aborted request',async()=>{const s=setup();const c=new AbortController();c.abort();await expect(s.get({signal:c.signal})).rejects.toThrow();expect(s.signInWithPassword).not.toHaveBeenCalled();});
});
