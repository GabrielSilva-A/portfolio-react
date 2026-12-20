export async function experienceRequest(method = 'GET', id, data, signal) {
  const response = await fetch('/api/admin/experiences' + (id ? '/' + encodeURIComponent(id) : ''), {
    method, credentials: 'same-origin', cache: 'no-store', signal,
    ...(method === 'GET' ? {} : { headers: { 'Content-Type': 'application/json', 'X-Portfolio-CSRF': '1' } }),
    ...(method === 'DELETE' ? { body: '{}' } : data === undefined ? {} : { body: JSON.stringify(data) })
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw Object.assign(new Error('EXPERIENCE_REQUEST_FAILED'), { status: response.status, details: body?.details });
  }
  return response.status === 204 ? null : response.json();
}
