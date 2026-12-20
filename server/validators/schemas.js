const uuid = v => typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const str = (max=20000, nonblank=false) => v => typeof v==='string' && !v.includes('\0') && [...v].length<=max && (!nonblank || !!v.trim());
const required = max => str(max,true);
const nullable = rule => v => v===null || rule(v);
const choice = (...values) => v => values.includes(v);
const bool = v => typeof v==='boolean';
const order = v => Number.isInteger(v) && v>=0 && v<=2147483647;
const date = v => {
  if(typeof v!=='string' || !/^\d{4}-\d{2}-\d{2}$/.test(v) || v.startsWith('0000')) return false;
  const d = new Date(v+'T00:00:00Z');
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0,10)===v;
};
const url = v => {
  if(!str(2048,true)(v) || !/^https?:\/\//i.test(v) || /\s/.test(v)) return false;
  try { const u=new URL(v); return !!u.hostname && !u.username && !u.password; } catch { return false; }
};
const email = v => required(254)(v) && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
const optionalText = nullable(str());
const optionalUrl = nullable(url);
const visibility = {visible:bool,orden:order};
const dates = {fecha_inicio:date,fecha_finalizacion:nullable(date)};
const schemas = {
 contact: [{name:v=>required(100)(v)&&!/[\r\n]/.test(v),email:v=>email(v)&&!/[<>,;:"()\\]/.test(v),subject:v=>str(200)(v)&&!/[\r\n]/.test(v),message:required(5000)},['name','email','message']],
 profile: [{nombre:required(100),titulo_profesional:required(150),descripcion:required(20000),email,ubicacion:nullable(str(150)),foto_perfil_url:optionalUrl},['nombre','titulo_profesional','descripcion','email']],
 category: [{nombre:required(100),descripcion:optionalText,orden:order},['nombre']],
 technology: [{categoria_id:uuid,nombre:required(100),descripcion:optionalText,icono:nullable(str(150)),sitio_web:optionalUrl},['categoria_id','nombre']],
 project: [{titulo:required(150),slug:v=>required(160)(v)&&/^[a-z0-9]+(-[a-z0-9]+)*$/.test(v),descripcion_corta:nullable(str(300)),descripcion_completa:optionalText,problema_resuelto:optionalText,solucion_implementada:optionalText,rol_desempenado:optionalText,github_url:optionalUrl,demo_url:optionalUrl,imagen_portada_url:optionalUrl,fecha_inicio:nullable(date),fecha_finalizacion:nullable(date),estado:choice('Planificado','En desarrollo','Finalizado'),publicado:bool,destacado:bool,orden:order},['titulo','slug']],
 skill: [{tecnologia_id:uuid,nivel:choice('Básico','Intermedio','Avanzado','Experto'),descripcion:optionalText,...visibility},['tecnologia_id','nivel']],
 experience: [{organizacion:required(150),puesto:required(150),descripcion:optionalText,...dates,...visibility},['organizacion','puesto','fecha_inicio']],
 education: [{institucion:required(150),titulo:required(150),descripcion:optionalText,...dates,estado:choice('En curso','Finalizado','Interrumpido'),...visibility},['institucion','titulo','fecha_inicio','estado']],
 socialLink: [{plataforma:required(100),url,icono:nullable(str(150)),...visibility},['plataforma','url']],
 technologyExperience: [{necesidad:optionalText,aprendizaje:optionalText,aplicacion:optionalText,resultado:optionalText,visible:bool},['necesidad','aprendizaje','aplicacion','resultado','visible']],
 projectTechnology: [{technologyIds:v=>Array.isArray(v)&&v.length<=100&&v.every(uuid)&&new Set(v.map(x=>x.toLowerCase())).size===v.length},['technologyIds']]
};
function validate(entity,data,{partial=false}={}) {
 if(!Object.hasOwn(schemas,entity)) throw new Error('Unknown validation schema');
 const [rules,requiredFields]=schemas[entity];
 const errors=[];
 if(!data || typeof data!=='object' || Array.isArray(data) || ![Object.prototype,null].includes(Object.getPrototypeOf(data))) return [{field:'body',message:'Objeto requerido.'}];
 const keys=Object.keys(data);
 if(!keys.length) return [{field:'body',message:'Datos requeridos.'}];
 for(const key of keys) {
   if(!Object.hasOwn(rules,key)) errors.push({field:'body',message:'Campo no permitido.'});
   else if(!rules[key](data[key])) errors.push({field:key,message:'Valor inválido.'});
 }
 if(!partial) for(const key of requiredFields) if(!Object.hasOwn(data,key)) errors.push({field:key,message:'Campo obligatorio.'});
 if(!errors.length) {
   if(data.fecha_finalizacion && ((Object.hasOwn(data,'fecha_inicio') && (!data.fecha_inicio || data.fecha_finalizacion<data.fecha_inicio)) || (!partial && !data.fecha_inicio))) errors.push({field:'fecha_finalizacion',message:'Fecha incompatible con el inicio.'});
   if(entity==='technologyExperience' && data.visible===true) for(const key of ['necesidad','aprendizaje','aplicacion']) if(!data[key]?.trim()) errors.push({field:key,message:'Obligatorio para publicar.'});
   if(entity==='project' && data.publicado===true && (!partial || Object.hasOwn(data,'descripcion_corta')) && !data.descripcion_corta?.trim()) errors.push({field:'descripcion_corta',message:'Obligatoria para publicar.'});
 }
 return errors;
}
module.exports={validate,uuid};
