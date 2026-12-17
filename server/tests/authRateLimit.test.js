import { describe, it, expect, vi } from 'vitest';
const { createAuthRateLimit } = require('../middleware/authRateLimit');
function setup(options = {}) {
  let time = 1000;
  const guard = createAuthRateLimit({limit:2,windowMs:1000,now:()=>time,...options});
  function call(ip) {
    const next = vi.fn(), res = {set:vi.fn()};
    guard({ip},res,next);
    return {code:next.mock.calls[0][0]?.code,res};
  }
  return {call,advance:ms=>{time+=ms;}};
}
describe('auth rate limit',()=>{
  it('allows requests up to limit and returns retry header',()=>{
    const {call}=setup();
    expect(call('a').code).toBeUndefined();
    expect(call('a').code).toBeUndefined();
    const blocked=call('a');
    expect(blocked.code).toBe('AUTH_RATE_LIMIT');
    expect(blocked.res.set).toHaveBeenCalledWith('Retry-After','1');
  });
  it('isolates IP counters',()=>{
    const {call}=setup();
    call('a');call('a');
    expect(call('b').code).toBeUndefined();
  });
  it('allows requests after window expiry',()=>{
    const {call,advance}=setup();
    call('a');call('a');advance(1000);
    expect(call('a').code).toBeUndefined();
  });
  it('bounds distributed attempts globally',()=>{
    const {call}=setup({globalLimit:2});
    call('a');call('b');
    expect(call('c').code).toBe('AUTH_RATE_LIMIT');
  });
  it('bounds stored keys and recovers expired capacity',()=>{
    const {call,advance}=setup({maxKeys:1});
    call('a');
    expect(call('b').code).toBe('AUTH_RATE_LIMIT');
    advance(1000);
    expect(call('b').code).toBeUndefined();
  });
});
