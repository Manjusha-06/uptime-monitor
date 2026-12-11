const express = require('express');
const monitorReadController = require('../controllers/monitorReadController');
const auth = require('../middleware/auth');
const validate = require('../middleware/validate');
const { query } = require('express-validator');
const { idValidator } = require('../validators/monitorValidators');

const router = express.Router();

router.use(auth);
router.get(
  '/monitors/:id/checks',
  idValidator,
  query('limit')
    .optional()
    .isInt({ min: 1, max: 200 })
    .withMessage('Limit must be an integer between 1 and 200')
    .toInt(),
  validate,
  monitorReadController.checks
);
router.get('/monitors/:id/stats', idValidator, validate, monitorReadController.stats);
router.get(
  '/monitors/:id/incidents',
  idValidator,
  validate,
  monitorReadController.monitorIncidents
);
router.get('/incidents', monitorReadController.incidents);

module.exports = router;
