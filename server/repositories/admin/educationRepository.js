const { validate, uuid } = require('../../validators/schemas');
function checkId(id) {
  if (!uuid(id)) throw new Error('Invalid ID');
}
function entries(data, creating = false) {
  const details = validate('education', data, {partial: !creating});
  if (details.length) throw Object.assign(new Error('Invalid education data'), {details});
  return Object.entries(data);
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
