import { describe, it, expect, vi } from 'vitest';
import { createRequire } from 'node:module';
const { createRepository } = createRequire(import.meta.url)('../repositories/admin/projectTechnologyRepository');
const id = n => '43000000-0000-4000-8000-' + String(n).padStart(12,'0');
const profile = id(1), project = id(2), tech = id(3), other = id(4);
function setup(found = true) {
  const query = vi.fn(async (sql, params) => {
    if (sql.startsWith('SELECT id')) return { rows: found ? [{id:project}] : [] };
    if (sql.startsWith('INSERT')) return { rows: [{proyecto_id:params[0], tecnologia_id:params[1], orden:params[2]}] };
    return { rows: [] };
  });
  const release = vi.fn();
  const connect = vi.fn().mockResolvedValue({query,release});
  return {query,release,connect,repo:createRepository(() => ({query,connect}))};
}
describe('Project technology repository', () => {
  it('requires explicit pool', () => expect(() => createRepository()).toThrow());
  it('lists scoped associations', async () => {
    const {repo,query} = setup();
    expect(await repo.listTechnologies(profile,project)).toEqual([]);
    expect(query).toHaveBeenCalledWith(expect.stringContaining('WHERE p.perfil_id = $1 AND p.id = $2 ORDER BY pt.orden'),[profile,project]);
  });
  it('replaces associations in order in one transaction', async () => {
    const {repo,query,release} = setup();
    expect(await repo.replaceTechnologies(profile,project,[tech,other])).toEqual([{proyecto_id:project,tecnologia_id:tech,orden:0},{proyecto_id:project,tecnologia_id:other,orden:1}]);
    expect(query.mock.calls.map(c=>c[0].split(' ')[0])).toEqual(['BEGIN','SELECT','DELETE','INSERT','INSERT','COMMIT']);
    expect(query.mock.calls[1][0]).toContain('FOR UPDATE');
    expect(query.mock.calls[1][1]).toEqual([profile,project]);
    expect(release).toHaveBeenCalledExactlyOnceWith(false);
  });
  it('clears associations with empty list', async () => {
    const {repo,query} = setup();
    expect(await repo.replaceTechnologies(profile,project,[])).toEqual([]);
    expect(query.mock.calls.map(c=>c[0].split(' ')[0])).toEqual(['BEGIN','SELECT','DELETE','COMMIT']);
  });
  it('does not modify missing or foreign project', async () => {
    const {repo,query,release} = setup(false);
    expect(await repo.replaceTechnologies(profile,project,[tech])).toBeNull();
    expect(query.mock.calls.map(c=>c[0].split(' ')[0])).toEqual(['BEGIN','SELECT','COMMIT']);
    expect(release).toHaveBeenCalledExactlyOnceWith(false);
  });
  it('rejects invalid IDs and duplicate technologies before connection', async () => {
    const {repo,connect} = setup();
    for (const ids of [[tech,tech],['bad'],null]) await expect(repo.replaceTechnologies(profile,project,ids)).rejects.toThrow();
    await expect(repo.replaceTechnologies('bad',project,[])).rejects.toThrow();
    expect(connect).not.toHaveBeenCalled();
  });
  it('rolls back after failed insert', async () => {
    const {repo,query,release} = setup();
    query.mockResolvedValueOnce({rows:[]}).mockResolvedValueOnce({rows:[{id:project}]}).mockResolvedValueOnce({rows:[]}).mockRejectedValueOnce(new Error('foreign key'));
    await expect(repo.replaceTechnologies(profile,project,[tech])).rejects.toThrow('foreign key');
    expect(query).toHaveBeenLastCalledWith('ROLLBACK');
    expect(release).toHaveBeenCalledExactlyOnceWith(false);
  });
  it('discards connection if rollback fails', async () => {
    const {repo,query,release} = setup();
    query.mockRejectedValueOnce(new Error('begin failed')).mockRejectedValueOnce(new Error('rollback failed'));
    await expect(repo.replaceTechnologies(profile,project,[])).rejects.toThrow('begin failed');
    expect(release).toHaveBeenCalledExactlyOnceWith(true);
  });
});
