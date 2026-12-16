const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const fields = ['plataforma','url','icono','visible','orden'];
const required = ['plataforma','url'];
function checkId(id) {
  if (typeof id !== 'string' || !uuid.test(id)) throw new Error('Invalid ID');
}
function entries(data, creating = false) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Invalid social link data');
  const keys = Object.keys(data);
  if (!keys.length || keys.some(k => !fields.includes(k))) throw new Error('Invalid social link fields');
  if (creating && required.some(k => !Object.hasOwn(data,k))) throw new Error('Missing social link fields');
  return keys.map(k => {
    const v = data[k];
    let valid;
    if (k === 'url') {
      try { valid = typeof v === 'string' && ['https:', 'http:'].includes(new URL(v).protocol); } catch { valid = false; }
    } else if (k === 'visible') valid = typeof v === 'boolean';
    else if (k === 'orden') valid = Number.isInteger(v) && v >= 0 && v <= 2147483647;
    else if (required.includes(k)) valid = typeof v === 'string' && !!v.trim();
    else valid = v === null || typeof v === 'string';
    if (!valid) throw new Error('Invalid social link field: ' + k);
    return [k,v];
  });
}
function createRepository(poolProvider) {
  if (typeof poolProvider !== 'function') throw new Error('Admin pool provider required');
  async function one(sql,params) {
    return (await poolProvider().query(sql,params)).rows[0] ?? null;
  }
  async function createSocialLink(profileId,data) {
    checkId(profileId);
    const pairs = [['perfil_id',profileId],...entries(data,true)];
    return one('INSERT INTO public.redes_sociales ('+pairs.map(([k])=>k).join(', ')+') VALUES ('+pairs.map((_,i)=>'$'+(i+1)).join(', ')+') RETURNING *',pairs.map(([,v])=>v));
  }
  async function listSocialLinks(profileId) {
    checkId(profileId);
    return (await poolProvider().query('SELECT * FROM public.redes_sociales WHERE perfil_id = $1 ORDER BY orden, id',[profileId])).rows;
  }
  async function getSocialLinkById(profileId,id) {
    checkId(profileId); checkId(id);
    return one('SELECT * FROM public.redes_sociales WHERE perfil_id = $1 AND id = $2',[profileId,id]);
  }
  async function updateSocialLink(profileId,id,data) {
    checkId(profileId); checkId(id);
    const pairs = entries(data);
    return one('UPDATE public.redes_sociales SET '+pairs.map(([k],i)=>k+' = $'+(i+3)).join(', ')+' WHERE perfil_id = $1 AND id = $2 RETURNING *',[profileId,id,...pairs.map(([,v])=>v)]);
  }
  async function deleteSocialLink(profileId,id) {
    checkId(profileId); checkId(id);
    return one('DELETE FROM public.redes_sociales WHERE perfil_id = $1 AND id = $2 RETURNING *',[profileId,id]);
  }
  return {createSocialLink,listSocialLinks,getSocialLinkById,updateSocialLink,deleteSocialLink};
}
module.exports = {createRepository};
