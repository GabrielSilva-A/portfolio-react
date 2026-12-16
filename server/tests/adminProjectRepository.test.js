import { describe, it, expect, vi } from 'vitest';
import { createRequire } from 'node:module';
const { createRepository } = createRequire(import.meta.url)('../repositories/admin/projectRepository');
const profile = '43000000-0000-4000-8000-000000000001';
const id = '43000000-0000-4000-8000-000000000005';
const data = { titulo: 'Proyecto', slug: 'proyecto' };
const row = { id, perfil_id: profile, ...data, publicado: false };
function setup(rows = [row]) {
  const query = vi.fn().mockResolvedValue({ rows });
  return { query, repo: createRepository(() => ({ query })) };
}
describe('Admin projects', () => {
  it('requires explicit pool', () => expect(() => createRepository()).toThrow());
  it('creates scoped project and leaves defaults to database', async () => {
    const { repo, query } = setup();
    expect(await repo.createProject(profile,data)).toEqual(row);
    expect(query).toHaveBeenCalledWith('INSERT INTO public.proyectos (perfil_id, titulo, slug) VALUES ($1, $2, $3) RETURNING *',[profile,'Proyecto','proyecto']);
  });
  it('lists drafts and published projects for profile', async () => {
    const { repo, query } = setup();
    expect(await repo.listProjects(profile)).toEqual([row]);
    expect(query).toHaveBeenCalledWith('SELECT * FROM public.proyectos WHERE perfil_id = $1 ORDER BY orden, id',[profile]);
  });
  it('reads scoped project', async () => {
    const { repo, query } = setup();
    expect(await repo.getProjectById(profile,id)).toEqual(row);
    expect(query).toHaveBeenCalledWith('SELECT * FROM public.proyectos WHERE perfil_id = $1 AND id = $2',[profile,id]);
  });
  it('updates development state and publication independently', async () => {
    const { repo, query } = setup();
    await repo.updateProject(profile,id,{estado:'En desarrollo',publicado:true,descripcion_corta:'Demo'});
    expect(query).toHaveBeenCalledWith('UPDATE public.proyectos SET estado = $3, publicado = $4, descripcion_corta = $5 WHERE perfil_id = $1 AND id = $2 RETURNING *',[profile,id,'En desarrollo',true,'Demo']);
  });
  it('deletes only scoped project', async () => {
    const { repo, query } = setup();
    expect(await repo.deleteProject(profile,id)).toEqual(row);
    expect(query).toHaveBeenCalledWith('DELETE FROM public.proyectos WHERE perfil_id = $1 AND id = $2 RETURNING *',[profile,id]);
  });
  it('returns null or empty list for missing records', async () => {
    const { repo } = setup([]);
    expect(await repo.listProjects(profile)).toEqual([]);
    expect(await repo.getProjectById(profile,id)).toBeNull();
    expect(await repo.updateProject(profile,id,{publicado:false})).toBeNull();
    expect(await repo.deleteProject(profile,id)).toBeNull();
  });
  it('rejects invalid IDs and ownership changes', async () => {
    const { repo, query } = setup();
    await expect(repo.createProject('bad',data)).rejects.toThrow();
    await expect(repo.deleteProject(profile,'bad')).rejects.toThrow();
    await expect(repo.updateProject(profile,id,{perfil_id:profile})).rejects.toThrow();
    expect(query).not.toHaveBeenCalled();
  });
  it('rejects malformed fields before SQL', async () => {
    const { repo, query } = setup();
    await expect(repo.createProject(profile,{titulo:'Test'})).rejects.toThrow();
    for (const invalid of [{slug:'Bad slug'},{estado:'Other'},{publicado:'true'},{orden:-1},{fecha_inicio:'today'},{titulo:' '},{}]) {
      await expect(repo.updateProject(profile,id,invalid)).rejects.toThrow();
    }
    expect(query).not.toHaveBeenCalled();
  });
  it('propagates database publication constraints', async () => {
    const { repo, query } = setup();
    const error = Object.assign(new Error('check violation'),{code:'23514'});
    query.mockRejectedValueOnce(error);
    await expect(repo.updateProject(profile,id,{publicado:true})).rejects.toBe(error);
  });
});
