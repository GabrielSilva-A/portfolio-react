import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRequire } from 'node:module';
import request from 'supertest';
import spec from '../../postman/specs/openapi.json';
const require = createRequire(import.meta.url);
const { createApp } = require('../app');
const { createRouter } = require('../routes/api');
const { check } = require('../scripts/checkResponseSchema');
const origin = 'https://portfolio.example.test';
const id = '43000000-0000-4000-8000-000000000001';
const cookie = 'portfolio_session=' + 'a'.repeat(43);
const path = '/api/admin/profile';
const input = { nombre: 'Ejemplo', titulo_profesional: 'Desarrollador', descripcion: 'Presentación', email: 'test@example.test' };
const row = { ...input, id, ubicacion: null, foto_perfil_url: null, created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z' };
const fail = code => Object.assign(new Error(code), { code });
let app, service, profileService;
beforeEach(() => {
  service = { me: vi.fn(async value => {
    if (value !== cookie.split('=')[1]) throw fail('AUTH_REQUIRED');
    return { userId: id };
  }) };
  profileService = { getProfile: vi.fn(async () => row), createProfile: vi.fn(async data => ({ ...row, ...data })), updateProfile: vi.fn(async data => ({ ...row, ...data })) };
  app = createApp({ router: createRouter({ env: { NODE_ENV: 'production', AUTH_ALLOWED_ORIGIN: origin }, service, profileService }) });
});
function auth(method) { return request(app)[method](path).set('Cookie', cookie); }
function write(method) { return auth(method).set('Origin', origin).set('X-Portfolio-CSRF','1'); }
function contract(method, status, res) {
  expect(res.status).toBe(status);
  expect(res.headers['cache-control']).toBe('no-store');
  expect(res.headers['content-type']).toMatch(/application\/json/);
  check(spec.paths[path][method].responses[status].content['application/json'].schema, res.body);
}
describe('Admin profile HTTP contract', () => {
  it.each(['get','post','patch'])('rejects anonymous %s without calling content service', async method => {
    let req = request(app)[method](path);
    if (method !== 'get') req = req.set('Origin', origin).set('X-Portfolio-CSRF','1').send(input);
    contract(method,401,await req);
    expect(profileService.getProfile).not.toHaveBeenCalled();
    expect(profileService.createProfile).not.toHaveBeenCalled();
    expect(profileService.updateProfile).not.toHaveBeenCalled();
  });
  it('rejects a forbidden identity', async () => {
    service.me.mockRejectedValue(fail('ACCESS_DENIED'));
    contract('get',403,await auth('get'));
    expect(profileService.getProfile).not.toHaveBeenCalled();
  });
  it('reads a profile', async () => {
    const res = await auth('get'); contract('get',200,res); expect(res.body).toEqual(row);
  });
  it('reports an empty database explicitly', async () => {
    profileService.getProfile.mockRejectedValue(fail('RESOURCE_NOT_FOUND'));
    contract('get',404,await auth('get'));
  });
  it('reports ambiguity as 409', async () => {
    profileService.getProfile.mockRejectedValue(fail('RESOURCE_CONFLICT'));
    contract('get',409,await auth('get'));
  });
  it('creates a profile and returns 201', async () => {
    const res = await write('post').send(input); contract('post',201,res);
    expect(res.body).toEqual(row);
    expect(profileService.createProfile).toHaveBeenCalledWith(input);
  });
  it('updates a subset and accepts null to clear optional fields', async () => {
    const data = { ubicacion: null, nombre: 'Nuevo' };
    const res = await write('patch').send(data); contract('patch',200,res);
    expect(res.body.nombre).toBe('Nuevo');
    expect(profileService.updateProfile).toHaveBeenCalledWith(data);
  });
  it.each(['post','patch'])('rejects foreign origin for %s', async method => {
    contract(method,403,await write(method).set('Origin','https://other.example.test').send(input));
    expect(profileService.createProfile).not.toHaveBeenCalled();
    expect(profileService.updateProfile).not.toHaveBeenCalled();
  });
  it('rejects missing CSRF header', async () => {
    contract('patch',403,await auth('patch').set('Origin',origin).send({ nombre: 'Nuevo' }));
    expect(profileService.updateProfile).not.toHaveBeenCalled();
  });
  it('rejects non-JSON mutations', async () => {
    contract('post',400,await write('post').type('form').send(input));
    expect(profileService.createProfile).not.toHaveBeenCalled();
  });
  it.each([{ ...input, id }, { ...input, email: 'bad' }, { ...input, foto_perfil_url: 'javascript:alert(1)' }, { nombre: 'Ejemplo' }])('rejects invalid creation %j', async data => {
    contract('post',422,await write('post').send(data));
    expect(profileService.createProfile).not.toHaveBeenCalled();
  });
  it.each([{}, { perfil_id: id }, { nombre: ' ' }, { updated_at: '2026-01-01' }])('rejects invalid patch %j', async data => {
    contract('patch',422,await write('patch').send(data));
    expect(profileService.updateProfile).not.toHaveBeenCalled();
  });
  it('permits the documented 20000-character description', async () => {
    contract('post',201,await write('post').send({ ...input, descripcion: 'á'.repeat(20000) }));
  });
  it('rejects huge requests without calling the controller', async () => {
    contract('post',413,await write('post').send({ ...input, descripcion: 'x'.repeat(300000) }));
    expect(profileService.createProfile).not.toHaveBeenCalled();
  });
  it('returns a conflict on duplicate create', async () => {
    profileService.createProfile.mockRejectedValue(fail('RESOURCE_CONFLICT'));
    contract('post',409,await write('post').send(input));
  });
  it('returns 404 if the resource is missing during edit', async () => {
    profileService.updateProfile.mockRejectedValue(fail('RESOURCE_NOT_FOUND'));
    contract('patch',404,await write('patch').send({ nombre: 'Nuevo' }));
  });
  it('does not expose dependency errors', async () => {
    profileService.getProfile.mockRejectedValue(new Error('postgres://private'));
    const res = await auth('get');
    contract('get',500,res); expect(res.text).not.toContain('private');
  });
  it('does not expose a delete operation', async () => {
    await auth('delete').expect(404);
  });
  it('rejects extra fields in the response contract', () => {
    expect(() => check(spec.components.schemas.AdminProfile, { ...row, secret: 'private' })).toThrow();
  });
});
