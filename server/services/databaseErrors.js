const codes={23505:'RESOURCE_CONFLICT',23503:'RESOURCE_CONFLICT',23001:'RESOURCE_CONFLICT',23514:'VALIDATION_FAILED',23502:'VALIDATION_FAILED','22001':'VALIDATION_FAILED','22007':'VALIDATION_FAILED','22008':'VALIDATION_FAILED','22P02':'VALIDATION_FAILED'};
function translateDatabaseError(error) {
 const code=Object.hasOwn(codes,error?.code)?codes[error.code]:'DATABASE_FAILURE';
 return Object.assign(new Error('Database operation failed'),{code});
}
module.exports={translateDatabaseError};
