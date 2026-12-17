import { describe, it, expect, vi } from 'vitest';
const errorHandler = require('../middlewares/errorHandler');
describe('auth errors', () => {
  it.each([['AUTH_INVALID_INPUT',400],['AUTH_REQUIRED',401],['ACCESS_DENIED',403],['AUTH_RATE_LIMIT',429],['AUTH_CONFIGURATION',500],['AUTH_UNAVAILABLE',503]])('maps %s to %i', (code,status) => {
    const res = {status:vi.fn().mockReturnThis(),json:vi.fn()};
    errorHandler(Object.assign(new Error('private token'),{code}),{},res,vi.fn());
    expect(res.status).toHaveBeenCalledWith(status);
    expect(res.json).toHaveBeenCalledWith({success:false,message:expect.any(String)});
    expect(JSON.stringify(res.json.mock.calls)).not.toContain('private token');
  });
  it('maps oversized request to 413', () => {
    const res = {status:vi.fn().mockReturnThis(),json:vi.fn()};
    errorHandler({type:'entity.too.large'}, {}, res, vi.fn());
    expect(res.status).toHaveBeenCalledWith(413);
  });
});
