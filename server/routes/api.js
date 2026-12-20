const express = require('express');
const {createConfiguredStorage}=require('../services/configuredDocumentStorage');
const {createController: createPublicDocumentController}=require('../controllers/publicDocumentController');
const {createService: createPublicDocumentService}=require('../services/publicDocumentService');
const { getPortfolio } = require('../controllers/portfolioController');
const { submitContact } = require('../controllers/contactController');

const { validateContact, validateBody, validateUuidParam } = require('../middlewares/validate');

const { createAdminTechnologyExperienceController } = require('../controllers/adminTechnologyExperienceController');
const { createAdminProjectTechnologyController } = require('../controllers/adminProjectTechnologyController');
const { createAdminEducationController } = require('../controllers/adminEducationController');
const { createAdminExperienceController } = require('../controllers/adminExperienceController');
const { createAdminProjectController } = require('../controllers/adminProjectController');
const { createAdminCatalogController } = require('../controllers/adminCatalogController');
const { createAdminProfileController } = require('../controllers/adminProfileController');
const { createAuthController } = require('../controllers/authController');
const { createCsrfGuard } = require('../middleware/sessionSecurity');
const { createRequireAdmin } = require('../middleware/requireAdmin');
const { createAuthRateLimit } = require('../middleware/authRateLimit');
function createRouter({ env = process.env, service, rateLimitOptions, profileService, catalogService, projectService, projectTechnologyService, technologyExperienceService, experienceService, educationService, documentService } = {}) {
const router = express.Router();
const auth = createAuthController({ env, service });
const csrf = createCsrfGuard(env);
const requireAdmin = createRequireAdmin({ service });
const profile = createAdminProfileController({ profileService });
const catalog = createAdminCatalogController({ catalogService });
const projects = createAdminProjectController({ projectService });
const education = createAdminEducationController({ educationService });
const experiences = createAdminExperienceController({ experienceService });
const projectTechnologies = createAdminProjectTechnologyController({ projectTechnologyService });
const technologyExperience = createAdminTechnologyExperienceController({ technologyExperienceService });
router.post('/auth/login', csrf, createAuthRateLimit(rateLimitOptions), auth.login);
router.get('/auth/me', auth.me);
router.post('/auth/logout', csrf, auth.logout);
router.use('/admin', requireAdmin);
router.get('/admin/session', (req, res) => res.json(req.admin));
router.get('/admin/profile', profile.get);
router.post('/admin/profile', csrf, validateBody('profile'), profile.create);
router.patch('/admin/profile', csrf, validateBody('profile', { partial: true }), profile.update);

for (const [resource, entity] of [['categories', 'category'], ['technologies', 'technology']]) {
  const base = '/admin/' + resource;
  const controller = catalog[resource];
  router.get(base, controller.list);
  router.post(base, csrf, validateBody(entity), controller.create);
  router.patch(base + '/:id', csrf, validateUuidParam('id'), validateBody(entity, { partial: true }), controller.update);
  router.delete(base + '/:id', csrf, validateUuidParam('id'), controller.remove);
}

router.get('/admin/projects', projects.list);
router.post('/admin/projects', csrf, validateBody('project'), projects.create);
router.patch('/admin/projects/:id', csrf, validateUuidParam('id'), validateBody('project', { partial: true }), projects.update);
router.delete('/admin/projects/:id', csrf, validateUuidParam('id'), (req, res, next) => {
  if (!req.body || Array.isArray(req.body) || typeof req.body !== 'object' || Object.keys(req.body).length !== 0) {
    return next(Object.assign(new Error('VALIDATION_FAILED'), { code: 'VALIDATION_FAILED' }));
  }
  next();
}, projects.remove);

router.get('/admin/projects/:id/technologies', validateUuidParam('id'), projectTechnologies.list);
router.put('/admin/projects/:id/technologies', csrf, validateUuidParam('id'), validateBody('projectTechnology'), projectTechnologies.replace);

const experiencePath = '/admin/projects/:id/technologies/:technologyId/experience';
router.get(experiencePath, validateUuidParam('id'), validateUuidParam('technologyId'), technologyExperience.get);
router.put(experiencePath, csrf, validateUuidParam('id'), validateUuidParam('technologyId'), validateBody('technologyExperience'), technologyExperience.replace);
router.delete(experiencePath, csrf, validateUuidParam('id'), validateUuidParam('technologyId'), (req,res,next) => {
  if (!req.body || Array.isArray(req.body) || typeof req.body !== 'object' || Object.keys(req.body).length !== 0) {
    return next(Object.assign(new Error('VALIDATION_FAILED'), {code:'VALIDATION_FAILED'}));
  }
  next();
}, technologyExperience.remove);

router.get('/admin/experiences', experiences.list);
router.post('/admin/experiences', csrf, validateBody('experience'), experiences.create);
router.patch('/admin/experiences/:id', csrf, validateUuidParam('id'), validateBody('experience', { partial: true, deferPeriod: true }), experiences.update);
router.delete('/admin/experiences/:id', csrf, validateUuidParam('id'), (req, res, next) => {
  if (!req.body || Array.isArray(req.body) || typeof req.body !== 'object' || Object.keys(req.body).length !== 0) {
    return next(Object.assign(new Error('VALIDATION_FAILED'), { code: 'VALIDATION_FAILED' }));
  }
  next();
}, experiences.remove);

router.get('/admin/education', education.list);
router.post('/admin/education', csrf, validateBody('education'), education.create);
router.patch('/admin/education/:id', csrf, validateUuidParam('id'), validateBody('education', { partial: true }), education.update);
router.delete('/admin/education/:id', csrf, validateUuidParam('id'), (req, res, next) => {
  if (!req.body || Array.isArray(req.body) || typeof req.body !== 'object' || Object.keys(req.body).length !== 0) {
    return next(Object.assign(new Error('VALIDATION_FAILED'), { code: 'VALIDATION_FAILED' }));
  }
  next();
}, education.remove);

router.get('/portfolio', getPortfolio);
router.get('/portfolio/documents/:id', createPublicDocumentController({documentService:documentService??createPublicDocumentService({env,storage:createConfiguredStorage({env})})}));
router.post('/contact', validateContact, submitContact);

return router;
}
module.exports = createRouter();
module.exports.createRouter = createRouter;
