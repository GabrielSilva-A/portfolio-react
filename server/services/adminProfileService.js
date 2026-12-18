const { getAdminPool } = require('../config/adminDatabase');
const { createRepository } = require('../repositories/admin/profileRepository');
const { translateDatabaseError } = require('./databaseErrors');
const { validate } = require('../validators/schemas');

const fields = ['id', 'nombre', 'titulo_profesional', 'descripcion', 'email',
  'ubicacion', 'foto_perfil_url', 'created_at', 'updated_at'];
const failure = code => Object.assign(new Error(code), { code });
const dto = row => Object.fromEntries(fields.map(key => [key, row[key]]));

async function resolveProfile(repository) {
  const rows = await repository.listProfileCandidates();
  if (rows.length > 1) throw failure('RESOURCE_CONFLICT');
  return rows[0] ?? null;
}

function validated(data, partial) {
  const details = validate('profile', data, { partial });
  if (details.length) throw Object.assign(failure('VALIDATION_FAILED'), { details });
  return data;
}

function mapError(error) {
  if (['RESOURCE_NOT_FOUND', 'RESOURCE_CONFLICT', 'VALIDATION_FAILED'].includes(error?.code)) return error;
  if (error?.code === '55P03') return failure('RESOURCE_CONFLICT');
  return translateDatabaseError(error);
}

function createAdminProfileService({ poolProvider = getAdminPool } = {}) {
  const repository = createRepository(poolProvider);

  // The table is tiny and only has one CMS-managed row. Serialize mutations
  // before resolving the profile; the lock also excludes ordinary SQL writes.
  async function mutate(action) {
    let client, discard;
    try {
      client = await poolProvider().connect();
      await client.query('BEGIN ISOLATION LEVEL READ COMMITTED');
      await client.query("SET LOCAL lock_timeout = '5s'");
      await client.query('LOCK TABLE public.perfiles IN SHARE ROW EXCLUSIVE MODE');
      const result = await action(createRepository(() => client));
      await client.query('COMMIT');
      return dto(result);
    } catch (error) {
      if (client) {
        try { await client.query('ROLLBACK'); }
        catch (rollbackError) { discard = rollbackError; }
      }
      throw mapError(error);
    } finally {
      if (client) client.release(discard);
    }
  }

  async function getProfile() {
    try {
      const row = await resolveProfile(repository);
      if (!row) throw failure('RESOURCE_NOT_FOUND');
      return dto(row);
    } catch (error) { throw mapError(error); }
  }

  async function createProfile(data) {
    validated(data, false);
    return mutate(async repo => {
      if (await resolveProfile(repo)) throw failure('RESOURCE_CONFLICT');
      return repo.createProfile(data);
    });
  }

  async function updateProfile(data) {
    validated(data, true);
    return mutate(async repo => {
      const current = await resolveProfile(repo);
      if (!current) throw failure('RESOURCE_NOT_FOUND');
      const row = await repo.updateProfile(current.id, data);
      if (!row) throw failure('RESOURCE_NOT_FOUND');
      return row;
    });
  }

  return { getProfile, createProfile, updateProfile };
}

module.exports = { createAdminProfileService, resolveProfile };
