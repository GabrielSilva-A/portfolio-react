import {describe,it,expect,vi} from 'vitest';
import {createRequire} from 'node:module';
const {createRepository}=createRequire(import.meta.url)('../repositories/admin/technologyExperienceRepository');
const profile='43000000-0000-4000-8000-000000000001';
const project='43000000-0000-4000-8000-000000000002';
const tech='43000000-0000-4000-8000-000000000003';
const data={necesidad:'Necesidad',aprendizaje:'Aprendizaje',aplicacion:'Aplicación',resultado:null,visible:true};
const row={proyecto_id:project,tecnologia_id:tech,...data};
function setup(rows=[row]){
 const query=vi.fn().mockResolvedValue({rows});
 return {query,repo:createRepository(()=>({query}))};
}
describe('Technology experience repository',()=>{
 it('requires explicit pool',()=>expect(()=>createRepository()).toThrow());
 it('reads by profile and composite key',async()=>{
  const {repo,query}=setup();
  expect(await repo.getExperience(profile,project,tech)).toEqual(row);
  expect(query).toHaveBeenCalledWith(expect.stringContaining('p.perfil_id = $1 AND e.proyecto_id = $2 AND e.tecnologia_id = $3'),[profile,project,tech]);
 });
 it('upserts only existing scoped association',async()=>{
  const {repo,query}=setup();
  expect(await repo.replaceExperience(profile,project,tech,data)).toEqual(row);
  expect(query).toHaveBeenCalledWith(expect.stringContaining('FROM public.proyecto_tecnologia pt JOIN public.proyectos p'),[profile,project,tech,...Object.values(data)]);
  expect(query.mock.calls[0][0]).toContain('p.perfil_id = $1 AND pt.proyecto_id = $2 AND pt.tecnologia_id = $3');
  expect(query.mock.calls[0][0]).toContain('ON CONFLICT (proyecto_id, tecnologia_id) DO UPDATE');
 });
 it('accepts empty draft',async()=>{
  const {repo,query}=setup();
  await repo.replaceExperience(profile,project,tech,{necesidad:null,aprendizaje:null,aplicacion:null,resultado:null,visible:false});
  expect(query).toHaveBeenCalledWith(expect.any(String),[profile,project,tech,null,null,null,null,false]);
 });
 it('deletes only scoped experience',async()=>{
  const {repo,query}=setup();
  expect(await repo.deleteExperience(profile,project,tech)).toEqual(row);
  expect(query).toHaveBeenCalledWith(expect.stringContaining('DELETE FROM public.experiencias_tecnologicas e USING public.proyectos p'),[profile,project,tech]);
  expect(query.mock.calls[0][0]).toContain('p.perfil_id = $1 AND e.proyecto_id = $2 AND e.tecnologia_id = $3');
 });
 it('returns null for absent or foreign rows',async()=>{
  const {repo}=setup([]);
  expect(await repo.getExperience(profile,project,tech)).toBeNull();
  expect(await repo.replaceExperience(profile,project,tech,data)).toBeNull();
  expect(await repo.deleteExperience(profile,project,tech)).toBeNull();
 });
 it('rejects invalid identifiers before querying',async()=>{
  const {repo,query}=setup();
  await expect(repo.getExperience('bad',project,tech)).rejects.toThrow();
  await expect(repo.replaceExperience(profile,'bad',tech,data)).rejects.toThrow();
  await expect(repo.deleteExperience(profile,project,'bad')).rejects.toThrow();
  expect(query).not.toHaveBeenCalled();
 });
 it.each([{}, {...data,perfil_id:profile}, {...data,visible:'true'}, {...data,necesidad:null}, {...data,aprendizaje:'  '}, {...data,resultado:42}, {...data,resultado:'a'.repeat(20001)}, {...data,resultado:'a\0b'}])('rejects invalid payload %#',async invalid=>{
  const {repo,query}=setup();
  await expect(repo.replaceExperience(profile,project,tech,invalid)).rejects.toThrow();
  expect(query).not.toHaveBeenCalled();
 });
 it('propagates database errors',async()=>{
  const {repo,query}=setup();
  const error=Object.assign(new Error('private'),{code:'23503'});
  query.mockRejectedValueOnce(error);
  await expect(repo.replaceExperience(profile,project,tech,data)).rejects.toBe(error);
 });
});
