import {describe,it,expect,vi} from 'vitest';
import repository from '../repositories/publicDocumentRepository.js';
const profile='aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa';
const id='bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb';
function fixture(rows=[]){
 const query=vi.fn().mockResolvedValue({rows});
 const provider=vi.fn(()=>({query}));
 return {query,provider,repo:repository.createRepository(provider)};
}
describe('Public document repository',()=>{
 it('returns internal metadata from a scoped parameterized query',async()=>{
  const row={id,ruta_storage:'internal.png',mime_type:'image/png',tamano_bytes:10,hash_sha256:'a'.repeat(64)};
  const {repo,query}=fixture([row]);
  expect(await repo.findPublishedDocument(profile,id)).toEqual(row);
  const [sql,params]=query.mock.calls[0];
  expect(params).toEqual([id,profile]);
  expect(sql).toContain('d.id = $1');
  expect(sql).toContain('e.perfil_id = $2');
  expect(sql).toContain("d.estado = 'DISPONIBLE'");
  expect(sql).toContain('AND d.visible');
  expect(sql).toContain('AND e.visible AND e.visible_trayectoria');
  expect(sql).not.toContain(id);
  expect(sql).not.toContain('SELECT *');
 });
 it('returns null when no authorized row exists',async()=>{
  const {repo}=fixture();expect(await repo.findPublishedDocument(profile,id)).toBeNull();
 });
 it.each(['invalid',null,"' OR 1=1 --"])('rejects invalid document ID %s without querying',async bad=>{
  const {repo,provider}=fixture();expect(await repo.findPublishedDocument(profile,bad)).toBeNull();expect(provider).not.toHaveBeenCalled();
 });
 it('rejects invalid profile configuration before querying',async()=>{
  const {repo,provider}=fixture();await expect(repo.findPublishedDocument('invalid',id)).rejects.toThrow('Invalid profile ID');expect(provider).not.toHaveBeenCalled();
 });
 it('propagates dependency failures to the service',async()=>{
  const {repo,query}=fixture();query.mockRejectedValueOnce(Error('database unavailable'));
  await expect(repo.findPublishedDocument(profile,id)).rejects.toThrow('database unavailable');
 });
});
