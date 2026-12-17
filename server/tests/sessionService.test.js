import { describe, it, expect, vi } from 'vitest';
const { createSessionService } = require('../services/sessionService');
const { createSessionId, hashSessionId, createSessionCrypto } = require('../services/sessionCrypto');
const userId = '48034f1e-1daa-481b-8f7c-5a8ed39f8eb8';
function setup() {
  const env = { ADMIN_USER_ID: userId, AUTH_SESSION_ENCRYPTION_KEY: 'ab'.repeat(32) };
  const id = createSessionId(), hash = hashSessionId(id);
  const user = { id: userId, is_anonymous: false, email_confirmed_at: 'confirmed' };
  const auth = { authenticate: vi.fn().mockResolvedValue({ userId, session: { access_token: 'token', expires_at: Math.floor(Date.now()/1000)+3600 } }) };
  const row = { user_id: userId, expires_at: new Date(Date.now()+3600000) };
  const repository = { create: vi.fn().mockResolvedValue(row), findActive: vi.fn().mockResolvedValue({ ...row, encrypted_token: createSessionCrypto(env).encrypt('token',hash) }), touch: vi.fn().mockResolvedValue(row), revokeAndReturn: vi.fn().mockResolvedValue(null) };
  const getUser = vi.fn().mockResolvedValue({ data: { user }, error: null });
  const remoteLogout = vi.fn().mockResolvedValue(undefined);
  const service = createSessionService({ env, auth, repository, remoteLogout, clientFactory: () => ({ auth: { getUser } }) });
  return { service, auth, repository, getUser, id, env, remoteLogout };
}
describe('session service', () => {
  it('creates an opaque session without returning provider tokens', async () => {
    const { service, repository, env } = setup();
    const result = await service.login('email','password');
    expect(Object.keys(result).sort()).toEqual(['expiresAt','id','userId']);
    const input = repository.create.mock.calls[0][0];
    expect(input.hash).toEqual(hashSessionId(result.id));
    expect(createSessionCrypto(env).decrypt(input.encryptedToken,input.hash)).toBe('token');
  });
  it('rejects expired provider credentials', async () => {
    const { service, auth, repository } = setup();
    auth.authenticate.mockResolvedValue({ userId, session: { access_token:'token', expires_at: 1 } });
    await expect(service.login('email','password')).rejects.toMatchObject({ code:'AUTH_UNAVAILABLE' });
    expect(repository.create).not.toHaveBeenCalled();
  });
  it('rejects persistence failure', async () => {
    const { service, repository } = setup();
    repository.create.mockRejectedValue(new Error('offline'));
    await expect(service.login('email','password')).rejects.toMatchObject({ code:'AUTH_UNAVAILABLE' });
  });
  it('validates identity remotely and updates activity', async () => {
    const { service, id, getUser, repository } = setup();
    expect(await service.me(id)).toEqual({ userId });
    expect(getUser).toHaveBeenCalledWith('token');
    expect(repository.touch).toHaveBeenCalledWith(hashSessionId(id));
  });
  it('rejects invalid and missing sessions', async () => {
    const { service, id, repository } = setup();
    await expect(service.me('bad')).rejects.toMatchObject({ code:'AUTH_REQUIRED' });
    repository.findActive.mockResolvedValue(null);
    await expect(service.me(id)).rejects.toMatchObject({ code:'AUTH_REQUIRED' });
  });
  it('rejects unauthorized identity', async () => {
    const { service, id, getUser, repository } = setup();
    getUser.mockResolvedValue({ data:{user:{id:'other'}},error:null });
    await expect(service.me(id)).rejects.toMatchObject({ code:'ACCESS_DENIED' });
    expect(repository.touch).not.toHaveBeenCalled();
  });
  it('rejects revocation during remote validation', async () => {
    const { service, id, repository } = setup();
    repository.touch.mockResolvedValue(null);
    await expect(service.me(id)).rejects.toMatchObject({ code:'AUTH_REQUIRED' });
  });
  it('fails closed when provider is unavailable', async () => {
    const { service, id, getUser } = setup();
    getUser.mockRejectedValue(new Error('offline'));
    await expect(service.me(id)).rejects.toMatchObject({ code:'AUTH_UNAVAILABLE' });
  });
  it('revokes locally and tolerates absent identifier', async () => {
    const { service, id, repository } = setup();
    await service.logout(undefined);
    expect(repository.revokeAndReturn).not.toHaveBeenCalled();
    await service.logout(id);
    expect(repository.revokeAndReturn).toHaveBeenCalledWith(hashSessionId(id));
  });
  it('revokes locally before remote logout', async () => {
    const { service, id, repository, remoteLogout, env } = setup();
    repository.revokeAndReturn.mockResolvedValue({ encrypted_token: createSessionCrypto(env).encrypt('token', hashSessionId(id)) });
    await service.logout(id);
    expect(remoteLogout).toHaveBeenCalledWith('token');
    expect(repository.revokeAndReturn.mock.invocationCallOrder[0]).toBeLessThan(remoteLogout.mock.invocationCallOrder[0]);
  });
  it('skips remote logout for absent session', async () => {
    const { service, id, remoteLogout } = setup();
    await service.logout(id);
    expect(remoteLogout).not.toHaveBeenCalled();
  });
  it('tolerates remote failure without restoring session', async () => {
    const { service, id, repository, remoteLogout, env } = setup();
    repository.revokeAndReturn.mockResolvedValue({ encrypted_token: createSessionCrypto(env).encrypt('token', hashSessionId(id)) });
    remoteLogout.mockRejectedValue(new Error('offline'));
    await expect(service.logout(id)).resolves.toBeUndefined();
    expect(repository.create).not.toHaveBeenCalled();
  });
  it('reports failed revocation', async () => {
    const { service, id, repository } = setup();
    repository.revokeAndReturn.mockRejectedValue(new Error('offline'));
    await expect(service.logout(id)).rejects.toMatchObject({ code:'AUTH_UNAVAILABLE' });
  });
});
