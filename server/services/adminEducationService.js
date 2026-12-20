const { getAdminPool } = require('../config/adminDatabase');
const { createRepository: createProfileRepository } = require('../repositories/admin/profileRepository');
const { createRepository: createEducationRepository } = require('../repositories/admin/educationRepository');
const { resolveProfile } = require('./adminProfileService');
const { translateDatabaseError } = require('./databaseErrors');
const { validate, uuid } = require('../validators/schemas');

const fields = ['institucion','titulo','tipo','estado','descripcion','fecha_inicio','fecha_finalizacion','visible','orden'];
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
  const details = validate('education', data, { partial, canonical });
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
function createAdminEducationService({ poolProvider = getAdminPool } = {}) {
  async function transaction(action, writing = false) {
    let client, discard;
    try {
      client = await poolProvider().connect();
      await client.query('BEGIN ISOLATION LEVEL READ COMMITTED');
      await client.query("SET LOCAL lock_timeout = '5s'");
      // Keep profile resolution stable until the operation commits.
      await client.query('LOCK TABLE public.perfiles IN SHARE MODE');
      const profile = existing(await resolveProfile(createProfileRepository(() => client)));
      // Serialize education mutations before reading the current state for PATCH.
      if (writing) await client.query('LOCK TABLE public.educacion IN SHARE ROW EXCLUSIVE MODE');
      const result = await action(createEducationRepository(() => client), profile.id);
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
  async function listEducationRecords() {
    return transaction(async (repo, profileId) => (await repo.listEducationRecords(profileId)).map(dto));
  }
  async function createEducation(data) {
    validated(data);
    const record={visible:false,visible_trayectoria:true,orden:0,descripcion:null,fecha_finalizacion:null,precision_finalizacion:null,...data};
    return transaction(async (repo, profileId) => dto(existing(await repo.createEducation(profileId,record))), true);
  }
  async function updateEducation(id,data) {
    validatedId(id); validated(data,true);
    return transaction(async (repo, profileId) => {
      const current=dto(existing(await repo.getEducationById(profileId,id)));
      const merged=Object.fromEntries([...fields,'precision_inicio','precision_finalizacion','visible_trayectoria'].map(key=>[key,current[key]]));
      validated({...merged,...data},false,false);
      return dto(existing(await repo.updateEducation(profileId,id,data)));
    }, true);
  }
  async function deleteEducation(id) {
    validatedId(id);
    return transaction(async (repo, profileId) => { existing(await repo.deleteEducation(profileId,id)); }, true);
  }
  return { listEducationRecords, createEducation, updateEducation, deleteEducation };
}
module.exports = { createAdminEducationService };
