import { afterEach, expect, it, vi } from 'vitest';
import { experienceRequest } from '../src/services/adminExperienceApi';

afterEach(() => vi.unstubAllGlobals());

const id = 'a1111111-1111-4111-8111-111111111111';
const input = { organizacion: 'Empresa', puesto: 'Dev', fecha_inicio: '2025-01-01', fecha_finalizacion: null, visible: false, orden: 0 };
const row = { id, ...input };
const headers = { 'Content-Type': 'application/json', 'X-Portfolio-CSRF': '1' };
function mock(response) {
  const fetchMock = vi.fn().mockResolvedValue(response);
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

it('lists experiences with session credentials, no cache and cancellation', async () => {
  const signal = new AbortController().signal;
  const request = mock(Response.json([row]));
  expect(await experienceRequest(undefined, undefined, undefined, signal)).toEqual([row]);
  expect(request).toHaveBeenCalledExactlyOnceWith('/api/admin/experiences', {
    method: 'GET', credentials: 'same-origin', cache: 'no-store', signal
  });
});

it.each([['POST', undefined, 201], ['PATCH', id, 200]])('sends %s JSON with CSRF', async (method, target, status) => {
  const request = mock(Response.json(row, { status }));
  expect(await experienceRequest(method, target, input)).toEqual(row);
  expect(request).toHaveBeenCalledExactlyOnceWith('/api/admin/experiences' + (target ? '/' + target : ''), {
    method, credentials: 'same-origin', cache: 'no-store', signal: undefined, headers, body: JSON.stringify(input)
  });
});

it('deletes with empty JSON and accepts 204 without parsing', async () => {
  const response = new Response(null, { status: 204 });
  const json = vi.spyOn(response, 'json');
  const request = mock(response);
  expect(await experienceRequest('DELETE', id)).toBeNull();
  expect(request).toHaveBeenCalledExactlyOnceWith('/api/admin/experiences/' + id, {
    method: 'DELETE', credentials: 'same-origin', cache: 'no-store', signal: undefined, headers, body: '{}'
  });
  expect(json).not.toHaveBeenCalled();
});

it('encodes identifiers as a single path segment', async () => {
  const request = mock(Response.json(row));
  await experienceRequest('PATCH', 'a/b?c#d', input);
  expect(request.mock.calls[0][0]).toBe('/api/admin/experiences/a%2Fb%3Fc%23d');
});

it.each([400, 401, 403, 404, 409, 413, 422, 500, 503])('preserves HTTP %i and details without retry', async status => {
  const details = ['validation detail'];
  const request = mock(Response.json({ success: false, details }, { status }));
  await expect(experienceRequest('POST', undefined, input)).rejects.toMatchObject({
    message: 'EXPERIENCE_REQUEST_FAILED', status, details
  });
  expect(request).toHaveBeenCalledTimes(1);
});

it('handles non-JSON error responses', async () => {
  mock(new Response('<html>error</html>', { status: 502 }));
  await expect(experienceRequest()).rejects.toMatchObject({ message: 'EXPERIENCE_REQUEST_FAILED', status: 502 });
});

it('does not confirm malformed success responses', async () => {
  mock(new Response('<html>error</html>'));
  await expect(experienceRequest()).rejects.toThrow();
});

it.each(['offline', 'AbortError'])('propagates %s without retry', async name => {
  const error = new Error(name);
  error.name = name;
  const request = vi.fn().mockRejectedValue(error);
  vi.stubGlobal('fetch', request);
  await expect(experienceRequest('POST', undefined, input)).rejects.toBe(error);
  expect(request).toHaveBeenCalledTimes(1);
});
