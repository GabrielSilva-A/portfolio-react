import { describe, it, expect, vi } from 'vitest';
import { createRequire } from 'node:module';
const { createRepository } = createRequire(import.meta.url)('../repositories/admin/skillRepository');
const profile = '43000000-0000-4000-8000-000000000001';
const id = '43000000-0000-4000-8000-000000000002';
const tech = '43000000-0000-4000-8000-000000000003';
const data = { tecnologia_id: tech, nivel: 'Intermedio' };
const row = { id, perfil_id: profile, ...data };
function setup(rows = [row]) {
  const query = vi.fn().mockResolvedValue({rows});
  return {query,repo:createRepository(()=>({query}))};
}
describe('Admin skills',()=>{
  it('requires explicit pool',()=>expect(()=>createRepository()).toThrow());
  it('creates scoped skill',async()=>{
    const {repo,query}=setup();
    expect(await repo.createSkill(profile,data)).toEqual(row);
    expect(query).toHaveBeenCalledWith('INSERT INTO public.habilidades (perfil_id, tecnologia_id, nivel) VALUES ($1, $2, $3) RETURNING *',[profile,tech,'Intermedio']);
  });
  it('lists all scoped skills in order',async()=>{
    const {repo,query}=setup();
    expect(await repo.listSkills(profile)).toEqual([row]);
    expect(query).toHaveBeenCalledWith('SELECT * FROM public.habilidades WHERE perfil_id = $1 ORDER BY orden, id',[profile]);
  });
  it('reads scoped skill',async()=>{
    const {repo,query}=setup();
    expect(await repo.getSkillById(profile,id)).toEqual(row);
    expect(query).toHaveBeenCalledWith('SELECT * FROM public.habilidades WHERE perfil_id = $1 AND id = $2',[profile,id]);
  });
  it('updates supplied fields',async()=>{
    const {repo,query}=setup();
    await repo.updateSkill(profile,id,{nivel:'Experto',visible:false,descripcion:null});
    expect(query).toHaveBeenCalledWith('UPDATE public.habilidades SET nivel = $3, visible = $4, descripcion = $5 WHERE perfil_id = $1 AND id = $2 RETURNING *',[profile,id,'Experto',false,null]);
  });
  it('deletes scoped skill',async()=>{
    const {repo,query}=setup();
    expect(await repo.deleteSkill(profile,id)).toEqual(row);
    expect(query).toHaveBeenCalledWith('DELETE FROM public.habilidades WHERE perfil_id = $1 AND id = $2 RETURNING *',[profile,id]);
  });
  it('returns null or empty list for missing rows',async()=>{
    const {repo}=setup([]);
    expect(await repo.listSkills(profile)).toEqual([]);
    expect(await repo.getSkillById(profile,id)).toBeNull();
    expect(await repo.updateSkill(profile,id,{visible:false})).toBeNull();
    expect(await repo.deleteSkill(profile,id)).toBeNull();
  });
  it('rejects invalid fields and IDs before SQL',async()=>{
    const {repo,query}=setup();
    await expect(repo.createSkill(profile,{nivel:'Básico'})).rejects.toThrow();
    await expect(repo.deleteSkill('bad',id)).rejects.toThrow();
    for(const invalid of [{perfil_id:profile},{nivel:'Other'},{tecnologia_id:'bad'},{visible:'false'},{orden:-1},{descripcion:42},{}]){
      await expect(repo.updateSkill(profile,id,invalid)).rejects.toThrow();
    }
    expect(query).not.toHaveBeenCalled();
  });
  it('propagates duplicate skill constraint',async()=>{
    const {repo,query}=setup();
    const error=Object.assign(new Error('duplicate skill'),{code:'23505'});
    query.mockRejectedValueOnce(error);
    await expect(repo.createSkill(profile,data)).rejects.toBe(error);
  });
});
