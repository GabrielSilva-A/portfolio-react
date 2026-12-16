const {validate}=require('../validators/schemas');
function validateBody(entity,options) {
 return (req,res,next)=>{
   const details=validate(entity,req.body,options);
   if(details.length) return next(Object.assign(new Error('Invalid input'),{code:'VALIDATION_FAILED',details}));
   next();
 };
}
module.exports={validateBody};
