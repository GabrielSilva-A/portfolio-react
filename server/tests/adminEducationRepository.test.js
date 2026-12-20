import { describe, it, expect, vi } from 'vitest';
import { createRequire } from 'node:module';
const {createRepository} = createRequire(import.meta.url)('../repositories/admin/educationRepository');
const profile = '43000000-0000-4000-8000-000000000001';
const id = '43000000-0000-4000-8000-000000000002';
const data = {institucion:'Empresa',titulo:'Dev',fecha_inicio:'2025-01-01',estado:'En curso',tipo:'Curso',precision_inicio:'mes'};
const row = {id,perfil_id:profile,...data};
function setup(rows=[row]){
  const query=vi.fn().mockResolvedValue({rows});
  return {query,repo:createRepository(()=>({query}))};
}
describe('Admin education records',()=>{
  it('requires explicit pool',()=>expect(()=>createRepository()).toThrow());
  it('creates scoped education',async()=>{
    const {repo,query}=setup();
    expect(await repo.createEducation(profile,data)).toEqual(row);
    expect(query).toHaveBeenCalledWith('INSERT INTO public.educacion (perfil_id, institucion, titulo, fecha_inicio, estado, tipo, precision_inicio) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *',[profile,...Object.values(data)]);
  });
  it('lists scoped education records',async()=>{
    const {repo,query}=setup();
    expect(await repo.listEducationRecords(profile)).toEqual([row]);
    expect(query).toHaveBeenCalledWith('SELECT * FROM public.educacion WHERE perfil_id = $1 ORDER BY orden, id',[profile]);
  });
  it('reads scoped education',async()=>{
    const {repo,query}=setup();
    expect(await repo.getEducationById(profile,id)).toEqual(row);
    expect(query).toHaveBeenCalledWith('SELECT * FROM public.educacion WHERE perfil_id = $1 AND id = $2',[profile,id]);
  });
  it('updates partial fields and allows ongoing education',async()=>{
    const {repo,query}=setup();
    await repo.updateEducation(profile,id,{fecha_finalizacion:null,precision_finalizacion:null,visible:false,estado:'Interrumpido'});
    expect(query).toHaveBeenCalledWith('UPDATE public.educacion SET fecha_finalizacion = $3, precision_finalizacion = $4, visible = $5, estado = $6 WHERE perfil_id = $1 AND id = $2 RETURNING *',[profile,id,null,null,false,'Interrumpido']);
  });
  it('deletes scoped education',async()=>{
    const {repo,query}=setup();
    expect(await repo.deleteEducation(profile,id)).toEqual(row);
    expect(query).toHaveBeenCalledWith('DELETE FROM public.educacion WHERE perfil_id = $1 AND id = $2 RETURNING *',[profile,id]);
  });
  it('returns null or empty list for missing records',async()=>{
    const {repo}=setup([]);
    expect(await repo.listEducationRecords(profile)).toEqual([]);
    expect(await repo.getEducationById(profile,id)).toBeNull();
    expect(await repo.updateEducation(profile,id,{visible:false})).toBeNull();
    expect(await repo.deleteEducation(profile,id)).toBeNull();
  });
  it('rejects invalid input before SQL',async()=>{
    const {repo,query}=setup();
    await expect(repo.createEducation(profile,{titulo:'Dev'})).rejects.toThrow();
    await expect(repo.deleteEducation('bad',id)).rejects.toThrow();
    for(const invalid of [{perfil_id:profile},{estado:'Other'},{fecha_inicio:null},{fecha_finalizacion:'today'},{institucion:' '},{titulo:42},{visible:'false'},{orden:-1},{descripcion:42},{}]){
      await expect(repo.updateEducation(profile,id,invalid)).rejects.toThrow();
    }
    expect(query).not.toHaveBeenCalled();
  });
  it('propagates database date constraints',async()=>{
    const {repo,query}=setup();
    const error=Object.assign(new Error('invalid date range'),{code:'23514'});
    query.mockRejectedValueOnce(error);
    await expect(repo.updateEducation(profile,id,{fecha_finalizacion:'2024-01-01',precision_finalizacion:'mes'})).rejects.toBe(error);
  });
  it('persists trajectory visibility independently',async()=>{
    const {repo,query}=setup();
    await repo.updateEducation(profile,id,{visible_trayectoria:false});
    expect(query).toHaveBeenCalledWith('UPDATE public.educacion SET visible_trayectoria = $3 WHERE perfil_id = $1 AND id = $2 RETURNING *',[profile,id,false]);
  });
  it.each([
    {tipo:'Invalid'}, {precision_inicio:'anio'}, {fecha_inicio:'2025-01-01'},
    {fecha_finalizacion:null,precision_finalizacion:'mes'},
    {fecha_inicio:'2025-02-29',precision_inicio:'mes'},
    {visible_trayectoria:'false'}, {titulo:'x'.repeat(151)},
    {descripcion:'x'.repeat(20001)}, {descripcion:'a\0b'},
    {estado:'En curso',fecha_finalizacion:'2025-12-01',precision_finalizacion:'mes'},
    {fecha_inicio:'2026-01-01',precision_inicio:'anio',fecha_finalizacion:'2025-12-01',precision_finalizacion:'mes'}
  ])('rejects invalid education patch %# before SQL',async invalid=>{
    const {repo,query}=setup();
    await expect(repo.updateEducation(profile,id,invalid)).rejects.toThrow();
    expect(query).not.toHaveBeenCalled();
  });
  it('rejects creation without type or precision',async()=>{
    const {repo,query}=setup();
    for(const key of ['tipo','precision_inicio']){
      const invalid={...data};delete invalid[key];
      await expect(repo.createEducation(profile,invalid)).rejects.toThrow();
    }
    expect(query).not.toHaveBeenCalled();
  });
});
