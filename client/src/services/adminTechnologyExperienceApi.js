export async function technologyExperienceRequest(projectId,technologyId,method='GET',data,signal){
 const response=await fetch('/api/admin/projects/'+encodeURIComponent(projectId)+'/technologies/'+encodeURIComponent(technologyId)+'/experience',{
  method,credentials:'same-origin',cache:'no-store',signal,
  ...(method==='GET'?{}:{headers:{'Content-Type':'application/json','X-Portfolio-CSRF':'1'},body:JSON.stringify(method==='DELETE'?{}:data)})
 });
 if(method==='GET'&&response.status===404)return null;
 if(!response.ok)throw Object.assign(new Error('EXPERIENCE_REQUEST_FAILED'),{status:response.status});
 return response.status===204?null:response.json();
}
