async function request(method, data, signal) {
  const response = await fetch('/api/admin/profile', {
    method, credentials: 'same-origin', cache: 'no-store', signal,
    ...(data === undefined ? {} : {
      headers: { 'Content-Type': 'application/json', 'X-Portfolio-CSRF': '1' },
      body: JSON.stringify(data)
    })
  });
  if (response.status === 404 && method === 'GET') return null;
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw Object.assign(new Error('PROFILE_REQUEST_FAILED'), {
      status: response.status, details: Array.isArray(body?.details) ? body.details : []
    });
  }
  return response.json();
}

export const getProfile = signal => request('GET', undefined, signal);
export const createProfile = data => request('POST', data);
export const updateProfile = data => request('PATCH', data);
