const { getAdminPool } = require('../config/adminDatabase');
const { createRepository: createProfileRepository } = require('../repositories/admin/profileRepository');
const { createRepository: createExperienceRepository } = require('../repositories/admin/experienceRepository');
const { resolveProfile } = require('./adminProfileService');
const { translateDatabaseError } = require('./databaseErrors');
const { validate, uuid } = require('../validators/schemas');

const fields = ['organizacion','puesto','descripcion','fecha_inicio','fecha_finalizacion','visible','orden'];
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
  return Object.fromEntries(['id',...fields,'precision_inicio','precision_finalizacion','visible_trayectoria','created_at','updated_at'].filter(key=>Object.hasOwn(row,key)).map(key =>
    [key, dateFields.includes(key) ? dateOnly(row[key]) : row[key]]));
}
function validated(data, partial = false, canonical = true) {
  const details = validate('experience', data, { partial, canonical, deferPeriod: partial });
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
function createAdminExperienceService({ poolProvider = getAdminPool } = {}) {
  async function transaction(action, writing = false) {
    let client, discard;
    try {
      client = await poolProvider().connect();
      await client.query('BEGIN ISOLATION LEVEL READ COMMITTED');
      await client.query("SET LOCAL lock_timeout = '5s'");
      // Keep profile resolution stable until the operation commits.
      await client.query('LOCK TABLE public.perfiles IN SHARE MODE');
      const profile = existing(await resolveProfile(createProfileRepository(() => client)));
      // Serialize experience mutations before reading the current state for PATCH.
      if (writing) await client.query('LOCK TABLE public.experiencias IN SHARE ROW EXCLUSIVE MODE');
      const result = await action(createExperienceRepository(() => client), profile.id);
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
  async function listExperiences() {
    return transaction(async (repo, profileId) => (await repo.listExperiences(profileId)).map(dto));
  }
  async function createExperience(data) {
    validated(data);
    return transaction(async (repo, profileId) => dto(existing(await repo.createExperience(profileId,{visible:false,orden:0,...data,fecha_finalizacion:data.fecha_finalizacion??null,precision_inicio:data.precision_inicio??'mes',precision_finalizacion:data.fecha_finalizacion==null?null:(data.precision_finalizacion??'mes'),visible_trayectoria:data.visible_trayectoria??true}))), true);
  }
  async function updateExperience(id,data) {
    validatedId(id); validated(data,true);
    return transaction(async (repo, profileId) => {
      const current = dto(existing(await repo.getExperienceById(profileId,id)));
      const patch={...data};
      // Legacy clients changing both dates retain exact chronological validation.
      if(data.fecha_inicio && data.fecha_finalizacion &&
         data.fecha_inicio!==current.fecha_inicio && data.fecha_finalizacion!==current.fecha_finalizacion &&
         !Object.hasOwn(data,'precision_inicio') && !Object.hasOwn(data,'precision_finalizacion')){
        validated({...Object.fromEntries(fields.map(key=>[key,current[key]])),...data},false,false);
      }
      for(const [date,precision] of [['fecha_inicio','precision_inicio'],['fecha_finalizacion','precision_finalizacion']]){
        if(Object.hasOwn(patch,date)&&!Object.hasOwn(patch,precision)&&patch[date]!==current[date])patch[precision]=patch[date]===null?null:'mes';
      }
      const merged=Object.fromEntries([...fields,'precision_inicio','precision_finalizacion','visible_trayectoria'].filter(key=>Object.hasOwn(current,key)).map(key=>[key,current[key]]));
      const next={...merged,...patch};
      if(!Object.hasOwn(current,'precision_inicio')&&!Object.hasOwn(data,'precision_inicio')&&!Object.hasOwn(data,'precision_finalizacion'))validated({...merged,...data},false,false);
      validated(next,false,false);
      return dto(existing(await repo.updateExperience(profileId,id,patch,{mergedValidated:true})));
    }, true);
  }
  async function deleteExperience(id) {
    validatedId(id);
    return transaction(async (repo, profileId) => { existing(await repo.deleteExperience(profileId,id)); }, true);
  }
  return { listExperiences, createExperience, updateExperience, deleteExperience };
}
module.exports = { createAdminExperienceService };
