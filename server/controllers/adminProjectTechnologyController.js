const { createAdminProjectTechnologyService } = require('../services/adminProjectTechnologyService');

function createAdminProjectTechnologyController({ projectTechnologyService = createAdminProjectTechnologyService() } = {}) {
  return {
    async list(req, res, next) {
      try { res.json(await projectTechnologyService.listTechnologies(req.params.id)); }
      catch (error) { next(error); }
    },
    async replace(req, res, next) {
      try { res.json(await projectTechnologyService.replaceTechnologies(req.params.id, req.body)); }
      catch (error) { next(error); }
    }
  };
}
module.exports = { createAdminProjectTechnologyController };
