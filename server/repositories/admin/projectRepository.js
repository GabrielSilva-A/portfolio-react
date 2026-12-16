const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const fields = ['titulo','slug','descripcion_corta','descripcion_completa','problema_resuelto','solucion_implementada','rol_desempenado','github_url','demo_url','imagen_portada_url','fecha_inicio','fecha_finalizacion','estado','publicado','destacado','orden'];
function checkId(id) {
  if (typeof id !== 'string' || !uuid.test(id)) throw new Error('Invalid ID');
}
function entries(data, creating = false) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Invalid project data');
  const keys = Object.keys(data);
  if (!keys.length || keys.some(k => !fields.includes(k))) throw new Error('Invalid project fields');
  if (creating && ['titulo','slug'].some(k => !Object.hasOwn(data,k))) throw new Error('Missing project fields');
  return keys.map(k => {
    const v = data[k];
    let valid;
    if (k === 'titulo') valid = typeof v === 'string' && !!v.trim();
    else if (k === 'slug') valid = typeof v === 'string' && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(v);
    else if (k === 'estado') valid = ['Planificado','En desarrollo','Finalizado'].includes(v);
    else if (['publicado','destacado'].includes(k)) valid = typeof v === 'boolean';
    else if (k === 'orden') valid = Number.isInteger(v) && v >= 0 && v <= 2147483647;
    else if (['fecha_inicio','fecha_finalizacion'].includes(k)) valid = v === null || (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v));
    else valid = v === null || typeof v === 'string';
    if (!valid) throw new Error('Invalid project field: ' + k);
    return [k,v];
  });
}
function createRepository(poolProvider) {
  if (typeof poolProvider !== 'function') throw new Error('Admin pool provider required');
  async function one(sql, params) {
    return (await poolProvider().query(sql, params)).rows[0] ?? null;
  }
  async function createProject(profileId, data) {
    checkId(profileId);
    const pairs = [['perfil_id',profileId], ...entries(data,true)];
    return one('INSERT INTO public.proyectos (' + pairs.map(([k])=>k).join(', ') + ') VALUES (' + pairs.map((_,i)=>'$'+(i+1)).join(', ') + ') RETURNING *', pairs.map(([,v])=>v));
  }
  async function listProjects(profileId) {
    checkId(profileId);
    return (await poolProvider().query('SELECT * FROM public.proyectos WHERE perfil_id = $1 ORDER BY orden, id',[profileId])).rows;
  }
  async function getProjectById(profileId,id) {
    checkId(profileId); checkId(id);
    return one('SELECT * FROM public.proyectos WHERE perfil_id = $1 AND id = $2',[profileId,id]);
  }
  async function updateProject(profileId,id,data) {
    checkId(profileId); checkId(id);
    const pairs = entries(data);
    return one('UPDATE public.proyectos SET ' + pairs.map(([k],i)=>k+' = $'+(i+3)).join(', ') + ' WHERE perfil_id = $1 AND id = $2 RETURNING *',[profileId,id,...pairs.map(([,v])=>v)]);
  }
  async function deleteProject(profileId,id) {
    checkId(profileId); checkId(id);
    return one('DELETE FROM public.proyectos WHERE perfil_id = $1 AND id = $2 RETURNING *',[profileId,id]);
  }
  return {createProject,listProjects,getProjectById,updateProject,deleteProject};
}
module.exports = {createRepository};
