import {describe,it,expect,vi} from 'vitest';
import {EventEmitter} from 'node:events';
import service from '../services/documentLockService.js';
const {lockKey,withDocumentLock}=service;
const id='aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa';
function fixture(acquired=true){
 const client=Object.assign(new EventEmitter(),{query:vi.fn().mockResolvedValueOnce({rows:[{acquired}]}).mockResolvedValueOnce({rows:[{released:true}]}),release:vi.fn()});
 return {client,pool:{connect:vi.fn().mockResolvedValue(client)}};
}
describe('Document advisory locks',()=>{
 it('uses canonical signed bigint keys',()=>{
  expect(lockKey(id)).toBe(lockKey(id.toUpperCase()));
  expect(lockKey(id)).not.toBe(lockKey('bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb'));
  expect(BigInt.asIntN(64,BigInt(lockKey(id))).toString()).toBe(lockKey(id));
 });
 it('rejects invalid IDs before connecting',async()=>{
  const {pool}=fixture();
  await expect(withDocumentLock(pool,'invalid',vi.fn())).rejects.toMatchObject({code:'VALIDATION_FAILED'});
  expect(pool.connect).not.toHaveBeenCalled();
 });
 it('acquires and releases on the same connection',async()=>{
  const {pool,client}=fixture();
  expect(await withDocumentLock(pool,id,async ctx=>{expect(ctx.client).toBe(client);ctx.assertConnected();return 42;})).toBe(42);
  expect(client.query.mock.calls).toEqual([['SELECT pg_try_advisory_lock($1::bigint) AS acquired',[lockKey(id)]],['SELECT pg_advisory_unlock($1::bigint) AS released',[lockKey(id)]]]);
  expect(client.release).toHaveBeenCalledWith(false);
 });
 it('rejects contention without executing operation',async()=>{
  const {pool,client}=fixture(false);const op=vi.fn();
  await expect(withDocumentLock(pool,id,op)).rejects.toMatchObject({code:'RESOURCE_CONFLICT'});
  expect(op).not.toHaveBeenCalled();expect(client.query).toHaveBeenCalledTimes(1);expect(client.release).toHaveBeenCalledWith(false);
 });
 it('unlocks after operation failure',async()=>{
  const {pool,client}=fixture();
  await expect(withDocumentLock(pool,id,async()=>{throw Error('failed');})).rejects.toThrow('failed');
  expect(client.query).toHaveBeenCalledTimes(2);expect(client.release).toHaveBeenCalledWith(false);
 });
 it('discards connection after ambiguous acquisition',async()=>{
  const {pool,client}=fixture();client.query.mockReset().mockRejectedValue(Error('network'));
  await expect(withDocumentLock(pool,id,vi.fn())).rejects.toThrow('network');
  expect(client.release).toHaveBeenCalledWith(true);
 });
 it('discards connection after failed unlock',async()=>{
  const {pool,client}=fixture();client.query.mockReset().mockResolvedValueOnce({rows:[{acquired:true}]}).mockRejectedValueOnce(Error('network'));
  await withDocumentLock(pool,id,async()=>42);
  expect(client.release).toHaveBeenCalledWith(true);
 });
 it('discards connection if unlock returns false',async()=>{
  const {pool,client}=fixture();client.query.mockReset().mockResolvedValueOnce({rows:[{acquired:true}]}).mockResolvedValueOnce({rows:[{released:false}]});
  await withDocumentLock(pool,id,async()=>42);
  expect(client.release).toHaveBeenCalledWith(true);
 });
 it('detects connection loss and does not reuse session',async()=>{
  const {pool,client}=fixture();
  await expect(withDocumentLock(pool,id,async()=>{client.emit('error',Error('lost'));})).rejects.toMatchObject({code:'DATABASE_FAILURE'});
  expect(client.query).toHaveBeenCalledTimes(1);expect(client.release).toHaveBeenCalledWith(true);
 });
});
