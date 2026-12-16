import { describe, it, expect, vi } from 'vitest';
import { createRequire } from 'node:module';
import request from 'supertest';
const requireCjs = createRequire(import.meta.url);
const service = requireCjs('../services/portfolioService');
const app = requireCjs('../app');
const id = '43000000-0000-4000-8000-000000000001';
function setup(env) {
  const staticRepo = { getPortfolio: vi.fn().mockResolvedValue({ name: 'Static' }) };
  const postgresRepo = { getPortfolio: vi.fn().mockResolvedValue({ name: 'Dynamic' }) };
  return { staticRepo, postgresRepo, svc: service.createService({ env, staticRepo, postgresRepo }) };
}
describe('Portfolio service', () => {
  it('defaults to static during transition', async () => {
    const { svc, postgresRepo } = setup({});
    expect(await svc.getPortfolio()).toEqual({ name: 'Static' });
    expect(postgresRepo.getPortfolio).not.toHaveBeenCalled();
  });
  it('defaults to PostgreSQL in production', async () => {
    const { svc, staticRepo, postgresRepo } = setup({ NODE_ENV: 'production', PORTFOLIO_PROFILE_ID: id });
    expect(await svc.getPortfolio()).toEqual({ name: 'Dynamic' });
    expect(postgresRepo.getPortfolio).toHaveBeenCalledWith(id);
    expect(staticRepo.getPortfolio).not.toHaveBeenCalled();
  });
  it('allows explicit static transition mode in production', async () => {
    const { svc, postgresRepo } = setup({ NODE_ENV: 'production', PORTFOLIO_SOURCE: 'static' });
    expect(await svc.getPortfolio()).toEqual({ name: 'Static' });
    expect(postgresRepo.getPortfolio).not.toHaveBeenCalled();
  });
  it('selects PostgreSQL with configured profile', async () => {
    const { svc, postgresRepo, staticRepo } = setup({ PORTFOLIO_SOURCE: 'postgres', PORTFOLIO_PROFILE_ID: id });
    expect(await svc.getPortfolio()).toEqual({ name: 'Dynamic' });
    expect(postgresRepo.getPortfolio).toHaveBeenCalledWith(id);
    expect(staticRepo.getPortfolio).not.toHaveBeenCalled();
  });
  it('does not fall back on database failure', async () => {
    const { svc, postgresRepo, staticRepo } = setup({ PORTFOLIO_SOURCE: 'postgres', PORTFOLIO_PROFILE_ID: id });
    postgresRepo.getPortfolio.mockRejectedValueOnce(new Error('DB error'));
    await expect(svc.getPortfolio()).rejects.toThrow('DB error');
    expect(staticRepo.getPortfolio).not.toHaveBeenCalled();
  });
  it('rejects an unknown source', async () => {
    const { svc } = setup({ PORTFOLIO_SOURCE: 'unknown' });
    await expect(svc.getPortfolio()).rejects.toThrow('Invalid PORTFOLIO_SOURCE');
  });
  it('preserves missing profile', async () => {
    const { svc, postgresRepo } = setup({ PORTFOLIO_SOURCE: 'postgres', PORTFOLIO_PROFILE_ID: id });
    postgresRepo.getPortfolio.mockResolvedValueOnce(null);
    expect(await svc.getPortfolio()).toBeNull();
  });
  it('HTTP returns 404 for missing profile', async () => {
    const spy = vi.spyOn(service, 'getPortfolio').mockResolvedValueOnce(null);
    try {
      const response = await request(app).get('/api/portfolio').expect(404);
      expect(response.body).toEqual({ success: false, message: 'No se encontró el perfil del portfolio.' });
    } finally { spy.mockRestore(); }
  });
  it('HTTP preserves service payload', async () => {
    const spy = vi.spyOn(service, 'getPortfolio').mockResolvedValueOnce({ name: 'Dynamic', projects: [] });
    try {
      const response = await request(app).get('/api/portfolio').expect(200);
      expect(response.body).toEqual({ name: 'Dynamic', projects: [] });
    } finally { spy.mockRestore(); }
  });
});
