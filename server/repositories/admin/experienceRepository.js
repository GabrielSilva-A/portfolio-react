const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const fields = ['organizacion','puesto','descripcion','fecha_inicio','fecha_finalizacion','visible','orden'];
const required = ['organizacion','puesto','fecha_inicio'];
function checkId(id) {
  if (typeof id !== 'string' || !uuid.test(id)) throw new Error('Invalid ID');
}
function entries(data, creating = false) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Invalid experience data');
  const keys = Object.keys(data);
  if (!keys.length || keys.some(k => !fields.includes(k))) throw new Error('Invalid experience fields');
  if (creating && required.some(k => !Object.hasOwn(data,k))) throw new Error('Missing experience fields');
  return keys.map(k => {
    const v = data[k];
    let valid;
    if (k === 'fecha_inicio' || k === 'fecha_finalizacion') valid = (k === 'fecha_finalizacion' && v === null) || (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v));
    else if (k === 'visible') valid = typeof v === 'boolean';
    else if (k === 'orden') valid = Number.isInteger(v) && v >= 0 && v <= 2147483647;
    else if (required.includes(k)) valid = typeof v === 'string' && !!v.trim();
    else valid = v === null || typeof v === 'string';
    if (!valid) throw new Error('Invalid experience field: ' + k);
    return [k,v];
  });
}
function createRepository(poolProvider) {
  if (typeof poolProvider !== 'function') throw new Error('Admin pool provider required');
  async function one(sql,params) {
    return (await poolProvider().query(sql,params)).rows[0] ?? null;
  }
  async function createExperience(profileId,data) {
    checkId(profileId);
    const pairs = [['perfil_id',profileId],...entries(data,true)];
    return one('INSERT INTO public.experiencias ('+pairs.map(([k])=>k).join(', ')+') VALUES ('+pairs.map((_,i)=>'$'+(i+1)).join(', ')+') RETURNING *',pairs.map(([,v])=>v));
  }
  async function listExperiences(profileId) {
    checkId(profileId);
    return (await poolProvider().query('SELECT * FROM public.experiencias WHERE perfil_id = $1 ORDER BY orden, id',[profileId])).rows;
  }
  async function getExperienceById(profileId,id) {
    checkId(profileId); checkId(id);
    return one('SELECT * FROM public.experiencias WHERE perfil_id = $1 AND id = $2',[profileId,id]);
  }
  async function updateExperience(profileId,id,data) {
    checkId(profileId); checkId(id);
    const pairs = entries(data);
    return one('UPDATE public.experiencias SET '+pairs.map(([k],i)=>k+' = $'+(i+3)).join(', ')+' WHERE perfil_id = $1 AND id = $2 RETURNING *',[profileId,id,...pairs.map(([,v])=>v)]);
  }
  async function deleteExperience(profileId,id) {
    checkId(profileId); checkId(id);
    return one('DELETE FROM public.experiencias WHERE perfil_id = $1 AND id = $2 RETURNING *',[profileId,id]);
  }
  return {createExperience,listExperiences,getExperienceById,updateExperience,deleteExperience};
}
module.exports = {createRepository};
