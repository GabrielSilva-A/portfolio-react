const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const fields = ['tecnologia_id','nivel','descripcion','visible','orden'];
function checkId(id) {
  if (typeof id !== 'string' || !uuid.test(id)) throw new Error('Invalid ID');
}
function entries(data, creating = false) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Invalid skill data');
  const keys = Object.keys(data);
  if (!keys.length || keys.some(k => !fields.includes(k))) throw new Error('Invalid skill fields');
  if (creating && ['tecnologia_id','nivel'].some(k => !Object.hasOwn(data,k))) throw new Error('Missing skill fields');
  return keys.map(k => {
    const v = data[k];
    if (k === 'tecnologia_id') checkId(v);
    else if (k === 'nivel' && !['Básico','Intermedio','Avanzado','Experto'].includes(v)) throw new Error('Invalid level');
    else if (k === 'descripcion' && v !== null && typeof v !== 'string') throw new Error('Invalid description');
    else if (k === 'visible' && typeof v !== 'boolean') throw new Error('Invalid visibility');
    else if (k === 'orden' && (!Number.isInteger(v) || v < 0 || v > 2147483647)) throw new Error('Invalid order');
    return [k,v];
  });
}
function createRepository(poolProvider) {
  if (typeof poolProvider !== 'function') throw new Error('Admin pool provider required');
  async function one(sql, params) {
    return (await poolProvider().query(sql,params)).rows[0] ?? null;
  }
  async function createSkill(profileId,data) {
    checkId(profileId);
    const pairs = [['perfil_id',profileId],...entries(data,true)];
    return one('INSERT INTO public.habilidades ('+pairs.map(([k])=>k).join(', ')+') VALUES ('+pairs.map((_,i)=>'$'+(i+1)).join(', ')+') RETURNING *',pairs.map(([,v])=>v));
  }
  async function listSkills(profileId) {
    checkId(profileId);
    return (await poolProvider().query('SELECT * FROM public.habilidades WHERE perfil_id = $1 ORDER BY orden, id',[profileId])).rows;
  }
  async function getSkillById(profileId,id) {
    checkId(profileId); checkId(id);
    return one('SELECT * FROM public.habilidades WHERE perfil_id = $1 AND id = $2',[profileId,id]);
  }
  async function updateSkill(profileId,id,data) {
    checkId(profileId); checkId(id);
    const pairs = entries(data);
    return one('UPDATE public.habilidades SET '+pairs.map(([k],i)=>k+' = $'+(i+3)).join(', ')+' WHERE perfil_id = $1 AND id = $2 RETURNING *',[profileId,id,...pairs.map(([,v])=>v)]);
  }
  async function deleteSkill(profileId,id) {
    checkId(profileId); checkId(id);
    return one('DELETE FROM public.habilidades WHERE perfil_id = $1 AND id = $2 RETURNING *',[profileId,id]);
  }
  return {createSkill,listSkills,getSkillById,updateSkill,deleteSkill};
}
module.exports = {createRepository};
