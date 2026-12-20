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
 experience: [{organizacion:required(150),puesto:required(150),descripcion:optionalText,...dates,precision_inicio:choice('anio','mes'),precision_finalizacion:nullable(choice('anio','mes')),visible_trayectoria:bool,...visibility},['organizacion','puesto','fecha_inicio']],
 education: [{institucion:required(150),titulo:required(150),descripcion:optionalText,...dates,tipo:choice('Carrera universitaria','Carrera terciaria','Curso','Certificación','Capacitación','Otro'),estado:choice('En curso','Finalizado','Interrumpido'),precision_inicio:choice('anio','mes'),precision_finalizacion:nullable(choice('anio','mes')),visible_trayectoria:bool,...visibility},['institucion','titulo','tipo','fecha_inicio','precision_inicio','estado']],
 socialLink: [{plataforma:required(100),url,icono:nullable(str(150)),...visibility},['plataforma','url']],
 technologyExperience: [{necesidad:optionalText,aprendizaje:optionalText,aplicacion:optionalText,resultado:optionalText,visible:bool},['necesidad','aprendizaje','aplicacion','resultado','visible']],
 projectTechnology: [{technologyIds:v=>Array.isArray(v)&&v.length<=100&&v.every(uuid)&&new Set(v.map(x=>x.toLowerCase())).size===v.length},['technologyIds']]
};
// Compare precision intervals in integer months; no timezone or year-9999 overflow.
function monthBounds(value,precision){
 const year=Number(value.slice(0,4)),month=Number(value.slice(5,7));
 const start=year*12+(precision==='anio'?0:month-1);
 return [start,start+(precision==='anio'?12:1)];
}
function educationPeriodErrors(data,{canonical=true}={}){
 const errors=[];
 const has=key=>Object.hasOwn(data,key);
 for(const [field,precision] of [['fecha_inicio','precision_inicio'],['fecha_finalizacion','precision_finalizacion']]){
  if(has(field)!==has(precision)){
   errors.push({field,message:'Fecha y precisión deben enviarse juntas.'});
   continue;
  }
  if(!has(field))continue;
  const value=data[field],p=data[precision];
  if((value===null)!==(p===null)){
   errors.push({field,message:'Fecha y precisión incompatibles.'});
  }else if(value!==null && canonical && (value.slice(8)!=='01'||(p==='anio'&&value.slice(5,7)!=='01'))){
   errors.push({field,message:'Fecha no canónica para la precisión.'});
  }
 }
 if(data.estado==='En curso' && data.fecha_finalizacion!=null)errors.push({field:'fecha_finalizacion',message:'Una formación en curso no tiene fecha final.'});
 if(!errors.length && data.fecha_inicio && data.fecha_finalizacion && data.precision_inicio && data.precision_finalizacion &&
    monthBounds(data.fecha_finalizacion,data.precision_finalizacion)[1]<=monthBounds(data.fecha_inicio,data.precision_inicio)[0]){
  errors.push({field:'fecha_finalizacion',message:'Período incompatible con el inicio.'});
 }
 return errors;
}
function experiencePeriodErrors(data,{canonical=true,deferPeriod=false}={}){
 const errors=[];
 for(const [field,precision] of [['fecha_inicio','precision_inicio'],['fecha_finalizacion','precision_finalizacion']]){
  if(!Object.hasOwn(data,precision))continue;
  if(!Object.hasOwn(data,field)){errors.push({field,message:'Fecha requerida con precisión.'});continue;}
  const v=data[field],p=data[precision];
  if((v===null)!==(p===null)|| (v!==null && canonical && (v.slice(8)!=='01'||(p==='anio'&&v.slice(5,7)!=='01'))))errors.push({field,message:'Fecha y precisión incompatibles.'});
 }
 if(!deferPeriod && !errors.length && data.fecha_inicio && data.fecha_finalizacion){
  const explicit=Object.hasOwn(data,'precision_inicio')||Object.hasOwn(data,'precision_finalizacion');
  if(explicit ? monthBounds(data.fecha_finalizacion,data.precision_finalizacion||'mes')[1]<=monthBounds(data.fecha_inicio,data.precision_inicio||'mes')[0] : data.fecha_finalizacion<data.fecha_inicio)errors.push({field:'fecha_finalizacion',message:'Período incompatible con el inicio.'});
 }
 return errors;
}
function validate(entity,data,{partial=false,canonical=true,deferPeriod=false}={}) {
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
   if(entity==='education') errors.push(...educationPeriodErrors(data,{canonical}));
   if(entity==='experience') errors.push(...experiencePeriodErrors(data,{canonical,deferPeriod}));
   if(entity!=='education' && entity!=='experience' && data.fecha_finalizacion && ((Object.hasOwn(data,'fecha_inicio') && (!data.fecha_inicio || data.fecha_finalizacion<data.fecha_inicio)) || (!partial && !data.fecha_inicio))) errors.push({field:'fecha_finalizacion',message:'Fecha incompatible con el inicio.'});
   if(entity==='technologyExperience' && data.visible===true) for(const key of ['necesidad','aprendizaje','aplicacion']) if(!data[key]?.trim()) errors.push({field:key,message:'Obligatorio para publicar.'});
   if(entity==='project' && data.publicado===true && (!partial || Object.hasOwn(data,'descripcion_corta')) && !data.descripcion_corta?.trim()) errors.push({field:'descripcion_corta',message:'Obligatoria para publicar.'});
 }
 return errors;
}
module.exports={validate,uuid};
