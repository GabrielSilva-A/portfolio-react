// Internal helper: configuration is defined by repository modules, never by HTTP input.
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function validateId(id) {
  if (typeof id !== 'string' || !uuid.test(id)) throw new Error('Invalid ID');
}
function createCrudRepository(poolProvider, { table, fields, required, order }) {
  if (typeof poolProvider !== 'function') throw new Error('Admin pool provider required');
  const target = 'public.' + table;
  function entries(data, creating = false) {
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Invalid data');
    const keys = Object.keys(data);
    if (!keys.length || keys.some(key => !fields.includes(key))) throw new Error('Invalid fields');
    if (creating && required.some(key => !Object.hasOwn(data, key))) throw new Error('Missing required fields');
    return keys.map(key => {
      const value = data[key];
      if (key === 'categoria_id') validateId(value);
      else if (key === 'orden') {
        if (!Number.isInteger(value) || value < 0 || value > 2147483647) throw new Error('Invalid order');
      } else if (required.includes(key) ? typeof value !== 'string' || !value.trim() : value !== null && typeof value !== 'string') {
        throw new Error('Invalid field: ' + key);
      }
      return [key, value];
    });
  }
  async function one(sql, params) {
    return (await poolProvider().query(sql, params)).rows[0] ?? null;
  }
  async function create(data) {
    const pairs = entries(data, true);
    return one('INSERT INTO ' + target + ' (' + pairs.map(([key]) => key).join(', ') + ') VALUES (' + pairs.map((_, i) => '$' + (i + 1)).join(', ') + ') RETURNING *', pairs.map(([, value]) => value));
  }
  async function getById(id) {
    validateId(id);
    return one('SELECT * FROM ' + target + ' WHERE id = $1', [id]);
  }
  async function list() {
    return (await poolProvider().query('SELECT * FROM ' + target + ' ORDER BY ' + order, [])).rows;
  }
  async function update(id, data) {
    validateId(id);
    const pairs = entries(data);
    return one('UPDATE ' + target + ' SET ' + pairs.map(([key], i) => key + ' = $' + (i + 1)).join(', ') + ' WHERE id = $' + (pairs.length + 1) + ' RETURNING *', [...pairs.map(([, value]) => value), id]);
  }
  async function remove(id) {
    validateId(id);
    return one('DELETE FROM ' + target + ' WHERE id = $1 RETURNING *', [id]);
  }
  return { create, getById, list, update, remove };
}
module.exports = { createCrudRepository };
