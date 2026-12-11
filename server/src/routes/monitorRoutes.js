const express = require('express');
const monitorController = require('../controllers/monitorController');
const auth = require('../middleware/auth');
const validate = require('../middleware/validate');
const {
  idValidator,
  monitorBodyValidators,
} = require('../validators/monitorValidators');

const router = express.Router();

router.use(auth);
router.post('/', monitorBodyValidators, validate, monitorController.create);
router.get('/', monitorController.list);
router.get('/:id', idValidator, validate, monitorController.get);
router.put('/:id', idValidator, monitorBodyValidators, validate, monitorController.update);
router.delete('/:id', idValidator, validate, monitorController.remove);
router.patch('/:id/toggle', idValidator, validate, monitorController.toggle);

module.exports = router;
