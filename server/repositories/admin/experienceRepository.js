const {validate, uuid} = require('../../validators/schemas');
function checkId(id) {
  if (!uuid(id)) throw new Error('Invalid ID');
}
function entries(data, creating = false, deferPeriod = false) {
  if (validate('experience', data, {partial: !creating, canonical:false,deferPeriod}).length) {
    throw new Error('Invalid experience data');
  }
  return Object.entries(data);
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
  async function updateExperience(profileId,id,data,{mergedValidated=false}={}) {
    checkId(profileId); checkId(id);
    const pairs = entries(data,false,mergedValidated);
    return one('UPDATE public.experiencias SET '+pairs.map(([k],i)=>k+' = $'+(i+3)).join(', ')+' WHERE perfil_id = $1 AND id = $2 RETURNING *',[profileId,id,...pairs.map(([,v])=>v)]);
  }
  async function deleteExperience(profileId,id) {
    checkId(profileId); checkId(id);
    return one('DELETE FROM public.experiencias WHERE perfil_id = $1 AND id = $2 RETURNING *',[profileId,id]);
  }
  return {createExperience,listExperiences,getExperienceById,updateExperience,deleteExperience};
}
module.exports = {createRepository};
