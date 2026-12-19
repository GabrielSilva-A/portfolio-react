const assert=require('node:assert/strict');
const spec=require('../../postman/specs/openapi.json');
function check(schema,value){
 const supported=['$ref','type','const','properties','required','items','additionalProperties','format','minLength','maxLength','pattern','minimum','maximum','enum','minProperties'];
 for(const key of Object.keys(schema)) assert.ok(supported.includes(key),'Unsupported keyword: '+key);
 if(schema.$ref){
  const prefix='#/components/schemas/';
  assert.ok(schema.$ref.startsWith(prefix));
  const target=spec.components.schemas[schema.$ref.slice(prefix.length)];
  assert.ok(target);
  return check(target,value);
 }
 if(Array.isArray(schema.type)){
  assert.ok(schema.type.length>0 && schema.type.every(type=>['string','null'].includes(type)),'Unsupported schema type union');
  const type=value===null?'null':typeof value;
  assert.ok(schema.type.includes(type),'Unexpected union type');
  return check({...schema,type},value);
 }
 if(schema.type==='null') assert.equal(value,null);
 if(Object.hasOwn(schema,'const')) assert.equal(value,schema.const);
 if(schema.enum) assert.ok(schema.enum.includes(value),'Unexpected enum value');
 if(schema.type==='boolean') assert.equal(typeof value,'boolean');
 else if(schema.type==='string') {
  assert.equal(typeof value,'string');
  if(schema.minLength!==undefined) assert.ok([...value].length>=schema.minLength);
  if(schema.maxLength!==undefined) assert.ok([...value].length<=schema.maxLength);
  if(schema.pattern!==undefined) assert.match(value,new RegExp(schema.pattern));
  if(schema.format==='uuid') assert.match(value,/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);
  else if(schema.format==='date-time') { assert.match(value,/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/i); assert.ok(Number.isFinite(Date.parse(value))); }
  else if(schema.format==='uri') assert.doesNotThrow(()=>new URL(value));
  else if(schema.format!==undefined) throw new Error('Unsupported format: '+schema.format);
 } else if(schema.type==='integer'){
  assert.ok(Number.isInteger(value));
  if(schema.minimum!==undefined) assert.ok(value>=schema.minimum);
  if(schema.maximum!==undefined) assert.ok(value<=schema.maximum);
 }
 else if(schema.type==='array'){
  assert.ok(Array.isArray(value));
  for(const item of value) check(schema.items,item);
 }else if(schema.type==='object'){
  assert.ok(value!==null && typeof value==='object' && !Array.isArray(value));
  if(schema.minProperties!==undefined) assert.ok(Object.keys(value).length>=schema.minProperties);
  for(const key of schema.required??[]) assert.ok(Object.hasOwn(value,key),'Missing property: '+key);
  for(const [key,item] of Object.entries(value)){
   if(Object.hasOwn(schema.properties??{},key)) check(schema.properties[key],item);
   else if(schema.additionalProperties===false) throw new Error('Unexpected response property: '+key);
   else if(typeof schema.additionalProperties==='object') check(schema.additionalProperties,item);
  }
 }else if(schema.type!==undefined && schema.type!=='null') throw new Error('Unsupported schema type');
}
module.exports={check};
