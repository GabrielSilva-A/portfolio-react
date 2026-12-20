import { describe, it, expect, vi } from 'vitest';
import repository from '../repositories/postgresPortfolioRepository.js';

const id = '42000000-0000-4000-8000-000000000001';
function setup(responses) {
  const client = { query: vi.fn(), release: vi.fn() };
  client.query.mockResolvedValue({ rows: [] });
  for (const rows of responses) client.query.mockResolvedValueOnce({ rows });
  const connect = vi.fn().mockResolvedValue(client);
  return { client, connect, repo: repository.createRepository(() => ({ connect })) };
}

describe('PostgreSQL portfolio repository', () => {
  it('maps all sections and parameterizes every read', async () => {
    const profile = { id, name: 'Test', title: 'Dev', about: 'Test', email: 'test@example.invalid', location: '' };
    const projects = [{ title: 'Project', description: 'Test', technologies: ['JS'], technologyExperiences: [{technology:'JS',necesidad:'Test',aprendizaje:'Test',aplicacion:'Test',resultado:null}], github_url: '', demo_url: '', image: '' }];
    const skills = [{ name: 'JS', level: 'Básico', category: 'Web', icon: '' }];
    const experience = [{ position: 'Dev', company: 'Test', period: '2025 - Actualidad', description: '' }];
    const education = [{ degree: 'Test', institution: 'Test', period: '2025 - Sin fecha de finalización' }];
    const { client, repo } = setup([[], [profile], projects, skills, experience, education,
      [{ platform: 'github', url: 'https://example.invalid/a' }, { platform: 'github', url: 'https://example.invalid/b' }]]);
    const { id: ignored, ...publicProfile } = profile;
    expect(await repo.getPortfolio(id)).toEqual({ ...publicProfile, projects, skills, experience, education,
      social_links: { github: 'https://example.invalid/a' } });
    expect(client.query.mock.calls[0][0]).toMatch(/REPEATABLE READ READ ONLY/);
    for (const call of client.query.mock.calls.slice(1, 7)) {
      expect(call[0]).toContain('$1');
      expect(call[1]).toEqual([id]);
    }
    expect(client.query).toHaveBeenLastCalledWith('COMMIT');
    expect(client.release).toHaveBeenCalledTimes(1);
  });
  it('queries only visible experiences of published projects in association order', async () => {
    const {client,repo}=setup([[],[{id}], [{technologies:['JS'],technologyExperiences:[]}]]);
    const result=await repo.getPortfolio(id);
    const sql=client.query.mock.calls[2][0];
    expect(sql).toContain('e.proyecto_id = pt.proyecto_id AND e.tecnologia_id = pt.tecnologia_id');
    expect(sql).toContain('WHERE pt.proyecto_id = p.id AND e.visible');
    expect(sql).toContain('WHERE p.perfil_id = $1 AND p.publicado');
    expect(sql).toContain('ORDER BY pt.orden, t.id');
    expect(sql).toContain("'[]'::jsonb");
    expect(result.projects[0].technologyExperiences).toEqual([]);
  });
  it('returns null when the profile does not exist', async () => {
    const { client, repo } = setup([[], []]);
    expect(await repo.getPortfolio(id)).toBeNull();
    expect(client.query).toHaveBeenCalledTimes(3);
    expect(client.release).toHaveBeenCalledTimes(1);
  });
  it('preserves empty collections', async () => {
    const { repo } = setup([[], [{ id, name: 'Test' }]]);
    expect(await repo.getPortfolio(id)).toEqual({ name: 'Test', projects: [], skills: [], experience: [], education: [], social_links: {} });
  });
  it('rejects invalid identifiers before connecting', async () => {
    const { connect, repo } = setup([]);
    await expect(repo.getPortfolio('invalid')).rejects.toThrow('Invalid profile ID');
    expect(connect).not.toHaveBeenCalled();
  });
  it('rolls back and releases on query failure', async () => {
    const { client, repo } = setup([[]]);
    client.query.mockRejectedValueOnce(new Error('query failed'));
    await expect(repo.getPortfolio(id)).rejects.toThrow('query failed');
    expect(client.query).toHaveBeenLastCalledWith('ROLLBACK');
    expect(client.release).toHaveBeenCalledTimes(1);
  });
});
