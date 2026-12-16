import { describe, it, expect, vi } from 'vitest';
import { createRequire } from 'node:module';
const { createRepository } = createRequire(import.meta.url)('../repositories/admin/profileRepository');
const id = '43000000-0000-4000-8000-000000000001';
const data = { nombre: 'Test', titulo_profesional: 'Dev', descripcion: 'Perfil', email: 'test@example.invalid' };
function setup(rows = [{ id, ...data }]) {
  const query = vi.fn().mockResolvedValue({ rows });
  return { query, repo: createRepository(() => ({ query })) };
}
describe('Internal admin profile repository', () => {
  it('requires an explicit pool provider', () => {
    expect(() => createRepository()).toThrow('Admin pool provider required');
  });
  it('creates a profile with parameterized values', async () => {
    const { repo, query } = setup();
    expect(await repo.createProfile(data)).toEqual({ id, ...data });
    expect(query).toHaveBeenCalledWith('INSERT INTO public.perfiles (nombre, titulo_profesional, descripcion, email) VALUES ($1, $2, $3, $4) RETURNING *', Object.values(data));
  });
  it('reads a profile by ID', async () => {
    const { repo, query } = setup();
    expect(await repo.getProfileById(id)).toEqual({ id, ...data });
    expect(query).toHaveBeenCalledWith('SELECT * FROM public.perfiles WHERE id = $1', [id]);
  });
  it('updates only supplied fields, including nullable fields', async () => {
    const { repo, query } = setup();
    await repo.updateProfile(id, { nombre: "O'Connor", ubicacion: null });
    expect(query).toHaveBeenCalledWith('UPDATE public.perfiles SET nombre = $1, ubicacion = $2 WHERE id = $3 RETURNING *', ["O'Connor", null, id]);
  });
  it('deletes by ID and returns the deleted row', async () => {
    const { repo, query } = setup();
    expect(await repo.deleteProfile(id)).toEqual({ id, ...data });
    expect(query).toHaveBeenCalledWith('DELETE FROM public.perfiles WHERE id = $1 RETURNING *', [id]);
  });
  it('returns null for missing rows', async () => {
    const { repo } = setup([]);
    expect(await repo.getProfileById(id)).toBeNull();
    expect(await repo.updateProfile(id, { nombre: 'New' })).toBeNull();
    expect(await repo.deleteProfile(id)).toBeNull();
  });
  it('rejects invalid IDs before querying', async () => {
    const { repo, query } = setup();
    await expect(repo.getProfileById('invalid')).rejects.toThrow('Invalid profile ID');
    await expect(repo.updateProfile('invalid', data)).rejects.toThrow('Invalid profile ID');
    await expect(repo.deleteProfile('invalid')).rejects.toThrow('Invalid profile ID');
    expect(query).not.toHaveBeenCalled();
  });
  it('rejects missing, unknown, empty or invalid fields', async () => {
    const { repo, query } = setup();
    await expect(repo.createProfile({ nombre: 'Test' })).rejects.toThrow();
    await expect(repo.updateProfile(id, { id })).rejects.toThrow();
    await expect(repo.updateProfile(id, {})).rejects.toThrow();
    await expect(repo.updateProfile(id, { nombre: ' ' })).rejects.toThrow();
    await expect(repo.updateProfile(id, { ubicacion: 42 })).rejects.toThrow();
    expect(query).not.toHaveBeenCalled();
  });
  it('propagates database errors without hiding them', async () => {
    const { repo, query } = setup();
    query.mockRejectedValueOnce(new Error('foreign key violation'));
    await expect(repo.deleteProfile(id)).rejects.toThrow('foreign key violation');
  });
});
