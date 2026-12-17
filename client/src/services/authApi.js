async function request(path, body) {
  const response = await fetch('/api/' + path, {
    credentials: 'same-origin', cache: 'no-store',
    ...(body === undefined ? {} : {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Portfolio-CSRF': '1' },
      body: JSON.stringify(body)
    })
  });
  if (!response.ok) throw Object.assign(new Error('AUTH_REQUEST_FAILED'), { status: response.status });
  return response.status === 204 ? undefined : response.json();
}
export const login = (email, password) => request('auth/login', { email, password });
export const logout = () => request('auth/logout', {});
export const adminSession = () => request('admin/session');
