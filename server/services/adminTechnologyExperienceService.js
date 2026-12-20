const { getAdminPool } = require('../config/adminDatabase');
const { createRepository: createProfileRepository } = require('../repositories/admin/profileRepository');
const { createRepository: createExperienceRepository } = require('../repositories/admin/technologyExperienceRepository');
const { resolveProfile } = require('./adminProfileService');
const { translateDatabaseError } = require('./databaseErrors');
const { validate, uuid } = require('../validators/schemas');

const failure = code => Object.assign(new Error(code), { code });
function existing(row) { if (!row) throw failure('RESOURCE_NOT_FOUND'); return row; }
function validatedId(id,field) {
  if (!uuid(id)) throw Object.assign(failure('VALIDATION_FAILED'), { details: [{ field, message:'UUID inválido.' }] });
}
function dto(row) {
  return Object.fromEntries(['proyecto_id','tecnologia_id','necesidad','aprendizaje','aplicacion','resultado','visible','created_at','updated_at'].map(key=>[key,row[key]]));
}
function mapError(error) {
  if (['RESOURCE_NOT_FOUND','RESOURCE_CONFLICT','VALIDATION_FAILED'].includes(error?.code)) return error;
  if (['55P03','40P01','40001'].includes(error?.code)) return failure('RESOURCE_CONFLICT');
  return translateDatabaseError(error);
}
function createAdminTechnologyExperienceService({ poolProvider = getAdminPool } = {}) {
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
  async function getExperience(id,technologyId) {
    validatedId(id,'id'); validatedId(technologyId,'technologyId');
    return transaction(async(client,profileId)=>dto(existing(await createExperienceRepository(()=>client).getExperience(profileId,id,technologyId))));
  }
  async function replaceExperience(id,technologyId,data) {
    validatedId(id,'id'); validatedId(technologyId,'technologyId');
    const details = validate('technologyExperience',data);
    if(details.length) throw Object.assign(failure('VALIDATION_FAILED'),{details});
    return transaction(async(client,profileId)=>dto(existing(await createExperienceRepository(()=>client).replaceExperience(profileId,id,technologyId,data))),true);
  }
  async function deleteExperience(id,technologyId) {
    validatedId(id,'id'); validatedId(technologyId,'technologyId');
    return transaction(async(client,profileId)=>{
      existing(await createExperienceRepository(()=>client).deleteExperience(profileId,id,technologyId));
    },true);
  }
  return {getExperience,replaceExperience,deleteExperience};
}
module.exports = {createAdminTechnologyExperienceService};
