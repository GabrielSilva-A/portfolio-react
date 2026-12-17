import { describe, it, expect, vi } from 'vitest';
const { createSessionRepository } = require('../repositories/sessionRepository');
function setup(rows = [], rowCount = rows.length) {
  const query = vi.fn().mockResolvedValue({ rows, rowCount });
  return { query, repo: createSessionRepository(() => ({ query })) };
}
describe('session repository', () => {
  const hash = Buffer.alloc(32, 1);
  it('inserts parameterized data with absolute lifetime cap', async () => {
    const row = { user_id: 'admin' };
    const { repo, query } = setup([row]);
    const encryptedToken = Buffer.alloc(40), expiresAt = new Date();
    expect(await repo.create({ hash, userId: 'admin', encryptedToken, expiresAt })).toEqual(row);
    expect(query).toHaveBeenCalledWith(expect.stringContaining("interval '8 hours'"), [hash, 'admin', encryptedToken, expiresAt]);
  });
  it('returns only active sessions', async () => {
    const row = { user_id: 'admin' };
    const { repo, query } = setup([row]);
    expect(await repo.findActive(hash)).toEqual(row);
    expect(query).toHaveBeenCalledWith(expect.stringContaining("interval '30 minutes'"), [hash]);
    expect(query.mock.calls[0][0]).toContain('expires_at > clock_timestamp()');
  });
  it('returns null for absent sessions', async () => {
    expect(await setup().repo.findActive(hash)).toBeNull();
  });
  it('touches only an active existing row without inserting', async () => {
    const { repo, query } = setup();
    expect(await repo.touch(hash)).toBeNull();
    expect(query.mock.calls[0][0]).toContain('UPDATE');
    expect(query.mock.calls[0][0]).toContain('expires_at > clock_timestamp()');
    expect(query.mock.calls[0][0]).toContain("interval '30 minutes'");
  });
  it('revokes an existing session', async () => {
    const { repo, query } = setup([], 1);
    expect(await repo.revoke(hash)).toBe(true);
    expect(query).toHaveBeenCalledWith(expect.stringContaining('WHERE token_hash = $1'), [hash]);
  });
  it('revocation is idempotent', async () => {
    expect(await setup().repo.revoke(hash)).toBe(false);
  });
  it('cleans expired or inactive sessions', async () => {
    const { repo, query } = setup([], 2);
    expect(await repo.cleanup()).toBe(2);
    expect(query.mock.calls[0][0]).toContain("OR last_seen_at <= clock_timestamp() - interval '30 minutes'");
  });
  it('propagates database failure', async () => {
    const { repo, query } = setup();
    query.mockRejectedValue(new Error('offline'));
    await expect(repo.findActive(hash)).rejects.toThrow('offline');
  });
});
