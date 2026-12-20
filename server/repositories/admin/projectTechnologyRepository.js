const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function check(...ids) {
  if (ids.some(id => typeof id !== 'string' || !uuid.test(id))) throw new Error('Invalid ID');
}
function createRepository(poolProvider) {
  if (typeof poolProvider !== 'function') throw new Error('Admin pool provider required');
  async function listTechnologies(profileId, projectId) {
    check(profileId, projectId);
    return (await poolProvider().query(
      'SELECT pt.* FROM public.proyecto_tecnologia pt JOIN public.proyectos p ON p.id = pt.proyecto_id WHERE p.perfil_id = $1 AND p.id = $2 ORDER BY pt.orden, pt.tecnologia_id',
      [profileId, projectId])).rows;
  }
  function validatedIds(profileId, projectId, technologyIds) {
    check(profileId, projectId);
    if (!Array.isArray(technologyIds)) throw new Error('Invalid technology list');
    check(...technologyIds);
    const ids = technologyIds.map(id => id.toLowerCase());
    if (new Set(ids).size !== ids.length) throw new Error('Duplicate technology');
    return ids;
  }
  async function replaceTechnologiesInTransaction(client, profileId, projectId, technologyIds) {
    const ids = validatedIds(profileId, projectId, technologyIds);

      const project = await client.query('SELECT id FROM public.proyectos WHERE perfil_id = $1 AND id = $2 FOR UPDATE', [profileId, projectId]);
      if (!project.rows.length) {
        return null;
      }
      await client.query('DELETE FROM public.proyecto_tecnologia WHERE proyecto_id = $1 AND NOT (tecnologia_id = ANY($2::uuid[]))', [projectId, ids]);
      const rows = [];
      for (let i = 0; i < ids.length; i++) {
        const result = await client.query('INSERT INTO public.proyecto_tecnologia (proyecto_id, tecnologia_id, orden) VALUES ($1, $2, $3) ON CONFLICT (proyecto_id, tecnologia_id) DO UPDATE SET orden = EXCLUDED.orden RETURNING *', [projectId, ids[i], i]);
        rows.push(result.rows[0]);
      }
      return rows;
  }
  async function replaceTechnologies(profileId, projectId, technologyIds) {
    validatedIds(profileId, projectId, technologyIds);
    const client = await poolProvider().connect();
    let discard = false;
    try {
      await client.query('BEGIN');
      const rows = await replaceTechnologiesInTransaction(client, profileId, projectId, technologyIds);
      await client.query('COMMIT');
      return rows;
    } catch (error) {
      try { await client.query('ROLLBACK'); } catch { discard = true; }
      throw error;
    } finally {
      client.release(discard);
    }
  }
  return { listTechnologies, replaceTechnologies, replaceTechnologiesInTransaction };
}
module.exports = { createRepository };
