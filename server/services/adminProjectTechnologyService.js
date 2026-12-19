const { getAdminPool } = require('../config/adminDatabase');
const { createRepository: createProfileRepository } = require('../repositories/admin/profileRepository');
const { createRepository: createProjectRepository } = require('../repositories/admin/projectRepository');
const { createRepository: createAssociationRepository } = require('../repositories/admin/projectTechnologyRepository');
const { resolveProfile } = require('./adminProfileService');
const { translateDatabaseError } = require('./databaseErrors');
const { validate, uuid } = require('../validators/schemas');

const failure = code => Object.assign(new Error(code), { code });
function existing(row) { if (!row) throw failure('RESOURCE_NOT_FOUND'); return row; }
function validatedId(id) {
  if (!uuid(id)) throw Object.assign(failure('VALIDATION_FAILED'), { details: [{ field:'id', message:'UUID inválido.' }] });
}
function dto(row) {
  return Object.fromEntries(['proyecto_id','tecnologia_id','orden','created_at','updated_at'].map(key=>[key,row[key]]));
}
function mapError(error) {
  if (['RESOURCE_NOT_FOUND','RESOURCE_CONFLICT','VALIDATION_FAILED'].includes(error?.code)) return error;
  if (['55P03','40P01','40001'].includes(error?.code)) return failure('RESOURCE_CONFLICT');
  return translateDatabaseError(error);
}
function createAdminProjectTechnologyService({ poolProvider = getAdminPool } = {}) {
  async function transaction(action, writing = false) {
    let client, discard;
    try {
      client = await poolProvider().connect();
      await client.query('BEGIN ISOLATION LEVEL READ COMMITTED');
      await client.query("SET LOCAL lock_timeout = '5s'");
      await client.query('LOCK TABLE public.perfiles IN SHARE MODE');
      const profile = existing(await resolveProfile(createProfileRepository(()=>client)));
      // Same lock order as project service; keep existence and associations stable.
      await client.query(writing ? 'LOCK TABLE public.proyectos IN SHARE ROW EXCLUSIVE MODE' : 'LOCK TABLE public.proyectos IN SHARE MODE');
      const result = await action(client, profile.id);
      await client.query('COMMIT');
      return result;
    } catch(error) {
      if(client) { try { await client.query('ROLLBACK'); } catch(rollbackError) { discard = rollbackError; } }
      throw mapError(error);
    } finally { if(client) client.release(discard); }
  }
  async function listTechnologies(id) {
    validatedId(id);
    return transaction(async(client,profileId)=>{
      existing(await createProjectRepository(()=>client).getProjectById(profileId,id));
      return (await createAssociationRepository(()=>client).listTechnologies(profileId,id)).map(dto);
    });
  }
  async function replaceTechnologies(id,data) {
    validatedId(id);
    const details = validate('projectTechnology',data);
    if(details.length) throw Object.assign(failure('VALIDATION_FAILED'),{details});
    return transaction(async(client,profileId)=>{
      const repo = createAssociationRepository(()=>client);
      return existing(await repo.replaceTechnologiesInTransaction(client,profileId,id,data.technologyIds)).map(dto);
    },true);
  }
  return { listTechnologies, replaceTechnologies };
}
module.exports = { createAdminProjectTechnologyService };
