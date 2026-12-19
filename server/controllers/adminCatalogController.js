const { createAdminCatalogService } = require('../services/adminCatalogService');

function createAdminCatalogController({ catalogService = createAdminCatalogService() } = {}) {
  function resource(singular, plural) {
    return {
      async list(req, res, next) {
        try { res.json(await catalogService['list' + plural]()); }
        catch (error) { next(error); }
      },
      async create(req, res, next) {
        try { res.status(201).json(await catalogService['create' + singular](req.body)); }
        catch (error) { next(error); }
      },
      async update(req, res, next) {
        try { res.json(await catalogService['update' + singular](req.params.id, req.body)); }
        catch (error) { next(error); }
      },
      async remove(req, res, next) {
        try {
          await catalogService['delete' + singular](req.params.id);
          res.status(204).end();
        } catch (error) { next(error); }
      }
    };
  }
  return { categories: resource('Category', 'Categories'), technologies: resource('Technology', 'Technologies') };
}
module.exports = { createAdminCatalogController };
