const { getAdminPool } = require('../config/adminDatabase');
const { createRepository: createCategoryRepository } = require('../repositories/admin/categoryRepository');
const { createRepository: createTechnologyRepository } = require('../repositories/admin/technologyRepository');
const { translateDatabaseError } = require('./databaseErrors');
const { validate, uuid } = require('../validators/schemas');

const failure = code => Object.assign(new Error(code), { code });
function validated(entity, data, partial) {
  const details = validate(entity, data, { partial });
  if (details.length) throw Object.assign(failure('VALIDATION_FAILED'), { details });
  return data;
}
function validatedId(id) {
  if (!uuid(id)) throw Object.assign(failure('VALIDATION_FAILED'), {
    details: [{ field: 'id', message: 'UUID inválido.' }]
  });
  return id;
}
async function execute(action) {
  try { return await action(); }
  catch (error) {
    if (['RESOURCE_NOT_FOUND', 'RESOURCE_CONFLICT', 'VALIDATION_FAILED'].includes(error?.code)) throw error;
    throw translateDatabaseError(error);
  }
}
function createCatalogOperations(entity, repository, suffix, plural, fields) {
  const dto = row => Object.fromEntries(['id', ...fields, 'created_at', 'updated_at'].map(key => [key, row[key]]));
  function existing(row) {
    if (!row) throw failure('RESOURCE_NOT_FOUND');
    return row;
  }
  return {
    ['list' + plural]: () => execute(async () => (await repository['list' + plural]()).map(dto)),
    ['create' + suffix]: data => execute(async () => dto(await repository['create' + suffix](validated(entity, data, false)))),
    ['update' + suffix]: (id, data) => execute(async () => dto(existing(await repository['update' + suffix](validatedId(id), validated(entity, data, true))))),
    ['delete' + suffix]: id => execute(async () => { existing(await repository['delete' + suffix](validatedId(id))); })
  };
}
function createAdminCatalogService({ poolProvider = getAdminPool } = {}) {
  // Each mutation is one atomic SQL statement. Unique indexes and foreign keys
  // enforce integrity even when concurrent requests target the same records.
  return {
    ...createCatalogOperations('category', createCategoryRepository(poolProvider), 'Category', 'Categories', ['nombre', 'descripcion', 'orden']),
    ...createCatalogOperations('technology', createTechnologyRepository(poolProvider), 'Technology', 'Technologies', ['categoria_id', 'nombre', 'descripcion', 'icono', 'sitio_web'])
  };
}
module.exports = { createAdminCatalogService };
