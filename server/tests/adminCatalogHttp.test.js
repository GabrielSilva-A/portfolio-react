import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRequire } from 'node:module';
import request from 'supertest';
import spec from '../../postman/specs/openapi.json';
const require = createRequire(import.meta.url);
const { createApp } = require('../app');
const { createRouter } = require('../routes/api');
const { createAdminCatalogService } = require('../services/adminCatalogService');
const { check } = require('../scripts/checkResponseSchema');
const id = '43000000-0000-4000-8000-000000000001';
const origin = 'https://portfolio.example.test';
const cookie = 'portfolio_session=' + 'a'.repeat(43);
const fail = code => Object.assign(new Error('private'), { code });
for (const [resource, input, fields] of [
  ['categories', { nombre: 'Backend' }, { descripcion: null, orden: 0 }],
  ['technologies', { nombre: 'Node.js', categoria_id: id }, { descripcion: null, icono: null, sitio_web: null }]
]) {
  describe('Catalog HTTP and service: ' + resource, () => {
    const base = '/api/admin/' + resource;
    const row = { id, ...input, ...fields, created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z' };
    let query, app;
    beforeEach(() => {
      query = vi.fn().mockResolvedValue({ rows: [row] });
      const service = { me: async value => {
        if (value !== cookie.split('=')[1]) throw fail('AUTH_REQUIRED');
        return { userId: id };
      } };
      app = createApp({ router: createRouter({
        env: { NODE_ENV: 'production', AUTH_ALLOWED_ORIGIN: origin }, service,
        catalogService: createAdminCatalogService({ poolProvider: () => ({ query }) })
      }) });
    });
    function req(method, suffix = '', authenticated = true) {
      let result = request(app)[method](base + suffix);
      if (authenticated) result = result.set('Cookie', cookie);
      if (method !== 'get') result = result.set('Origin', origin).set('X-Portfolio-CSRF', '1').type('json');
      return method === 'delete' ? result.send({}) : result;
    }
    function contract(method, status, res) {
      expect(res.status).toBe(status);
      expect(res.headers['cache-control']).toBe('no-store');
      if (status === 204) { expect(res.text).toBe(''); return; }
      const path = base + (['patch','delete'].includes(method) ? '/{id}' : '');
      check(spec.paths[path][method].responses[status].content['application/json'].schema, res.body);
    }
    it('lists records', async () => { const res = await req('get'); contract('get',200,res); expect(res.body).toEqual([row]); });
    it('creates records', async () => { const res = await req('post').send(input); contract('post',201,res); expect(res.body).toEqual(row); expect(query).toHaveBeenCalledTimes(1); });
    it('updates records', async () => { contract('patch',200,await req('patch','/'+id).send({ nombre:'Nuevo' })); expect(query).toHaveBeenCalledWith(expect.stringContaining('UPDATE'), ['Nuevo',id]); });
    it('deletes records', async () => { contract('delete',204,await req('delete','/'+id)); expect(query).toHaveBeenCalledWith(expect.stringContaining('DELETE'), [id]); });
    it.each(['get','post','patch','delete'])('blocks anonymous %s', async method => {
      let call = req(method, ['patch','delete'].includes(method) ? '/'+id : '', false);
      if (['post','patch'].includes(method)) call = call.send(input);
      contract(method,401,await call); expect(query).not.toHaveBeenCalled();
    });
    it.each(['post','patch','delete'])('blocks foreign origin %s', async method => {
      let call = req(method, method === 'post' ? '' : '/'+id).set('Origin','https://foreign.test');
      if (method !== 'delete') call = call.send(input);
      contract(method,403,await call); expect(query).not.toHaveBeenCalled();
    });
    it('rejects invalid body', async () => { contract('post',422,await req('post').send({...input,id})); expect(query).not.toHaveBeenCalled(); });
    it('rejects invalid UUID', async () => { contract('delete',422,await req('delete','/bad')); expect(query).not.toHaveBeenCalled(); });
    it('reports duplicate names', async () => { query.mockRejectedValueOnce(fail('23505')); contract('post',409,await req('post').send(input)); });
    it('protects referenced rows', async () => { query.mockRejectedValueOnce(fail('23503')); contract('delete',409,await req('delete','/'+id)); });
    it('reports missing rows', async () => { query.mockResolvedValueOnce({rows:[]}); contract('patch',404,await req('patch','/'+id).send({nombre:'Nuevo'})); });
    it('does not expose database errors', async () => { query.mockRejectedValueOnce(fail('unexpected')); const res = await req('get'); contract('get',500,res); expect(res.text).not.toContain('private'); });
  });
}
