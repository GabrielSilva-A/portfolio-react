import { describe, it, expect, vi } from 'vitest';
import { createRequire } from 'node:module';
const {createRepository} = createRequire(import.meta.url)('../repositories/admin/experienceRepository');
const profile = '43000000-0000-4000-8000-000000000001';
const id = '43000000-0000-4000-8000-000000000002';
const data = {organizacion:'Empresa',puesto:'Dev',fecha_inicio:'2025-01-01'};
const row = {id,perfil_id:profile,...data};
function setup(rows=[row]){
  const query=vi.fn().mockResolvedValue({rows});
  return {query,repo:createRepository(()=>({query}))};
}
describe('Admin experiences',()=>{
  it('requires explicit pool',()=>expect(()=>createRepository()).toThrow());
  it('creates scoped experience',async()=>{
    const {repo,query}=setup();
    expect(await repo.createExperience(profile,data)).toEqual(row);
    expect(query).toHaveBeenCalledWith('INSERT INTO public.experiencias (perfil_id, organizacion, puesto, fecha_inicio) VALUES ($1, $2, $3, $4) RETURNING *',[profile,...Object.values(data)]);
  });
  it('lists scoped experiences',async()=>{
    const {repo,query}=setup();
    expect(await repo.listExperiences(profile)).toEqual([row]);
    expect(query).toHaveBeenCalledWith('SELECT * FROM public.experiencias WHERE perfil_id = $1 ORDER BY orden, id',[profile]);
  });
  it('reads scoped experience',async()=>{
    const {repo,query}=setup();
    expect(await repo.getExperienceById(profile,id)).toEqual(row);
    expect(query).toHaveBeenCalledWith('SELECT * FROM public.experiencias WHERE perfil_id = $1 AND id = $2',[profile,id]);
  });
  it('updates partial fields and allows ongoing experience',async()=>{
    const {repo,query}=setup();
    await repo.updateExperience(profile,id,{fecha_finalizacion:null,visible:false});
    expect(query).toHaveBeenCalledWith('UPDATE public.experiencias SET fecha_finalizacion = $3, visible = $4 WHERE perfil_id = $1 AND id = $2 RETURNING *',[profile,id,null,false]);
  });
  it('deletes scoped experience',async()=>{
    const {repo,query}=setup();
    expect(await repo.deleteExperience(profile,id)).toEqual(row);
    expect(query).toHaveBeenCalledWith('DELETE FROM public.experiencias WHERE perfil_id = $1 AND id = $2 RETURNING *',[profile,id]);
  });
  it('returns null or empty list for missing records',async()=>{
    const {repo}=setup([]);
    expect(await repo.listExperiences(profile)).toEqual([]);
    expect(await repo.getExperienceById(profile,id)).toBeNull();
    expect(await repo.updateExperience(profile,id,{visible:false})).toBeNull();
    expect(await repo.deleteExperience(profile,id)).toBeNull();
  });
  it('rejects invalid input before SQL',async()=>{
    const {repo,query}=setup();
    await expect(repo.createExperience(profile,{puesto:'Dev'})).rejects.toThrow();
    await expect(repo.deleteExperience('bad',id)).rejects.toThrow();
    for(const invalid of [{perfil_id:profile},{fecha_inicio:null},{fecha_finalizacion:'today'},{organizacion:' '},{puesto:42},{visible:'false'},{orden:-1},{descripcion:42},{}]){
      await expect(repo.updateExperience(profile,id,invalid)).rejects.toThrow();
    }
    expect(query).not.toHaveBeenCalled();
  });
  it.each([
    {organizacion:'x'.repeat(151)},
    {puesto:'x'.repeat(151)},
    {descripcion:'x'.repeat(20001)},
    {descripcion:'a\0b'},
    {fecha_inicio:'2025-02-29'},
    {fecha_inicio:'0000-01-01'},
    {fecha_inicio:'2025-02-01',fecha_finalizacion:'2025-01-01'},
    {orden:2147483648}
  ])('rejects invalid fields before querying: %#',async(invalid)=>{
    const {repo,query}=setup();
    await expect(repo.updateExperience(profile,id,invalid)).rejects.toThrow();
    expect(query).not.toHaveBeenCalled();
  });
  it('rejects reversed dates on creation before SQL',async()=>{
    const {repo,query}=setup();
    await expect(repo.createExperience(profile,{...data,fecha_finalizacion:'2024-12-31'})).rejects.toThrow();
    expect(query).not.toHaveBeenCalled();
  });
  it('propagates database date constraints',async()=>{
    const {repo,query}=setup();
    const error=Object.assign(new Error('invalid date range'),{code:'23514'});
    query.mockRejectedValueOnce(error);
    await expect(repo.updateExperience(profile,id,{fecha_finalizacion:'2024-01-01'})).rejects.toBe(error);
  });
});
