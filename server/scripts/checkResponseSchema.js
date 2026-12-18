const assert=require('node:assert/strict');
const spec=require('../../postman/specs/openapi.json');
function check(schema,value){
 const supported=['$ref','type','const','properties','required','items','additionalProperties'];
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
 if(schema.type==='string') assert.equal(typeof value,'string');
 else if(schema.type==='array'){
  assert.ok(Array.isArray(value));
  for(const item of value) check(schema.items,item);
 }else if(schema.type==='object'){
  assert.ok(value!==null && typeof value==='object' && !Array.isArray(value));
  for(const key of schema.required??[]) assert.ok(Object.hasOwn(value,key),'Missing property: '+key);
  for(const [key,item] of Object.entries(value)){
   if(Object.hasOwn(schema.properties??{},key)) check(schema.properties[key],item);
   else if(schema.additionalProperties===false) throw new Error('Unexpected response property: '+key);
   else if(typeof schema.additionalProperties==='object') check(schema.additionalProperties,item);
  }
 }else if(schema.type!==undefined && schema.type!=='null') throw new Error('Unsupported schema type');
}
module.exports={check};
