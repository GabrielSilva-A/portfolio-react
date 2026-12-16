import { describe, it, expect, vi } from 'vitest';
import { createRequire } from 'node:module';
const {createRepository}=createRequire(import.meta.url)('../repositories/admin/socialLinkRepository');
const profile='43000000-0000-4000-8000-000000000001';
const id='43000000-0000-4000-8000-000000000002';
const data={plataforma:'GitHub',url:'https://github.com/example'};
const row={id,perfil_id:profile,...data};
function setup(rows=[row]){
  const query=vi.fn().mockResolvedValue({rows});
  return {query,repo:createRepository(()=>({query}))};
}
describe('Admin social links',()=>{
  it('requires explicit pool',()=>expect(()=>createRepository()).toThrow());
  it('creates scoped link',async()=>{
    const {repo,query}=setup();
    expect(await repo.createSocialLink(profile,data)).toEqual(row);
    expect(query).toHaveBeenCalledWith('INSERT INTO public.redes_sociales (perfil_id, plataforma, url) VALUES ($1, $2, $3) RETURNING *',[profile,...Object.values(data)]);
  });
  it('lists scoped links',async()=>{
    const {repo,query}=setup();
    expect(await repo.listSocialLinks(profile)).toEqual([row]);
    expect(query).toHaveBeenCalledWith('SELECT * FROM public.redes_sociales WHERE perfil_id = $1 ORDER BY orden, id',[profile]);
  });
  it('reads scoped link',async()=>{
    const {repo,query}=setup();
    expect(await repo.getSocialLinkById(profile,id)).toEqual(row);
    expect(query).toHaveBeenCalledWith('SELECT * FROM public.redes_sociales WHERE perfil_id = $1 AND id = $2',[profile,id]);
  });
  it('updates partial fields',async()=>{
    const {repo,query}=setup();
    await repo.updateSocialLink(profile,id,{icono:null,visible:false,orden:2});
    expect(query).toHaveBeenCalledWith('UPDATE public.redes_sociales SET icono = $3, visible = $4, orden = $5 WHERE perfil_id = $1 AND id = $2 RETURNING *',[profile,id,null,false,2]);
  });
  it('deletes scoped link',async()=>{
    const {repo,query}=setup();
    expect(await repo.deleteSocialLink(profile,id)).toEqual(row);
    expect(query).toHaveBeenCalledWith('DELETE FROM public.redes_sociales WHERE perfil_id = $1 AND id = $2 RETURNING *',[profile,id]);
  });
  it('returns null or empty list for missing rows',async()=>{
    const {repo}=setup([]);
    expect(await repo.listSocialLinks(profile)).toEqual([]);
    expect(await repo.getSocialLinkById(profile,id)).toBeNull();
    expect(await repo.updateSocialLink(profile,id,{visible:false})).toBeNull();
    expect(await repo.deleteSocialLink(profile,id)).toBeNull();
  });
  it('rejects invalid fields and IDs',async()=>{
    const {repo,query}=setup();
    await expect(repo.createSocialLink(profile,{plataforma:'GitHub'})).rejects.toThrow();
    await expect(repo.deleteSocialLink('bad',id)).rejects.toThrow();
    for(const invalid of [{perfil_id:profile},{plataforma:' '},{visible:'false'},{orden:-1},{icono:42},{}]){
      await expect(repo.updateSocialLink(profile,id,invalid)).rejects.toThrow();
    }
    expect(query).not.toHaveBeenCalled();
  });
  it('rejects unsafe or malformed URLs',async()=>{
    const {repo,query}=setup();
    for(const url of ['javascript:alert(1)','data:text/html,test','file:///tmp/test','not a URL',null]){
      await expect(repo.updateSocialLink(profile,id,{url})).rejects.toThrow();
    }
    expect(query).not.toHaveBeenCalled();
  });
  it('propagates duplicate link constraint',async()=>{
    const {repo,query}=setup();
    const error=Object.assign(new Error('duplicate link'),{code:'23505'});
    query.mockRejectedValueOnce(error);
    await expect(repo.createSocialLink(profile,data)).rejects.toBe(error);
  });
});
