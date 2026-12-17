import { describe, it, expect, vi } from 'vitest';
import authService from '../services/authService.js';
import supabaseAuth from '../services/supabaseAuth.js';

const id = '48000000-0000-4000-8000-000000000001';
const env = { ADMIN_USER_ID: id, SUPABASE_URL: 'https://example.supabase.co', SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test' };
function setup(overrides = {}) {
  const user = { id, is_anonymous: false, email_confirmed_at: '2026-01-01', ...overrides };
  const session = { user, access_token: 'access', refresh_token: 'refresh' };
  const auth = { signInWithPassword: vi.fn().mockResolvedValue({ data: { user, session }, error: null }), signOut: vi.fn().mockResolvedValue({ error: null }) };
  return { auth, service: authService.createService({ env, clientFactory: () => ({ auth }) }) };
}
describe('Supabase Auth', () => {
  it('configura cliente sin persistencia ni renovacion automatica', () => {
    const factory = vi.fn();
    supabaseAuth.createAuthClient(env, factory);
    expect(factory).toHaveBeenCalledWith(env.SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
  });
  it('rechaza clave privilegiada', () => {
    expect(() => supabaseAuth.createAuthClient({ ...env, SUPABASE_PUBLISHABLE_KEY: 'sb_secret_test' })).toThrow('Invalid Auth configuration');
  });
  it('rechaza URL no HTTPS', () => {
    expect(() => supabaseAuth.createAuthClient({ ...env, SUPABASE_URL: 'http://example.supabase.co' })).toThrow();
  });
  it('autentica administrador sin modificar password', async () => {
    const { service, auth } = setup();
    expect(await service.authenticate(' admin@example.com ', ' pass ')).toMatchObject({ userId: id });
    expect(auth.signInWithPassword).toHaveBeenCalledWith({ email: 'admin@example.com', password: ' pass ' });
  });
  it.each([{ id: 'other' }, { is_anonymous: true }, { email_confirmed_at: null }])('rechaza identidad no autorizada %j', async (override) => {
    const { service, auth } = setup(override);
    await expect(service.authenticate('a@b.co', 'pass')).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
    expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
  });
  it('rechaza credenciales invalidas', async () => {
    const { service, auth } = setup();
    auth.signInWithPassword.mockResolvedValue({ error: { code: 'invalid_credentials', message: 'private' } });
    await expect(service.authenticate('a@b.co', 'bad')).rejects.toMatchObject({ code: 'AUTH_REQUIRED', message: 'AUTH_REQUIRED' });
  });
  it('falla cerrado ante error de red', async () => {
    const { service, auth } = setup();
    auth.signInWithPassword.mockRejectedValue(new Error('private'));
    await expect(service.authenticate('a@b.co', 'pass')).rejects.toMatchObject({ code: 'AUTH_UNAVAILABLE', message: 'AUTH_UNAVAILABLE' });
  });
  it('rechaza respuesta sin sesion', async () => {
    const { service, auth } = setup();
    auth.signInWithPassword.mockResolvedValue({ data: {}, error: null });
    await expect(service.authenticate('a@b.co', 'pass')).rejects.toMatchObject({ code: 'AUTH_UNAVAILABLE' });
  });
  it('rechaza entrada vacia antes de llamar proveedor', async () => {
    const { service, auth } = setup();
    await expect(service.authenticate('', 'pass')).rejects.toMatchObject({ code: 'AUTH_REQUIRED' });
    expect(auth.signInWithPassword).not.toHaveBeenCalled();
  });
  it('rechaza configuracion sin administrador', async () => {
    const factory = vi.fn();
    const service = authService.createService({ env: {}, clientFactory: factory });
    await expect(service.authenticate('a@b.co', 'pass')).rejects.toMatchObject({ code: 'AUTH_CONFIGURATION' });
    expect(factory).not.toHaveBeenCalled();
  });
});
