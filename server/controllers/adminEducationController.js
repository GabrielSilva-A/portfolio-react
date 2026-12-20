const { createAdminEducationService } = require('../services/adminEducationService');

function createAdminEducationController({ educationService = createAdminEducationService() } = {}) {
  return {
    async list(req, res, next) {
      try { res.json(await educationService.listEducationRecords()); }
      catch (error) { next(error); }
    },
    async create(req, res, next) {
      try { res.status(201).json(await educationService.createEducation(req.body)); }
      catch (error) { next(error); }
    },
    async update(req, res, next) {
      try { res.json(await educationService.updateEducation(req.params.id, req.body)); }
      catch (error) { next(error); }
    },
    async remove(req, res, next) {
      try {
        await educationService.deleteEducation(req.params.id);
        res.status(204).end();
      } catch (error) { next(error); }
    }
  };
}
module.exports = { createAdminEducationController };
