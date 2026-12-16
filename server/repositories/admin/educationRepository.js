const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const fields = ['institucion','titulo','descripcion','fecha_inicio','fecha_finalizacion','estado','visible','orden'];
const required = ['institucion','titulo','fecha_inicio','estado'];
function checkId(id) {
  if (typeof id !== 'string' || !uuid.test(id)) throw new Error('Invalid ID');
}
function entries(data, creating = false) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Invalid education data');
  const keys = Object.keys(data);
  if (!keys.length || keys.some(k => !fields.includes(k))) throw new Error('Invalid education fields');
  if (creating && required.some(k => !Object.hasOwn(data,k))) throw new Error('Missing education fields');
  return keys.map(k => {
    const v = data[k];
    let valid;
    if (k === 'fecha_inicio' || k === 'fecha_finalizacion') valid = (k === 'fecha_finalizacion' && v === null) || (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v));
    else if (k === 'estado') valid = ['En curso','Finalizado','Interrumpido'].includes(v);
    else if (k === 'visible') valid = typeof v === 'boolean';
    else if (k === 'orden') valid = Number.isInteger(v) && v >= 0 && v <= 2147483647;
    else if (required.includes(k)) valid = typeof v === 'string' && !!v.trim();
    else valid = v === null || typeof v === 'string';
    if (!valid) throw new Error('Invalid education field: ' + k);
    return [k,v];
  });
}
function createRepository(poolProvider) {
  if (typeof poolProvider !== 'function') throw new Error('Admin pool provider required');
  async function one(sql,params) {
    return (await poolProvider().query(sql,params)).rows[0] ?? null;
  }
  async function createEducation(profileId,data) {
    checkId(profileId);
    const pairs = [['perfil_id',profileId],...entries(data,true)];
    return one('INSERT INTO public.educacion ('+pairs.map(([k])=>k).join(', ')+') VALUES ('+pairs.map((_,i)=>'$'+(i+1)).join(', ')+') RETURNING *',pairs.map(([,v])=>v));
  }
  async function listEducationRecords(profileId) {
    checkId(profileId);
    return (await poolProvider().query('SELECT * FROM public.educacion WHERE perfil_id = $1 ORDER BY orden, id',[profileId])).rows;
  }
  async function getEducationById(profileId,id) {
    checkId(profileId); checkId(id);
    return one('SELECT * FROM public.educacion WHERE perfil_id = $1 AND id = $2',[profileId,id]);
  }
  async function updateEducation(profileId,id,data) {
    checkId(profileId); checkId(id);
    const pairs = entries(data);
    return one('UPDATE public.educacion SET '+pairs.map(([k],i)=>k+' = $'+(i+3)).join(', ')+' WHERE perfil_id = $1 AND id = $2 RETURNING *',[profileId,id,...pairs.map(([,v])=>v)]);
  }
  async function deleteEducation(profileId,id) {
    checkId(profileId); checkId(id);
    return one('DELETE FROM public.educacion WHERE perfil_id = $1 AND id = $2 RETURNING *',[profileId,id]);
  }
  return {createEducation,listEducationRecords,getEducationById,updateEducation,deleteEducation};
}
module.exports = {createRepository};
