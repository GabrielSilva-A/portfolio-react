import { describe, it, expect, vi } from 'vitest';
import { createRequire } from 'node:module';
const { createAdminProfileService } = createRequire(import.meta.url)('../services/adminProfileService');
const id = '43000000-0000-4000-8000-000000000001';
const input = { nombre: 'Ejemplo', titulo_profesional: 'Desarrollador', descripcion: 'Presentación', email: 'test@example.test' };
const row = { id, ...input, ubicacion: null, foto_perfil_url: null, created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z' };
function setup(rows = [row]) {
  const query = vi.fn(async sql => {
    if (sql.startsWith('SELECT')) return { rows };
    if (sql.startsWith('INSERT') || sql.startsWith('UPDATE')) return { rows: [row] };
    return { rows: [] };
  });
  const release = vi.fn();
  const connect = vi.fn(async () => ({ query, release }));
  const poolProvider = vi.fn(() => ({ query, connect }));
  return { query, release, connect, poolProvider, service: createAdminProfileService({ poolProvider }) };
}
const statements = query => query.mock.calls.map(call => call[0]);
const select = 'SELECT * FROM public.perfiles ORDER BY id LIMIT 2';
const lock = 'LOCK TABLE public.perfiles IN SHARE ROW EXCLUSIVE MODE';
describe('CMS unique profile service', () => {
  it('reads the unique profile and excludes unknown database fields', async () => {
    const { service, query, connect } = setup([{ ...row, private_field: 'never expose' }]);
    expect(await service.getProfile()).toEqual(row);
    expect(query).toHaveBeenCalledWith(select, []);
    expect(connect).not.toHaveBeenCalled();
  });
  it('returns not found for an empty database', async () => {
    await expect(setup([]).service.getProfile()).rejects.toMatchObject({ code: 'RESOURCE_NOT_FOUND' });
  });
  it('refuses ambiguous profiles instead of selecting the first', async () => {
    await expect(setup([row, { ...row, id: '43000000-0000-4000-8000-000000000002' }]).service.getProfile()).rejects.toMatchObject({ code: 'RESOURCE_CONFLICT' });
  });
  it('locks before reading and inserting and releases after commit', async () => {
    const { service, query, release } = setup([]);
    expect(await service.createProfile(input)).toEqual(row);
    expect(statements(query)).toEqual([
      'BEGIN ISOLATION LEVEL READ COMMITTED', "SET LOCAL lock_timeout = '5s'", lock, select,
      'INSERT INTO public.perfiles (nombre, titulo_profesional, descripcion, email) VALUES ($1, $2, $3, $4) RETURNING *', 'COMMIT'
    ]);
    expect(query.mock.calls[4][1]).toEqual(Object.values(input));
    expect(release).toHaveBeenCalledOnce();
  });
  it('rejects a duplicate initial profile under the same lock', async () => {
    const { service, query, release } = setup();
    await expect(service.createProfile(input)).rejects.toMatchObject({ code: 'RESOURCE_CONFLICT' });
    expect(statements(query)).toContain(lock);
    expect(statements(query).at(-1)).toBe('ROLLBACK');
    expect(statements(query).some(sql => sql.startsWith('INSERT'))).toBe(false);
    expect(release).toHaveBeenCalledOnce();
  });
  it('edits only supplied fields and resolves the ID on the server', async () => {
    const { service, query } = setup();
    await service.updateProfile({ ubicacion: null });
    expect(query).toHaveBeenCalledWith('UPDATE public.perfiles SET ubicacion = $1 WHERE id = $2 RETURNING *', [null, id]);
    expect(statements(query).at(-1)).toBe('COMMIT');
  });
  it('rejects an edit with no profile', async () => {
    const { service, query } = setup([]);
    await expect(service.updateProfile({ nombre: 'Nuevo' })).rejects.toMatchObject({ code: 'RESOURCE_NOT_FOUND' });
    expect(statements(query).at(-1)).toBe('ROLLBACK');
    expect(statements(query).some(sql => sql.startsWith('UPDATE'))).toBe(false);
  });
  it('rejects changes with more than one profile', async () => {
    const { service, query } = setup([row, row]);
    await expect(service.updateProfile({ nombre: 'Nuevo' })).rejects.toMatchObject({ code: 'RESOURCE_CONFLICT' });
    expect(statements(query).at(-1)).toBe('ROLLBACK');
  });
  it.each([{ id }, { email: 'invalid' }, { foto_perfil_url: 'javascript:alert(1)' }, {}])('rejects invalid partial data before DB access %j', async data => {
    const { service, poolProvider } = setup();
    await expect(service.updateProfile(data)).rejects.toMatchObject({ code: 'VALIDATION_FAILED' });
    expect(poolProvider).not.toHaveBeenCalled();
  });
  it('rejects incomplete creation before DB access', async () => {
    const { service, poolProvider } = setup([]);
    await expect(service.createProfile({ nombre: 'Ejemplo' })).rejects.toMatchObject({ code: 'VALIDATION_FAILED' });
    expect(poolProvider).not.toHaveBeenCalled();
  });
  it('rolls back and translates database errors without exposing private details', async () => {
    const { service, query, release } = setup([]);
    query.mockImplementation(async sql => {
      if (sql.startsWith('INSERT')) throw Object.assign(new Error('private database address'), { code: '23505' });
      return { rows: [] };
    });
    await expect(service.createProfile(input)).rejects.toMatchObject({ code: 'RESOURCE_CONFLICT', message: 'Database operation failed' });
    expect(statements(query).at(-1)).toBe('ROLLBACK');
    expect(release).toHaveBeenCalledOnce();
  });
  it('translates lock timeouts into a recoverable conflict', async () => {
    const { service, query, release } = setup();
    query.mockImplementation(async sql => {
      if (sql === lock) throw Object.assign(new Error('timeout'), { code: '55P03' });
      return { rows: [] };
    });
    await expect(service.createProfile(input)).rejects.toMatchObject({ code: 'RESOURCE_CONFLICT' });
    expect(statements(query).at(-1)).toBe('ROLLBACK');
    expect(release).toHaveBeenCalledOnce();
  });
  it('discards a connection when rollback itself fails', async () => {
    const { service, query, release } = setup([]);
    const rollbackError = new Error('connection lost');
    query.mockImplementation(async sql => {
      if (sql === lock) throw new Error('private');
      if (sql === 'ROLLBACK') throw rollbackError;
      return { rows: [] };
    });
    await expect(service.createProfile(input)).rejects.toMatchObject({ code: 'DATABASE_FAILURE' });
    expect(release).toHaveBeenCalledWith(rollbackError);
  });
});
