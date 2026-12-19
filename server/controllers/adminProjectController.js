const { createAdminProjectService } = require('../services/adminProjectService');

function createAdminProjectController({ projectService = createAdminProjectService() } = {}) {
  return {
    async list(req, res, next) {
      try { res.json(await projectService.listProjects()); }
      catch (error) { next(error); }
    },
    async create(req, res, next) {
      try { res.status(201).json(await projectService.createProject(req.body)); }
      catch (error) { next(error); }
    },
    async update(req, res, next) {
      try { res.json(await projectService.updateProject(req.params.id, req.body)); }
      catch (error) { next(error); }
    },
    async remove(req, res, next) {
      try {
        await projectService.deleteProject(req.params.id);
        res.status(204).end();
      } catch (error) { next(error); }
    }
  };
}
module.exports = { createAdminProjectController };
