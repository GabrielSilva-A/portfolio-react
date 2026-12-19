const { getAdminPool } = require('../config/adminDatabase');
const { createRepository: createProfileRepository } = require('../repositories/admin/profileRepository');
const { createRepository: createProjectRepository } = require('../repositories/admin/projectRepository');
const { resolveProfile } = require('./adminProfileService');
const { translateDatabaseError } = require('./databaseErrors');
const { validate, uuid } = require('../validators/schemas');

const fields = ['titulo','slug','descripcion_corta','descripcion_completa','problema_resuelto',
  'solucion_implementada','rol_desempenado','github_url','demo_url','imagen_portada_url',
  'fecha_inicio','fecha_finalizacion','estado','publicado','destacado','orden'];
const dateFields = ['fecha_inicio','fecha_finalizacion'];
const failure = code => Object.assign(new Error(code), { code });
function existing(row) {
  if (!row) throw failure('RESOURCE_NOT_FOUND');
  return row;
}
function dateOnly(value) {
  if (value instanceof Date) {
    // pg parses DATE as local midnight, not a UTC instant.
    return [String(value.getFullYear()).padStart(4,'0'), String(value.getMonth()+1).padStart(2,'0'), String(value.getDate()).padStart(2,'0')].join('-');
  }
  return value;
}
function dto(row) {
  return Object.fromEntries(['id',...fields,'created_at','updated_at'].map(key =>
    [key, dateFields.includes(key) ? dateOnly(row[key]) : row[key]]));
}
function validated(data, partial = false) {
  const details = validate('project', data, { partial });
  if (details.length) throw Object.assign(failure('VALIDATION_FAILED'), { details });
  return data;
}
function validatedId(id) {
  if (!uuid(id)) throw Object.assign(failure('VALIDATION_FAILED'), { details: [{ field:'id', message:'UUID inválido.' }] });
  return id;
}
function mapError(error) {
  if (['RESOURCE_NOT_FOUND','RESOURCE_CONFLICT','VALIDATION_FAILED'].includes(error?.code)) return error;
  if (['55P03','40P01','40001'].includes(error?.code)) return failure('RESOURCE_CONFLICT');
  return translateDatabaseError(error);
}
function createAdminProjectService({ poolProvider = getAdminPool } = {}) {
  async function transaction(action, writing = false) {
    let client, discard;
    try {
      client = await poolProvider().connect();
      await client.query('BEGIN ISOLATION LEVEL READ COMMITTED');
      await client.query("SET LOCAL lock_timeout = '5s'");
      // Keep profile resolution stable until the operation commits.
      await client.query('LOCK TABLE public.perfiles IN SHARE MODE');
      const profile = existing(await resolveProfile(createProfileRepository(() => client)));
      // Serialize project mutations before reading the current state for PATCH.
      if (writing) await client.query('LOCK TABLE public.proyectos IN SHARE ROW EXCLUSIVE MODE');
      const result = await action(createProjectRepository(() => client), profile.id);
      await client.query('COMMIT');
      return result;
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
  async function listProjects() {
    return transaction(async (repo, profileId) => (await repo.listProjects(profileId)).map(dto));
  }
  async function createProject(data) {
    validated(data);
    return transaction(async (repo, profileId) => dto(existing(await repo.createProject(profileId,data))), true);
  }
  async function updateProject(id,data) {
    validatedId(id); validated(data,true);
    return transaction(async (repo, profileId) => {
      const current = dto(existing(await repo.getProjectById(profileId,id)));
      const merged = Object.fromEntries(fields.map(key => [key,current[key]]));
      validated({...merged,...data});
      return dto(existing(await repo.updateProject(profileId,id,data)));
    }, true);
  }
  async function deleteProject(id) {
    validatedId(id);
    return transaction(async (repo, profileId) => { existing(await repo.deleteProject(profileId,id)); }, true);
  }
  return { listProjects, createProject, updateProject, deleteProject };
}
module.exports = { createAdminProjectService };
