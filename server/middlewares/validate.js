const {validate,uuid}=require('../validators/schemas');
function validateBody(entity,options) {
 return (req,res,next)=>{
   const details=validate(entity,req.body,options);
   if(details.length) return next(Object.assign(new Error('Invalid input'),{code:'VALIDATION_FAILED',details}));
   next();
 };
}
function validateContact(req,res,next) {
 const details=validate('contact',req.body);
 if(details.length) {
   const missing=['name','email','message'].some(key=>!req.body?.[key]);
   return next({code:missing?'CONTACT_REQUIRED':'VALIDATION_FAILED',details});
 }
 next();
}
function validateUuidParam(name) {
 return (req,res,next)=>uuid(req.params?.[name])?next():next({code:'VALIDATION_FAILED',details:[{field:name,message:'UUID inválido.'}]});
}
module.exports={validateBody,validateContact,validateUuidParam};
