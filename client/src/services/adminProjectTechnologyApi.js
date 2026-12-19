export async function projectTechnologyRequest(id, method = 'GET', technologyIds, signal) {
  const response = await fetch('/api/admin/projects/' + encodeURIComponent(id) + '/technologies', {
    method, credentials:'same-origin', cache:'no-store', signal,
    ...(method === 'PUT' ? { headers:{'Content-Type':'application/json','X-Portfolio-CSRF':'1'}, body:JSON.stringify({technologyIds}) } : {})
  });
  if (!response.ok) throw Object.assign(new Error('ASSOCIATION_REQUEST_FAILED'), {status:response.status});
  return response.json();
}
