const { createAdminProfileService } = require('../services/adminProfileService');

function createAdminProfileController({ profileService = createAdminProfileService() } = {}) {
  return {
    async get(req, res, next) {
      try { res.json(await profileService.getProfile()); }
      catch (error) { next(error); }
    },
    async create(req, res, next) {
      try { res.status(201).json(await profileService.createProfile(req.body)); }
      catch (error) { next(error); }
    },
    async update(req, res, next) {
      try { res.json(await profileService.updateProfile(req.body)); }
      catch (error) { next(error); }
    }
  };
}

module.exports = { createAdminProfileController };
