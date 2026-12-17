import { describe, it, expect, vi } from 'vitest';
const { createAuthController } = require('../controllers/authController');
function setup() {
  const service = { login:vi.fn().mockResolvedValue({id:'opaque',userId:'admin',expiresAt:new Date()}), me:vi.fn().mockResolvedValue({userId:'admin'}), logout:vi.fn().mockResolvedValue(undefined) };
  const res = { cookie:vi.fn(),clearCookie:vi.fn(),status:vi.fn().mockReturnThis(),json:vi.fn(),end:vi.fn() };
  const next = vi.fn();
  const req = {body:{email:'admin@example.com',password:'secret'},headers:{cookie:'portfolio_session=opaque'}};
  return {service,res,next,req,controller:createAuthController({service,env:{NODE_ENV:'production'}})};
}
describe('auth controller', () => {
  it('returns only identity and sets cookie', async () => {
    const {controller,req,res,next}=setup();
    await controller.login(req,res,next);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({userId:'admin'});
    expect(res.cookie).toHaveBeenCalledWith('portfolio_session','opaque',expect.objectContaining({httpOnly:true,secure:true}));
    expect(next).not.toHaveBeenCalled();
  });
  it('rejects unexpected fields', async () => {
    const {controller,req,res,next,service}=setup();
    req.body.extra=true;
    await controller.login(req,res,next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({code:'AUTH_INVALID_INPUT'}));
    expect(service.login).not.toHaveBeenCalled();
  });
  it('rejects missing password', async () => {
    const {controller,req,res,next,service}=setup();
    delete req.body.password;
    await controller.login(req,res,next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({code:'AUTH_INVALID_INPUT'}));
    expect(service.login).not.toHaveBeenCalled();
  });
  it('does not set cookie on failed login', async () => {
    const {controller,req,res,next,service}=setup();
    const error=new Error('failed');
    service.login.mockRejectedValue(error);
    await controller.login(req,res,next);
    expect(next).toHaveBeenCalledWith(error);
    expect(res.cookie).not.toHaveBeenCalled();
  });
  it('returns authenticated identity', async () => {
    const {controller,req,res,next,service}=setup();
    await controller.me(req,res,next);
    expect(service.me).toHaveBeenCalledWith('opaque');
    expect(res.json).toHaveBeenCalledWith({userId:'admin'});
  });
  it('revokes before clearing cookie', async () => {
    const {controller,req,res,next,service}=setup();
    await controller.logout(req,res,next);
    expect(service.logout).toHaveBeenCalledWith('opaque');
    expect(res.clearCookie).toHaveBeenCalledOnce();
    expect(res.status).toHaveBeenCalledWith(204);
    expect(res.end).toHaveBeenCalledOnce();
  });
  it('does not report successful logout if revocation fails', async () => {
    const {controller,req,res,next,service}=setup();
    const error=new Error('offline');
    service.logout.mockRejectedValue(error);
    await controller.logout(req,res,next);
    expect(next).toHaveBeenCalledWith(error);
    expect(res.clearCookie).not.toHaveBeenCalled();
    expect(res.status).not.toHaveBeenCalled();
  });
});
