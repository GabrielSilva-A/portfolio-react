const {createAdminTechnologyExperienceService}=require('../services/adminTechnologyExperienceService');
function createAdminTechnologyExperienceController({technologyExperienceService=createAdminTechnologyExperienceService()}={}){
 return {
  async get(req,res,next){
   try {res.json(await technologyExperienceService.getExperience(req.params.id,req.params.technologyId));}
   catch(error){next(error);}
  },
  async replace(req,res,next){
   try {res.json(await technologyExperienceService.replaceExperience(req.params.id,req.params.technologyId,req.body));}
   catch(error){next(error);}
  },
  async remove(req,res,next){
   try {await technologyExperienceService.deleteExperience(req.params.id,req.params.technologyId);res.status(204).end();}
   catch(error){next(error);}
  }
 };
}
module.exports={createAdminTechnologyExperienceController};
