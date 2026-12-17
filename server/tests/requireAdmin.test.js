import { describe, it, expect, vi } from 'vitest';
const { createRequireAdmin } = require('../middleware/requireAdmin');
function setup() {
  const service = {me:vi.fn().mockResolvedValue({userId:'admin'})};
  const req = {headers:{cookie:'portfolio_session=opaque'}};
  const res = {set:vi.fn()};
  const next = vi.fn();
  return {service,req,res,next,guard:createRequireAdmin({service})};
}
describe('require admin',()=>{
  it('attaches verified identity and continues',async()=>{
    const {service,req,res,next,guard}=setup();
    await guard(req,res,next);
    expect(service.me).toHaveBeenCalledWith('opaque');
    expect(req.admin).toEqual({userId:'admin'});
    expect(Object.isFrozen(req.admin)).toBe(true);
    expect(next).toHaveBeenCalledWith();
    expect(res.set).toHaveBeenCalledWith('Cache-Control','no-store');
  });
  it.each(['AUTH_REQUIRED','ACCESS_DENIED','AUTH_UNAVAILABLE'])('rejects %s without attaching identity',async code=>{
    const {service,req,res,next,guard}=setup();
    const error=Object.assign(new Error(code),{code});
    service.me.mockRejectedValue(error);
    await guard(req,res,next);
    expect(req.admin).toBeUndefined();
    expect(next).toHaveBeenCalledExactlyOnceWith(error);
  });
  it('does not accept identity supplied by request body',async()=>{
    const {service,req,res,next,guard}=setup();
    req.headers={};
    req.body={userId:'admin'};
    const error=Object.assign(new Error('AUTH_REQUIRED'),{code:'AUTH_REQUIRED'});
    service.me.mockRejectedValue(error);
    await guard(req,res,next);
    expect(service.me).toHaveBeenCalledWith(undefined);
    expect(req.admin).toBeUndefined();
    expect(next).toHaveBeenCalledWith(error);
  });
});
