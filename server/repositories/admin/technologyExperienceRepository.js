const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const texts = ['necesidad','aprendizaje','aplicacion','resultado'];
const fields = [...texts,'visible'];
function checkIds(...ids) {
  if (ids.some(id => typeof id !== 'string' || !uuid.test(id))) throw new Error('Invalid ID');
}
function values(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data) ||
      Object.keys(data).length !== fields.length || fields.some(k => !Object.hasOwn(data,k))) throw new Error('Invalid experience fields');
  if (typeof data.visible !== 'boolean' || texts.some(k => data[k] !== null &&
      (typeof data[k] !== 'string' || [...data[k]].length > 20000 || data[k].includes('\0')))) throw new Error('Invalid experience values');
  if (data.visible && texts.slice(0,3).some(k => !data[k]?.trim())) throw new Error('Incomplete public experience');
  return fields.map(k => data[k]);
}
function createRepository(poolProvider) {
  if (typeof poolProvider !== 'function') throw new Error('Admin pool provider required');
  async function one(sql,params) {
    return (await poolProvider().query(sql,params)).rows[0] ?? null;
  }
  async function getExperience(profileId,projectId,technologyId) {
    checkIds(profileId,projectId,technologyId);
    return one('SELECT e.* FROM public.experiencias_tecnologicas e JOIN public.proyectos p ON p.id = e.proyecto_id WHERE p.perfil_id = $1 AND e.proyecto_id = $2 AND e.tecnologia_id = $3',[profileId,projectId,technologyId]);
  }
  async function replaceExperience(profileId,projectId,technologyId,data) {
    checkIds(profileId,projectId,technologyId);
    return one('INSERT INTO public.experiencias_tecnologicas (proyecto_id, tecnologia_id, necesidad, aprendizaje, aplicacion, resultado, visible) SELECT pt.proyecto_id, pt.tecnologia_id, $4, $5, $6, $7, $8 FROM public.proyecto_tecnologia pt JOIN public.proyectos p ON p.id = pt.proyecto_id WHERE p.perfil_id = $1 AND pt.proyecto_id = $2 AND pt.tecnologia_id = $3 ON CONFLICT (proyecto_id, tecnologia_id) DO UPDATE SET necesidad = EXCLUDED.necesidad, aprendizaje = EXCLUDED.aprendizaje, aplicacion = EXCLUDED.aplicacion, resultado = EXCLUDED.resultado, visible = EXCLUDED.visible RETURNING *',[profileId,projectId,technologyId,...values(data)]);
  }
  async function deleteExperience(profileId,projectId,technologyId) {
    checkIds(profileId,projectId,technologyId);
    return one('DELETE FROM public.experiencias_tecnologicas e USING public.proyectos p WHERE p.id = e.proyecto_id AND p.perfil_id = $1 AND e.proyecto_id = $2 AND e.tecnologia_id = $3 RETURNING e.*',[profileId,projectId,technologyId]);
  }
  return {getExperience,replaceExperience,deleteExperience};
}
module.exports = {createRepository};
