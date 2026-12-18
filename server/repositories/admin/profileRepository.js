// Internal administrative repository. Requires an explicitly injected admin pool.
const fields = ['nombre', 'titulo_profesional', 'descripcion', 'email', 'ubicacion', 'foto_perfil_url'];
const required = fields.slice(0, 4);
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function validateId(id) {
  if (typeof id !== 'string' || !uuid.test(id)) throw new Error('Invalid profile ID');
}

function entries(data, creating = false) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Invalid profile data');
  const keys = Object.keys(data);
  if (!keys.length || keys.some(key => !fields.includes(key))) throw new Error('Invalid profile fields');
  if (creating && required.some(key => !Object.hasOwn(data, key))) throw new Error('Missing required profile fields');
  return keys.map(key => {
    const value = data[key];
    if (required.includes(key) ? typeof value !== 'string' || !value.trim() : value !== null && typeof value !== 'string') {
      throw new Error('Invalid profile field: ' + key);
    }
    return [key, value];
  });
}

function createRepository(poolProvider) {
  if (typeof poolProvider !== 'function') throw new Error('Admin pool provider required');
  async function one(sql, params) {
    const result = await poolProvider().query(sql, params);
    return result.rows[0] ?? null;
  }
  async function createProfile(data) {
    const pairs = entries(data, true);
    const columns = pairs.map(([key]) => key).join(', ');
    const placeholders = pairs.map((_, i) => '$' + (i + 1)).join(', ');
    return one('INSERT INTO public.perfiles (' + columns + ') VALUES (' + placeholders + ') RETURNING *', pairs.map(([, value]) => value));
  }
  // Two rows suffice to distinguish an empty, unique or ambiguous profile.
  async function listProfileCandidates() {
    const result = await poolProvider().query('SELECT * FROM public.perfiles ORDER BY id LIMIT 2', []);
    return result.rows;
  }
  async function getProfileById(id) {
    validateId(id);
    return one('SELECT * FROM public.perfiles WHERE id = $1', [id]);
  }
  async function updateProfile(id, data) {
    validateId(id);
    const pairs = entries(data);
    const assignments = pairs.map(([key], i) => key + ' = $' + (i + 1)).join(', ');
    return one('UPDATE public.perfiles SET ' + assignments + ' WHERE id = $' + (pairs.length + 1) + ' RETURNING *', [...pairs.map(([, value]) => value), id]);
  }
  async function deleteProfile(id) {
    validateId(id);
    return one('DELETE FROM public.perfiles WHERE id = $1 RETURNING *', [id]);
  }
  return { createProfile, listProfileCandidates, getProfileById, updateProfile, deleteProfile };
}

module.exports = { createRepository };
