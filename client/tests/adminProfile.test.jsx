import { describe, it, expect, vi, afterEach } from 'vitest';
import { getProfile, createProfile, updateProfile } from '../src/services/adminProfileApi';
import { toDraft, toPayload } from '../src/components/admin/ProfileEditor';
const data = { nombre:'Ejemplo', titulo_profesional:'Dev', descripcion:'Acerca de mí', email:'test@example.test', ubicacion:null, foto_perfil_url:null };
afterEach(() => vi.unstubAllGlobals());
describe('CMS profile form and transport', () => {
  it('creates a controlled empty draft', () => expect(Object.values(toDraft(null))).toEqual(Array(6).fill('')));
  it('does not send ID or audit fields; clears optional values with null', () => {
    expect(toPayload({ ...toDraft(data), id:'ignored', created_at:'ignored', nombre:' Ejemplo ' })).toEqual(data);
  });
  it('sends only edited fields for a persisted profile', () => {
    expect(toPayload({ ...toDraft(data), nombre:'Nuevo' }, data)).toEqual({ nombre:'Nuevo' });
    expect(toPayload(toDraft(data), data)).toEqual({});
  });
  it('clears an optional field on patch', () => {
    const saved = { ...data, ubicacion:'Rojas' };
    expect(toPayload({ ...toDraft(saved), ubicacion:'' }, saved)).toEqual({ ubicacion:null });
  });
  it('reads using a same-origin cookie and no cache', async () => {
    const fetch = vi.fn(async () => ({ ok:true,status:200,json:async()=>data }));
    vi.stubGlobal('fetch',fetch);
    expect(await getProfile()).toEqual(data);
    expect(fetch).toHaveBeenCalledWith('/api/admin/profile',expect.objectContaining({method:'GET',credentials:'same-origin',cache:'no-store'}));
  });
  it('distinguishes an empty profile from other errors', async () => {
    vi.stubGlobal('fetch',vi.fn(async()=>({ok:false,status:404})));
    expect(await getProfile()).toBeNull();
  });
  it.each([['POST',createProfile],['PATCH',updateProfile]])('sends JSON and CSRF for %s without a bearer token', async (method,send) => {
    const fetch=vi.fn(async()=>({ok:true,status:200,json:async()=>data}));
    vi.stubGlobal('fetch',fetch); await send(data);
    expect(fetch).toHaveBeenCalledWith('/api/admin/profile',expect.objectContaining({method, credentials:'same-origin',
      headers:{'Content-Type':'application/json','X-Portfolio-CSRF':'1'},body:JSON.stringify(data)}));
  });
  it('reports session expiry and validation issues without losing status', async () => {
    const details=[{field:'email',message:'Valor inválido.'}];
    vi.stubGlobal('fetch',vi.fn(async()=>({ok:false,status:422,json:async()=>({details})})));
    await expect(updateProfile({email:'bad'})).rejects.toMatchObject({status:422,details});
    vi.stubGlobal('fetch',vi.fn(async()=>({ok:false,status:401,json:async()=>({})})));
    await expect(getProfile()).rejects.toMatchObject({status:401});
  });
});
