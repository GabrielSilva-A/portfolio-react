const { createAdminExperienceService } = require('../services/adminExperienceService');

function createAdminExperienceController({ experienceService = createAdminExperienceService() } = {}) {
  return {
    async list(req, res, next) {
      try { res.json(await experienceService.listExperiences()); }
      catch (error) { next(error); }
    },
    async create(req, res, next) {
      try { res.status(201).json(await experienceService.createExperience(req.body)); }
      catch (error) { next(error); }
    },
    async update(req, res, next) {
      try { res.json(await experienceService.updateExperience(req.params.id, req.body)); }
      catch (error) { next(error); }
    },
    async remove(req, res, next) {
      try {
        await experienceService.deleteExperience(req.params.id);
        res.status(204).end();
      } catch (error) { next(error); }
    }
  };
}
module.exports = { createAdminExperienceController };
