import { describe, it, expect, vi } from 'vitest';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const id = '43000000-0000-4000-8000-000000000001';
const categoryId = '43000000-0000-4000-8000-000000000002';
for (const [moduleName, entity, plural, table, data, order] of [
  ['category', 'Category', 'Categories', 'categorias_tecnologias', { nombre: 'Backend', orden: 1 }, 'orden, id'],
  ['technology', 'Technology', 'Technologies', 'tecnologias', { categoria_id: categoryId, nombre: 'Node.js' }, 'nombre, id']
]) {
  const { createRepository } = require('../repositories/admin/' + moduleName + 'Repository');
  function setup(rows = [{ id, ...data }]) {
    const query = vi.fn().mockResolvedValue({ rows });
    return { query, repo: createRepository(() => ({ query })) };
  }
  describe(entity + ' repository', () => {
    it('requires an explicit pool', () => {
      expect(() => createRepository()).toThrow();
    });
    it('inserts parameterized values', async () => {
      const { repo, query } = setup();
      expect(await repo['create' + entity](data)).toEqual({ id, ...data });
      expect(query).toHaveBeenCalledWith('INSERT INTO public.' + table + ' (' + Object.keys(data).join(', ') + ') VALUES ($1, $2) RETURNING *', Object.values(data));
    });
    it('reads by ID', async () => {
      const { repo, query } = setup();
      expect(await repo['get' + entity + 'ById'](id)).toEqual({ id, ...data });
      expect(query).toHaveBeenCalledWith('SELECT * FROM public.' + table + ' WHERE id = $1', [id]);
    });
    it('lists in deterministic order', async () => {
      const { repo, query } = setup();
      expect(await repo['list' + plural]()).toEqual([{ id, ...data }]);
      expect(query).toHaveBeenCalledWith('SELECT * FROM public.' + table + ' ORDER BY ' + order, []);
    });
    it('updates only supplied fields', async () => {
      const { repo, query } = setup();
      await repo['update' + entity](id, { nombre: "O'Connor", descripcion: null });
      expect(query).toHaveBeenCalledWith('UPDATE public.' + table + ' SET nombre = $1, descripcion = $2 WHERE id = $3 RETURNING *', ["O'Connor", null, id]);
    });
    it('deletes by ID', async () => {
      const { repo, query } = setup();
      expect(await repo['delete' + entity](id)).toEqual({ id, ...data });
      expect(query).toHaveBeenCalledWith('DELETE FROM public.' + table + ' WHERE id = $1 RETURNING *', [id]);
    });
    it('returns null or empty array for missing records', async () => {
      const { repo } = setup([]);
      expect(await repo['get' + entity + 'ById'](id)).toBeNull();
      expect(await repo['update' + entity](id, { nombre: 'New' })).toBeNull();
      expect(await repo['delete' + entity](id)).toBeNull();
      expect(await repo['list' + plural]()).toEqual([]);
    });
    it('rejects invalid input before SQL', async () => {
      const { repo, query } = setup();
      await expect(repo['create' + entity]({})).rejects.toThrow();
      await expect(repo['update' + entity](id, { id })).rejects.toThrow();
      await expect(repo['update' + entity](id, { nombre: ' ' })).rejects.toThrow();
      await expect(repo['delete' + entity]('bad')).rejects.toThrow();
      await expect(repo['update' + entity](id, entity === 'Category' ? { orden: -1 } : { categoria_id: 'bad' })).rejects.toThrow();
      expect(query).not.toHaveBeenCalled();
    });
    it('propagates constraint errors', async () => {
      const { repo, query } = setup();
      const error = Object.assign(new Error('foreign key violation'), { code: '23503' });
      query.mockRejectedValueOnce(error);
      await expect(repo['delete' + entity](id)).rejects.toBe(error);
    });
  });
}
